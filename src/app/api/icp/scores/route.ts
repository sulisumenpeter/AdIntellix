import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, requireOrganizationMember } from '../../../../lib/authorization';
import { rateLimitRequest, RATE_LIMITS } from '../../../../lib/rate-limit';

export async function GET(req: NextRequest) {
  try {
    const rateLimit = await rateLimitRequest(req as unknown as Parameters<typeof rateLimitRequest>[0], 'icp_scores_get', RATE_LIMITS.DEFAULT);
    if (!rateLimit.success) {
      return NextResponse.json({ error: 'Too Many Requests' }, { status: 429, headers: rateLimit.headers });
    }

    const { supabase, user } = await getSessionUser();
    const userId = user.id;

    const url = new URL(req.url);
    const organizationId = url.searchParams.get('organizationId');
    if (!organizationId) return NextResponse.json({ error: 'Missing organizationId' }, { status: 400 });

    await requireOrganizationMember(supabase, userId, organizationId);

    // Fetch lead IDs belonging to this org
    const { data: leads, error: leadsError } = await supabase
      .from('leads')
      .select('id')
      .eq('organization_id', organizationId);

    if (leadsError) throw new Error(leadsError.message);

    const leadIds = leads?.map(l => l.id) || [];
    if (leadIds.length === 0) {
      return NextResponse.json({ data: [] });
    }

    // Fetch scores strictly for the org's leads
    const { data, error } = await supabase
      .from('lead_scores')
      .select('*')
      .in('lead_id', leadIds);

    if (error) throw new Error(error.message);

    return NextResponse.json({ data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error';
    if (message.includes('Unauthorized') || message.includes('token')) {
      return NextResponse.json({ error: message }, { status: 401 });
    }
    if (message.includes('Forbidden')) {
      return NextResponse.json({ error: message }, { status: 403 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
