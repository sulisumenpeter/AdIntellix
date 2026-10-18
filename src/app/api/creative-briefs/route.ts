import { getSessionUser, requireOrganizationMember, requireProjectOwnership } from '../../../lib/authorization';
import { rateLimitRequest, RATE_LIMITS } from '../../../lib/rate-limit';
import { NextResponse } from 'next/server';
import { createQueue, QUEUE_NAMES } from '../../../lib/queue/client';

export async function POST(req: Request) {
  try {
    const rateLimit = await rateLimitRequest(req as unknown as Parameters<typeof rateLimitRequest>[0], 'creative-briefs_post', RATE_LIMITS.EXPENSIVE);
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

    const input = await req.json();

    // Verify organization and project access
    await requireOrganizationMember(supabase, userId, input.organizationId);
    if (input.projectId) {
      await requireProjectOwnership(supabase, input.projectId, input.organizationId);
    }

    // Insert pending brief
    const { data: brief, error: insertError } = await supabase
      .from('creative_briefs')
      .insert({
        organization_id: input.organizationId,
        project_id: input.projectId,
        concept: input.concept,
        hook: input.hook,
        offer: input.offer,
        cta: input.cta,
        messaging_theme: input.messagingTheme,
        format: input.format,
        target_audience: input.targetAudience,
        destination_intent: input.destinationIntent,
        status: 'pending'
      })
      .select('id')
      .single();

    if (insertError || !brief) {
      throw insertError;
    }

    // Enqueue job
    const queue = createQueue(QUEUE_NAMES.CREATIVE_BRIEF_SCORING);
    await queue.add('score-brief', {
      briefId: brief.id,
      input
    });
    await queue.close();

    return NextResponse.json({ success: true, briefId: brief.id });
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
    const rateLimit = await rateLimitRequest(req as unknown as Parameters<typeof rateLimitRequest>[0], 'creative-briefs_get', RATE_LIMITS.EXPENSIVE);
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

    const { data, error } = await supabase
      .from('creative_briefs')
      .select('*')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return NextResponse.json({ data });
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
