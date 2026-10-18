import { describe, it, expect, vi } from 'vitest';
import { getPersistentConfig, setPersistentConfig, existsPersistentConfig, valkey } from '@/lib/redis/valkey';

describe('Valkey Persistence Failure & Timeout Handling', () => {

  it('setPersistentConfig throws actionable error when Valkey fails or times out', async () => {
    // Mock valkey.set to simulate connection timeout / failure
    const setSpy = vi.spyOn(valkey, 'set').mockRejectedValueOnce(new Error('Connection is closed: ETIMEDOUT'));

    await expect(setPersistentConfig('org:test:key', 'value')).rejects.toThrow(
      'Configuration store unavailable. Changes could not be saved persistently.'
    );

    setSpy.mockRestore();
  });

  it('getPersistentConfig returns null safely when Valkey fails or times out without crashing', async () => {
    const getSpy = vi.spyOn(valkey, 'get').mockRejectedValueOnce(new Error('Connection is closed: ETIMEDOUT'));

    const result = await getPersistentConfig('org:test:key');
    expect(result).toBeNull();

    getSpy.mockRestore();
  });

  it('existsPersistentConfig returns false safely when Valkey fails or times out without crashing', async () => {
    const existsSpy = vi.spyOn(valkey, 'exists').mockRejectedValueOnce(new Error('Connection is closed: ETIMEDOUT'));

    const result = await existsPersistentConfig('org:test:key');
    expect(result).toBe(false);

    existsSpy.mockRestore();
  });
});
