import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

const root = path.resolve(__dirname, '../..');
dotenv.config({ path: path.join(root, '.env'), quiet: true } as dotenv.DotenvConfigOptions);

type Manifest = {
  project?: { name?: string; baseUrl?: string; homePath?: string; locale?: string; pageLoadSlaMs?: number };
  environments?: { name: string; baseUrl: string }[];
  siteProfile?: { language?: string };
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
