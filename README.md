# QA Forge: Standard Playwright Template

The **standard template** for every QA Forge project.

When a QA creates a project in the QA Forge Chrome extension, this repo is copied into a new **project repo** (e.g. `acme-shop-tests`). All of that project's test cases and Playwright tests then live in the project repo. This repo only holds the standard.

**→ How to create a project from it and add test cases: [TEMPLATE_USAGE.md](TEMPLATE_USAGE.md)**

**Stack:** Playwright · TypeScript · Page Object Model · tag-based suites · per-step screenshots · Playwright test agents (planner / generator / healer) · free AI failure notes (Groq / OpenRouter). **Cost: ₹0.**

---

## Quick start (in a project repo)

```bash
npm ci
npx playwright install chromium
# set name / baseUrl / homePath in qa-forge.project.json (or BASE_URL in .env)
npm test
```

| Command | What it does |
|---|---|
| `npm test` | All tests in `tests/` |
| `npm run test:sanity` / `test:smoke` / `test:regression` | Tag suites |
| `npm run suite -- <name>` | Any suite from `suites.json` |
| `npm run suites:list` | List suites |
| `npm run test:headed` / `test:ui` | Watch the browser / interactive UI mode |
| `npm run report` | HTML report (step screenshots; video and trace on failure) |
| `npm run report:allure` | Allure report of the last run: one HTML file, `allure-report/index.html` (Node 22.18+, no Java) |
| `npm run report:allure:pdf` | The Allure HTML plus a PDF of the same results, `allure-report/<Project>-Test-Report.pdf` |
| `npm run summary` / `summary:ai` | Pass/Fail table in `results/summary.json` + `.md` (`:ai` adds a likely-cause note per failure) |
| `npm run verify` | Typecheck + lint + test-case ↔ spec link check |
| `npm run example:shop` | Run the sample shop reference example |

## Structure

```
├── qa-forge.project.json      project settings (filled by the extension)
├── src/
│   ├── config/env.ts          settings: .env / CI  →  qa-forge.project.json  →  defaults
│   ├── pages/                 BasePage + generic HomePage (projects add their own)
│   ├── fixtures/test-base.ts  `test` with page objects injected
│   ├── utils/visualStep.ts    step + screenshot (Scribe-style evidence)
│   ├── utils/logger.ts
│   └── ai/llm.ts              free LLM gateway (Groq → OpenRouter fallback)
├── tests/
│   ├── smoke/smoke.spec.ts    2 generic starter tests (work on any site)
│   └── seed.spec.ts           seed for the Playwright agents
├── testcases/
│   ├── testcase.schema.json   the test-case standard
│   └── home/TC-SMOKE-00x.json
├── suites.json                named suites → --grep expressions
├── test-data/data.json
├── specs/                     plans written by the Playwright planner agent
├── scripts/                   run-suite · validate-testcases · summarize-results
├── examples/sample-shop/         full reference project (9 automated + 1 manual case)
├── .claude/agents/            Playwright planner / generator / healer
├── .mcp.json                  Playwright test MCP server for the agents
├── CLAUDE.md                  rules for AI agents writing tests
├── TEMPLATE_USAGE.md          how to create a project and add test cases
└── .github/workflows/playwright.yml
```

## The test-case standard

Ids: `TC-<PAGE>-<FEATURE>-<NNN>`, e.g. `TC-HOME-SEARCH-003` (letters and digits, numbered per page + feature; `GEN` when there is no feature). Older ids like `TC-HOME-007` stay valid; QA Forge's Library can rename them once and keeps the old id as `legacyId`.

```jsonc
// testcases/cart/TC-CART-ADDTOCART-001.json
{ "id": "TC-CART-ADDTOCART-001", "title": "Add item to cart", "page": "cart", "feature": "add-to-cart",
  "priority": "p0", "suites": ["sanity","regression"], "automation": "automated",
  "spec": "tests/cart/cart.spec.ts", "steps": ["…"], "expected": "…" }
```

```ts
// tests/cart/cart.spec.ts
test('TC-CART-ADDTOCART-001 Add item to cart',
  { tag: ['@sanity', '@regression', '@cart', '@add-to-cart', '@p0'] }, async ({ page, cartPage }) => {
  await visualStep(page, 'Add first product', async () => { /* … */ });
});
```

`npm run verify` (also in CI) fails if a case and its test drift apart: missing spec, missing id, or wrong tags.

## Suites
`suites.json` maps a name to a `--grep` expression:
- page-wise: `@home`
- feature-wise: `@performance`
- any mix: `@cart|@checkout`

The extension edits this file when a QA saves a suite.

## Environments (staging, production, …)
Add them in the extension (**Settings → Environments**) or in `qa-forge.project.json`:
```json
"environments": [
  { "name": "production", "baseUrl": "https://shop.example.com", "production": true, "suites": ["sanity", "smoke"] },
  { "name": "staging", "baseUrl": "https://staging.shop.example.com", "production": false }
]
```
- The run screen lets you pick one; the run goes to that address (`BASE_URL`).
- `production: true` keeps the safety rules: `@payment` never runs, `@destructive` only when you tick it. The project's main website is always treated as production.
- `suites` (optional): the only suites allowed there.

## Browsers (desktop, mobile, Safari)
A suite can name its browsers in `suites.json` (`"browsers": ["mobile-chrome", "mobile-safari"]`, see `mobile-sanity`); the extension's run screen lets you pick them per run.
Names: `chromium` (Desktop Chrome), `mobile-chrome` (Pixel 7), `webkit` (Desktop Safari), `mobile-safari` (iPhone 14), `firefox`.
Without a choice: Desktop Chrome, plus Mobile Chrome for tests tagged `@mobile`. On your PC: `QA_BROWSERS=webkit,mobile-safari npx playwright test` (install once: `npx playwright install webkit`).

## Login for tests (`@auth`)

Tag a test `@auth` and it starts signed in; other tests stay anonymous. Each worker signs in **once** through `src/pages/LoginPage.ts` and saves the session in `playwright/.auth/` (git-ignored, reused for 20 minutes), so tests don't repeat the login.

- **Account:** a test customer, never a real person's. `TEST_USER_EMAIL` / `TEST_USER_PASSWORD` as **GitHub Actions secrets** (Settings → Secrets and variables → Actions) and in `.env` on your PC. Never in code or in QA Forge.
- **Sign-in page:** `loginPath` in `qa-forge.project.json` (or `LOGIN_PATH`), default `/login`. `LoginPage` looks inside the form that has a password field; if your site differs, change its locators once there.
- **No account set:** `@auth` tests are **skipped** with the reason, never failed. A wrong password fails with "still on the sign-in page".
- **OTP / CAPTCHA at login:** needs a test bypass from the site team (see the QA Forge plan, G8). Don't automate a real OTP.
- Tests that change the same cart or wishlist in parallel need one account per worker.

## OTP, CAPTCHA and payment (test values)

Some steps need a value only the site team can give. Ask them for **test** values, ideally on staging:

| Step | What to ask for | Where it goes |
|---|---|---|
| OTP (SMS / email code) | A fixed test OTP for the test account, or OTP switched off on staging | `TEST_OTP` |
| CAPTCHA | CAPTCHA off on staging, or the provider's test keys there (e.g. reCAPTCHA test site key) | the site's config: nothing in the tests |
| Payment | The payment provider's test mode + a test card on staging | `TEST_CARD_NUMBER`, `TEST_CARD_EXPIRY`, `TEST_CARD_CVC` |

Put the values in GitHub (Settings → Secrets and variables → Actions) and in `.env` on your PC. In a test, read one with the `testValue` fixture: `await otpBox.fill(testValue('TEST_OTP'))`. While it isn't set, that test is **skipped** with the reason, never failed. Tests tagged `@payment` never run on production, whatever values are set. Never automate a real OTP, a real card, or a way around a live CAPTCHA.

## Nightly run and run after each deployment

**Nightly:** `playwright.yml` runs the `sanity` suite at 09:00 IST, Mon–Fri (the `schedule` cron lines; times are UTC). Change the days, time or suite in QA Forge (Settings → Schedule), or edit the cron and `"schedule": { "suite": "regression" }` in `qa-forge.project.json`.

**After each deployment** (the suite: `"deploy": { "suite": "smoke" }`, default `sanity`). Two ways, both free:

1. **The site team's deploy pipeline tells this repo** (best: runs right after the deploy). It needs a GitHub token with *Contents: read and write* on this repo only (a fine-grained token, kept as a secret in their pipeline):
   ```bash
   curl -X POST -H "Authorization: Bearer $QA_TESTS_TOKEN" -H "Accept: application/vnd.github+json" \
     https://api.github.com/repos/your-username/your-project-tests/dispatches \
     -d '{"event_type":"deployed","client_payload":{"suite":"smoke","base_url":"https://staging.example.com"}}'
   ```
   In a GitHub Actions pipeline: `gh api repos/your-username/your-project-tests/dispatches -f event_type=deployed` with `GH_TOKEN: ${{ secrets.QA_TESTS_TOKEN }}`. `suite` and `base_url` are optional.
2. **Watch the site** (when you can't change their pipeline): `.github/workflows/deploy-watch.yml` checks the site's script and style files on a schedule (hourly by default once turned on) and starts the tests when they change, i.e. after a new deployment. Turn it on in QA Forge (Settings → Schedule). If the site has a version page (e.g. `/version.json`), set the repo variable `DEPLOY_VERSION_URL` to it. Try it: `npx tsx scripts/qa-forge/deploy-fingerprint.ts`.

Unattended runs (nightly, after a deployment, pull requests) leave out `@payment` and `@destructive` tests; see Alerts below for the summary they post.

## Alerts (Slack, Teams, Discord, Telegram, e-mail)

After every GitHub run, `scripts/qa-forge/notify.ts` posts a short summary (totals, each failure in plain words, a link to the run) to the channels you set up. All are free; add only the secrets you use (Settings → Secrets and variables → Actions):

| Channel | Secrets |
|---|---|
| Slack | `SLACK_WEBHOOK_URL` (an Incoming Webhook) |
| Microsoft Teams | `TEAMS_WEBHOOK_URL` (Workflows → "Post to a channel when a webhook request is received") |
| Discord | `DISCORD_WEBHOOK_URL` |
| Telegram | `TELEGRAM_BOT_TOKEN` (from @BotFather) + `TELEGRAM_CHAT_ID` |
| E-mail | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` (e.g. a Gmail app password), `ALERT_EMAIL_TO` |

**When:** `"alerts": { "on": "failures" }` in `qa-forge.project.json` (default: only when something failed or no tests ran), `"always"`, or `"never"`; the repo variable `ALERT_ON` overrides it. Alerts never fail a run. Try it on your PC: `npx tsx scripts/qa-forge/notify.ts` after a run, with the same names in `.env`.

**Unattended runs are guarded:** runs not started from QA Forge (nightly, pull request, the Run workflow button) leave out `@payment` and `@destructive` tests. For a staging site, set the repo variable `UNATTENDED_GREP_INVERT` (e.g. `@payment`).

## QA Forge from the command line and from AI tools

The same project tools work without the extension, for scripts, other CI systems and AI assistants. Production safety rules apply everywhere: `@payment` tests never run on production, and `@destructive` ones run only with `--allow-destructive`.

```bash
npm run qa -- info                                   # project, environments, suites
npm run qa -- cases --suite sanity                   # find test cases (--page, --feature, --text, --manual)
npm run qa -- plan --suite regression --env staging  # what would run, without running
npm run qa -- run --ids TC-HOME-BANNER-001,TC-SEARCH-GEN-001     # run on this PC (exit code 1 if anything failed)
npm run qa -- gh --suite sanity --wait               # run on GitHub Actions (needs `gh auth login` once)
npm run qa -- gh-results <run id>
npm run qa -- results                                # last run on this PC, with plain failure reasons
```

**MCP server.** `.mcp.json` registers `qa-forge` for Claude Code. In other MCP clients (Codex, Cursor, VS Code), add a stdio server that runs `npx tsx scripts/qa-forge/mcp.ts` in this folder. Tools: `project_info`, `list_test_cases`, `get_test_case`, `plan_run`, `run_tests`, `run_on_github`, `github_results`, `last_results`. Example: *"Run the sanity suite on staging and tell me what failed."*

## GitHub Actions
- **Actions → Playwright tests → Run workflow**: pick a suite (or a raw grep) and an optional `BASE_URL` (e.g. staging). The extension calls the same trigger.
- Also runs on pull requests and every weekday at 09:00 IST (sanity).
- Job summary = Pass/Fail table. Artifact `qa-forge-results` = `results/` + HTML report.
- Optional secrets: `TEST_USER_EMAIL`, `TEST_USER_PASSWORD`, `GROQ_API_KEY`. Optional variable: `BASE_URL`.

## Playwright test agents
In Claude Code, from the project folder:
1. "Use **playwright-test-planner** to plan tests for the cart page." It writes a plan to `specs/`.
2. "Use **playwright-test-generator** to implement `specs/cart-plan.md`." It writes the tests.
3. "Use **playwright-test-healer** to fix failing tests."

They follow [CLAUDE.md](CLAUDE.md): fixtures import, TC id, tags, test-case JSON, visualStep.

> `.mcp.json` launches the agent server through `cmd /c` (Windows). On macOS/Linux, change it to `"command": "npx", "args": ["playwright", "run-test-mcp-server"]`.

## Rules
- role/text locators in page objects
- no `waitForTimeout`
- no secrets in git
- never place a real order on production
