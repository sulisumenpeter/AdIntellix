import { getSessionUser, requireOrganizationMember, requireProjectOwnership } from '../../../../../lib/authorization';
import { rateLimitRequest, RATE_LIMITS } from '../../../../../lib/rate-limit';
import { NextResponse } from 'next/server';
import { env } from '../../../../../lib/env';
import { encrypt } from '../../../../../lib/encryption';

export async function GET(req: Request) {
  try {
    const rateLimit = await rateLimitRequest(req as unknown as Parameters<typeof rateLimitRequest>[0], 'google-ads_oauth_authorize_get', RATE_LIMITS.EXPENSIVE);
    if (!rateLimit.success) {
      return NextResponse.json({ error: 'Too Many Requests' }, { status: 429, headers: rateLimit.headers });
    }

    const { supabase, user } = await getSessionUser();
    const userId = user.id;

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get('projectId');
    const organizationId = searchParams.get('organizationId');

    if (!projectId || !organizationId) {
      return NextResponse.json({ error: 'Missing projectId or organizationId' }, { status: 400 });
    }

    // Verify access (owner/admin only for connecting ad accounts)
    await requireOrganizationMember(supabase, userId, organizationId, ['owner', 'admin']);
    await requireProjectOwnership(supabase, projectId, organizationId);

    const clientId = env.GOOGLE_ADS_CLIENT_ID;
    const clientSecret = env.GOOGLE_ADS_CLIENT_SECRET;
    const isPlaceholder = (val?: string) => !val || /^(placeholder|your[_-]|example|dummy|test)/i.test(val);

    if (isPlaceholder(clientId) || isPlaceholder(clientSecret)) {
      return NextResponse.json(
        {
          error: 'Google Ads OAuth credentials are placeholder or not configured yet. Add real GOOGLE_ADS_CLIENT_ID and GOOGLE_ADS_CLIENT_SECRET in .env.local, or use manual API connection below.',
        },
        { status: 400 }
      );
    }

    // Encrypted state parameter (AES-256-GCM) with base64url encoding
    const stateObj = { projectId, organizationId, userId, timestamp: Date.now() };
    const encryptedState = encrypt(JSON.stringify(stateObj));
    const state = Buffer.from(encryptedState, 'utf8').toString('base64url');
    
    const redirectUri = `${env.NEXT_PUBLIC_APP_URL}/api/google-ads/oauth/callback`;
    const scope = 'https://www.googleapis.com/auth/adwords';
    
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${encodeURIComponent(scope)}&access_type=offline&prompt=consent&state=${state}`;

    return NextResponse.json({ url: authUrl });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('Unauthorized') || message.includes('token')) {
      return NextResponse.json({ error: message }, { status: 401 });
    }
    if (message.includes('Forbidden')) {
      return NextResponse.json({ error: message }, { status: 403 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
