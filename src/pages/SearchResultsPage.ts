import type { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { SiteHeader } from '../components';
import { env } from '../config/env';

/**
 * Generic search results / listing page. Gives tests what is on the page (heading, product cards and names);
 * the checks stay in the tests (GAP-14). Projects with their own markup override the locators.
 */
export class SearchResultsPage extends BasePage {
  readonly path = `${env.pagePath}search/`;
  readonly header: SiteHeader;
  readonly heading: Locator;
  readonly productCards: Locator;

  /** A site with its own markup passes its own locators (the rest stay generic). */
  constructor(page: Page, own: { header?: SiteHeader; heading?: Locator; productCards?: Locator } = {}) {
    super(page, 'SearchResultsPage');
    const main = page.getByRole('main');
    this.header = own.header ?? new SiteHeader(page);
    this.heading = own.heading ?? main.getByRole('heading', { level: 1 });
    this.productCards = own.productCards ?? main.getByRole('listitem').or(main.getByRole('article')).filter({ has: page.getByRole('link') });
  }

  productLink(name: string | RegExp): Locator {
    return this.productCards.getByRole('link', { name });
  }

  /** The product names shown, for checks like "every result mentions the keyword". */
  async productNames(): Promise<string[]> {
    return (await this.productCards.getByRole('link').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  }
}
