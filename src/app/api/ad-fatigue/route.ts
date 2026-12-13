import { getSessionUser, requireOrganizationMember, requireResourceOwnership } from '../../../lib/authorization';
import { rateLimitRequest, RATE_LIMITS } from '../../../lib/rate-limit';
import { NextResponse } from 'next/server';
import { createAdminClient } from '../../../lib/supabase/admin';
import { createQueue, QUEUE_NAMES } from '../../../lib/queue/client';
import { ensureOrgFatigueReports, processFatigueDetection } from '../../../lib/intelligence/ad-fatigue-detector';

export async function POST(req: Request) {
  try {
    const rateLimit = await rateLimitRequest(req as unknown as Parameters<typeof rateLimitRequest>[0], 'ad-fatigue_post', RATE_LIMITS.DEFAULT);
    if (!rateLimit.success) {
      return NextResponse.json({ error: 'Too Many Requests' }, { status: 429, headers: rateLimit.headers });
    }

    const { supabase, user } = await getSessionUser();
    const userId = user.id;

    const { organizationId, advertisementId } = await req.json();

    if (!organizationId || !advertisementId) {
       return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Verify access
    // Replaced manual org check with centralized auth
await requireOrganizationMember(supabase, userId, organizationId);


    // Replaced manual resource check with centralized auth
await requireResourceOwnership(supabase, 'advertisements', advertisementId, organizationId);


    // Enqueue job when active workers exist; otherwise execute directly
    let enqueued = false;
    try {
      const queue = createQueue(QUEUE_NAMES.AD_FATIGUE);
      const workerCount = typeof queue.getWorkersCount === 'function'
        ? await queue.getWorkersCount()
        : 1;
      if (workerCount > 0) {
        await queue.add('analyze-fatigue', {
          organizationId,
          advertisementId
        });
        enqueued = true;
      }
      await queue.close();
    } catch {
      // Fallback to direct processing when queue is unavailable
    }

    if (!enqueued) {
      await processFatigueDetection(organizationId, advertisementId);
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Forbidden')) {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    if (msg.includes('Unauthorized')) {
      return NextResponse.json({ error: msg }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const rateLimit = await rateLimitRequest(req as unknown as Parameters<typeof rateLimitRequest>[0], 'ad-fatigue_get', RATE_LIMITS.DEFAULT);
    if (!rateLimit.success) {
      return NextResponse.json({ error: 'Too Many Requests' }, { status: 429, headers: rateLimit.headers });
    }

    
      
    const { supabase, user } = await getSessionUser();
    const userId = user.id;

    const { searchParams } = new URL(req.url);
    let targetOrgId = searchParams.get('organizationId');

    if (!targetOrgId || targetOrgId === '00000000-0000-0000-0000-000000000000') {
      const admin = createAdminClient();
      const { data: member } = await admin
        .from('organization_members')
        .select('organization_id')
        .eq('user_id', userId)
        .limit(1)
        .maybeSingle();
      if (member?.organization_id) {
        targetOrgId = member.organization_id;
      }
    }

    if (!targetOrgId) {
      return NextResponse.json({ error: 'Missing organizationId' }, { status: 400 });
    }

    // Tenant Isolation: Explicitly verify user belongs to the target organization
    await requireOrganizationMember(supabase, userId, targetOrgId);

    const forceRefresh = searchParams.get('refresh') === '1';
    await ensureOrgFatigueReports(targetOrgId, forceRefresh);

    const admin = createAdminClient();
    const { data, error } = await admin
      .from('ad_fatigue_reports')
      .select('*, advertisements(advertiser_name, ad_text, headline, is_active, platform)')
      .eq('organization_id', targetOrgId)
      .order('fatigue_score', { ascending: false });

    if (error) {
      throw error;
    }

    const reports = data || [];
    const fatiguedCount = reports.filter((r) => r.fatigue_status === 'fatigued').length;
    const warningCount = reports.filter((r) => r.fatigue_status === 'warning').length;
    const healthyCount = reports.filter((r) => r.fatigue_status === 'healthy').length;
    const avgScore = reports.length > 0
      ? Math.round(reports.reduce((sum, r) => sum + (r.fatigue_score || 0), 0) / reports.length)
      : 0;

    return NextResponse.json({
      data: reports,
      organizationId: targetOrgId,
      summary: {
        totalReports: reports.length,
        fatiguedCount,
        warningCount,
        healthyCount,
        avgScore,
      },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Forbidden')) {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    if (msg.includes('Unauthorized')) {
      return NextResponse.json({ error: msg }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
