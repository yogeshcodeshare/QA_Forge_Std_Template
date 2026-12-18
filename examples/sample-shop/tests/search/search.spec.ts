import { test, expect } from '../../fixtures';
import { visualStep } from '../../../../src/utils/visualStep';
import * as path from 'path';
import data from '../../data.json';
import { dataRows } from '../../../../src/data/rows';

test.describe('Search', () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.open();
  });

  test('TC-SEARCH-001 Search with full product name', { tag: ['@sanity', '@smoke', '@regression', '@search', '@p0'] }, async ({ page, homePage, searchPage }) => {
    // Arrange: home page open (beforeEach); the keyword from test data
    const { keyword, expectedProduct } = data.search.byName;
    // Act
    await visualStep(page, `Search "${keyword}"`, async () => {
      await homePage.search(keyword);
    });
    // Assert
    await visualStep(page, 'Results page lists the product', async () => {
      await expect(searchPage.heading).toContainText(keyword);
      await expect(searchPage.productLink(new RegExp(expectedProduct, 'i')).first()).toBeVisible();
    });
  });

  test('TC-SEARCH-002 Search with SKU', { tag: ['@sanity', '@regression', '@search', '@p1'] }, async ({ page, homePage }) => {
    // Arrange: home page open (beforeEach); the SKU from test data
    const { sku, expectedProduct } = data.search.bySku;
    // Act
    await visualStep(page, `Search SKU ${sku}`, async () => {
      await homePage.search(sku);
    });
    // Assert: an exact SKU match redirects straight to the product detail page.
    await visualStep(page, 'Product page for the SKU opens', async () => {
      await expect(page).toHaveURL(new RegExp(`-${sku}(/|\\?|$)`));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(new RegExp(expectedProduct, 'i'));
    });
  });

  test('TC-SEARCH-003 No results shows a friendly message', { tag: ['@regression', '@search', '@p2'] }, async ({ page, homePage, searchPage }) => {
    // Arrange: home page open (beforeEach); a keyword with no products
    const { keyword } = data.search.noResults;
    // Act
    await visualStep(page, `Search "${keyword}"`, async () => {
      await homePage.search(keyword);
    });
    // Assert
    await visualStep(page, 'Empty state is shown, no products', async () => {
      await expect(searchPage.noResultsMessage).toBeVisible();
      await expect(searchPage.productCards).toHaveCount(0);
    });
  });

  // GAP-16: data-driven: one test per row of search-keywords.csv, so each spelling passes or fails on its own
  for (const row of dataRows('search-keywords', path.resolve(__dirname, '../..'))) {
    test(`TC-SEARCH-004 Search "${row.keyword}" lists ${row.expectedProduct}`, { tag: ['@regression', '@search', '@p2'] }, async ({ page, homePage, searchPage }) => {
      // Arrange: home page open (beforeEach); the keyword from the data row
      // Act
      await visualStep(page, `Search "${row.keyword}"`, async () => {
        await homePage.search(row.keyword);
      });
      // Assert
      await visualStep(page, 'Results page lists the product', async () => {
        await expect(searchPage.productLink(new RegExp(row.expectedProduct, 'i')).first()).toBeVisible();
      });
    });
  }
});
