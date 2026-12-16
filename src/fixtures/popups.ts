import type { Page } from '@playwright/test';

/**
 * Marketing pop-ups ("Spin & Win!", newsletter, discount offers) appear at random moments and cover the page,
 * so a click waits behind them until it times out. Every test page gets a handler that closes such a pop-up
 * whenever one gets in the way. Copied as is by QA Forge into every project (same rule for "In this Chrome").
 *
 * Only marketing dialogs are closed: a dialog with promo words, a close button and NO password field
 * (a sign-in window or a dialog the test opened itself is left alone). A test that checks the pop-up itself:
 * tag it @popup and nothing is closed.
 */
export const PROMO_WORDS =
  /\b(spin|wheel|win|winner|prize|newsletter|coupon|discount|promo code|exclusive offer)\b|\d+ ?% ?off\b|خصم|جائزة|اربح|النشرة|كوبون|remise|réduction|gagne[rz]?\b|descuento|cupón|gana[r]?\b|rabatt|gutschein|gewinn|छूट|इनाम/i;
export const CLOSE_WORDS =
  /^\s*(close|close dialog|close popup|close modal|dismiss|no thanks|no, thanks|not now|maybe later|skip|×|✕|✖|x|إغلاق|لا شكرا|fermer|non merci|cerrar|no gracias|schließen|nein danke|बंद करें)\s*$/i;

export async function closeMarketingPopups(page: Page): Promise<void> {
  // Watch the CLOSE BUTTON, not the dialog: some pop-up widgets draw a dialog element with no size of its own
  // (Playwright calls it hidden) while its contents and close button cover the page.
  const close = page
    .getByRole('dialog')
    .filter({ hasText: PROMO_WORDS })
    .filter({ hasNot: page.locator('input[type="password"]') })
    .getByRole('button', { name: CLOSE_WORDS })
    .filter({ visible: true });
  await page.addLocatorHandler(
    close.first(),
    async (button) => {
      await button.click({ timeout: 3000 }).catch(() => undefined);
    },
    { noWaitAfter: true, times: 5 },
  );
}
