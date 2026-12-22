# My Project Web Automation Document

> Built from the repository on 2026-12-22 (commit 5850821). Do not edit: run `npm run doc:automation`. Rules: docs/automation/RULES.md.

## Contents

1. Project notes
2. Introduction
3. Tools and technologies
4. Framework design
5. Architecture and data flow
6. Folder structure
7. Layers
8. Playwright built-in features used
9. Test execution settings
10. Environments and suites
11. Test cases
12. Test data
13. CI/CD, commands and reports
14. AI agents
15. Project kit
16. Framework rules
17. How-to guides

## 1. Project notes

- **Purpose:** automated regression and sanity checks of the website, run before and after each deployment.
- **In scope:** the pages and features listed in `qa-forge.project.json`.
- **Out of scope:** real orders and payments on production (blocked by the production guard).
- **Owner / contact:** add the QA owner here.

## 2. Introduction

This document describes the automated testing of **My Project**. It is built from the project repository on every change, so it always matches the code.

| Item | Value |
| --- | --- |
| Website | https://example.com/ |
| Pages covered | – |
| Features covered | – |
| Test cases | 2 (2 automated, 0 manual or planned) |
| Playwright test files | 2 |
| Language | en-US |
| Page load target | 5000 ms |

## 3. Tools and technologies

| Tool | Version | Used for |
| --- | --- | --- |
| Node.js | >=22.18 | Runs Playwright and the scripts. |
| @eslint/js | 9.39.0 | ESLint recommended JavaScript rules. |
| @playwright/test | 1.57.0 | Test framework and runner: browsers, auto-waiting, assertions, fixtures, reports, trace and video. |
| @types/node | 22.10.0 | Node.js types for TypeScript. |
| @types/nodemailer | 8.0.2 | Types for nodemailer. |
| ajv | 8.17.1 | Checks every test case JSON against testcases/testcase.schema.json. |
| allure | 3.34.1 | – |
| allure-playwright | 3.16.0 | – |
| dotenv | 16.4.7 | Reads settings from .env (never committed). |
| eslint | 9.39.0 | Code checks (lint). |
| eslint-plugin-playwright | 2.2.0 | Playwright rules for ESLint (missing await, fixed waits, focused tests …). |
| nodemailer | 10.6.6 | Sends result e-mails. |
| tsx | 4.19.2 | Runs the TypeScript scripts (suites, summaries, this document) without a build step. |
| typescript | 5.7.2 | Language of the tests and framework, in strict mode. |
| typescript-eslint | 8.18.0 | TypeScript rules for ESLint. |
| GitHub Actions | – | Runs the suites in the cloud (see CI/CD). |
| QA Forge (Chrome extension) | – | Records flows, writes test cases and tests, runs suites, reports and heals. |

## 4. Framework design

- **Automation approach:** hybrid framework. Data-driven (test data and settings outside the tests), keyword-style rules library for generated tests, Page Object Model for page-specific code.
- **Design patterns:** Page Object Model (one class per page), fixtures (dependency injection of pages and setup, instead of a BaseTest class), AAA (Arrange, Act, Assert) inside every test.
- **Principle:** single responsibility: tests describe behaviour, pages know the page, fixtures prepare and clean up, the rules library holds reusable checks.
- **Browser handling:** Playwright starts and configures the browsers (no driver factory needed). Each parallel worker gets its own browser (no ThreadLocal needed).

## 5. Architecture and data flow

```
[ qa-forge.project.json · .env · playwright.config.ts ]
      Configuration: website, environment, browsers, timeouts
        ↓
[ src/fixtures/test-base.ts ]
      Fixtures: page objects, sign-in, pop-ups, production guard
        ↓
[ src/pages · src/rules · src/utils ]
      Page objects, rules library, utilities
        ↓
[ tests/<page>/*.spec.ts  ←  testcases/ · test-data/ ]
      Tests (AAA), linked to test cases and data
        ↓
[ Playwright runner  (suites.json · tags) ]
      On this PC, in GitHub Actions or in Chrome (QA Forge)
        ↓
[ Reports: HTML · JSON · screenshots · video · trace ]
      Read by QA Forge: results, alerts, bug drafts, healing
```

A test imports `test` from the fixtures, gets its page objects, runs its steps through them and checks the result. Settings come from the configuration; data from test-data. The runner picks tests by tag or suite and writes the reports.

## 6. Folder structure

```
.claude/                      (7 files)
  agents/                     Playwright AI agents (planner, generator, healer). (3 files)
  prompts/                    Prompts for the AI agents. (4 files)
.github/                      (3 files)
  workflows/                  CI/CD: GitHub Actions workflows. (3 files)
.qa-forge/                    (1 file)
docs/                         Documents: recordings of features, this automation document. (3 files)
  automation/                 The Web Automation Document and its rules. (3 files)
examples/                     Reference example project. (20 files)
  sample-shop/                (20 files)
scripts/                      Command-line tools: run a suite, check test cases, summaries. (11 files)
  qa-forge/                   QA Forge tools (CLI, MCP server, notifications, this document). (8 files)
specs/                        Test plans (AI planner format). (1 file)
src/                          Framework code. (24 files)
  ai/                         AI helpers (optional summaries). (1 file)
  api/                        API helper on Playwright request: test data on test environments; reads only on production. (1 file)
  components/                 Components: parts shown on many pages (header, search box), used by the page objects. (4 files)
  config/                     Configuration: base URL, environment, settings from .env. (1 file)
  constants/                  Shared timeouts, assertion messages and tags. (1 file)
  data/                       Test data made on the fly (factory) and data rows for data-driven tests. (2 files)
  fixtures/                   Fixtures: setup and cleanup for every test. (3 files)
  pages/                      Page objects. (5 files)
  rules/                      QA Forge rules library: reusable checks for generated tests. (1 file)
  utils/                      Utilities: logger, visual steps, combined UI actions, error kinds. (4 files)
test-data/                    Test data. (1 file)
testcases/                    Test cases as JSON, one file per case. (3 files)
  home/                       (2 files)
tests/                        Playwright tests, one folder per page. (2 files)
  smoke/                      (1 file)
.env.example                  Settings template (the real .env is never committed).
CLAUDE.md                     Rules for AI agents writing tests.
eslint.config.mjs             Lint rules, including the Playwright plugin.
package.json                  Dependencies and npm commands.
playwright.config.ts          Browsers, timeouts, retries, reports, trace and video.
qa-forge.project.json         Project settings: name, website, environments, pages, features.
README.md                     Start here.
suites.json                   Named suites (sanity, smoke, regression …).
tsconfig.json                 TypeScript settings (strict).
```

## 7. Layers

### Configuration

`src/config/env.ts` reads `qa-forge.project.json` and `.env`. Settings (names only; values are in .env or the CI secrets):

- `AI_PROVIDER`, `BASE_URL`, `GROQ_API_KEY`, `LOCALE`, `LOGIN_PATH`, `OPENROUTER_API_KEY`, `PAGE_LOAD_SLA_MS`, `PAGE_PATH`, `QA_ENV`, `STEP_SCREENSHOTS`

### Fixtures (setup and cleanup)

| Fixture | What it does |
| --- | --- |
| context | Production guard (defence in depth): on the live site, a request that would place an order, pay or move money is stopped in the browser and the test fails with the reason, even if the test was not tagged @payment. |
| page | Marketing pop-ups (spin-to-win, newsletter) are closed when they cover the page; tag @popup to keep them. |
| storageState | Signed-in session for tests tagged @auth (one per site, saved once per worker). |
| testValue | A value only the site team can give (a test OTP, a test card on staging, a CAPTCHA test key…). |
| homePage | The home page object, ready to use. |
| loginPage | The login page object, ready to use. |
| searchPage | The search page object, ready to use. |
| api | The site's API (Playwright request, base address = BASE_URL); on production it only reads. |
| popups.ts | Marketing pop-ups ("Spin & Win!", newsletter, discount offers) appear at random moments and cover the page, so a click waits behind them until it times out. |
| production-guard.ts | QA Forge production network guard (Phase 0.5). |

### Page objects

| Page object | Extends | Actions | About |
| --- | --- | --- | --- |
| BasePage | – | open, dismissOverlays | Parent of every page object. |
| HomePage | BasePage | searchFor, expectLoaded | Generic home page that works on any site. |
| LoginPage | BasePage | login, expectLoggedIn | The site's sign-in page, used once per worker by the `@auth` login (src/fixtures/test-base.ts). |
| SearchResultsPage | BasePage | productNames | Generic search results / listing page. |

### Components (parts shown on many pages)

| Component | Extends | Actions | About |
| --- | --- | --- | --- |
| BaseComponent | – | isShown | A part of the site that shows on many pages (header, search box, mini-cart, cookie banner). |
| SearchBox | BaseComponent | submit, type | The site's search box (in the header on most sites). |
| SiteHeader | BaseComponent | – | The header shown on every page: logo, search, sign-in, cart. |

### Rules library (51 reusable steps and checks)

| Function | What it does |
| --- | --- |
| siteProfile | The project's site profile with defaults for what is not set. |
| words | Meaningful words (3+ letters, not filler), lower-case. |
| basePath | The site's base path ("/store" for https://x.com/store/): environments that live under a sub-path. |
| sitePath | A site path under the base path ("/cart" → "/store/cart"); full URLs and paths already under it are kept. |
| open | Open a page of the site (a path under the base URL) and wait for it to settle. |
| acceptCookies | Close the cookie banner, pressing only buttons inside it (the most private choice first). |
| target | A visible link/button by its text. |
| click | Click the visible link or button with this text (optionally inside a named block). |
| fill | Type a value into the field with this label, placeholder or name. |
| press | Press a key (Enter, Escape, Tab …). |
| visible | Visible on the page as text, a placeholder (e.g. a search box hint), or a button/link/field name. |
| pageKind | Tell what kind of page is open: product, category, search, home or other. |
| heading | The main heading of the page. |
| productNames | The product names shown on the page. |
| isChangingPart | A path part that changes on every visit (a sign-in page's "/referer/<the previous page, encoded>", session tokens, UUIDs, long hex ids): it matches any value of the same kind. |
| samePagePath | Same page path, where parts that change on every visit may differ (trailing / ignored). |
| landsOnPath | – |
| expectPageKind | Check the page is of this kind (e.g. a product page). |
| headingContains | Check the main heading contains this text. |
| categoryHasProducts | Check a category or search page lists products. |
| categoryContainsProduct | Check the listed products include this one. |
| productTitleMatches | Check the product page title matches this name. |
| productBuyable | Check the product page has a price and an add-to-cart button. |
| landingMatches | The tester's banner rule: after clicking a banner button the landing page must match the banner in at least one way: 1. |
| imagesHaveAlt | Check images have alternative text. |
| linksNotBroken | Check links answer without an error (up to a limit). |
| imagesLoad | Check images really load. |
| bannerButtons | Every visible button/link on the page's banners (hero/banner/slide blocks with an image and links), so a test covers whatever banners are live today, not only the ones seen while recording. |
| eachBannerButton | Open every banner button found on the current page and run the checks on each landing page. |
| openedProducts | Products opened so far in this test (by openAnyProduct), oldest first. |
| openAnyProduct | Click any product shown on the current page that this test has not opened yet, and land on its page. |
| sectionShowsOpened | The block with this heading (e.g. "Recently Viewed") lists every product opened in this test, except the one open now (shops leave the current product out). |
| scrollToSection | Scroll down until the block with this heading shows (such blocks often load late). |
| sectionItems | Product names listed in the block with this heading. |
| reopenProduct | Open again the n-th product this test opened (1 = the first). |
| sectionNoDuplicates | No product is listed twice in the block with this heading. |
| field | A form field by its label, placeholder or accessible name. |
| select | Choose an option in a drop-down. |
| check | Tick or untick a checkbox. |
| hover | Move the mouse over an element (opens menus). |
| clickNewTab | Click a link that opens a new tab; returns that tab (the next steps run there). |
| clickInFrame | Click by text inside an iframe. |
| fillInFrame | Type into a field inside an iframe. |
| urlContains | Check the address contains this text. |
| titleContains | Check the browser title contains this text. |
| textIn | The block (section, dialog, form, region) whose heading or label is `region` contains the text. |
| countAtLeast | Check this text appears at least n times. |
| waitGone | A spinner, toast or dialog with this text goes away. |
| fieldError | The field shows a validation error: aria-invalid, the browser's own check, or an error text next to it. |
| tableHas | A table row contains all these cell texts. |
| download | Clicking this starts a download (optionally with this in the file name). |

### Utilities

| File | What it does |
| --- | --- |
| src/utils/errors.ts | The kinds of failure a test can meet, so reports (and QA Forge's triage) can tell "the site changed" from "this PC / CI is not set up" from "the test data is wrong". |
| src/utils/logger.ts | Tiny scoped logger with no dependency. |
| src/utils/ui.ts | A few combined actions sites need again and again. |
| src/utils/visualStep.ts | Runs `body` as a named Playwright step and attaches a screenshot when it ends. |
| src/api/ApiClient.ts | Calls the site's API with Playwright's request context (no browser): prepare or clean test data on a test environment, or check a link or endpoint answers. |
| src/constants/index.ts | Shared numbers and wording in one place, so a test never hard-codes a timeout or repeats a message. |
| src/data/factory.ts | Test data made on the fly, without a package. |
| src/data/rows.ts | Data-driven tests. |
| src/config/env.ts | Qa-forge.project.json: project defaults written by the QA Forge extension. |
| src/ai/llm.ts | Minimal LLM gateway for free-tier providers (Groq, OpenRouter) using built-in fetch. |

## 8. Playwright built-in features used

Only features found in the code are listed, with the number of files using them. Playwright already gives what Selenium frameworks build by hand (element utilities, waits, driver factory, listeners).

| Feature | What we use it for | Files |
| --- | --- | --- |
| Fixtures (test.extend) | Page objects, sign-in, pop-ups and the production guard are given to each test (replaces BaseTest). | 1 |
| getByRole | Find elements by role and accessible name (first choice). | 8 |
| getByLabel | Find form fields by their label. | 2 |
| getByPlaceholder | Find inputs by their placeholder. | 1 |
| getByText | Find elements by visible text. | 1 |
| locator.filter / has / hasText | Narrow a locator to the right element. | 8 |
| Auto-waiting actions | click, fill, selectOption … wait until the element is ready (no explicit waits). | 7 |
| Web-first assertions | expect(locator).toBeVisible / toHaveText / toHaveURL … retry until true. | 4 |
| expect.soft | Report several failed checks in one test. | 1 |
| expect.poll | Retry a custom check until it passes. | 1 |
| test.step | Named steps in the report (visualStep adds a screenshot to each). | 2 |
| testInfo.attach | Screenshots and notes attached to the report. | 2 |
| Annotations | Reasons shown on a test (known bug, production guard). | 3 |
| Tags | Suites, page, feature and priority on each test; runs pick tests by tag (--grep). | 2 |
| Network routing (route) | Production guard: blocks payment requests on the live site. | 1 |
| storageState | Sign in once and reuse the session. | 1 |
| addLocatorHandler | Closes pop-ups automatically when they cover the page. | 1 |
| waitForLoadState | Wait for the page to settle instead of a fixed time. | 1 |
| APIRequestContext (request) | Check links and responses without the browser. | 2 |
| Frames (frameLocator) | Work inside iframes. | 1 |

## 9. Test execution settings

| Setting | Value |
| --- | --- |
| Test folder | ./tests |
| Runs in parallel | yes (every test on its own) |
| Retries | 2 on CI, 1 locally |
| Workers | 2 on CI, automatic locally |
| Test time limit | 60000 ms |
| Assertion time limit | 10000 ms |
| Action / navigation time limit | 15000 / 45000 ms |
| Screenshot · video · trace | only-on-failure · retain-on-failure · retain-on-failure |
| Reports | list, html, json, allure-playwright |
| Default browsers | chromium, mobile-chrome |
| Browsers available (QA_BROWSERS) | chromium, mobile-chrome, webkit, mobile-safari, firefox |

## 10. Environments and suites

| Environment | Website | Production |
| --- | --- | --- |
| production | https://example.com | yes: @payment never runs, @destructive only when asked |

| Suite | Picks tests | Browsers | About |
| --- | --- | --- | --- |
| sanity | @sanity | default | Critical paths on every build |
| mobile-sanity | @sanity | mobile-chrome, mobile-safari | Sanity on phones: Mobile Chrome (Pixel 7) + Mobile Safari (iPhone 14) |
| smoke | @smoke | default | Fast check that the site is up and core pages render |
| regression | @regression | default | Everything automated |
| home-page | @home | default | Example of a page-wise suite |
| performance | @performance | default | Example of a feature-wise suite |

## 11. Test cases

| By page | Cases |
| --- | --- |
| home | 2 |

| By priority | Cases |
| --- | --- |
| p0 | 1 |
| p1 | 1 |

| By automation | Cases |
| --- | --- |
| automated | 2 |

| By test design technique | Cases |
| --- | --- |
| not set | 2 |

Every case is a happy path so far: add negative, boundary or error cases for the important rules (QA Forge proposes them per rule).

**Arrange / Act / Assert:** 12 of 12 tests follow it ✔

### Page: home

| Id | Title | Priority | Suites | Automation | Test file |
| --- | --- | --- | --- | --- | --- |
| TC-SMOKE-001 | Home page loads over HTTPS | p0 | sanity, smoke, regression | automated | tests/smoke/smoke.spec.ts |
| TC-SMOKE-002 | Home page loads within SLA | p1 | sanity, regression | automated | tests/smoke/smoke.spec.ts |

## 12. Test data

Fixed test data lives in `test-data/` (names below; values in the file). Accounts, passwords and secrets are only in `.env` or CI secrets, never in the repo.

- `$comment`

## 13. CI/CD, commands and reports

| Workflow | Name | Runs on |
| --- | --- | --- |
| automation-doc.yml | Web Automation Document | button / QA Forge, push |
| deploy-watch.yml | Watch for deployments | button / QA Forge |
| playwright.yml | Playwright tests | button / QA Forge, pull request, schedule, after a deployment, cron 30 3 * * 1-5 |

| Command | Runs |
| --- | --- |
| npm run test | `playwright test` |
| npm run test:headed | `playwright test --headed` |
| npm run test:ui | `playwright test --ui` |
| npm run test:sanity | `playwright test --grep @sanity` |
| npm run test:smoke | `playwright test --grep @smoke` |
| npm run test:regression | `playwright test --grep @regression` |
| npm run suite | `tsx scripts/run-suite.ts` |
| npm run suites:list | `tsx scripts/run-suite.ts --list` |
| npm run testcases:validate | `tsx scripts/validate-testcases.ts` |
| npm run summary | `tsx scripts/summarize-results.ts` |
| npm run summary:ai | `tsx scripts/summarize-results.ts --ai` |
| npm run qa | `tsx scripts/qa-forge/cli.ts` |
| npm run qa:mcp | `tsx scripts/qa-forge/mcp.ts` |
| npm run example:shop | `playwright test --config examples/sample-shop/playwright.config.ts` |
| npm run report | `playwright show-report` |
| npm run report:allure | `tsx scripts/qa-forge/allure-report.ts` |
| npm run report:allure:pdf | `tsx scripts/qa-forge/allure-report.ts --pdf` |
| npm run typecheck | `tsc --noEmit` |
| npm run lint | `eslint .` |
| npm run lint:fix | `eslint . --fix` |
| npm run aaa | `tsx scripts/qa-forge/aaa.ts` |
| npm run test:framework | `tsx --test src/framework.test.ts` |
| npm run doc:automation | `tsx scripts/qa-forge/automation-doc.ts` |
| npm run verify | `npm run typecheck && npm run lint && npm run testcases:validate && npm run aaa && npm run test:framework` |

Reports: the HTML report (`npm run report`) with step screenshots, plus video and trace of failed tests; the Allure report (`npm run report:allure`, one HTML file) and its PDF (`npm run report:allure:pdf`), built by GitHub for every run; `results/results.json` for QA Forge (results, alerts, bug drafts); `npm run summary` for a plain summary.

## 14. AI agents

- **Playwright test agents:** playwright-test-generator, playwright-test-healer, playwright-test-planner. Run with Claude Code or Codex on the tester's own plan: the planner explores and writes plans in `specs/`, the generator writes tests, the healer fixes failing tests through a pull request.
- **MCP servers** (.mcp.json): playwright-test, qa-forge.
- **Rules for AI:** CLAUDE.md (same rules as this document).

## 15. Project kit

This project is on the QA Forge kit **v3**: 18 framework files QA Forge keeps up to date in every project (a newer kit comes as a pull request; files the team changed are never overwritten).

## 16. Framework rules

1. **AAA in every test.** Each test has one Arrange section (open the page, data, sign-in), one Act section (the user actions) and one Assert section (the checks), marked `// Arrange`, `// Act`, `// Assert`, each step inside `visualStep`. No going back and forth between Act and Assert: a check the flow needs before it can go on stays in Act, marked `// guard check`. `npm run aaa` lists tests that don't follow it (part of `npm run verify`); `npm run aaa -- --fix` lays out tests QA Forge generated.
2. **Page Object Model with components.** Parts shown on many pages (header, search box, mini-cart) are components in `src/components`, used by the page objects. Page methods return data or the next page object (`homePage.searchFor()` gives the results page); checks stay in the tests, except `expectLoaded()`.

**Pages:** One class per page in `src/pages`, extending `BasePage`. Locators are defined once, in the page (readonly fields); tests use the page's locators and methods for their actions and checks, never `page.locator()` directly.

1. **Single responsibility.** Tests describe behaviour, page objects know the page, fixtures do setup and cleanup, the rules library holds reusable checks, utilities hold helpers.
2. **Locators, in this order:** role and accessible name → label → placeholder → visible text → test id → short CSS. Never XPath, never positions like `nth(3)` unless the order itself is tested.
3. **No fixed waits.** Use Playwright's auto-waiting and web-first assertions (`await expect(locator).toBeVisible()`), never `waitForTimeout`.
4. **Fixtures, not before/after hooks, for setup.** Import `test` and `expect` from `src/fixtures/test-base`, never from `@playwright/test`.
5. **One test case, one test.** The test title starts with the test case id (`TC-<PAGE>-<FEATURE>-<NNN> …`) and carries its tags: suites (`@sanity`, `@smoke`, `@regression`), `@<page>`, `@<feature>`, `@<priority>`. `npm run testcases:validate` checks this.
6. **Test data outside the tests.** Fixed values in `test-data/`, settings in `.env` (never committed). No passwords, card numbers or tokens in the repo.
7. **Production safety.** Tests that pay or place orders are tagged `@payment` and never run on production; tests that change real data are tagged `@destructive`. The production guard blocks payment requests on the live site anyway.
8. **Independent tests.** Each test runs on its own, in any order and in parallel. No test depends on another test's result.
9. **Clean code.** `npm run verify` (TypeScript strict, ESLint with the Playwright plugin, test case check) must pass before a change is merged.
10. **Shared values and helpers, not copies.** Timeouts and assertion messages from `src/constants`; combined actions (pick a suggestion, custom drop-down, price as a number, a block that loads late) from `src/utils/ui.ts`; data made on the fly (unique e-mail, person, address) from `src/data/factory.ts`, on test environments only.
11. **Clear failures.** Page objects throw the error kinds in `src/utils/errors.ts` (setup missing, site changed, bad data, production guard), so the report says what kind of problem it is and what to do.
12. **Soft checks for one screen.** Independent checks of the same screen (fields of a form, parts of a card) use `expect.soft`, so one run reports every one that fails.
13. **Data-driven tests.** Rows in `test-data/<name>.csv` or `.json`; `dataRows('<name>')` makes one test per row, all with the same test case id.
14. **Test design.** Each rule gets a positive case, plus negative, boundary, equivalence, state and error cases where they apply; the test case records its `technique`.
15. **API for setup, not for checks the user sees.** The `api` fixture (`src/api/ApiClient.ts`, Playwright's request) prepares or cleans test data on test environments; on production it only reads. What the user sees is still checked in the browser.
16. **Logs in the report.** Page objects and components log with `Logger`; each test's log is attached to its report entry automatically.
17. **Generated tests use the locator and keyword layers.** Tests QA Forge writes from a recording keep a page's locators in `src/pages/locators/<page>.locators.ts` (with recorded backups); tests from an AI plan call the rules library (`src/rules`). Hand-written tests use the page objects and components.

## 17. How-to guides

### Run tests

- All: `npm test` · a suite: `npm run suite -- sanity` · watch the browser: `npm run test:headed` · step by step: `npm run test:ui`.
- Another environment: set `BASE_URL` in `.env` (or choose the site in QA Forge).
- Report: `npm run report` (HTML report with screenshots, video and trace of failures).

### Add a test

1. Add the test case JSON in `testcases/<page>/` (or record it in QA Forge).
2. Write the test in `tests/<page>/` using the page objects and the AAA layout, with the test case id at the start of the title.
3. Run `npm run verify`, then the test.

### Add a page object

1. Create `src/pages/<Name>Page.ts` extending `BasePage`, with private locators and public actions.
2. Export it from `src/pages/index.ts` and add a fixture for it in `src/fixtures/test-base.ts`.

### Update this document

- It updates itself after every change on main. To see it now: `npm run doc:automation`.

