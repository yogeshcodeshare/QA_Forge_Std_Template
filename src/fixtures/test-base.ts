import { test as base, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { env, hasUser } from '../config/env';
import { HomePage, LoginPage, SearchResultsPage } from '../pages';
import { ApiClient } from '../api/ApiClient';
import { takeLogLines } from '../utils/logger';
import { blockedRequest, PAY_PATH } from './production-guard';
import { closeMarketingPopups } from './popups';

type Pages = {
  homePage: HomePage;
  loginPage: LoginPage;
  searchPage: SearchResultsPage;
  /** GAP-8: the site's API (Playwright request, base address = BASE_URL); on production it only reads. */
  api: ApiClient;
  /** GAP-10: attaches what the page objects logged during the test to the report (automatic). */
  testLog: void;
  /**
   * G8: a value only the site team can give (a test OTP, a test card on staging, a CAPTCHA test key…).
   * Read from .env / GitHub secrets; when it isn't set, the test is skipped with the reason, never failed.
   * Example: `await page.getByLabel('OTP').fill(testValue('TEST_OTP'))`.
   */
  testValue: (name: `TEST_${string}`) => string;
};

type Workers = {
  /** Signs in once per worker (only when an @auth test asks) and returns the saved session file. */
  authState: () => Promise<string | null>;
};

const AUTH_DIR = path.resolve(__dirname, '../../playwright/.auth');
const NO_USER = 'Needs a test account: set TEST_USER_EMAIL and TEST_USER_PASSWORD (GitHub secrets for Actions, .env on your PC).';

/**
 * Import `test` and `expect` from here in every spec, not from '@playwright/test',
 * so page objects are injected and cross-cutting setup lives in one place.
 * Add a fixture here for each new page object you create.
 *
 * Login (G7): tag a test `@auth` and it starts signed in. Each worker signs in once through LoginPage and
 * saves the session to playwright/.auth/ (git-ignored); the test reuses it. Without a test account the
 * @auth tests are skipped with a clear reason, never failed. Other tests stay anonymous (no login at all).
 */
export const test = base.extend<Pages, Workers>({
  /**
   * Production guard (defence in depth): on the live site, a request that would place an order, pay or move money
   * is stopped in the browser and the test fails with the reason, even if the test was not tagged @payment.
   * Reading pages, search, sign-in and cart requests are not touched. See src/fixtures/production-guard.ts.
   */
  context: async ({ context }, use, testInfo) => {
    const stopped: string[] = [];
    if (env.production) {
      const watch = (u: URL): boolean => PAY_PATH.test(u.pathname + u.search) || /graphql|gql|\/api\//i.test(u.pathname);
      await context.route(watch, async (route) => {
        const r = route.request();
        const why = blockedRequest(r.method(), r.url(), r.postData(), env.networkAllow);
        if (!why) return route.fallback();
        stopped.push(why);
        testInfo.annotations.push({ type: 'production-guard', description: why });
        await route.abort('blockedbyclient');
      });
    }
    await use(context);
    // the test fails with the reason (the site itself would only show a vague error)
    if (stopped.length) throw new Error(`Production guard stopped ${stopped[0]}. Run this test on a test environment (BASE_URL), never on the live site.`);
  },
  authState: [
    async ({ browser }, use, workerInfo) => {
      let pending: Promise<string> | null = null;
      const signIn = async (): Promise<string> => {
        // One saved session per site (staging and production cookies never mix) and per worker.
        const origin = new URL(env.baseUrl).origin;
        const site = origin.replace(/^https?:\/\//, '').replace(/[^a-z0-9.-]+/gi, '_');
        const file = path.join(AUTH_DIR, `${site}-user-${workerInfo.parallelIndex}.json`);
        const who = `${file}.user`;
        const owner = `${env.user.email} ${origin}`;
        // Reuse a fresh session of the same account on the same site (less than 20 minutes old) instead of signing in again.
        const fresh = fs.existsSync(file) && fs.existsSync(who) && fs.readFileSync(who, 'utf8') === owner && Date.now() - fs.statSync(file).mtimeMs < 20 * 60_000;
        if (!fresh) {
          fs.mkdirSync(AUTH_DIR, { recursive: true });
          const ctx = await browser.newContext({ baseURL: env.baseUrl, locale: env.locale });
          try {
            await new LoginPage(await ctx.newPage()).login(env.user.email, env.user.password);
            await ctx.storageState({ path: file });
            fs.writeFileSync(who, owner);
          } finally {
            await ctx.close();
          }
        }
        return file;
      };
      await use(async () => (hasUser() ? (pending ??= signIn()) : null));
    },
    { scope: 'worker' },
  ],
  /** Marketing pop-ups (spin-to-win, newsletter) are closed when they cover the page; tag @popup to keep them. */
  page: async ({ page }, use, testInfo) => {
    if (!testInfo.tags.includes('@popup')) {
      await closeMarketingPopups(page);
      page.context().on('page', (p) => void closeMarketingPopups(p).catch(() => undefined));
    }
    await use(page);
  },
  storageState: async ({ storageState, authState }, use, testInfo) => {
    if (!testInfo.tags.includes('@auth')) return use(storageState);
    testInfo.skip(!hasUser(), NO_USER);
    await use((await authState()) ?? undefined);
  },
  // eslint-disable-next-line no-empty-pattern -- Playwright fixtures take their dependencies as the first argument
  testValue: async ({}, use, testInfo) => {
    await use((name) => {
      const v = process.env[name]?.trim();
      testInfo.skip(!v, `Needs the test value ${name} from the site team (GitHub secret, or .env on your PC). Never use a real one.`);
      return v!;
    });
  },
  homePage: async ({ page }, use) => {
    await use(new HomePage(page));
  },
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  searchPage: async ({ page }, use) => {
    await use(new SearchResultsPage(page));
  },
  api: async ({ request }, use) => {
    await use(new ApiClient(request));
  },
  testLog: [
    // eslint-disable-next-line no-empty-pattern -- Playwright fixtures take their dependencies as the first argument
    async ({}, use, testInfo) => {
      // lines logged before this test (beforeAll, worker setup) go to its log too: a failing beforeAll still has one
      const before = takeLogLines().map((l) => `(setup) ${l}`);
      await use();
      const lines = [...before, ...takeLogLines()];
      if (lines.length) await testInfo.attach('log', { body: lines.join('\n'), contentType: 'text/plain' });
    },
    { auto: true },
  ],
});

export { expect };
