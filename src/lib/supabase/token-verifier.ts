import { createAdminClient } from './admin';
import { env } from '../env';

interface CacheEntry {
  userId: string;
  exp: number;
}

// In-memory cache for cryptographically verified tokens.
const verifiedTokens = new Map<string, CacheEntry>();

interface JwkKey {
  kty: string;
  alg?: string;
  crv?: string;
  kid?: string;
  x?: string;
  y?: string;
  n?: string;
  e?: string;
}

let cachedJwksKeys: JwkKey[] | null = null;
let lastJwksFetch = 0;
const JWKS_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

let serverClockOffsetSeconds = 0;
let hasMeasuredClockOffset = false;

export async function getServerTimeSeconds(): Promise<number> {
  const now = Date.now();
  if (!hasMeasuredClockOffset) {
    try {
      const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health`, {
        signal: AbortSignal.timeout(3000)
      });
      const dateHeader = res.headers.get('date');
      if (dateHeader) {
        const serverTime = new Date(dateHeader).getTime();
        if (!isNaN(serverTime)) {
          serverClockOffsetSeconds = Math.round((now - serverTime) / 1000);
          hasMeasuredClockOffset = true;
        }
      }
    } catch {}
  }
  return Math.round(now / 1000) - serverClockOffsetSeconds;
}

async function getJwksKeys(forceRefresh = false): Promise<JwkKey[] | null> {
  const now = Date.now();
  if (!forceRefresh && cachedJwksKeys && (now - lastJwksFetch) < JWKS_TTL_MS) {
    return cachedJwksKeys;
  }

  try {
    const jwksUrl = `${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/.well-known/jwks.json`;
    const res = await fetch(jwksUrl, {
      signal: AbortSignal.timeout(5000)
    });
    if (res.ok) {
      const dateHeader = res.headers.get('date');
      if (dateHeader) {
        const serverTime = new Date(dateHeader).getTime();
        if (!isNaN(serverTime)) {
          serverClockOffsetSeconds = Math.round((now - serverTime) / 1000);
          hasMeasuredClockOffset = true;
        }
      }
      const data = await res.json();
      if (Array.isArray(data.keys) && data.keys.length > 0) {
        cachedJwksKeys = data.keys;
        lastJwksFetch = now;
        return cachedJwksKeys;
      }
    }
  } catch {
    // Network error or timeout fetching JWKS
  }

  return cachedJwksKeys;
}

function base64UrlToBytes(str: string): Uint8Array {
  let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) b64 += '=';
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  const buf = Buffer.from(b64, 'base64');
  const bytes = new Uint8Array(buf.length);
  for (let i = 0; i < buf.length; i++) bytes[i] = buf[i];
  return bytes;
}

function base64UrlToJson<T>(str: string): T | null {
  try {
    const bytes = base64UrlToBytes(str);
    const text = new TextDecoder().decode(bytes);
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function verifySupabaseToken(token: string): Promise<{ userId: string; token: string } | null> {
  if (!token || typeof token !== 'string') {
    return null;
  }

  const trimmed = token.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 3) {
    return null;
  }

  const nowServerSeconds = await getServerTimeSeconds();

  // 1. Check if already verified and still valid in memory cache
  const cached = verifiedTokens.get(trimmed);
  if (cached) {
    if (cached.exp > nowServerSeconds) {
      return { userId: cached.userId, token: trimmed };
    }
    verifiedTokens.delete(trimmed);
  }

  // 2. Parse JWT header and payload
  const header = base64UrlToJson<{ alg?: string; kid?: string; typ?: string }>(parts[0]);
  const payload = base64UrlToJson<{ sub?: string; exp?: number; role?: string; aud?: string; iss?: string }>(parts[1]);

  if (!header || !payload || !payload.sub || typeof payload.sub !== 'string') {
    return null;
  }

  // Reject 'none' or non-asymmetric algorithm
  const ALLOWED_ALGORITHMS = ['ES256', 'RS256', 'ES384', 'RS384', 'ES512', 'RS512'];
  if (!header.alg || !ALLOWED_ALGORITHMS.includes(header.alg)) {
    return null;
  }

  // Expiration is mandatory and must not be expired
  if (typeof payload.exp !== 'number' || payload.exp <= nowServerSeconds) {
    return null;
  }

  // Audience validation
  if (payload.aud && payload.aud !== 'authenticated') {
    return null;
  }

  // Issuer validation: must match Supabase host
  if (payload.iss && env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const expectedHost = new URL(env.NEXT_PUBLIC_SUPABASE_URL).hostname;
      const tokenIssHost = new URL(payload.iss).hostname;
      if (tokenIssHost !== expectedHost) {
        return null;
      }
    } catch {
      return null;
    }
  }

  // 3. Cryptographically verify signature using Supabase JWKS public keys via Web Crypto API (supported in Edge Runtime)
  let keys = await getJwksKeys();
  if (keys && keys.length > 0) {
    let matchingKey = keys.find(k => k.kid === header.kid);
    if (!matchingKey && header.kid) {
      // Possible key rotation: force refresh keys
      keys = await getJwksKeys(true);
      matchingKey = keys?.find(k => k.kid === header.kid);
    }

    if (!matchingKey && !header.kid && keys && keys.length > 0) {
      matchingKey = keys[0];
    }

    if (matchingKey) {
      try {
        const subtle = globalThis.crypto?.subtle;
        if (subtle) {
          const key = await subtle.importKey(
            'jwk',
            matchingKey as JsonWebKey,
            matchingKey.crv ? { name: 'ECDSA', namedCurve: matchingKey.crv } : { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
            false,
            ['verify']
          );

          const data = new TextEncoder().encode(parts[0] + '.' + parts[1]);
          const signature = base64UrlToBytes(parts[2]);

          const isValid = await subtle.verify(
            matchingKey.crv ? { name: 'ECDSA', hash: 'SHA-256' } : { name: 'RSASSA-PKCS1-v1_5' },
            key,
            signature as unknown as BufferSource,
            data as unknown as BufferSource
          );

          if (!isValid) {
            return null;
          }

          // Valid signature: cache for token expiration (up to 15 minutes)
          const tokenExp = typeof payload.exp === 'number' ? payload.exp : (nowServerSeconds + 900);
          const cacheTtlSeconds = Math.max(0, Math.min(900, tokenExp - nowServerSeconds));
          if (cacheTtlSeconds > 0) {
            verifiedTokens.set(trimmed, {
              userId: payload.sub,
              exp: nowServerSeconds + cacheTtlSeconds
            });
          }

          return { userId: payload.sub, token: trimmed };
        }
      } catch {
        return null;
      }
    }
  }

  // 4. Fallback verification with Supabase Admin client (avoids anon-tier rate limits)
  try {
    const adminSupabase = createAdminClient();
    const { data: { user }, error } = await adminSupabase.auth.getUser(trimmed);
    if (error || !user?.id) {
      return null;
    }

    const tokenExp = typeof payload.exp === 'number' ? payload.exp : (nowServerSeconds + 900);
    const cacheTtlSeconds = Math.max(0, Math.min(900, tokenExp - nowServerSeconds));
    if (cacheTtlSeconds > 0) {
      verifiedTokens.set(trimmed, {
        userId: user.id,
        exp: nowServerSeconds + cacheTtlSeconds
      });
    }

    return { userId: user.id, token: trimmed };
  } catch {
    return null;
  }
}
