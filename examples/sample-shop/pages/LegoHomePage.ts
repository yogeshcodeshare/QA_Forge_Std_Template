import { type Locator, type Page } from '@playwright/test';
import { HomePage } from '../../../src/pages/HomePage';
import { SiteHeader } from '../../../src/components';
import { LegoSearchResultsPage } from './LegoSearchResultsPage';

/**
 * Site-specific home page: extends the generic HomePage and gives the shared SiteHeader component this site's
 * search box. Methods return data or the next page; the checks are in the tests.
 */
export class LegoHomePage extends HomePage {
  readonly searchBox: Locator;
  readonly languageSwitch: Locator;
  readonly heroShopNow: Locator;
  readonly mainHeading: Locator;
  readonly productCards: Locator;
  /** The search box's suggestion popup (products + "Search for"). It has no ARIA role, hence the class. */
  readonly suggestions: Locator;

  constructor(page: Page) {
    super(page, new SiteHeader(page, { searchBox: page.getByRole('combobox', { name: /enter keyword or item/i }) }));
    this.searchBox = this.header.search.box;
    this.languageSwitch = this.header.root.getByRole('link', { name: 'العربية' });
    this.heroShopNow = page.getByRole('main').getByRole('link', { name: /shop now/i }).first();
    this.mainHeading = page.getByRole('heading', { level: 1 });
    this.suggestions = this.header.root.locator('.amsearch-result-section');
    this.productCards = page.getByRole('main').getByRole('listitem').filter({ has: page.getByRole('button', { name: /add to cart/i }) });
  }

  async expectLoaded(): Promise<void> {
    await this.header.logo.waitFor();
    await this.searchBox.waitFor();
  }

  /** Searches and stays on whatever page the site opens (results, or a product for an exact SKU). */
  async search(keyword: string): Promise<void> {
    await this.header.search.submit(keyword);
  }

  /** Searches and hands over the results page. */
  async searchFor(keyword: string): Promise<LegoSearchResultsPage> {
    await this.search(keyword);
    return new LegoSearchResultsPage(this.page);
  }

  /** Types key by key so the suggestion popup opens; does not submit. */
  async typeForSuggestions(keyword: string): Promise<void> {
    await this.header.search.type(keyword);
  }

  /** A product link in the suggestion popup. */
  suggestedProduct(name: RegExp): Locator {
    return this.suggestions.getByRole('link', { name });
  }

  /** Price text of the first product card, e.g. "SAR 159". */
  async firstPriceText(): Promise<string> {
    const card = this.productCards.first();
    await card.waitFor();
    const text = (await card.innerText()).replace(/\s+/g, ' ');
    return text.match(/SAR\s?[\d,]+(\.\d+)?/)?.[0] ?? '';
  }
}
