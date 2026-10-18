import { test, expect } from '@playwright/test';

test.describe('Security & Authorization Verification Suite', () => {

  test('1. Forged x-user-id header without valid session is rejected', async ({ playwright }) => {
    // Attempt to access protected ad-fatigue API with only a forged header on a clean, unauthenticated context
    const unauthRequest = await playwright.request.newContext({ storageState: undefined });
    const response = await unauthRequest.get('/api/ad-fatigue', {
      headers: {
        'x-user-id': 'e46fcab3-fd74-4128-aaba-a7d0e345120c',
        'x-organization-id': '1654b4e8-0678-491d-b4e5-1ffcc4343693'
      }
    });

    // Must be 401 Unauthorized because identity cannot be established from header alone
    expect(response.status()).toBe(401);
  });

  test('2. Forged x-user-id and x-organization-id on n8n endpoint is rejected', async ({ playwright }) => {
    const unauthRequest = await playwright.request.newContext({ storageState: undefined });
    const response = await unauthRequest.get('/api/integrations/n8n', {
      headers: {
        'x-user-id': 'e46fcab3-fd74-4128-aaba-a7d0e345120c',
        'x-organization-id': '1654b4e8-0678-491d-b4e5-1ffcc4343693'
      }
    });

    expect(response.status()).toBe(401);
  });

  test('3. Malformed JWT cookie is rejected and redirects to /login', async ({ page }) => {
    // Clear cookies and inject a malformed JWT cookie
    await page.context().clearCookies();
    await page.context().addCookies([
      {
        name: 'sb-axfdcvhnqpmpbbopvfba-auth-token',
        value: 'base64-invalid_malformed_not_json',
        domain: 'localhost',
        path: '/'
      }
    ]);

    await page.goto('/dashboard/ad-fatigue');
    await expect(page).toHaveURL(/.*\/login/);
  });

  test('4. Forged JWT with fake signature is rejected and redirects to /login', async ({ page }) => {
    await page.context().clearCookies();

    // Craft a forged token claiming to be demo user with invalid signature
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({
      sub: 'e46fcab3-fd74-4128-aaba-a7d0e345120c',
      email: 'demo@adintelix.com',
      role: 'authenticated',
      exp: Math.round(Date.now() / 1000) + 3600
    })).toString('base64url');
    const fakeSignature = 'bad_forged_signature_xyz';
    const forgedJwt = `${header}.${payload}.${fakeSignature}`;

    const sessionObj = {
      access_token: forgedJwt,
      user: { id: 'e46fcab3-fd74-4128-aaba-a7d0e345120c' }
    };
    const cookieVal = 'base64-' + Buffer.from(JSON.stringify(sessionObj)).toString('base64');

    await page.context().addCookies([
      {
        name: 'sb-axfdcvhnqpmpbbopvfba-auth-token',
        value: cookieVal,
        domain: 'localhost',
        path: '/'
      }
    ]);

    await page.goto('/dashboard/ad-fatigue');
    await expect(page).toHaveURL(/.*\/login/);
  });

  test('5. Expired JWT is rejected and redirects to /login', async ({ page }) => {
    await page.context().clearCookies();

    // Token expired in the past
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({
      sub: 'e46fcab3-fd74-4128-aaba-a7d0e345120c',
      email: 'demo@adintelix.com',
      role: 'authenticated',
      exp: Math.round(Date.now() / 1000) - 3600
    })).toString('base64url');
    const expiredJwt = `${header}.${payload}.expired_sig`;

    const sessionObj = {
      access_token: expiredJwt,
      user: { id: 'e46fcab3-fd74-4128-aaba-a7d0e345120c' },
      expires_at: Math.round(Date.now() / 1000) - 3600
    };
    const cookieVal = 'base64-' + Buffer.from(JSON.stringify(sessionObj)).toString('base64');

    await page.context().addCookies([
      {
        name: 'sb-axfdcvhnqpmpbbopvfba-auth-token',
        value: cookieVal,
        domain: 'localhost',
        path: '/'
      }
    ]);

    await page.goto('/dashboard/integrations/n8n');
    await expect(page).toHaveURL(/.*\/login/);
  });

  test('6. Valid authenticated user is forbidden from accessing another organization records', async ({ request }) => {
    // Foreign organization belonging to another user (051c4ffe-f00a-47a8-a300-13f8f412161b)
    const foreignOrgId = '75ef8c3d-6826-417c-afd8-f8d9ae8f7375';

    // Request ad-fatigue for foreign organization with valid session from user.json
    const response = await request.get(`/api/ad-fatigue?organizationId=${foreignOrgId}`);

    // Must be 403 Forbidden
    expect(response.status()).toBe(403);
    const json = await response.json();
    expect(json.error).toContain('Forbidden');
  });

  test('7. Valid user cannot save n8n integration for foreign organization', async ({ request }) => {
    const foreignOrgId = '75ef8c3d-6826-417c-afd8-f8d9ae8f7375';

    const response = await request.post('/api/integrations/n8n', {
      headers: {
        'x-organization-id': foreignOrgId,
        'Content-Type': 'application/json'
      },
      data: {
        action: 'save',
        url: 'https://evil-n8n.com'
      }
    });

    expect(response.status()).toBe(403);
  });

  test('8. Missing/zero-UUID organization does not bypass authorization', async ({ playwright }) => {
    // Missing organizationId when unauthenticated
    const unauthRequest = await playwright.request.newContext({ storageState: undefined });
    const response = await unauthRequest.get('/api/ad-fatigue?organizationId=00000000-0000-0000-0000-000000000000');
    expect(response.status()).toBe(401);
  });

  test('9. Valid authenticated session can navigate and reload Ad Fatigue and n8n without redirecting to login', async ({ page }) => {
    // Navigate to Ad Fatigue
    await page.goto('/dashboard/ad-fatigue');
    await expect(page).toHaveURL(/.*\/dashboard\/ad-fatigue/);
    await expect(page.locator('h3', { hasText: 'Ad Fatigue Detection' })).toBeVisible();

    // Reload Ad Fatigue
    await page.reload();
    await expect(page).toHaveURL(/.*\/dashboard\/ad-fatigue/);
    await expect(page.locator('h3', { hasText: 'Ad Fatigue Detection' })).toBeVisible();

    // Navigate to n8n Automation
    await page.goto('/dashboard/integrations/n8n');
    await expect(page).toHaveURL(/.*\/dashboard\/integrations\/n8n/);
    await expect(page.locator('h1', { hasText: 'n8n Integration' })).toBeVisible();

    // Reload n8n Automation
    await page.reload();
    await expect(page).toHaveURL(/.*\/dashboard\/integrations\/n8n/);
    await expect(page.locator('h1', { hasText: 'n8n Integration' })).toBeVisible();
  });
});
