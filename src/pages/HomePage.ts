import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { env } from '../config/env';

/**
 * Generic home page that works on any site. Projects extend or replace it with
 * site-specific locators (see examples/sample-shop/pages/LegoHomePage.ts).
 */
export class HomePage extends BasePage {
  readonly path = env.pagePath;
  readonly body: Locator;

  constructor(page: Page) {
    super(page, 'HomePage');
    this.body = page.locator('body');
  }

  async expectLoaded(): Promise<void> {
    await expect(this.body).toBeVisible();
    await expect(this.page).toHaveTitle(/\S/);
  }
}
