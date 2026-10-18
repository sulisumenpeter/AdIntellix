import { getSessionUser, requireOrganizationMember, requireResourceOwnership } from '../../../lib/authorization';
import { rateLimitRequest, RATE_LIMITS } from '../../../lib/rate-limit';
import { NextResponse } from 'next/server';
import { createAdminClient } from '../../../lib/supabase/admin';
import { createQueue, QUEUE_NAMES } from '../../../lib/queue/client';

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


    // Enqueue job
    const queue = createQueue(QUEUE_NAMES.AD_FATIGUE);
    await queue.add('analyze-fatigue', {
      organizationId,
      advertisementId
    });
    await queue.close();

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

    const { data, error } = await supabase
      .from('ad_fatigue_reports')
      .select('*, advertisements(advertiser_name, ad_text)')
      .eq('organization_id', targetOrgId)
      .order('fatigue_score', { ascending: false });

    if (error) {
      throw error;
    }

    return NextResponse.json({ data, organizationId: targetOrgId });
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
