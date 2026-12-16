import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from '../../../src/pages/BasePage';
import { env } from '../../../src/config/env';

export class LegoSearchResultsPage extends BasePage {
  readonly path = `${env.pagePath}search/`;

  readonly heading: Locator;
  readonly resultCount: Locator;
  readonly sortBy: Locator;
  readonly productCards: Locator;
  readonly noResultsMessage: Locator;

  constructor(page: Page) {
    super(page, 'LegoSearchResultsPage');
    const main = page.getByRole('main');
    this.heading = main.getByRole('heading', { level: 1, name: /search results for/i });
    this.resultCount = main.getByText(/showing \d+ product/i);
    this.sortBy = main.getByRole('combobox', { name: /sort by/i });
    this.productCards = main.getByRole('listitem').filter({ has: page.getByRole('button', { name: /add to cart/i }) });
    this.noResultsMessage = main.getByText(/we could not find anything/i);
  }

  productLink(name: string | RegExp): Locator {
    return this.productCards.getByRole('heading').getByRole('link', { name });
  }

  async expectResultsFor(keyword: string): Promise<void> {
    await expect(this.heading).toContainText(keyword);
    await expect(this.productCards.first()).toBeVisible();
  }
}
