/**
 * QA Forge command line for this project (G16 / M9).
 *
 *   npm run qa -- info
 *   npm run qa -- cases [--suite sanity] [--page home] [--text search] [--manual]
 *   npm run qa -- plan  [--suite regression | --ids TC-HOME-001,TC-HOME-002] [--env staging] [--browsers webkit,mobile-safari]
 *   npm run qa -- run   (same options) [--headed] [--allow-destructive]      runs on this PC
 *   npm run qa -- gh    (same options) [--wait]                              runs on GitHub Actions
 *   npm run qa -- gh-results <run id>
 *   npm run qa -- results                                                    the last run on this PC
 *
 * Exit code: 0 all passed, 1 failures (or an error), so it works in other CI systems and scripts.
 */
import { findCases, gitHubResults, lastLocalResults, loadProject, planRun, planText, runLocal, runOnGitHub, summaryText, type RunRequest } from './core';

export function parseArgs(argv: string[]): { cmd: string; pos: string[]; opts: Record<string, string | true> } {
  const [cmd = 'help', ...rest] = argv;
  const pos: string[] = [];
  const opts: Record<string, string | true> = {};
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=', 2);
      if (v !== undefined) opts[k] = v;
      else if (rest[i + 1] && !rest[i + 1].startsWith('--')) opts[k] = rest[++i];
      else opts[k] = true;
    } else pos.push(a);
  }
  return { cmd, pos, opts };
}

const list = (v: string | true | undefined): string[] | undefined => (typeof v === 'string' ? v.split(',').map((s) => s.trim()).filter(Boolean) : undefined);

export function runRequest(o: Record<string, string | true>): RunRequest {
  return { suite: typeof o.suite === 'string' ? o.suite : undefined, ids: list(o.ids), env: typeof o.env === 'string' ? o.env : undefined, browsers: list(o.browsers), allowDestructive: o['allow-destructive'] === true };
}

const HELP = `QA Forge command line
  info                         project, environments, suites
  cases [--suite s] [--page p] [--feature f] [--text t] [--manual|--automated]
  plan  [--suite s | --ids A,B] [--env name|url] [--browsers a,b]
  run   (as plan) [--headed] [--allow-destructive]   run on this PC
  gh    (as plan) [--wait]                           run on GitHub Actions
  gh-results <run id>
  results                                            last run on this PC`;

async function main(argv: string[]): Promise<number> {
  const { cmd, pos, opts } = parseArgs(argv);
  const p = loadProject();
  const out = (s: string): void => void process.stdout.write(s + '\n');
  switch (cmd) {
    case 'info': {
      out(`${p.name} — ${p.baseUrl}\n${p.cases.length} test cases`);
      for (const e of p.environments) out(`  env ${e.name}: ${e.baseUrl}${e.production ? ' (production)' : ''}`);
      for (const n of Object.keys(p.suites)) out(`  suite ${n}: ${findCases(p, { suite: n }).length} cases`);
      p.problems.forEach((x) => out(`! ${x}`));
      return 0;
    }
    case 'cases': {
      const cs = findCases(p, { suite: opts.suite as string, page: opts.page as string, feature: opts.feature as string, text: opts.text as string, priority: opts.priority as string, automation: opts.manual ? 'manual' : opts.automated ? 'automated' : undefined });
      cs.forEach((c) => out(`${c.id}  ${c.priority}  ${c.automation === 'automated' ? 'auto  ' : 'manual'}  ${c.title}`));
      out(`${cs.length} test case(s)`);
      return 0;
    }
    case 'plan':
      out(planText(planRun(p, runRequest(opts))));
      return 0;
    case 'run': {
      const plan = planRun(p, runRequest(opts));
      out(planText(plan) + '\n');
      const r = await runLocal(plan, { headed: opts.headed === true, onLine: out });
      if (!r.results) {
        out(`Playwright ended with code ${r.code} and wrote no results.`);
        return 1;
      }
      out('\n' + summaryText(r.results));
      return r.results.totals.failed ? 1 : 0;
    }
    case 'gh': {
      const plan = planRun(p, runRequest(opts));
      out(planText(plan));
      const r = await runOnGitHub(plan);
      out(`Started: run ${r.id}\n${r.url}`);
      if (opts.wait !== true) return 0;
      for (;;) {
        await new Promise((res) => setTimeout(res, 20_000));
        const s = gitHubResults(r.id);
        if (s.status !== 'completed') {
          out(`… ${s.status.replace('_', ' ')}`);
          continue;
        }
        out(s.results ? summaryText(s.results, `${s.conclusion}: `) : `Finished (${s.conclusion}), no QA Forge results.`);
        return s.conclusion === 'success' ? 0 : 1;
      }
    }
    case 'gh-results': {
      if (!/^\d+$/.test(pos[0] ?? '')) throw new Error('Give the run id: npm run qa -- gh-results 1234567890');
      const s = gitHubResults(Number(pos[0]));
      out(s.status !== 'completed' ? `Run is ${s.status.replace('_', ' ')}. ${s.url}` : s.results ? summaryText(s.results, `${s.conclusion}: `) : `Finished (${s.conclusion}), no QA Forge results.`);
      return s.status === 'completed' && s.conclusion !== 'success' ? 1 : 0;
    }
    case 'results': {
      const r = lastLocalResults();
      out(r ? summaryText(r) : 'No results on this PC yet.');
      return r && !r.totals.failed ? 0 : 1;
    }
    default:
      out(HELP);
      return cmd === 'help' || cmd === '--help' ? 0 : 1;
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (e: Error) => {
      process.stderr.write(`✗ ${e.message}\n`);
      process.exit(1);
    },
  );
}
