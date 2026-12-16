/**
 * Runs the LEGO KSA reference example:  npm run example:lego
 * Sets the example's site before the shared config reads the environment.
 */
process.env.BASE_URL ||= 'https://lego.saudiblocks.com';
process.env.PAGE_PATH ||= '/saudi-en/';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const shared = require('../../playwright.config').default;

export default {
  ...shared,
  testDir: './tests',
  outputDir: '../../test-results',
  reporter: [
    ['list'],
    ['html', { outputFolder: '../../playwright-report', open: 'never' }],
    ['json', { outputFile: '../../results/results.json' }],
  ],
};
