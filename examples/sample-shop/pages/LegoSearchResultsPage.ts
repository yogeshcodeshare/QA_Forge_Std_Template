import type { Locator, Page } from '@playwright/test';
import { SearchResultsPage } from '../../../src/pages/SearchResultsPage';
import { SiteHeader } from '../../../src/components';

/** Site-specific results page: this site's heading and product cards; the checks are in the tests. */
export class LegoSearchResultsPage extends SearchResultsPage {
  readonly resultCount: Locator;
  readonly sortBy: Locator;
  readonly noResultsMessage: Locator;

  constructor(page: Page) {
    const main = page.getByRole('main');
    super(page, {
      header: new SiteHeader(page, { searchBox: page.getByRole('combobox', { name: /enter keyword or item/i }) }),
      heading: main.getByRole('heading', { level: 1, name: /search results for/i }),
      productCards: main.getByRole('listitem').filter({ has: page.getByRole('button', { name: /add to cart/i }) }),
    });
    this.resultCount = main.getByText(/showing \d+ product/i);
    this.sortBy = main.getByRole('combobox', { name: /sort by/i });
    this.noResultsMessage = main.getByText(/we could not find anything/i);
  }

  productLink(name: string | RegExp): Locator {
    return this.productCards.getByRole('heading').getByRole('link', { name });
  }
}
