import { test as base, expect } from '../../src/fixtures/test-base';
import { LegoHomePage } from './pages/LegoHomePage';
import { LegoSearchResultsPage } from './pages/LegoSearchResultsPage';

/** Example of extending the template's `test` with project-specific page objects. */
export const test = base.extend<{ homePage: LegoHomePage; searchPage: LegoSearchResultsPage }>({
  homePage: async ({ page }, use) => {
    await use(new LegoHomePage(page));
  },
  searchPage: async ({ page }, use) => {
    await use(new LegoSearchResultsPage(page));
  },
});

export { expect };
