# Using this template for a new project

**This repo is the standard template. It is never used for a real project directly.** Every project (website) gets its **own repo**, copied from this template. Test cases for that project are added in that project's repo only.

```
QA_Forge_Std_Template  (this repo: the standard; changes here = new standard version)
        │  "Use this template" / GitHub API generate
        ├──► acme-shop-tests       ← Project "Acme Shop": its own tests + test cases
        ├──► acme-shop-tests        ← Project "Acme Shop"
        └──► <any-project>-tests
```

## A. Automatic: through the QA Forge extension (the normal path)

1. The QA chooses **New project** in the extension (name, base URL, home path).
2. The extension calls GitHub's API to create the project repo from this template:
   `POST /repos/your-username/QA_Forge_Std_Template/generate` with `{ owner, name: "<project>-tests", private }`
3. The extension commits `qa-forge.project.json` with the project settings and removes `examples/`.
4. From then on, every recorded or added test case is committed to **that project repo**:
   - `testcases/<page>/TC-<PAGE>-<NNN>.json`: the readable test case
   - `tests/<page>/<page>.spec.ts`: the Playwright test (for automated cases)
   - `src/pages/<Name>Page.ts` + a fixture in `src/fixtures/test-base.ts`, when a new page is needed
   - `suites.json`, when the QA saves a suite
5. **Run Sanity** in the extension triggers that project repo's GitHub Actions workflow and reads the results back.

## B. Manual: without the extension

1. Open this repo on GitHub → **Use this template → Create a new repository** → name it `<project>-tests`.
2. Clone it, then:
   ```bash
   npm ci
   npx playwright install chromium
   ```
3. Edit `qa-forge.project.json`: `name`, `baseUrl`, `homePath`.
4. Run `npm test`. The two starter smoke tests should pass against your site.
5. Delete `examples/` when you no longer need the reference.
6. Add test cases (next section).

## Adding a test case (the standard)

| Step | File |
|---|---|
| 1. Pick the next id for the page | `TC-CART-001`, `TC-CART-002`, … |
| 2. Write the readable case | `testcases/cart/TC-CART-001.json` (see `testcases/testcase.schema.json`) |
| 3. Add or extend the page object | `src/pages/CartPage.ts` (extends `BasePage`) + fixture in `src/fixtures/test-base.ts` |
| 4. Write the test | `tests/cart/cart.spec.ts`: title `'TC-CART-001 …'`, tags `[@sanity…, @cart, @<feature>, @p0]`, steps in `visualStep()` |
| 5. Check | `npm run verify` and `npx playwright test tests/cart` |

A case that can't be automated (OTP, CAPTCHA, payment) gets `"automation": "manual"` and no spec. It stays visible in the extension as a manual step.

**Fast way:** ask the Playwright agents in Claude Code (planner → generator → healer). `CLAUDE.md` makes them follow these rules.

## Getting template updates into an existing project

Projects are copies, so template improvements don't flow in automatically. To pull them in:
```bash
git remote add template https://github.com/your-username/QA_Forge_Std_Template.git
git fetch template
git merge template/main --allow-unrelated-histories   # first time; resolve conflicts, keep your tests/ testcases/ suites.json
```
Bump `templateVersion` in `qa-forge.project.json` after merging.

## What belongs where

| Template repo (this) | Project repo |
|---|---|
| Framework: `src/config`, `src/utils`, `src/ai`, `BasePage`, scripts, CI, lint, agents | Project page objects, `tests/`, `testcases/`, `suites.json`, `test-data/`, `qa-forge.project.json` |
| Generic smoke tests | Real project tests |
| `examples/` reference | (deleted) |
