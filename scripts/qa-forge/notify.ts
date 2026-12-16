/**
 * QA Forge alerts (G2): after a run, send a short summary to the team's channels.
 *
 * Channels (set only the ones you use, as GitHub Actions secrets; all free):
 *   SLACK_WEBHOOK_URL      Slack "Incoming Webhook"
 *   TEAMS_WEBHOOK_URL      Microsoft Teams "Workflows" webhook (Post to a channel when a webhook request is received)
 *   DISCORD_WEBHOOK_URL    Discord channel webhook
 *   TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID   a Telegram bot (from @BotFather) and the chat to post in
 *   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, ALERT_EMAIL_TO   e-mail through your own SMTP (e.g. Gmail app password)
 *
 * When: qa-forge.project.json → "alerts": { "on": "failures" | "always" | "never" } (default: failures),
 * or the ALERT_ON variable. With "failures" an alert goes out only when something failed (or no tests ran),
 * so a quiet channel means "all good".
 *
 * Usage: npx tsx scripts/qa-forge/notify.ts [results.json]   (the workflow runs it after every run)
 * Never fails the run: problems are printed and the exit code stays 0.
 */
import * as fs from 'fs';
import * as path from 'path';
import { cleanPassed, lastLocalResults, loadProject, ROOT, type Results } from './core';

export interface Alert {
  title: string;
  ok: boolean;
  lines: string[];
  url: string;
}

export type AlertOn = 'failures' | 'always' | 'never';

export function alertOn(root = ROOT): AlertOn {
  const env = process.env.ALERT_ON?.trim().toLowerCase();
  let fromFile: string | undefined;
  try {
    fromFile = (JSON.parse(fs.readFileSync(path.join(root, 'qa-forge.project.json'), 'utf8')) as { alerts?: { on?: string } }).alerts?.on;
  } catch {
    /* no manifest */
  }
  const v = env || fromFile || 'failures';
  return v === 'always' || v === 'never' ? v : 'failures';
}

const WHY: Record<string, string> = { schedule: 'nightly', pull_request: 'pull request', push: 'push', workflow_dispatch: 'started by hand', deployment_status: 'after a deployment', repository_dispatch: 'after a deployment' };

/** The message: one line of totals, then up to 10 failures with plain reasons. */
export function buildAlert(r: Results, ctx: { project: string; suite: string; site: string; event?: string; url: string; label?: string }): Alert {
  const t = r.totals;
  const ran = t.total - t.skipped;
  const ok = t.failed === 0 && ran > 0;
  const qaForge = ctx.label?.startsWith('QA Forge · ');
  const why = qaForge ? 'started in QA Forge' : WHY[ctx.event ?? ''] ?? ctx.event ?? '';
  const title = `${ok ? '✅' : '❌'} ${ctx.project} · ${ctx.suite}${why ? ` (${why})` : ''}: ${ran ? `${cleanPassed(t)}/${ran} passed` : 'no tests ran'}${t.failed ? `, ${t.failed} failed` : ''}`;
  const lines: string[] = [`Site: ${ctx.site}`];
  if (t.flaky) lines.push(`${t.flaky} flaky (passed on a retry)`);
  if (t.skipped) lines.push(`${t.skipped} skipped`);
  const failed = r.cases.filter((c) => c.status === 'failed');
  for (const c of failed.slice(0, 10)) lines.push(`✗ ${c.title.replace(/\s+@\S+/g, '')} [${c.browser}]: ${c.reason ?? 'failed'}`);
  if (failed.length > 10) lines.push(`…and ${failed.length - 10} more`);
  const bugs = r.cases.filter((c) => c.knownBug && c.status === 'passed').length;
  if (bugs) lines.push(`🐞 ${bugs} known bug${bugs > 1 ? 's' : ''} still there`);
  return { title, ok, lines, url: ctx.url };
}

const text = (a: Alert): string => [a.title, ...a.lines, `Report: ${a.url}`].join('\n');

type Sender = { name: string; send: (a: Alert) => Promise<void> };

async function post(url: string, body: unknown): Promise<void> {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
}

/** The channels that are set up (from the environment). */
export function senders(env: NodeJS.ProcessEnv = process.env): Sender[] {
  const s: Sender[] = [];
  if (env.SLACK_WEBHOOK_URL) s.push({ name: 'Slack', send: (a) => post(env.SLACK_WEBHOOK_URL!, { text: `*${a.title}*\n${a.lines.join('\n')}\n<${a.url}|Open the run>` }) });
  if (env.TEAMS_WEBHOOK_URL)
    s.push({
      name: 'Teams',
      send: (a) =>
        post(env.TEAMS_WEBHOOK_URL!, {
          type: 'message',
          attachments: [
            {
              contentType: 'application/vnd.microsoft.card.adaptive',
              content: {
                $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
                type: 'AdaptiveCard',
                version: '1.4',
                body: [{ type: 'TextBlock', text: a.title, weight: 'Bolder', wrap: true, color: a.ok ? 'Good' : 'Attention' }, ...a.lines.map((l) => ({ type: 'TextBlock', text: l, wrap: true, spacing: 'None' }))],
                actions: [{ type: 'Action.OpenUrl', title: 'Open the run', url: a.url }],
              },
            },
          ],
        }),
    });
  if (env.DISCORD_WEBHOOK_URL) s.push({ name: 'Discord', send: (a) => post(env.DISCORD_WEBHOOK_URL!, { content: text(a).slice(0, 1990) }) });
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    const api = env.TELEGRAM_API ?? 'https://api.telegram.org';
    s.push({ name: 'Telegram', send: (a) => post(`${api}/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, { chat_id: env.TELEGRAM_CHAT_ID, text: text(a).slice(0, 4000), disable_web_page_preview: true }) });
  }
  if (env.SMTP_HOST && env.ALERT_EMAIL_TO) {
    s.push({
      name: 'E-mail',
      send: async (a) => {
        const nodemailer = await import('nodemailer');
        const port = Number(env.SMTP_PORT || 587);
        const t = nodemailer.createTransport({ host: env.SMTP_HOST, port, secure: port === 465, ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } } : {}) });
        await t.sendMail({ from: env.ALERT_EMAIL_FROM || env.SMTP_USER || 'qa-forge@localhost', to: env.ALERT_EMAIL_TO, subject: a.title, text: text(a) });
      },
    });
  }
  return s;
}

/** Send (or not, per "alerts.on"). Returns what happened, one line per channel. */
export async function notify(r: Results | null, ctx: Parameters<typeof buildAlert>[1], on: AlertOn, env: NodeJS.ProcessEnv = process.env): Promise<string[]> {
  const list = senders(env);
  if (!list.length) return ['No alert channel set up (see scripts/qa-forge/notify.ts).'];
  if (on === 'never') return ['Alerts are off (alerts.on = never).'];
  const results: Results = r ?? { totals: { total: 0, passed: 0, failed: 1, flaky: 0, skipped: 0 }, cases: [] };
  const alert = buildAlert(results, ctx);
  if (!r) alert.lines.unshift('The run produced no results (it failed before the tests, e.g. installing or the test-case check).');
  if (alert.ok && on === 'failures') return ['All passed: no alert (alerts.on = failures).'];
  const out: string[] = [];
  for (const s of list) {
    try {
      await s.send(alert);
      out.push(`${s.name}: sent`);
    } catch (e) {
      out.push(`${s.name}: not sent (${(e as Error).message})`);
    }
  }
  return out;
}

if (require.main === module) {
  const file = process.argv[2] ?? path.join(ROOT, 'results', 'results.json');
  const p = loadProject();
  const server = process.env.GITHUB_SERVER_URL ?? 'https://github.com';
  const url = process.env.GITHUB_REPOSITORY && process.env.GITHUB_RUN_ID ? `${server}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` : path.join(ROOT, 'playwright-report', 'index.html');
  notify(lastLocalResults(file), { project: p.name, suite: process.env.SUITE || 'tests', site: process.env.BASE_URL || p.baseUrl, event: process.env.GITHUB_EVENT_NAME, url, label: process.env.RUN_LABEL }, alertOn())
    .then((lines) => lines.forEach((l) => console.log(`[alerts] ${l}`)))
    .catch((e: Error) => console.log(`[alerts] ${e.message}`));
}
