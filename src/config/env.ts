import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

const root = path.resolve(__dirname, '../..');
dotenv.config({ path: path.join(root, '.env'), quiet: true } as dotenv.DotenvConfigOptions);

type Manifest = {
  project?: { name?: string; baseUrl?: string; homePath?: string; locale?: string; pageLoadSlaMs?: number };
};

/** qa-forge.project.json: project defaults written by the QA Forge extension. */
function readManifest(): Manifest {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, 'qa-forge.project.json'), 'utf8')) as Manifest;
  } catch {
    return {};
  }
}

const project = readManifest().project ?? {};

function read(name: string, fallback = ''): string {
  return process.env[name]?.trim() || fallback;
}

/**
 * Single place to read settings. Priority: environment (.env / CI) → qa-forge.project.json → default.
 * Never hard-code URLs or secrets in tests.
 */
export const env = {
  projectName: project.name ?? 'Project',
  baseUrl: read('BASE_URL', project.baseUrl ?? 'https://example.com'),
  pagePath: read('PAGE_PATH', project.homePath ?? '/'),
  locale: read('LOCALE', project.locale ?? 'en-US'),
  loadSlaMs: Number(read('PAGE_LOAD_SLA_MS', String(project.pageLoadSlaMs ?? 5000))),
  /** The sign-in page (for tests tagged @auth). */
  loginPath: read('LOGIN_PATH', (project as { loginPath?: string }).loginPath ?? '/login'),
  user: {
    email: read('TEST_USER_EMAIL'),
    password: read('TEST_USER_PASSWORD'),
  },
  stepScreenshots: read('STEP_SCREENSHOTS', 'true') === 'true',
  ai: {
    provider: read('AI_PROVIDER', 'groq'),
    groqKey: read('GROQ_API_KEY'),
    openrouterKey: read('OPENROUTER_API_KEY'),
  },
};

export const hasUser = (): boolean => Boolean(env.user.email && env.user.password);
