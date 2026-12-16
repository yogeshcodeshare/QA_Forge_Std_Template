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
    // Only buttons INSIDE a cookie / consent banner: a plain "OK" or "Agree" elsewhere could accept terms on a
    // checkout page. Privacy-first: "necessary only" / "reject" before "accept". (Marketing pop-ups are closed
    // by src/fixtures/popups.ts whenever they cover the page.)
    const banner = this.page.locator(CONSENT_BOX);
    const candidates: Locator[] = [
      banner.getByRole('button', { name: /^(accept )?(only )?(strictly )?necessary( cookies)?( only)?$|^reject( all)?$|^decline( all)?$|^only essential|^(alle )?ablehnen$|^nur notwendige|^tout refuser$|^rechazar( todo)?$|^رفض/i }),
      banner.getByRole('button', { name: /^(accept|accept all|accept cookies|allow all|agree|i agree|got it|ok|okay|alle akzeptieren|tout accepter|aceptar( todo)?|موافق|قبول|قبول الكل)$/i }),
    ];
    for (const candidate of candidates) {
      const first = candidate.filter({ visible: true }).first();
      if (await first.isVisible().catch(() => false)) {
        this.log.info('dismiss cookie banner');
        await first.click({ timeout: 3_000 }).catch(() => undefined);
        return;
      }
    }
  }

  async expectUrlContains(fragment: string | RegExp): Promise<void> {
    await expect(this.page).toHaveURL(typeof fragment === 'string' ? new RegExp(escapeRegExp(fragment)) : fragment);
  }
}

const CONSENT_BOX =
  '[id*="cookie" i],[class*="cookie" i],[id*="consent" i],[class*="consent" i],[id*="gdpr" i],[class*="gdpr" i],[id*="onetrust" i],[class*="onetrust" i],[id*="didomi" i],[class*="cmp" i],[id*="usercentrics" i],[aria-label*="cookie" i],[aria-label*="consent" i],[aria-describedby*="cookie" i]';

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
