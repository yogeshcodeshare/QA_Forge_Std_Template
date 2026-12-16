import { test, expect } from '../../fixtures';
import { visualStep } from '../../../../src/utils/visualStep';
import data from '../../data.json';

test.describe('Search', () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.open();
  });

  test('TC-SEARCH-001 Search with full product name', { tag: ['@sanity', '@smoke', '@regression', '@search', '@p0'] }, async ({ page, homePage, searchPage }) => {
    const { keyword, expectedProduct } = data.search.byName;
    await visualStep(page, `Search "${keyword}"`, async () => {
      await homePage.search(keyword);
    });
    await visualStep(page, 'Results page lists the product', async () => {
      await searchPage.expectResultsFor(keyword);
      await expect(searchPage.productLink(new RegExp(expectedProduct, 'i')).first()).toBeVisible();
    });
  });

  test('TC-SEARCH-002 Search with SKU', { tag: ['@sanity', '@regression', '@search', '@p1'] }, async ({ page, homePage }) => {
    const { sku, expectedProduct } = data.search.bySku;
    await visualStep(page, `Search SKU ${sku}`, async () => {
      await homePage.search(sku);
    });
    // An exact SKU match redirects straight to the product detail page.
    await visualStep(page, 'Product page for the SKU opens', async () => {
      await expect(page).toHaveURL(new RegExp(`-${sku}(/|\\?|$)`));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(new RegExp(expectedProduct, 'i'));
    });
  });

  test('TC-SEARCH-003 No results shows a friendly message', { tag: ['@regression', '@search', '@p2'] }, async ({ page, homePage, searchPage }) => {
    const { keyword } = data.search.noResults;
    await visualStep(page, `Search "${keyword}"`, async () => {
      await homePage.search(keyword);
    });
    await visualStep(page, 'Empty state is shown, no products', async () => {
      await expect(searchPage.noResultsMessage).toBeVisible();
      await expect(searchPage.productCards).toHaveCount(0);
    });
  });
});
