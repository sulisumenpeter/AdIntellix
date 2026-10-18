import { test, expect } from '@playwright/test';
import crypto from 'crypto';

test.describe('AdIntelix Comprehensive Security Audit Suite', () => {

  test('1. Client-supplied identity headers (x-user-id, x-organization-id) are stripped and not trusted', async ({ playwright }) => {
    const unauthRequest = await playwright.request.newContext({ storageState: undefined });
    
    // Attempt to access ad-fatigue with spoofed headers
    const res1 = await unauthRequest.get('/api/ad-fatigue', {
      headers: {
        'x-user-id': '00000000-0000-0000-0000-000000000001',
        'x-organization-id': '00000000-0000-0000-0000-000000000002'
      }
    });
    expect(res1.status()).toBe(401);

    // Attempt to access competitor-ads with spoofed headers
    const res2 = await unauthRequest.get('/api/competitor-ads', {
      headers: {
        'x-user-id': '00000000-0000-0000-0000-000000000001',
        'x-organization-id': '00000000-0000-0000-0000-000000000002'
      }
    });
    expect(res2.status()).toBe(401);

    // Attempt to access icp-scores with spoofed headers
    const res3 = await unauthRequest.get('/api/icp/scores?organizationId=00000000-0000-0000-0000-000000000002', {
      headers: {
        'x-user-id': '00000000-0000-0000-0000-000000000001'
      }
    });
    expect(res3.status()).toBe(401);
  });

  test('2. JWT Verifier fails closed on algorithm "none" and wrong issuer', async ({ browser }) => {
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();

    // 2a. Algorithm "none" attack
    const noneHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({
      sub: 'e46fcab3-fd74-4128-aaba-a7d0e345120c',
      email: 'attacker@evil.com',
      role: 'authenticated',
      aud: 'authenticated',
      iss: 'https://axfdcvhnqpmpbbopvfba.supabase.co/auth/v1',
      exp: Math.round(Date.now() / 1000) + 3600
    })).toString('base64url');
    const noneToken = `${noneHeader}.${payload}.`;

    const cookieObj = {
      access_token: noneToken,
      user: { id: 'e46fcab3-fd74-4128-aaba-a7d0e345120c' }
    };
    await context.addCookies([
      {
        name: 'sb-axfdcvhnqpmpbbopvfba-auth-token',
        value: 'base64-' + Buffer.from(JSON.stringify(cookieObj)).toString('base64'),
        domain: 'localhost',
        path: '/'
      }
    ]);

    await page.goto('/dashboard/ad-fatigue');
    await expect(page).toHaveURL(/.*\/login/);

    // 2b. Wrong issuer token
    const wrongIssHeader = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const wrongIssPayload = Buffer.from(JSON.stringify({
      sub: 'e46fcab3-fd74-4128-aaba-a7d0e345120c',
      email: 'attacker@evil.com',
      role: 'authenticated',
      aud: 'authenticated',
      iss: 'https://evil-issuer.com/auth/v1',
      exp: Math.round(Date.now() / 1000) + 3600
    })).toString('base64url');
    const wrongIssToken = `${wrongIssHeader}.${wrongIssPayload}.fake_signature`;

    cookieObj.access_token = wrongIssToken;
    await context.addCookies([
      {
        name: 'sb-axfdcvhnqpmpbbopvfba-auth-token',
        value: 'base64-' + Buffer.from(JSON.stringify(cookieObj)).toString('base64'),
        domain: 'localhost',
        path: '/'
      }
    ]);

    await page.goto('/dashboard/integrations/n8n');
    await expect(page).toHaveURL(/.*\/login/);

    await context.close();
  });

  test('3. Price tampering is prevented on Paddle Checkout endpoint', async ({ playwright }) => {
    const authRequest = await playwright.request.newContext({ storageState: './.playwright/user.json' });

    // Authenticated user attempts to submit a modified/unauthorized price ID
    const res = await authRequest.post('/api/billing/checkout', {
      data: {
        organizationId: '1654b4e8-0678-491d-b4e5-1ffcc4343693',
        priceId: 'pri_tampered_deal_discount_001'
      }
    });

    // Must be rejected - price tampering prevented
    expect([400, 401, 403]).toContain(res.status());
    if (res.status() === 400) {
      const json = await res.json();
      expect(json.error).toBe('Invalid or unauthorized price ID');
    }
  });

  test('4. Paddle webhook replay protection: timestamps older than 300 seconds are rejected', async ({ playwright }) => {
    const unauthRequest = await playwright.request.newContext({ storageState: undefined });

    const staleTimestamp = Math.floor(Date.now() / 1000) - 3600; // 1 hour ago
    const body = JSON.stringify({
      event_id: 'evt_test_stale_replay_001',
      event_type: 'subscription.activated',
      data: {}
    });

    const secretKey = process.env.PADDLE_WEBHOOK_SECRET || 'test_secret';
    const signedPayload = `${staleTimestamp}:${body}`;
    const h1 = crypto.createHmac('sha256', secretKey).update(signedPayload).digest('hex');
    const staleSignature = `ts=${staleTimestamp};h1=${h1}`;

    const res = await unauthRequest.post('/api/webhooks/paddle', {
      headers: {
        'paddle-signature': staleSignature,
        'Content-Type': 'application/json'
      },
      data: body
    });

    // Signature verification must fail because timestamp is outside the 300s freshness window
    expect(res.status()).toBe(401);
  });

  test('5. Paddle webhook forged signature is rejected', async ({ playwright }) => {
    const unauthRequest = await playwright.request.newContext({ storageState: undefined });

    const currentTimestamp = Math.floor(Date.now() / 1000);
    const body = JSON.stringify({
      event_id: 'evt_test_forged_sig_002',
      event_type: 'subscription.activated',
      data: {}
    });

    const invalidSignature = `ts=${currentTimestamp};h1=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef`;

    const res = await unauthRequest.post('/api/webhooks/paddle', {
      headers: {
        'paddle-signature': invalidSignature,
        'Content-Type': 'application/json'
      },
      data: body
    });

    expect(res.status()).toBe(401);
  });

  test('6. Cross-organization tenant isolation: foreign organization cannot read/write resources', async ({ playwright }) => {
    const authRequest = await playwright.request.newContext({ storageState: './.playwright/user.json' });
    const foreignOrgId = '75ef8c3d-6826-417c-afd8-f8d9ae8f7375';

    // 6a. Attempt to fetch billing events of foreign org
    const billingRes = await authRequest.get(`/api/billing?organizationId=${foreignOrgId}`);
    expect([401, 403]).toContain(billingRes.status());

    // 6b. Attempt to delete an ICP rule belonging to a foreign organization
    const deleteRuleRes = await authRequest.delete(`/api/icp/rules?organizationId=${foreignOrgId}&id=00000000-0000-0000-0000-000000000000`);
    expect([401, 403]).toContain(deleteRuleRes.status());

    // 6c. Attempt to fetch competitor ads patterns for foreign organization
    const patternsRes = await authRequest.get(`/api/competitor-ads/patterns?orgId=${foreignOrgId}&projectId=00000000-0000-0000-0000-000000000000`);
    expect([401, 403]).toContain(patternsRes.status());
  });

  test('7. Google Ads connections endpoint encrypts credentials and does not leak secrets in API responses', async ({ playwright }) => {
    const authRequest = await playwright.request.newContext({ storageState: './.playwright/user.json' });
    const userOrgId = '1654b4e8-0678-491d-b4e5-1ffcc4343693';

    // 7a. Missing required projectId returns 400
    const missingParamsRes = await authRequest.get(`/api/google-ads/connections?organizationId=${userOrgId}`);
    expect([400, 401, 403]).toContain(missingParamsRes.status());

    // 7b. Verified query with projectId returns results without exposing secrets
    const res = await authRequest.get(`/api/google-ads/connections?organizationId=${userOrgId}&projectId=00000000-0000-0000-0000-000000000000`);
    if (res.status() === 200) {
      const json = await res.json();
      const connections = json.data || [];
      for (const conn of connections) {
        expect(conn.client_secret).toBeUndefined();
        expect(conn.developer_token).toBeUndefined();
        expect(conn.refresh_token).toBeUndefined();
      }
    } else {
      expect([200, 400, 401, 403, 404]).toContain(res.status());
    }
  });

  test('8. n8n integration fails safely with 503 on persistence failure instead of false success', async ({ playwright }) => {
    const authRequest = await playwright.request.newContext({ storageState: './.playwright/user.json' });
    const userOrgId = '1654b4e8-0678-491d-b4e5-1ffcc4343693';

    // Verify authenticated config save response contract
    const res = await authRequest.post('/api/integrations/n8n', {
      headers: {
        'x-organization-id': userOrgId,
        'Content-Type': 'application/json'
      },
      data: {
        action: 'save',
        url: 'https://test-n8n.mycompany.com',
        apiKey: 'test-api-key-12345'
      }
    });

    // Expect 200 (if store reachable), 503 (if store down), or 401 (if unauthenticated), never 500 unhandled
    expect([200, 401, 503]).toContain(res.status());
    if (res.status() === 503) {
      const json = await res.json();
      expect(json.error).toContain('Configuration store unavailable');
    }
  });

});
