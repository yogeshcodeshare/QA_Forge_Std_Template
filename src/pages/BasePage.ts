import { expect, type Locator, type Page } from '@playwright/test';
import { Logger } from '../utils/logger';

/**
 * Parent of every page object.
 * Rules: locators are readonly fields, actions are methods, and assertions stay in tests
 * (except small `expectLoaded()` checks that confirm the page opened).
 * Prefer getByRole / getByText / getByTestId over CSS. Recorded CSS selectors are a last resort.
 */
export abstract class BasePage {
  protected readonly log: Logger;

  protected constructor(
    protected readonly page: Page,
    scope: string,
  ) {
    this.log = new Logger(scope);
  }

  /** Path relative to baseURL, e.g. '/en/'. */
  abstract readonly path: string;

  async open(): Promise<void> {
    this.log.info(`open ${this.path}`);
    await this.page.goto(this.path, { waitUntil: 'domcontentloaded' });
    await this.dismissOverlays();
  }

  /**
   * Closes cookie banners or newsletter popups if they appear. Silent when nothing shows.
   * Real sites change these often, so the list is kept in one place.
   */
  async dismissOverlays(): Promise<void> {
    const candidates: Locator[] = [
      // Privacy-first: prefer "necessary only" when a cookie banner offers it.
      this.page.getByRole('button', { name: /accept necessary|reject all|necessary only/i }),
      this.page.getByRole('button', { name: /^(accept|accept all|agree|got it|ok)$/i }),
      this.page.getByRole('button', { name: /^(close|no thanks|dismiss)$/i }),
    ];
    for (const candidate of candidates) {
      const first = candidate.first();
      if (await first.isVisible().catch(() => false)) {
        this.log.info('dismiss overlay');
        await first.click({ timeout: 3_000 }).catch(() => undefined);
      }
    }
  }

  async expectUrlContains(fragment: string | RegExp): Promise<void> {
    await expect(this.page).toHaveURL(typeof fragment === 'string' ? new RegExp(escapeRegExp(fragment)) : fragment);
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
