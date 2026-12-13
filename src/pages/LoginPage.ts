import { expect, type Locator, type Page } from '@playwright/test';
import { env } from '../config/env';
import { BasePage } from './BasePage';

/**
 * The site's sign-in page, used once per worker by the `@auth` login (src/fixtures/test-base.ts).
 * The defaults fit most sites: in the form with a password field, the email / user name box and the
 * "Sign in" / "Log in" button.
 * If yours differs, change the locators here (once), not in the specs. LOGIN_PATH sets the address.
 * Never put the password in code: it comes from TEST_USER_PASSWORD (.env on your PC, GitHub secret in CI).
 */
export class LoginPage extends BasePage {
  readonly path = env.loginPath;
  readonly email: Locator;
  readonly password: Locator;
  readonly submit: Locator;

  constructor(page: Page) {
    super(page, 'LoginPage');
    // Look only inside the form that has the password field (pages often have a newsletter email box too).
    const form = page.locator('form').filter({ has: page.locator('input[type="password"]') }).first();
    this.email = form.getByRole('textbox', { name: /e-?mail|user ?name|login|phone|mobile/i }).first();
    this.password = form.locator('input[type="password"]').first();
    this.submit = form.getByRole('button', { name: /^(sign in|log ?in|login|continue|submit)$/i }).first();
  }

  async login(email: string, password: string): Promise<void> {
    await this.open();
    this.log.info(`log in as ${email.replace(/(.).*@/, '$1…@')}`);
    await this.email.fill(email);
    await this.password.fill(password);
    await this.submit.click();
    await this.expectLoggedIn();
  }

  /** Signed in: we left the sign-in page and its password field is gone. Adjust if your site stays on the same URL. */
  async expectLoggedIn(): Promise<void> {
    await expect(this.password, 'still on the sign-in page: check TEST_USER_EMAIL / TEST_USER_PASSWORD, or an OTP / CAPTCHA (see G8)').toBeHidden({ timeout: 20_000 });
  }
}
