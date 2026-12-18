import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

const root = path.resolve(__dirname, '../..');
dotenv.config({ path: path.join(root, '.env'), quiet: true } as dotenv.DotenvConfigOptions);

type Manifest = {
  project?: { name?: string; baseUrl?: string; homePath?: string; locale?: string; pageLoadSlaMs?: number };
  environments?: { name: string; baseUrl: string; production?: boolean }[];
  siteProfile?: { language?: string; networkAllow?: string[] };
};

/** qa-forge.project.json: project defaults written by the QA Forge extension. */
function readManifest(): Manifest {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, 'qa-forge.project.json'), 'utf8')) as Manifest;
  } catch {
    return {};
  }
}

const manifest = readManifest();
const project = manifest.project ?? {};

function read(name: string, fallback = ''): string {
  return process.env[name]?.trim() || fallback;
}

/** Which saved environment BASE_URL points at (qa, dev, staging, uat …), by host; '' when none matches. */
function envNameOf(baseUrl: string): string {
  const host = (u: string): string => {
    try {
      return new URL(u).host;
    } catch {
      return '';
    }
  };
  return (manifest.environments ?? []).find((e) => host(e.baseUrl) && host(e.baseUrl) === host(baseUrl))?.name ?? '';
}
const baseUrl = read('BASE_URL', project.baseUrl ?? 'https://example.com');

const TEST_WORD = /^(staging|stage|stg|dev|develop|qa|test|testing|uat|preview|sandbox|demo|preprod|pre-prod)$/i;
/**
 * Is BASE_URL the live (production) site? The project's environments decide; the main website is production;
 * anything else is production unless its host clearly names a test environment (qa.shop.com, uat-shop.example.com).
 * The site name or ending never counts: shop.qa (Qatar), dev.to and demo-shop.com are production.
 */
export function isProduction(url: string): boolean {
  const hostOf = (u: string): string => {
    try {
      return new URL(u).hostname.toLowerCase();
    } catch {
      return '';
    }
  };
  const host = hostOf(url);
  const saved = (manifest.environments ?? []).find((e) => hostOf(e.baseUrl) === host);
  if (saved && typeof saved.production === 'boolean' && host !== hostOf(project.baseUrl ?? '')) return saved.production;
  if (host === hostOf(project.baseUrl ?? '')) return true;
  if (/^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|0\.0\.0\.0)$|\.(test|local|localhost|internal)$/.test(host)) return false;
  const labels = host.split('.');
  const tld = labels.length >= 3 && /^(com|co|org|net|gov|edu|ac|ltd|plc)$/.test(labels[labels.length - 2]) && labels[labels.length - 1].length === 2 ? 2 : 1;
  const sub = labels.slice(0, Math.max(0, labels.length - tld - 1));
  return !sub.some((l) => TEST_WORD.test(l) || l.split('-').some((part, i, all) => (i === 0 || i === all.length - 1) && TEST_WORD.test(part)));
}
const envName = read('QA_ENV', envNameOf(baseUrl)).toLowerCase();
const suffix = envName.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
/** One test account per environment: TEST_USER_EMAIL_QA beats TEST_USER_EMAIL when running on "qa". */
const readUser = (name: string): string => (suffix ? read(`${name}_${suffix}`) : '') || read(name);

/**
 * Single place to read settings. Priority: environment (.env / CI) → qa-forge.project.json → default.
 * Never hard-code URLs or secrets in tests.
 */
export const env = {
  projectName: project.name ?? 'Project',
  baseUrl,
  /** The saved environment being tested (from BASE_URL or QA_ENV), e.g. "qa"; '' when unknown. */
  envName,
  /** BASE_URL is the live site: order / payment requests are stopped (src/fixtures/production-guard.ts). */
  production: isProduction(baseUrl),
  /** Addresses the production guard may let through (siteProfile.networkAllow in qa-forge.project.json). */
  networkAllow: (manifest.siteProfile?.networkAllow ?? []).map(String),
  pagePath: read('PAGE_PATH', project.homePath ?? '/'),
  // the site's own language (site profile) when no locale is set, so dates / numbers / texts match the site
  locale: read('LOCALE', project.locale ?? manifest.siteProfile?.language ?? 'en-US'),
  loadSlaMs: Number(read('PAGE_LOAD_SLA_MS', String(project.pageLoadSlaMs ?? 5000))),
  /** The sign-in page (for tests tagged @auth). */
  loginPath: read('LOGIN_PATH', (project as { loginPath?: string }).loginPath ?? '/login'),
  user: {
    email: readUser('TEST_USER_EMAIL'),
    password: readUser('TEST_USER_PASSWORD'),
  },
  stepScreenshots: read('STEP_SCREENSHOTS', 'true') === 'true',
  ai: {
    provider: read('AI_PROVIDER', 'groq'),
    groqKey: read('GROQ_API_KEY'),
    openrouterKey: read('OPENROUTER_API_KEY'),
  },
};

export const hasUser = (): boolean => Boolean(env.user.email && env.user.password);
