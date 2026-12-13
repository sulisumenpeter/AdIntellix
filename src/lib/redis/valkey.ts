import Redis from 'ioredis';
import { env } from '../env';

const valkeyUrl = env.REDIS_URL || 'redis://localhost:6379';
const isValkeyTls = valkeyUrl.startsWith('rediss://');
const valkeyHostname = (() => {
  try {
    return new URL(valkeyUrl).hostname;
  } catch {
    return undefined;
  }
})();

export const valkey = new Redis(valkeyUrl, {
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
  connectTimeout: 5000,
  commandTimeout: 3000,
  ...(isValkeyTls && valkeyHostname && { tls: { servername: valkeyHostname } }),
});

valkey.on('error', (err) => {
  console.warn('Valkey connection error, rate limiting will fail open:', err.message);
});

const fallbackStore = new Map<string, { count: number; reset: number }>();

export async function checkRateLimit(key: string, limit: number, windowSeconds: number): Promise<{ success: boolean; limit: number; remaining: number; reset: number }> {
  const now = Date.now();
  const reset = now + windowSeconds * 1000;
  
  if (process.env.PLAYWRIGHT_TEST === 'true') {
    return { success: true, limit, remaining: limit - 1, reset };
  }
  
  try {
    // Atomic fixed window rate limit using Lua script
    const script = `
      local current = redis.call("INCR", KEYS[1])
      if tonumber(current) == 1 then
        redis.call("EXPIRE", KEYS[1], ARGV[1])
      end
      return current
    `;
    
    const countStr = await valkey.eval(script, 1, key, windowSeconds);
    const count = Number(countStr);
    
    return {
      success: count <= limit,
      limit,
      remaining: Math.max(0, limit - count),
      reset
    };
  } catch (error) {
    // Fail safely and use in-memory fallback
    console.warn('Rate limit check failed, falling back to in-memory:', error instanceof Error ? error.message : error);
    
    const record = fallbackStore.get(key);
    if (!record || record.reset < now) {
      fallbackStore.set(key, { count: 1, reset });
      return { success: 1 <= limit, limit, remaining: Math.max(0, limit - 1), reset };
    }
    
    record.count += 1;
    return { success: record.count <= limit, limit, remaining: Math.max(0, limit - record.count), reset: record.reset };
  }
}

export async function getPersistentConfig(key: string): Promise<string | null> {
  try {
    return await valkey.get(key);
  } catch (err) {
    console.warn(`[Valkey Read Warning] Could not read ${key}:`, err instanceof Error ? err.message : err);
    return null;
  }
}

export async function setPersistentConfig(key: string, value: string): Promise<void> {
  try {
    await valkey.set(key, value);
  } catch (err) {
    console.error(`[Valkey Persistence Error] Failed to persist key ${key}:`, err instanceof Error ? err.message : err);
    throw new Error('Configuration store unavailable. Changes could not be saved persistently.');
  }
}

export async function existsPersistentConfig(key: string): Promise<boolean> {
  try {
    const res = await valkey.exists(key);
    return res === 1;
  } catch (err) {
    console.warn(`[Valkey Read Warning] Could not check existence for ${key}:`, err instanceof Error ? err.message : err);
    return false;
  }
}
