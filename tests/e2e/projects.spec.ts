import { test, expect } from '@playwright/test';

test.describe('Projects Flow', () => {
  test('Complete flow: Navigate from dashboard, create project, and verify persistence', async ({ page }) => {
    test.setTimeout(60000);

    // 1. Open /dashboard
    await page.goto('/dashboard');
    await expect(page.locator('h3', { hasText: 'Overview' })).toBeVisible({ timeout: 15000 });

    // 2. Click Create a Project
    await page.getByRole('link', { name: /Create Project/i }).first().click();

    // 3. Confirm the Projects page opens without redirecting to login
    await expect(page).toHaveURL(/.*\/dashboard\/projects/, { timeout: 15000 });
    await expect(page.locator('h3', { hasText: 'Projects' })).toBeVisible({ timeout: 15000 });

    // 4. Create a test project
    const testProjectName = `Test Project ${Date.now()}`;
    await page.getByRole('button', { name: /Create Project/i }).first().click();
    await page.fill('input[placeholder="e.g. Q4 Campaigns"]', testProjectName);
    await page.fill('textarea[placeholder="Project details..."]', 'Automated E2E Test Project Description');
    await page.click('button[type="submit"]:has-text("Create Project")');

    // 5. Confirm it appears in the project list
    await expect(page.getByText(testProjectName)).toBeVisible({ timeout: 15000 });

    // 6. Refresh the page and confirm the session and project persist
    await page.reload();
    await expect(page).toHaveURL(/.*\/dashboard\/projects/);
    await expect(page.getByText(testProjectName)).toBeVisible({ timeout: 15000 });

    // 7. Navigate directly to /dashboard/projects and verify access
    await page.goto('/dashboard/projects');
    await expect(page).toHaveURL(/.*\/dashboard\/projects/);
    await expect(page.getByText(testProjectName)).toBeVisible({ timeout: 25000 });
  });
});
