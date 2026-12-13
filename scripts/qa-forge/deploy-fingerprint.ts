/**
 * G3: a fingerprint of the deployed site version, used by .github/workflows/deploy-watch.yml.
 *
 * A deployment changes the site's script and style files (build ids, hashed names, e.g. Magento's
 * /static/version1712345678/ or Next.js' /_next/static/<build>/). The page is fetched twice and only the
 * same-site asset URLs that appear both times are kept, so per-request noise (timestamps, nonces,
 * analytics) never looks like a deployment. If the site has a version endpoint, set DEPLOY_VERSION_URL
 * and its body is used instead.
 *
 * Prints: fp=<16 hex chars> and a line describing what was used. Exit 1 if the page can't be read.
 */
import { createHash } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { loadProject, ROOT } from './core';

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 QA-Forge-deploy-watch';

async function get(url: string): Promise<string> {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html,*/*' }, redirect: 'follow' });
  if (!res.ok) throw new Error(`${url} answered HTTP ${res.status}`);
  return res.text();
}

/** Same-site script / stylesheet / modulepreload URLs in the page. */
export function assetUrls(html: string, pageUrl: string): string[] {
  const host = new URL(pageUrl).hostname.replace(/^www\./, '');
  const out = new Set<string>();
  const re = /<(script|link)\b[^>]*?\s(src|href)\s*=\s*["']([^"']+)["'][^>]*>/gi;
  for (const m of html.matchAll(re)) {
    const tag = m[0].toLowerCase();
    if (m[1].toLowerCase() === 'link' && !/rel\s*=\s*["']?(stylesheet|modulepreload|preload)/.test(tag)) continue;
    let u: URL;
    try {
      u = new URL(m[3].replace(/&amp;/g, '&'), pageUrl);
    } catch {
      continue;
    }
    const h = u.hostname.replace(/^www\./, '');
    if (h !== host && !h.endsWith('.' + host)) continue; // third-party (analytics, tag managers) is noise
    out.add(u.pathname + u.search);
  }
  return [...out].sort();
}

export function fingerprintOf(parts: string[]): string {
  return createHash('sha256').update(parts.join('\n')).digest('hex').slice(0, 16);
}

export async function siteFingerprint(pageUrl: string, versionUrl?: string): Promise<{ fp: string; used: string }> {
  if (versionUrl) {
    const body = (await get(versionUrl)).trim();
    return { fp: fingerprintOf([body]), used: `version endpoint ${versionUrl}` };
  }
  const a = assetUrls(await get(pageUrl), pageUrl);
  await new Promise((r) => setTimeout(r, 2000));
  const b = new Set(assetUrls(await get(pageUrl), pageUrl));
  const stable = a.filter((x) => b.has(x));
  if (!stable.length) throw new Error(`No same-site script or style files found on ${pageUrl}; set DEPLOY_VERSION_URL to a page that shows the site version.`);
  return { fp: fingerprintOf(stable), used: `${stable.length} script/style files on ${pageUrl}${a.length > stable.length ? ` (${a.length - stable.length} changing ones ignored)` : ''}` };
}

if (require.main === module) {
  const p = loadProject();
  const base = (process.env.BASE_URL || p.baseUrl).replace(/\/$/, '');
  let home = '/';
  try {
    home = (JSON.parse(fs.readFileSync(path.join(ROOT, 'qa-forge.project.json'), 'utf8')) as { project?: { homePath?: string } }).project?.homePath || '/';
  } catch {
    /* default */
  }
  siteFingerprint(base + (home.startsWith('/') ? home : '/' + home), process.env.DEPLOY_VERSION_URL || undefined)
    .then(({ fp, used }) => {
      console.log(`Site version from ${used}: ${fp}`);
      if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `fp=${fp}\n`);
    })
    .catch((e: Error) => {
      console.error(e.message);
      process.exitCode = 1;
    });
}
