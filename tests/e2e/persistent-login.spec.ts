import { test, expect } from '@playwright/test';

test.describe('Persistent Login & Dashboard Interaction Suite', () => {

  test('1. Navigating through every dashboard section keeps the user authenticated without redirects', async ({ page }) => {
    test.setTimeout(60000);
    // 1. Dashboard Overview
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/.*\/dashboard$/);
    await expect(page.locator('h3', { hasText: 'Overview' })).toBeVisible();

    // 2. Competitor Ads
    await page.goto('/dashboard/competitor-ads');
    await expect(page).toHaveURL(/.*\/dashboard\/competitor-ads/);
    await expect(page.locator('h3', { hasText: 'Competitor Ad Intelligence' })).toBeVisible();
    // Verify no expired session banner
    await expect(page.locator('text=Your session has expired')).not.toBeVisible();

    // 3. Ad Patterns
    await page.goto('/dashboard/patterns');
    await expect(page).toHaveURL(/.*\/dashboard\/patterns/);
    await expect(page.locator('h3', { hasText: 'Ad Pattern Intelligence' })).toBeVisible();

    // 4. Creative Briefs
    await page.goto('/dashboard/creative-briefs');
    await expect(page).toHaveURL(/.*\/dashboard\/creative-briefs/);
    await expect(page.locator('h3', { hasText: 'Creative Brief Scorer' })).toBeVisible();

    // 5. Ad Fatigue
    await page.goto('/dashboard/ad-fatigue');
    await expect(page).toHaveURL(/.*\/dashboard\/ad-fatigue/);
    await expect(page.locator('h3', { hasText: 'Ad Fatigue Detection' })).toBeVisible();

    // 6. Landing Page Match
    await page.goto('/dashboard/landing-page-match');
    await expect(page).toHaveURL(/.*\/dashboard\/landing-page-match/);
    await expect(page.locator('h3', { hasText: 'Ad-to-Landing-Page Match' })).toBeVisible();

    // 7. Projects
    await page.goto('/dashboard/projects');
    await expect(page).toHaveURL(/.*\/dashboard\/projects/);
    await expect(page.locator('h3', { hasText: 'Projects' })).toBeVisible();

    // 8. Organizations
    await page.goto('/dashboard/organizations');
    await expect(page).toHaveURL(/.*\/dashboard\/organizations/);
    await expect(page.locator('h3', { hasText: 'Organization Settings' })).toBeVisible();

    // 9. Billing
    await page.goto('/dashboard/billing');
    await expect(page).toHaveURL(/.*\/dashboard\/billing/);
    await expect(page.locator('h1', { hasText: 'Billing & Subscriptions' })).toBeVisible();

    // 10. n8n Integration
    await page.goto('/dashboard/integrations/n8n');
    await expect(page).toHaveURL(/.*\/dashboard\/integrations\/n8n/);
    await expect(page.locator('h1', { hasText: 'n8n Integration' })).toBeVisible();

    // 11. Google Ads Integration
    await page.goto('/dashboard/integrations/google-ads');
    await expect(page).toHaveURL(/.*\/dashboard\/integrations\/google-ads/);
    await expect(page.locator('h1', { hasText: 'Google Ads Integration' })).toBeVisible({ timeout: 15000 });
  });

  test('2. Interacting with buttons, modals, and refresh actions never drops session', async ({ page }) => {
    // Go to Competitor Ads
    await page.goto('/dashboard/competitor-ads');
    await expect(page).toHaveURL(/.*\/dashboard\/competitor-ads/);

    // Click Refresh Ads button
    const refreshBtn = page.locator('button', { hasText: 'Refresh Ads' });
    await expect(refreshBtn).toBeVisible();
    await refreshBtn.click();
    await page.waitForTimeout(500);

    // Verify still on page, not redirected to login
    await expect(page).toHaveURL(/.*\/dashboard\/competitor-ads/);
    await expect(page.locator('text=Your session has expired')).not.toBeVisible();

    // Go to Projects page and test modal interaction
    await page.goto('/dashboard/projects');
    await expect(page).toHaveURL(/.*\/dashboard\/projects/);

    const createBtn = page.locator('button', { hasText: 'Create Project' }).first();
    await expect(createBtn).toBeVisible();
    await createBtn.click();

    // Verify modal is visible
    const modal = page.locator('h3', { hasText: 'Create New Project' });
    await expect(modal).toBeVisible();

    // Close modal
    const cancelBtn = page.locator('button', { hasText: 'Cancel' });
    await expect(cancelBtn).toBeVisible();
    await cancelBtn.click();
    await expect(modal).not.toBeVisible();

    // Still logged in
    await expect(page).toHaveURL(/.*\/dashboard\/projects/);
  });

  test('3. Rapid navigation and concurrent subrequests never trigger rate-limit or login bounce', async ({ page }) => {
    // Simulate rapid user clicks across tabs
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/.*\/dashboard$/);

    await page.click('aside a[href="/dashboard/ad-fatigue"]');
    await page.waitForTimeout(200);

    await page.click('aside a[href="/dashboard/competitor-ads"]');
    await page.waitForTimeout(200);

    await page.click('aside a[href="/dashboard/creative-briefs"]');
    await page.waitForTimeout(200);

    await page.click('aside a[href="/dashboard/integrations/n8n"]');
    await expect(page).toHaveURL(/.*\/dashboard\/integrations\/n8n/);
    await expect(page.locator('h1', { hasText: 'n8n Integration' })).toBeVisible();

    // Reload the page
    await page.reload();
    await expect(page).toHaveURL(/.*\/dashboard\/integrations\/n8n/);
    await expect(page.locator('h1', { hasText: 'n8n Integration' })).toBeVisible();
  });

  test('4. Full user flow: Login from /login, browse dashboard, and log out', async ({ browser }) => {
    // Isolated context with no pre-existing session
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();

    // 1. Unauthenticated access redirects to /login
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/.*\/login/);

    // 2. Perform interactive login
    await page.fill('input[name="email"]', process.env.E2E_TEST_EMAIL || 'demo@adintelix.com');
    await page.fill('input[name="password"]', process.env.E2E_TEST_PASSWORD || 'Password123!');
    await page.click('button[type="submit"]');

    // 3. Arrive at dashboard
    await expect(page).toHaveURL(/.*\/dashboard/, { timeout: 15000 });
    await expect(page.locator('h3', { hasText: 'Overview' })).toBeVisible();

    // 4. Navigate to Ad Fatigue
    await page.click('aside a[href="/dashboard/ad-fatigue"]');
    await expect(page).toHaveURL(/.*\/dashboard\/ad-fatigue/);
    await expect(page.locator('h3', { hasText: 'Ad Fatigue Detection' })).toBeVisible();

    // 5. Navigate to Competitor Ads
    await page.click('aside a[href="/dashboard/competitor-ads"]');
    await expect(page).toHaveURL(/.*\/dashboard\/competitor-ads/);
    await expect(page.locator('h3', { hasText: 'Competitor Ad Intelligence' })).toBeVisible();
    await expect(page.locator('text=Your session has expired')).not.toBeVisible();

    // 6. Log out
    const logoutBtn = page.locator('button', { hasText: 'Log out' });
    await expect(logoutBtn).toBeVisible();
    await logoutBtn.click();

    // 7. Verify redirected to login
    await expect(page).toHaveURL(/.*\/login/, { timeout: 15000 });

    // 8. Attempting to navigate back to dashboard redirects to login
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/.*\/login/);

    // 9. Re-authenticate to ensure shared storage state remains active for subsequent tests
    await page.fill('input[name="email"]', process.env.E2E_TEST_EMAIL || 'demo@adintelix.com');
    await page.fill('input[name="password"]', process.env.E2E_TEST_PASSWORD || 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/.*\/dashboard/, { timeout: 15000 });
    await context.storageState({ path: './.playwright/user.json' });

    await context.close();
  });
});
