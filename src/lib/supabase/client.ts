import { createBrowserClient } from '@supabase/ssr'
import { env } from '../env'

let browserClient: ReturnType<typeof createBrowserClient> | null = null;

export function createClient() {
  if (typeof window === 'undefined') {
    return createBrowserClient(
      env.NEXT_PUBLIC_SUPABASE_URL!,
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }

  if (!browserClient) {
    const isPlaywright = typeof window !== 'undefined' && 
      (window.navigator.userAgent.includes('Playwright') || localStorage.getItem('is_playwright') === 'true');

    browserClient = createBrowserClient(
      env.NEXT_PUBLIC_SUPABASE_URL!,
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        auth: {
          autoRefreshToken: !isPlaywright,
          persistSession: true,
          detectSessionInUrl: false
        },
        global: {
          fetch: async (url, options) => {
            const res = await fetch(url, options);
            const headers = new Headers(res.headers);
            headers.delete('date');
            return new Response(res.body, {
              status: res.status,
              statusText: res.statusText,
              headers
            });
          }
        }
      }
    );
  }

  return browserClient;
}
