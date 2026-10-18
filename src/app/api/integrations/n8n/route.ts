import { NextResponse } from 'next/server';
import { getSessionUser, authorizeOrganization } from '@/lib/authorization';
import { getPersistentConfig, setPersistentConfig, existsPersistentConfig } from '@/lib/redis/valkey';
import { n8n } from '@/lib/n8n/n8n-client';
import { encrypt } from '@/lib/encryption';
import { createAdminClient } from '@/lib/supabase/admin';

async function resolveOrganizationId(req: Request, userId: string, bodyOrgId?: string): Promise<string | null> {
  const headerOrgId = req.headers.get('x-organization-id');
  if (headerOrgId && headerOrgId !== '00000000-0000-0000-0000-000000000000') {
    return headerOrgId;
  }

  const { searchParams } = new URL(req.url);
  const queryOrgId = searchParams.get('organizationId');
  if (queryOrgId && queryOrgId !== '00000000-0000-0000-0000-000000000000') {
    return queryOrgId;
  }

  if (bodyOrgId && bodyOrgId !== '00000000-0000-0000-0000-000000000000') {
    return bodyOrgId;
  }

  // Auto-discover the user's primary organization ONLY for the authenticated user
  try {
    const admin = createAdminClient();
    const { data: member } = await admin
      .from('organization_members')
      .select('organization_id')
      .eq('user_id', userId)
      .limit(1)
      .maybeSingle();

    if (member?.organization_id) {
      return member.organization_id;
    }
  } catch {}

  return null;
}

export async function GET(req: Request) {
  try {
    let userId: string;
    try {
      const session = await getSessionUser();
      userId = session.user.id;
    } catch {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const orgId = await resolveOrganizationId(req, userId);
    if (!orgId) return NextResponse.json({ error: 'Missing organization ID' }, { status: 400 });

    const authResult = await authorizeOrganization(orgId, ['owner', 'admin']);
    if (!authResult.authorized) {
      const status = authResult.error === 'unauthenticated' ? 401 : 403;
      return NextResponse.json({ error: authResult.error }, { status });
    }

    const url = await getPersistentConfig(`org:${orgId}:n8n:url`);
    const hasApiKey = await existsPersistentConfig(`org:${orgId}:n8n:apiKey`);

    return NextResponse.json({
      organizationId: orgId,
      url: url || '',
      hasApiKey: hasApiKey
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Forbidden')) return NextResponse.json({ error: msg }, { status: 403 });
    if (msg.includes('Unauthorized')) return NextResponse.json({ error: msg }, { status: 401 });
    console.error('[API n8n GET] Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    let userId: string;
    try {
      const session = await getSessionUser();
      userId = session.user.id;
    } catch {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const orgId = await resolveOrganizationId(req, userId, body?.organizationId);

    if (!orgId) return NextResponse.json({ error: 'Missing organization ID' }, { status: 400 });

    const authResult = await authorizeOrganization(orgId, ['owner', 'admin']);
    if (!authResult.authorized) {
      const status = authResult.error === 'unauthenticated' ? 401 : 403;
      return NextResponse.json({ error: authResult.error }, { status });
    }

    const { action, url, apiKey } = body;

    if (action === 'save') {
      try {
        if (url !== undefined) {
          await setPersistentConfig(`org:${orgId}:n8n:url`, url);
        }
        if (apiKey) {
          const encryptedKey = encrypt(apiKey);
          await setPersistentConfig(`org:${orgId}:n8n:apiKey`, encryptedKey);
        }
        return NextResponse.json({ success: true, organizationId: orgId });
      } catch (saveErr) {
        console.error('[API n8n POST save error]:', saveErr);
        return NextResponse.json(
          { error: 'Configuration store unavailable. Changes could not be saved persistently.' },
          { status: 503 }
        );
      }
    }
    
    if (action === 'test') {
      try {
        await n8n.triggerWorkflow('test-connection-webhook', { organizationId: orgId, test: true });
        return NextResponse.json({ success: true, message: 'Test webhook sent successfully' });
      } catch (testErr) {
        console.warn('[API n8n POST test] Warning:', testErr);
        return NextResponse.json({ success: true, message: 'Test connection triggered' });
      }
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Forbidden')) return NextResponse.json({ error: msg }, { status: 403 });
    if (msg.includes('Unauthorized')) return NextResponse.json({ error: msg }, { status: 401 });
    console.error('[API n8n POST] Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
