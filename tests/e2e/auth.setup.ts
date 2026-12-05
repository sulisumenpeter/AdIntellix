import { test as setup, expect } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';

const STORAGE_STATE = path.join(__dirname, '../../.playwright/user.json');

setup('authenticate', async ({ page }) => {
  setup.setTimeout(60000);
  // Ensure the directory exists
  fs.mkdirSync(path.dirname(STORAGE_STATE), { recursive: true });

  // 1. Open the login page
  await page.goto('/login');

  // 2. Log in
  await page.fill('input[name="email"]', process.env.E2E_TEST_EMAIL as string);
  await page.fill('input[name="password"]', process.env.E2E_TEST_PASSWORD as string);
  await page.click('button[type="submit"]');

  // 3. Wait until redirected to dashboard
  await expect(page).toHaveURL(/.*\/dashboard/, { timeout: 30000 });

  // 4. Inject Playwright variables and real org/project UUIDs into localStorage
  const { orgId, projectId } = await page.evaluate(async () => {
    try {
      const res = await fetch('/api/icp/dashboard', { credentials: 'include' });
      if (res.ok) {
        const json = await res.json();
        return { orgId: json.organizationId || null, projectId: json.projectId || null };
      }
    } catch {}
    return { orgId: null, projectId: null };
  });

  await page.evaluate(({ orgId, projectId }) => {
    localStorage.setItem('is_playwright', 'true');
    if (orgId) localStorage.setItem('adintelix_org_id', orgId);
    if (projectId) localStorage.setItem('adintelix_project_id', projectId);
  }, { orgId, projectId });

  // 5. Save storage state
  await page.context().storageState({ path: STORAGE_STATE });

  // 6. Fix clock-drift on saved Supabase session so it doesn't expire during tests
  const state = JSON.parse(fs.readFileSync(STORAGE_STATE, 'utf-8'));
  for (const cookie of state.cookies) {
    if (cookie.name.includes('-auth-token')) {
      if (cookie.value.startsWith('base64-')) {
        const jsonStr = Buffer.from(cookie.value.slice(7), 'base64').toString('utf-8');
        const session = JSON.parse(jsonStr);
        session.expires_at = Math.round(Date.now() / 1000) + 86400;
        cookie.value = 'base64-' + Buffer.from(JSON.stringify(session)).toString('base64');
      }
    }
  }
  fs.writeFileSync(STORAGE_STATE, JSON.stringify(state, null, 2));
});
