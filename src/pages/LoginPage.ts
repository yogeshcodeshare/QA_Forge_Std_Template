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
    // Any language: English, Arabic, French, Spanish, German, Hindi words for user / sign in.
    const USER = /e-?mail|user ?name|user ?id|login|phone|mobile|البريد|الجوال|اسم المستخدم|courriel|identifiant|correo|usuario|benutzer|ईमेल/i;
    const SUBMIT = /^\s*(sign ?in|log ?in|login|continue|submit|next|تسجيل الدخول|دخول|متابعة|التالي|se connecter|connexion|suivant|iniciar sesión|entrar|siguiente|anmelden|weiter|लॉग इन)\s*$/i;
    this.email = form.getByRole('textbox', { name: USER }).or(form.locator('input[type="email"], input[autocomplete="username"]')).first();
    this.password = form.locator('input[type="password"]').first();
    this.submit = form.getByRole('button', { name: SUBMIT }).or(form.locator('button[type="submit"], input[type="submit"]')).first();
    // Two-step sign-in (email first, password on the next screen): the first form has no password field yet.
    this.firstEmail = page.getByRole('textbox', { name: USER }).or(page.locator('input[type="email"], input[autocomplete="username"]')).filter({ visible: true }).first();
    this.next = page.getByRole('button', { name: SUBMIT }).or(page.locator('button[type="submit"]')).filter({ visible: true }).first();
  }

  private readonly firstEmail: Locator;
  private readonly next: Locator;

  async login(email: string, password: string): Promise<void> {
    await this.open();
    this.log.info(`log in as ${email.replace(/(.).*@/, '$1…@')}`);
    const pw = this.page.locator('input[type="password"]').filter({ visible: true });
    // Wait for the form itself (slow pages), then give the password field a moment: only when it still
    // isn't there is it a two-step sign-in (checking at once took slow one-step pages for two-step ones).
    await expect(this.firstEmail.or(pw.first()), 'the sign-in form should show (check LOGIN_PATH)').toBeVisible({ timeout: 20_000 });
    const oneStep = await pw.first().waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false);
    if (!oneStep) {
      // two-step: email → Next → password
      await this.firstEmail.fill(email);
      await this.next.click();
      await expect(pw.first(), 'the password field should appear after the email step').toBeVisible({ timeout: 20_000 });
      if (await this.email.isVisible().catch(() => false)) await this.email.fill(email);
    } else await this.email.fill(email);
    await this.password.fill(password);
    await this.submit.click();
    await this.expectLoggedIn();
  }

  /** Signed in: we left the sign-in page and its password field is gone. Adjust if your site stays on the same URL. */
  async expectLoggedIn(): Promise<void> {
    await expect(this.password, 'still on the sign-in page: check TEST_USER_EMAIL / TEST_USER_PASSWORD, or an OTP / CAPTCHA (see G8)').toBeHidden({ timeout: 20_000 });
  }
}
