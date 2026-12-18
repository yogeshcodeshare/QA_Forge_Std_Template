import { test, expect } from '../../src/fixtures/test-base';
import { visualStep } from '../../src/utils/visualStep';
import { env } from '../../src/config/env';

/*
 * Starter tests that work on any site (they use BASE_URL / qa-forge.project.json).
 * Keep them as the project's first smoke check, and add real tests beside them:
 *   tests/<page>/<page>.spec.ts  +  testcases/<page>/TC-<PAGE>-<NNN>.json
 */
test.describe('Smoke', () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.open();
  });

  test('TC-SMOKE-001 Home page loads over HTTPS', { tag: ['@sanity', '@smoke', '@regression', '@home', '@availability', '@p0'] }, async ({ page, homePage }) => {
    // Arrange: done by the fixtures and beforeEach
    // Act: none (the page as it opens is what is checked)
    // Assert
    await visualStep(page, `Open ${env.projectName} home page`, async () => {
      await homePage.expectLoaded();
    });
    await visualStep(page, 'URL uses HTTPS', async () => {
      expect(new URL(page.url()).protocol).toBe('https:');
    });
  });

  test('TC-SMOKE-002 Home page loads within SLA', { tag: ['@sanity', '@regression', '@home', '@performance', '@p1'] }, async ({ page }) => {
    // Arrange: home page opened by beforeEach
    // Act: read the browser's navigation timing
    const ms = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      return nav ? nav.domContentLoadedEventEnd - nav.startTime : Number.NaN;
    });
    test.info().annotations.push({ type: 'domcontentloaded-ms', description: String(Math.round(ms)) });
    // Assert
    expect(ms, `DOMContentLoaded took ${Math.round(ms)} ms (SLA ${env.loadSlaMs} ms)`).toBeLessThan(env.loadSlaMs);
  });
});
