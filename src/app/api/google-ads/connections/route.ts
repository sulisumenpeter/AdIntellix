import { getSessionUser, requireOrganizationMember, requireProjectOwnership } from '../../../../lib/authorization';
import { rateLimitRequest, RATE_LIMITS } from '../../../../lib/rate-limit';
import { NextResponse } from 'next/server';
import { encrypt } from '../../../../lib/encryption';

export async function POST(req: Request) {
  try {
    const rateLimit = await rateLimitRequest(req as unknown as Parameters<typeof rateLimitRequest>[0], 'google-ads_connections_post', RATE_LIMITS.EXPENSIVE);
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

    const { organizationId, projectId, refreshToken, customerId } = await req.json();

    if (!organizationId || !projectId || !refreshToken || !customerId) {
      return NextResponse.json({ error: 'Missing required fields: organizationId, projectId, customerId, and refreshToken are required.' }, { status: 400 });
    }

    // Verify access (owner/admin only for connecting ad accounts)
    await requireOrganizationMember(supabase, userId, organizationId, ['owner', 'admin']);
    await requireProjectOwnership(supabase, projectId, organizationId);

    // Insert connection with encrypted refresh token
    const { data, error } = await supabase
      .from('google_ads_connections')
      .insert({
        organization_id: organizationId,
        project_id: projectId,
        refresh_token: encrypt(refreshToken),
        customer_id: String(customerId).trim()
      })
      .select('id, customer_id, created_at, updated_at')
      .single();

    if (error) throw error;

    return NextResponse.json({ data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Forbidden')) return NextResponse.json({ error: msg }, { status: 403 });
    if (msg.includes('Unauthorized')) return NextResponse.json({ error: msg }, { status: 401 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const rateLimit = await rateLimitRequest(req as unknown as Parameters<typeof rateLimitRequest>[0], 'google-ads_connections_get', RATE_LIMITS.EXPENSIVE);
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
    const projectId = searchParams.get('projectId');
    const orgId = searchParams.get('organizationId');

    if (!projectId || !orgId) {
      return NextResponse.json({ error: 'Missing projectId or organizationId' }, { status: 400 });
    }

    await requireOrganizationMember(supabase, userId, orgId);
    await requireProjectOwnership(supabase, projectId, orgId);

    const { data, error } = await supabase
      .from('google_ads_connections')
      // Don't return secrets in GET requests!
      .select('id, customer_id, created_at, updated_at')
      .eq('project_id', projectId)
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return NextResponse.json({ data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Forbidden')) return NextResponse.json({ error: msg }, { status: 403 });
    if (msg.includes('Unauthorized')) return NextResponse.json({ error: msg }, { status: 401 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const rateLimit = await rateLimitRequest(req as unknown as Parameters<typeof rateLimitRequest>[0], 'google-ads_connections_delete', RATE_LIMITS.EXPENSIVE);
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
    const id = searchParams.get('id');
    const projectId = searchParams.get('projectId');
    const orgId = searchParams.get('organizationId');

    if (!id || !projectId || !orgId) {
      return NextResponse.json({ error: 'Missing id, projectId, or organizationId' }, { status: 400 });
    }

    await requireOrganizationMember(supabase, userId, orgId, ['owner', 'admin']);
    await requireProjectOwnership(supabase, projectId, orgId);

    const { error } = await supabase
      .from('google_ads_connections')
      .delete()
      .eq('id', id)
      .eq('project_id', projectId)
      .eq('organization_id', orgId);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Forbidden')) return NextResponse.json({ error: msg }, { status: 403 });
    if (msg.includes('Unauthorized')) return NextResponse.json({ error: msg }, { status: 401 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
