/**
 * QA Forge MCP server for this project (G16 / M8). Lets Claude Code, Codex, Cursor or any MCP client
 * list test cases and suites, run tests (this PC or GitHub Actions) and read results in plain words.
 *
 * Start: `npx tsx scripts/qa-forge/mcp.ts` (stdio). Registered for Claude Code in .mcp.json as "qa-forge".
 * No extra packages: the MCP stdio protocol is newline-delimited JSON-RPC 2.0.
 */
import * as readline from 'readline';
import { findCases, gitHubResults, lastLocalResults, loadProject, planRun, planText, runLocal, runOnGitHub, summaryText, type CaseFilter, type RunRequest } from './core';

const VERSION = '1.0.0';

type Json = Record<string, unknown>;
interface Tool {
  name: string;
  description: string;
  inputSchema: Json;
  run: (a: Json) => Promise<string>;
}

const str = { type: 'string' };
const runProps = {
  suite: { ...str, description: 'Suite name from suites.json (e.g. sanity, regression). Default sanity.' },
  ids: { type: 'array', items: str, description: 'Test case ids instead of a suite, e.g. ["TC-HOME-001"].' },
  env: { ...str, description: 'Environment name from qa-forge.project.json, or a website address. Default: the project website.' },
  browsers: { type: 'array', items: { enum: ['chromium', 'mobile-chrome', 'webkit', 'mobile-safari', 'firefox'] } },
  allowDestructive: { type: 'boolean', description: 'Production only: also run @destructive tests (they change real data). Ask the user first.' },
};
const toRun = (a: Json): RunRequest => ({ suite: a.suite as string | undefined, ids: a.ids as string[] | undefined, env: a.env as string | undefined, browsers: a.browsers as string[] | undefined, allowDestructive: a.allowDestructive === true });

export const TOOLS: Tool[] = [
  {
    name: 'project_info',
    description: 'The QA project: name, website, environments (and which are production), suites and how many test cases each has.',
    inputSchema: { type: 'object', properties: {} },
    run: async () => {
      const p = loadProject();
      const suites = Object.entries(p.suites).map(([n, s]) => `- ${n}: ${findCases(p, { suite: n }).length} cases${s.description ? ` — ${s.description}` : ''}${s.browsers ? ` (browsers: ${s.browsers.join(', ')})` : ''}`);
      const envs = p.environments.map((e) => `- ${e.name}: ${e.baseUrl}${e.production ? ' (production: safety rules on)' : ''}${e.suites ? ` — only ${e.suites.join(', ')}` : ''}`);
      return [`Project: ${p.name}`, `Website: ${p.baseUrl}`, `Test cases: ${p.cases.length} (${p.cases.filter((c) => c.automation === 'automated').length} automated)`, 'Environments:', ...envs, 'Suites:', ...suites, ...(p.problems.length ? ['Problems:', ...p.problems] : [])].join('\n');
    },
  },
  {
    name: 'list_test_cases',
    description: 'Find test cases by text, page, feature, suite, priority or automation. Returns id, title, priority, page and whether automated.',
    inputSchema: { type: 'object', properties: { text: str, page: str, feature: str, suite: str, priority: { enum: ['p0', 'p1', 'p2'] }, automation: { enum: ['automated', 'manual'] } } },
    run: async (a) => {
      const cases = findCases(loadProject(), a as CaseFilter);
      if (!cases.length) return 'No test cases match.';
      return `${cases.length} test case(s):\n` + cases.map((c) => `${c.id} [${c.priority}${c.automation === 'automated' ? '' : ', manual'}] ${c.title} (${c.page}/${c.feature})${c.knownBug ? ` 🐞 ${c.knownBug}` : ''}`).join('\n');
    },
  },
  {
    name: 'get_test_case',
    description: 'One test case in full: steps, expected result, spec file, known bug.',
    inputSchema: { type: 'object', properties: { id: str }, required: ['id'] },
    run: async (a) => {
      const tc = loadProject().cases.find((c) => c.id === a.id);
      if (!tc) throw new Error(`No test case ${String(a.id)}.`);
      const { file, ...rest } = tc;
      return JSON.stringify({ ...rest, file }, null, 2);
    },
  },
  {
    name: 'plan_run',
    description: 'What a run would do (which tests, which website, what the production safety rules leave out) without running anything. Use before run_tests.',
    inputSchema: { type: 'object', properties: runProps },
    run: async (a) => planText(planRun(loadProject(), toRun(a))),
  },
  {
    name: 'run_tests',
    description: 'Run tests on this PC (headless Playwright, waits until done, usually 1–10 min) and return the results with plain failure reasons. On production, @payment never runs and @destructive only with allowDestructive.',
    inputSchema: { type: 'object', properties: runProps },
    run: async (a) => {
      const plan = planRun(loadProject(), toRun(a));
      const r = await runLocal(plan);
      return `${planText(plan)}\n\n${r.results ? summaryText(r.results) : `Playwright ended with code ${r.code} and wrote no results.`}`;
    },
  },
  {
    name: 'run_on_github',
    description: 'Start the run on GitHub Actions (needs the GitHub CLI `gh`, signed in). Returns the run id; read it later with github_results.',
    inputSchema: { type: 'object', properties: runProps },
    run: async (a) => {
      const plan = planRun(loadProject(), toRun(a));
      const r = await runOnGitHub(plan);
      return `${planText(plan)}\n\nStarted on GitHub Actions: run ${r.id}\n${r.url}\nAsk for github_results with id ${r.id} in a few minutes.`;
    },
  },
  {
    name: 'github_results',
    description: "A GitHub Actions run's status, and its results once finished.",
    inputSchema: { type: 'object', properties: { id: { type: 'number' } }, required: ['id'] },
    run: async (a) => {
      const r = gitHubResults(Number(a.id));
      if (r.status !== 'completed') return `Run ${String(a.id)} is ${r.status.replace('_', ' ')}. ${r.url}`;
      return r.results ? `${summaryText(r.results, `Run ${String(a.id)} (${r.conclusion}): `)}\n${r.url}` : `Run ${String(a.id)} finished (${r.conclusion}) but has no QA Forge results. ${r.url}`;
    },
  },
  {
    name: 'last_results',
    description: 'The results of the last run on this PC (results/results.json), with plain failure reasons.',
    inputSchema: { type: 'object', properties: {} },
    run: async () => {
      const r = lastLocalResults();
      return r ? summaryText(r) : 'No results on this PC yet. Use run_tests first.';
    },
  },
];

const reply = (id: unknown, result: unknown): string => JSON.stringify({ jsonrpc: '2.0', id, result });
const fail = (id: unknown, code: number, message: string): string => JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } });

/** One JSON-RPC message in, one reply out (null for notifications). Exported for tests. */
export async function handle(msg: { id?: unknown; method?: string; params?: Json }): Promise<string | null> {
  const { id, method, params = {} } = msg;
  if (id === undefined || id === null) return null; // notifications (initialized, cancelled…)
  switch (method) {
    case 'initialize':
      return reply(id, { protocolVersion: typeof params.protocolVersion === 'string' ? params.protocolVersion : '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'qa-forge', version: VERSION }, instructions: 'QA Forge tools for this Playwright project. Call plan_run before run_tests, and ask the user before allowDestructive on production.' });
    case 'ping':
      return reply(id, {});
    case 'tools/list':
      return reply(id, { tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) });
    case 'tools/call': {
      const tool = TOOLS.find((t) => t.name === params.name);
      if (!tool) return fail(id, -32602, `Unknown tool: ${String(params.name)}`);
      try {
        return reply(id, { content: [{ type: 'text', text: await tool.run((params.arguments as Json) ?? {}) }] });
      } catch (e) {
        return reply(id, { content: [{ type: 'text', text: (e as Error).message }], isError: true });
      }
    }
    default:
      return fail(id, -32601, `Method not found: ${String(method)}`);
  }
}

if (require.main === module) {
  const rl = readline.createInterface({ input: process.stdin });
  rl.on('line', (line) => {
    if (!line.trim()) return;
    let msg: Json;
    try {
      msg = JSON.parse(line) as Json;
    } catch {
      process.stdout.write(fail(null, -32700, 'Parse error') + '\n');
      return;
    }
    void handle(msg).then((out) => out && process.stdout.write(out + '\n'));
  });
}
