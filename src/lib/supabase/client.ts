import { createBrowserClient } from '@supabase/ssr'
import { env } from '../env'

let browserClient: ReturnType<typeof createBrowserClient> | null = null;

export function createNormalizedAuthFetch(baseFetch: typeof fetch = fetch): typeof fetch {
  return async (url: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const res = await baseFetch(url, init);
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        const text = await res.clone().text();
        const json = JSON.parse(text);
        const headers = new Headers(res.headers);
        headers.delete('content-encoding');
        headers.delete('content-length');

        if (json && typeof json === 'object' && json.access_token && typeof json.expires_in === 'number') {
          // Normalize session expires_at relative to local clock to prevent premature expiration from clock drift
          json.expires_at = Math.round(Date.now() / 1000) + json.expires_in;
          return new Response(JSON.stringify(json), {
            status: res.status,
            statusText: res.statusText,
            headers,
          });
        }
        return new Response(text, {
          status: res.status,
          statusText: res.statusText,
          headers,
        });
      } catch {
        return res;
      }
    }
    return res;
  };
}

export function createClient() {
  if (typeof window === 'undefined') {
    return createBrowserClient(
      env.NEXT_PUBLIC_SUPABASE_URL!,
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: {
          fetch: createNormalizedAuthFetch()
        }
      }
    );
  }

  if (!browserClient) {
    browserClient = createBrowserClient(
      env.NEXT_PUBLIC_SUPABASE_URL!,
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false
        },
        global: {
          fetch: createNormalizedAuthFetch()
        }
      }
    );
  }

  return browserClient;
}
