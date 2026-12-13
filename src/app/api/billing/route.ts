import { getSessionUser, requireOrganizationMember } from '../../../lib/authorization';
import { rateLimitRequest, RATE_LIMITS } from '../../../lib/rate-limit';
import { NextResponse } from 'next/server';

export async function GET(req: Request) {
  try {
    const rateLimit = await rateLimitRequest(req as unknown as Parameters<typeof rateLimitRequest>[0], 'billing_get', RATE_LIMITS.DEFAULT);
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

    const { searchParams } = new URL(req.url);
    const orgId = searchParams.get('organizationId');

    if (!orgId) {
      return NextResponse.json({ error: 'Missing organizationId' }, { status: 400 });
    }

    await requireOrganizationMember(supabase, userId, orgId);

    // Fetch subscription
    const { data: subscription, error: subError } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('organization_id', orgId)
      .maybeSingle();

    if (subError) throw subError;

    // Fetch billing events (handle databases where optional status column migration hasn't been applied yet)
    const primaryEventsQuery = await supabase
      .from('billing_events')
      .select('id, paddle_event_id, event_type, status, created_at')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false })
      .limit(20);

    let events = primaryEventsQuery.data;
    if (primaryEventsQuery.error) {
      const isMissingStatusColumn =
        primaryEventsQuery.error.code === '42703' ||
        primaryEventsQuery.error.message?.includes('billing_events.status');
      if (!isMissingStatusColumn) {
        throw primaryEventsQuery.error;
      }

      const fallbackEventsQuery = await supabase
        .from('billing_events')
        .select('id, paddle_event_id, event_type, created_at')
        .eq('organization_id', orgId)
        .order('created_at', { ascending: false })
        .limit(20);

      if (fallbackEventsQuery.error) {
        throw fallbackEventsQuery.error;
      }

      events = (fallbackEventsQuery.data || []).map((ev) => ({
        ...ev,
        status: 'processed',
      }));
    }

    return NextResponse.json({ 
      data: {
        subscription: subscription || null,
        events: events || []
      }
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
