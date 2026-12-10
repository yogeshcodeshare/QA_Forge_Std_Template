import { test, type Page } from '@playwright/test';
import { env } from '../config/env';

/**
 * Runs `body` as a named Playwright step and attaches a screenshot when it ends.
 * This gives Scribe-style evidence: every step in the HTML report has a picture,
 * and the QA Forge extension can show the same images in its results view.
 *
 * The screenshot is taken in `finally`, so a failing step still shows the screen at failure.
 */
export async function visualStep<T>(page: Page, title: string, body: () => Promise<T>): Promise<T> {
  return test.step(title, async () => {
    try {
      return await body();
    } finally {
      if (env.stepScreenshots && !page.isClosed()) {
        // JPEG: 5-10x smaller than PNG, so reports and the QA Forge panel can carry every step's picture.
        const shot = await page.screenshot({ fullPage: false, type: 'jpeg', quality: 70 }).catch(() => undefined);
        if (shot) {
          await test.info().attach(`step: ${title}`, { body: shot, contentType: 'image/jpeg' });
        }
      }
    }
  });
}
