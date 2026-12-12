/**
 * Run a named suite from suites.json.
 *   npm run suite -- sanity
 *   npm run suite -- home-only --headed
 *   npm run suites:list
 * Extra args after the suite name are passed straight to `playwright test`.
 */
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

type Suites = { suites: Record<string, { description?: string; grep: string; browsers?: string[] }> };

const file = path.resolve(__dirname, '..', 'suites.json');
const { suites } = JSON.parse(fs.readFileSync(file, 'utf8')) as Suites;
const [name, ...rest] = process.argv.slice(2);

if (!name || name === '--list') {
  console.log('Available suites:');
  for (const [key, s] of Object.entries(suites)) console.log(`  ${key.padEnd(18)} ${s.grep.padEnd(24)} ${s.description ?? ''}`);
  process.exit(name ? 0 : 1);
}

const suite = suites[name];
if (!suite) {
  console.error(`Unknown suite "${name}". Run: npm run suites:list`);
  process.exit(1);
}

// A suite can name its browsers (e.g. the mobile suite); QA_BROWSERS from the command line wins.
const browsers = process.env.QA_BROWSERS || (suite.browsers ?? []).join(',');
console.log(`▶ Suite "${name}" → playwright test --grep "${suite.grep}" ${rest.join(' ')}${browsers ? ` (browsers: ${browsers})` : ''}`);
const result = spawnSync('npx', ['playwright', 'test', '--grep', suite.grep, ...rest], {
  stdio: 'inherit',
  env: { ...process.env, ...(browsers ? { QA_BROWSERS: browsers } : {}) },
  shell: process.platform === 'win32',
});
process.exit(result.status ?? 1);
