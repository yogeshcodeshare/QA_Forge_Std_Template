/**
 * Turns results/results.json (Playwright JSON reporter) into:
 *   results/summary.json  → compact rows the QA Forge extension shows as a table / PDF
 *   results/summary.md    → same table in Markdown (also printed to the GitHub Actions job summary)
 * With --ai and a free GROQ/OPENROUTER key, adds a short likely-cause note per failure.
 *   npm run summary            (or)   npx tsx scripts/summarize-results.ts --ai
 */
import * as fs from 'fs';
import * as path from 'path';
import { aiConfigured, askLLM } from '../src/ai/llm';

type PwResult = { status: string; duration: number; error?: { message?: string }; retry: number };
type PwTest = { projectName: string; results: PwResult[]; status: string; expectedStatus?: string };
type PwSpec = { title: string; file: string; tags?: string[]; tests: PwTest[] };
type PwSuite = { title: string; specs?: PwSpec[]; suites?: PwSuite[] };
type PwReport = { suites: PwSuite[]; stats: { startTime: string; duration: number } };

type Row = {
  id: string;
  title: string;
  file: string;
  project: string;
  tags: string[];
  /** known-bug: test.fail() and the site still fails it (not a pass, not a new failure). */
  status: 'passed' | 'failed' | 'flaky' | 'skipped' | 'known-bug';
  durationMs: number;
  error?: string;
  aiNote?: string;
};

const root = path.resolve(__dirname, '..');
const input = path.join(root, 'results', 'results.json');
if (!fs.existsSync(input)) {
  console.error('No results/results.json. Run tests first.');
  process.exit(1);
}
const report = JSON.parse(fs.readFileSync(input, 'utf8')) as PwReport;

// Remove terminal colour codes from Playwright error messages.
// eslint-disable-next-line no-control-regex
const strip = (s = ''): string => s.replace(/\u001b\[[0-9;]*m/g, '');

function collect(suite: PwSuite, rows: Row[]): void {
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests) {
      const last = t.results[t.results.length - 1];
      const status: Row['status'] =
        t.status === 'skipped' ? 'skipped' : t.status === 'flaky' ? 'flaky' : t.status === 'expected' ? (t.expectedStatus === 'failed' ? 'known-bug' : 'passed') : 'failed';
      rows.push({
        id: spec.title.match(/^TC-[A-Z0-9]+(?:-[A-Z0-9]+)?-\d{3}/)?.[0] ?? '',
        title: spec.title,
        file: spec.file,
        project: t.projectName,
        tags: spec.tags ?? [],
        status,
        durationMs: t.results.reduce((a, r) => a + r.duration, 0),
        error: status === 'failed' ? strip(last?.error?.message).split('\n').slice(0, 6).join('\n') : undefined,
      });
    }
  }
  for (const child of suite.suites ?? []) collect(child, rows);
}

async function main(): Promise<void> {
  const rows: Row[] = [];
  report.suites.forEach((s) => collect(s, rows));

  if (process.argv.includes('--ai') && aiConfigured()) {
    for (const r of rows.filter((x) => x.status === 'failed')) {
      r.aiNote = await askLLM(
        `A Playwright test failed.\nTest: ${r.title}\nError:\n${r.error}\n\nIn 2 short lines: most likely cause (site bug, locator change, timing, test data) and the next check.`,
      ).catch((e: Error) => `AI unavailable: ${e.message.slice(0, 80)}`);
    }
  }

  const count = (s: Row['status']): number => rows.filter((r) => r.status === s).length;
  const totals = { total: rows.length, passed: count('passed'), failed: count('failed'), flaky: count('flaky'), skipped: count('skipped'), knownBug: count('known-bug') };
  const out = { startedAt: report.stats.startTime, durationMs: report.stats.duration, totals, rows };

  fs.writeFileSync(path.join(root, 'results', 'summary.json'), JSON.stringify(out, null, 2));

  const icon = { passed: '✅', failed: '❌', flaky: '⚠️', skipped: '⏭️', 'known-bug': '🐞' } as const;
  const md = [
    `## Test results: ${totals.passed}/${totals.total - totals.skipped} passed` +
      (totals.failed ? `, ${totals.failed} failed` : '') +
      (totals.knownBug ? `, ${totals.knownBug} known bug${totals.knownBug > 1 ? 's' : ''}` : '') +
      (totals.flaky ? `, ${totals.flaky} flaky` : ''),
    '',
    '| ID | Test | Project | Status | Time |',
    '|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.id || '-'} | ${r.title.replace(/^TC-[A-Z0-9]+(?:-[A-Z0-9]+)?-\d{3}\s*/, '').replace(/\|/g, '/')} | ${r.project} | ${icon[r.status]} ${r.status} | ${(r.durationMs / 1000).toFixed(1)}s |`),
    ...rows
      .filter((r) => r.status === 'failed')
      .map((r) => `\n<details><summary>❌ ${r.title}</summary>\n\n\`\`\`\n${r.error ?? ''}\n\`\`\`\n${r.aiNote ? `\n**AI note:** ${r.aiNote}\n` : ''}</details>`),
  ].join('\n');
  fs.writeFileSync(path.join(root, 'results', 'summary.md'), md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');

  console.log(md);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
