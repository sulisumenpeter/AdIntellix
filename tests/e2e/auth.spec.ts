import { test, expect } from '@playwright/test';

test.describe('Auth', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('unauthenticated users are redirected from dashboard', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/.*login/);
  });

  test('webhook endpoint rejects invalid signatures', async ({ request }) => {
    const response = await request.post('/api/webhooks/paddle', {
      headers: { 'paddle-signature': 'invalid-signature' },
      data: { event_id: '123' }
    });
    expect(response.status()).toBe(401);
  });
});
