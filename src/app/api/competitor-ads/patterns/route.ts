import { getSessionUser, requireOrganizationMember, requireProjectOwnership } from '../../../../lib/authorization';
import { rateLimitRequest, RATE_LIMITS } from '../../../../lib/rate-limit';
import { NextResponse } from 'next/server';
import { PatternDetectorService } from '../../../../lib/intelligence/pattern-detector';

export async function GET(request: Request) {
  try {
    const rateLimit = await rateLimitRequest(request as unknown as Parameters<typeof rateLimitRequest>[0], 'competitor-ads_patterns_get', RATE_LIMITS.EXPENSIVE);
    if (!rateLimit.success) {
      return NextResponse.json({ error: 'Too Many Requests' }, { status: 429, headers: rateLimit.headers });
    }

    let userId: string;
    let supabase: Awaited<ReturnType<typeof getSessionUser>>['supabase'];
    try {
      const session = await getSessionUser();
      userId = session.user.id;
      supabase = session.supabase;
    } catch {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');
    const orgId = searchParams.get('orgId');

    if (!projectId || !orgId) {
      return NextResponse.json({ error: 'Missing projectId or orgId' }, { status: 400 });
    }

    // Validate project/org access
    await requireOrganizationMember(supabase, userId, orgId);
    await requireProjectOwnership(supabase, projectId, orgId);

    const patterns = await PatternDetectorService.getPatterns(projectId, orgId);
    const longRunning = await PatternDetectorService.getLongRunningAds(projectId, orgId, 14); // e.g. 14 days minimum

    return NextResponse.json({ 
      patterns,
      longRunning
    });

  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Forbidden')) {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    if (msg.includes('Unauthorized')) {
      return NextResponse.json({ error: msg }, { status: 401 });
    }
    console.error('Pattern fetch failed:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
