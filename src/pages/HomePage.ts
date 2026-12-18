import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { SearchResultsPage } from './SearchResultsPage';
import { SiteHeader } from '../components';
import { env } from '../config/env';

/**
 * Generic home page that works on any site. Projects extend or replace it with
 * site-specific locators (see examples/sample-shop/pages/LegoHomePage.ts).
 */
export class HomePage extends BasePage {
  readonly path = env.pagePath;
  readonly body: Locator;
  readonly header: SiteHeader;

  /** A site with its own header markup passes its own SiteHeader (e.g. with a specific search box). */
  constructor(page: Page, header: SiteHeader = new SiteHeader(page)) {
    super(page, 'HomePage');
    this.body = page.locator('body');
    this.header = header;
  }

  /** Searches from the header and hands over the results page (page chaining, GAP-14). */
  async searchFor(keyword: string): Promise<SearchResultsPage> {
    await this.header.search.submit(keyword);
    return new SearchResultsPage(this.page);
  }

  async expectLoaded(): Promise<void> {
    await expect(this.body).toBeVisible();
    await expect(this.page).toHaveTitle(/\S/);
  }
}
