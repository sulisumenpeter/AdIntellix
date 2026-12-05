import { test, expect } from '@playwright/test';

test.describe('Landing Page Match End-to-End & Regression Tests', () => {

  test.beforeEach(async ({ page }) => {
    await page.route('**/api/competitor-ads*', async route => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: {
          organizationId: '550e8400-e29b-41d4-a716-446655440000',
          projects: [{ id: '550e8400-e29b-41d4-a716-446655440001', name: 'Test Project' }],
          ads: [
            {
              id: '550e8400-e29b-41d4-a716-446655440002',
              advertiser_name: 'Summer Apparel Co',
              ad_text: 'Save up to 40% on all summer arrivals this weekend only!',
              destination_url: 'https://example.com/summer-sale'
            }
          ]
        }
      });
    });
  });

  test('should show async processing states and render completed results without page reload', async ({ page }) => {
    let pollCount = 0;

    const mockCompletedMatch = {
      id: 'match-e2e-completed-1',
      destination_url: 'https://example.com/summer-sale',
      overall_score: 92,
      hook_alignment: 95,
      offer_alignment: 90,
      cta_alignment: 90,
      messaging_alignment: 93,
      mismatches: ['Return policy not mentioned on landing page'],
      supporting_evidence: 'Both ad and landing page prominently feature 40% off summer apparel.',
      recommendations: ['Link directly to the 30-day return policy section.'],
      crawled_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      advertisements: {
        advertiser_name: 'Summer Apparel Co',
        ad_text: 'Save up to 40% on all summer arrivals this weekend only!'
      }
    };

    await page.route('**/api/landing-page-match*', async route => {
      const method = route.request().method();
      const url = new URL(route.request().url());

      if (method === 'POST') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          json: { success: true, jobId: 'job-async-123', status: 'pending' }
        });
      }

      if (method === 'GET') {
        const jobId = url.searchParams.get('jobId');
        if (jobId === 'job-async-123') {
          pollCount++;
          if (pollCount === 1) {
            // First poll: simulate worker processing state
            return route.fulfill({
              status: 200,
              contentType: 'application/json',
              json: { status: 'processing', jobId: 'job-async-123' }
            });
          }
          // Subsequent poll: simulate completed state with newly created match
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            json: {
              status: 'completed',
              jobId: 'job-async-123',
              data: mockCompletedMatch
            }
          });
        }

        // Default listing
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          json: { data: pollCount > 1 ? [mockCompletedMatch] : [] }
        });
      }

      return route.continue();
    });

    await page.goto('/dashboard/landing-page-match');

    // Wait for the UI form to be fully ready
    await expect(page.getByRole('heading', { name: 'Analyze New Match' })).toBeVisible();

    // Select the advertisement from the populated dropdown
    const select = page.locator('select[name="advertisementId"]');
    await expect(select).toBeVisible();
    await select.selectOption('550e8400-e29b-41d4-a716-446655440002');

    // Verify destination URL automatically populated from the selected ad
    const destInput = page.locator('input[placeholder="https://example.com/landing-page"]');
    await expect(destInput).toHaveValue('https://example.com/summer-sale');

    // Submit analysis
    const analyzeButton = page.getByRole('button', { name: 'Analyze' });
    await expect(analyzeButton).toBeEnabled();
    await analyzeButton.click();

    // Verify processing state is tracked and banner is displayed
    const processingBanner = page.locator('[data-testid="analysis-processing-banner"]');
    await expect(processingBanner).toBeVisible();

    // Verify completed state renders dynamically without a page reload
    await expect(page.locator('[data-testid="analysis-completed-banner"]')).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('heading', { name: 'Summer Apparel Co' })).toBeVisible();
    await expect(page.getByText('92')).toBeVisible();
    await expect(page.getByText('Return policy not mentioned on landing page')).toBeVisible();
    await expect(page.getByText('Both ad and landing page prominently feature 40% off summer apparel.')).toBeVisible();
  });

  test('should display clear error banner and support retry when analysis fails', async ({ page }) => {
    await page.route('**/api/landing-page-match*', async route => {
      const method = route.request().method();
      const url = new URL(route.request().url());

      if (method === 'POST') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          json: { success: true, jobId: 'job-fail-456', status: 'pending' }
        });
      }

      if (method === 'GET') {
        const jobId = url.searchParams.get('jobId');
        if (jobId === 'job-fail-456') {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            json: {
              status: 'failed',
              jobId: 'job-fail-456',
              error: 'Landing page returned HTTP 404 Not Found'
            }
          });
        }
        return route.fulfill({ status: 200, json: { data: [] } });
      }

      return route.continue();
    });

    await page.goto('/dashboard/landing-page-match');

    const select = page.locator('select[name="advertisementId"]');
    await expect(select).toBeVisible();
    await select.selectOption('550e8400-e29b-41d4-a716-446655440002');

    // Customize the destination URL to test error
    const destInput = page.locator('input[placeholder="https://example.com/landing-page"]');
    await destInput.fill('https://example.com/404-broken');

    const analyzeBtn = page.getByRole('button', { name: 'Analyze' });
    await expect(analyzeBtn).toBeEnabled();
    await analyzeBtn.click();

    // Verify error banner appears with working retry button
    const failedBanner = page.locator('[data-testid="analysis-failed-banner"]');
    await expect(failedBanner).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Landing page returned HTTP 404 Not Found')).toBeVisible();

    const retryBtn = page.getByRole('button', { name: 'Retry Analysis' });
    await expect(retryBtn).toBeVisible();
    await retryBtn.click();

    // Form inputs should be restored with the active retry values
    await expect(page.locator('input[placeholder="https://example.com/landing-page"]')).toHaveValue('https://example.com/404-broken');
  });

  test('should prevent duplicate submissions during active processing', async ({ page }) => {
    await page.route('**/api/landing-page-match*', async route => {
      if (route.request().method() === 'POST') {
        await new Promise(r => setTimeout(r, 600));
        return route.fulfill({
          status: 200,
          json: { success: true, jobId: 'job-dup-test', status: 'pending' }
        });
      }
      return route.fulfill({
        status: 200,
        json: { status: 'processing', jobId: 'job-dup-test' }
      });
    });

    await page.goto('/dashboard/landing-page-match');

    const select = page.locator('select[name="advertisementId"]');
    await expect(select).toBeVisible();
    await select.selectOption('550e8400-e29b-41d4-a716-446655440002');

    const analyzeBtn = page.getByRole('button', { name: 'Analyze' });
    await expect(analyzeBtn).toBeEnabled();
    await analyzeBtn.click();

    // Analyze button should immediately become disabled to prevent duplicate submissions
    await expect(page.locator('button:has-text("Submitting..."), button:has-text("Analyzing...")')).toBeDisabled();
  });

  test('should display existing matches properly with score metrics', async ({ page }) => {
    await page.route('**/api/landing-page-match*', async route => {
      await route.fulfill({
        status: 200,
        json: {
          data: [{
            id: 'match-existing-1',
            destination_url: 'https://example.com/shoes',
            overall_score: 87,
            hook_alignment: 90,
            offer_alignment: 85,
            cta_alignment: 95,
            messaging_alignment: 80,
            mismatches: ['Missing clear pricing on hero section'],
            supporting_evidence: 'The headline and offer strongly correspond to the landing page banner.',
            recommendations: ['Add the 20% discount coupon in the checkout bar.'],
            crawled_at: new Date().toISOString(),
            advertisements: {
              advertiser_name: 'Sneaker World',
              ad_text: 'Get 20% off all sneakers this week!'
            }
          }]
        }
      });
    });

    await page.goto('/dashboard/landing-page-match');

    await expect(page.getByText('Sneaker World')).toBeVisible();
    await expect(page.getByText('Get 20% off all sneakers this week!')).toBeVisible();
    await expect(page.getByText('87')).toBeVisible();
    await expect(page.getByText('Hook Alignment')).toBeVisible();
    await expect(page.getByText('Missing clear pricing on hero section')).toBeVisible();
    await expect(page.getByText('Add the 20% discount coupon in the checkout bar.')).toBeVisible();
  });

  test('should display exact rate-limiting service in banner and handle transient polling 429 without failing', async ({ page }) => {
    let pollAttempts = 0;

    await page.route('**/api/landing-page-match*', async route => {
      const method = route.request().method();
      const url = new URL(route.request().url());

      if (method === 'POST') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          json: { success: true, jobId: 'job-rate-limit-test', status: 'pending' }
        });
      }

      if (method === 'GET') {
        const jobId = url.searchParams.get('jobId');
        if (jobId === 'job-rate-limit-test') {
          pollAttempts++;
          // First poll: simulate transient 429 from polling rate limit
          if (pollAttempts === 1) {
            return route.fulfill({
              status: 429,
              contentType: 'application/json',
              headers: { 'Retry-After': '1' },
              json: { error: 'AdIntellix API rate limit exceeded. Status polling is too frequent.' }
            });
          }
          // Second poll: worker returned AI rate limit error
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            json: {
              status: 'failed',
              jobId: 'job-rate-limit-test',
              error: 'Google Gemini API rate limit exceeded (HTTP 429: Quota exceeded). Please retry in 34s.'
            }
          });
        }
        return route.fulfill({ status: 200, json: { data: [] } });
      }

      return route.continue();
    });

    await page.goto('/dashboard/landing-page-match');

    const select = page.locator('select[name="advertisementId"]');
    await expect(select).toBeVisible();
    await select.selectOption('550e8400-e29b-41d4-a716-446655440002');

    const analyzeBtn = page.getByRole('button', { name: 'Analyze' });
    await expect(analyzeBtn).toBeEnabled();
    await analyzeBtn.click();

    // Verify clear banner displays identifying Google Gemini as the rate-limiting service
    const failedBanner = page.locator('[data-testid="analysis-failed-banner"]');
    await expect(failedBanner).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Google Gemini API rate limit exceeded (HTTP 429: Quota exceeded). Please retry in 34s.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Retry Analysis' })).toBeVisible();
  });

});

