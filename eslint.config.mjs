import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import playwright from 'eslint-plugin-playwright';

export default tseslint.config(
  { ignores: ['node_modules/**', 'playwright-report/**', 'test-results/**', 'results/**', '.claude/**', '.github/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['tests/**/*.ts', 'examples/**/tests/**/*.ts'],
    ...playwright.configs['flat/recommended'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-focused-test': 'error',
      'playwright/no-force-option': 'warn',
      'playwright/prefer-web-first-assertions': 'error',
      // Page-object methods named expect*() (e.g. homePage.expectLoaded()) and the QA Forge rules checks
      // (R.visible, R.landsOnPath, … in src/rules/qa-forge-rules.ts) count as assertions.
      'playwright/expect-expect': ['warn', { assertFunctionPatterns: ['^expect', '\\.expect[A-Z]\\w*$', '^(visible|landsOnPath|expectPageKind|headingContains|categoryHasProducts|categoryContainsProduct|productTitleMatches|productBuyable|landingMatches|imagesHaveAlt|imagesLoad|linksNotBroken|eachBannerButton|sectionShowsOpened|sectionNoDuplicates)$'] }],
    },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
);
