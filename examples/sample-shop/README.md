# Example: LEGO KSA (lego.saudiblocks.com)

A complete reference project built with this template: 9 automated tests (home and search) and 1 manual case (Click & Collect with OTP). Copy its patterns when you write tests for a real project.

```bash
npm run example:lego          # runs against https://lego.saudiblocks.com/saudi-en/
```

| Shows | Where |
|---|---|
| Project page objects extending `BasePage` | `pages/LegoHomePage.ts`, `pages/LegoSearchResultsPage.ts` |
| Extending the template fixtures | `fixtures.ts` |
| TC id + tags + `visualStep` | `tests/home/home.spec.ts`, `tests/search/search.spec.ts` |
| Test-case JSON for automated and manual cases | `testcases/` |
| Data file | `data.json` |
| Recording a site defect without failing the run | TC-HOME-005 (`<html lang="en">` on the Arabic store) |

Examples are **not** part of a project's suites. `npm test` only runs `tests/`. A project created from this template can delete the whole `examples/` folder.
