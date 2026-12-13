/**
 * Keeps testcases/*.json and tests/*.spec.ts in sync:
 *  1. every test case matches testcases/testcase.schema.json
 *  2. ids are unique
 *  3. an "automated" case points to a spec that exists and contains its id
 *  4. that test carries the tags the case promises (@page, @feature, @suites, @priority, @auth when login)
 * Runs in `npm run verify` and in CI, so a broken link fails the build.
 */
import Ajv from 'ajv';
import * as fs from 'fs';
import * as path from 'path';

const root = path.resolve(__dirname, '..');
const tcDir = path.join(root, 'testcases');
const schema = JSON.parse(fs.readFileSync(path.join(tcDir, 'testcase.schema.json'), 'utf8'));
const validate = new Ajv({ allErrors: true }).compile(schema);

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const full = path.join(dir, d.name);
    return d.isDirectory() ? walk(full) : d.name.endsWith('.json') && d.name !== 'testcase.schema.json' ? [full] : [];
  });
}

type TestCase = {
  id: string;
  page: string;
  feature: string;
  priority: string;
  suites: string[];
  automation: string;
  spec?: string;
  recording?: string;
  login?: boolean;
};

// Project test cases, plus each example's own set (ids are unique per folder group).
const exampleDirs = fs.existsSync(path.join(root, 'examples'))
  ? fs
      .readdirSync(path.join(root, 'examples'), { withFileTypes: true })
      .filter((d) => d.isDirectory() && fs.existsSync(path.join(root, 'examples', d.name, 'testcases')))
      .map((d) => path.join(root, 'examples', d.name, 'testcases'))
  : [];

const errors: string[] = [];
let files: string[] = [];
for (const dir of [tcDir, ...exampleDirs]) {
  const group = walk(dir);
  files = files.concat(group);
  checkGroup(group);
}

function checkGroup(groupFiles: string[]): void {
  const seen = new Map<string, string>();
  for (const file of groupFiles) {
    const rel = path.relative(root, file);
    let tc: TestCase;
    try {
      tc = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      errors.push(`${rel}: invalid JSON (${(e as Error).message})`);
      continue;
    }
    if (!validate(tc)) {
      for (const err of validate.errors ?? []) errors.push(`${rel}: ${err.instancePath || '/'} ${err.message}`);
      continue;
    }
    if (seen.has(tc.id)) errors.push(`${rel}: duplicate id ${tc.id} (also in ${seen.get(tc.id)})`);
    seen.set(tc.id, rel);
    if (path.basename(file, '.json') !== tc.id) errors.push(`${rel}: file name should be ${tc.id}.json`);
  
    if (tc.recording && !fs.existsSync(path.join(root, tc.recording))) errors.push(`${rel}: recording not found → ${tc.recording}`);
    if (tc.automation !== 'automated' || !tc.spec) continue;
    const specPath = path.join(root, tc.spec);
    if (!fs.existsSync(specPath)) {
      errors.push(`${rel}: spec not found → ${tc.spec}`);
      continue;
    }
    const src = fs.readFileSync(specPath, 'utf8');
    // Match the real test call, not a mention of the id in a comment.
    const idx = src.search(new RegExp(`test(\\.\\w+)?\\(\\s*['"\`]${tc.id} `));
    if (idx === -1) {
      errors.push(`${rel}: no test titled '${tc.id} …' in ${tc.spec}`);
      continue;
    }
    // Look at the tag block of this test (the text right after its title).
    const window = src.slice(idx, idx + 400);
    const tagMatch = window.match(/tag:\s*\[([^\]]*)\]/);
    const tags = new Set((tagMatch?.[1] ?? '').match(/@[\w-]+/g) ?? []);
    const required = [`@${tc.page}`, `@${tc.feature}`, `@${tc.priority}`, ...tc.suites.map((s) => `@${s}`), ...(tc.login ? ['@auth'] : [])];
    const missing = required.filter((t) => !tags.has(t));
    if (missing.length) errors.push(`${rel}: test ${tc.id} is missing tags ${missing.join(', ')}`);
    if (tags.has('@auth') && !tc.login) errors.push(`${rel}: test ${tc.id} is tagged @auth: add "login": true to its test case`);
  }
}

if (errors.length) {
  console.error(`✖ ${errors.length} test-case problem(s):\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`✔ ${files.length} test cases valid and linked to specs`);
