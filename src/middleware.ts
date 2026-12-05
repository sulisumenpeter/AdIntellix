import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { verifySupabaseToken } from '@/lib/supabase/token-verifier'
import { createNormalizedAuthFetch } from '@/lib/supabase/client'

function extractTokenFromSession(session: unknown): string | null {
  if (!session) return null;

  if (Array.isArray(session)) {
    const token = session[0];
    if (typeof token === 'string' && token.split('.').length === 3) {
      return token;
    }
  }

  if (typeof session === 'object' && session !== null && 'access_token' in session) {
    const token = (session as { access_token?: unknown }).access_token;
    if (typeof token === 'string' && token.split('.').length === 3) {
      return token;
    }
  }

  if (typeof session === 'string' && session.split('.').length === 3) {
    return session;
  }

  return null;
}

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  // Mandatory: Overwrite and delete any client-supplied spoofed identity headers
  request.headers.delete('x-user-id');
  request.headers.delete('x-user-token');

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: {
        fetch: createNormalizedAuthFetch(),
      },
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  let user: { id: string; token?: string } | null = null;
  const isDashboard = request.nextUrl.pathname.startsWith('/dashboard');
  const isApi = request.nextUrl.pathname.startsWith('/api');

  if (isDashboard || isApi) {
    const allCookies = request.cookies.getAll();
    let rawCookieValue = '';

    // Check chunked cookies first
    const chunks = allCookies
      .filter(c => c.name.match(/-auth-token\.\d+$/))
      .sort((a, b) => {
        const idxA = parseInt(a.name.split('.').pop() || '0', 10);
        const idxB = parseInt(b.name.split('.').pop() || '0', 10);
        return idxA - idxB;
      });

    if (chunks.length > 0) {
      rawCookieValue = chunks.map(c => c.value).join('');
    } else {
      const singleCookie = allCookies.find(c => (c.name.includes('-auth-token') || c.name === 'supabase-auth-token') && c.value);
      if (singleCookie?.value) {
        rawCookieValue = singleCookie.value;
      }
    }

    let storedSession: unknown = null;
    if (rawCookieValue) {
      try {
        let decoded = rawCookieValue;
        if (decoded.startsWith('base64-')) {
          decoded = Buffer.from(decoded.slice(7), 'base64').toString('utf-8');
        } else {
          try {
            decoded = decodeURIComponent(decoded);
          } catch {}
        }
        storedSession = JSON.parse(decoded);
      } catch {
        // Raw JWT string fallback
        storedSession = rawCookieValue;
      }
    }

    const rawToken = extractTokenFromSession(storedSession);

    if (rawToken) {
      // Cryptographically verify token signature with Supabase Auth
      const verified = await verifySupabaseToken(rawToken);
      if (verified) {
        user = {
          id: verified.userId,
          token: verified.token
        };
      }
    }

    // Fallback if token verification didn't produce user (e.g. expired access token needing refresh)
    if (!user) {
      try {
        const { data: { user: supabaseUser }, error } = await supabase.auth.getUser();
        if (!error && supabaseUser) {
          const { data: { session } } = await supabase.auth.getSession();
          user = { id: supabaseUser.id, token: session?.access_token };
        }
      } catch {}
    }

    if (!user && isDashboard) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      const redirectResponse = NextResponse.redirect(url);
      supabaseResponse.cookies.getAll().forEach(c => redirectResponse.cookies.set(c.name, c.value, c));
      return redirectResponse;
    }
  }

  // Pass ONLY verified user identity to downstream routes
  if (user) {
    request.headers.set('x-user-id', user.id);
    if (user.token) {
      request.headers.set('x-user-token', user.token);
    }
  }

  // Forward modified request headers downstream
  const prevCookies = supabaseResponse.cookies;
  supabaseResponse = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });
  prevCookies.getAll().forEach(c => supabaseResponse.cookies.set(c.name, c.value, c));

  // Security Headers
  supabaseResponse.headers.set('X-Frame-Options', 'DENY');
  supabaseResponse.headers.set('X-Content-Type-Options', 'nosniff');
  supabaseResponse.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
