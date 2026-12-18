/**
 * Unit tests for the framework helpers (no browser, no site): `npm run test:framework`.
 * Each test is Arrange / Act / Assert like every test in the project.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { factory, seeded } from './data/factory';
import { dataRows, parseCsv } from './data/rows';
import { DataError, kindOf, SetupError } from './utils/errors';
import { priceToNumber } from './utils/ui';

test('priceToNumber reads prices in any format', () => {
  // Arrange
  const cases: [string, number][] = [['SAR 1,299.00', 1299], ['1.299,00 €', 1299], ['₹ 2,49,999', 249999], ['$5', 5], ['AED 49.95', 49.95]];
  // Act
  const got = cases.map(([t]) => priceToNumber(t));
  // Assert
  assert.deepEqual(got, cases.map(([, n]) => n));
  assert.throws(() => priceToNumber('Sold out'));
});

test('the factory is unique per call and reproducible from a seed', () => {
  // Arrange
  const a = factory('TC-X-001');
  const b = factory('TC-X-001');
  // Act
  const people = [a.person(), b.person()];
  const emails = [a.email(), a.email()];
  // Assert
  assert.deepEqual(people[0], people[1]);
  assert.notEqual(emails[0], emails[1]);
  assert.match(emails[0], /^qa-[a-z0-9]+@example\.com$/);
  assert.equal(seeded(7)(), seeded(7)());
});

test('CSV rows: header, quotes, commas and line breaks', () => {
  // Arrange
  const csv = 'keyword,expected\n"Retro, Camera","LEGO ""Retro"" Camera"\r\nbumblebee,Bumblebee\n\n';
  // Act
  const rows = parseCsv(csv);
  // Assert
  assert.deepEqual(rows, [{ keyword: 'Retro, Camera', expected: 'LEGO "Retro" Camera' }, { keyword: 'bumblebee', expected: 'Bumblebee' }]);
});

test('dataRows reads CSV or JSON and explains a missing file', () => {
  // Arrange
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rows-'));
  fs.writeFileSync(path.join(dir, 'a.json'), JSON.stringify([{ n: 1 }]));
  // Act
  const rows = dataRows('a', dir);
  // Assert
  assert.deepEqual(rows, [{ n: '1' }]);
  assert.throws(() => dataRows('missing', dir), DataError);
});

test('error kinds tell setup problems from site changes', () => {
  // Arrange
  const e = new SetupError('TEST_OTP is not set');
  // Act
  const kinds = [kindOf(e), kindOf(new Error('x'))];
  // Assert
  assert.deepEqual(kinds, ['setup', 'other']);
  assert.match(e.message, /TEST_OTP is not set → Set it in \.env/);
});

test('the API client only reads on production, judged by the address it calls', async () => {
  // Arrange
  const { ApiClient } = await import('./api/ApiClient');
  const { env } = await import('./config/env');
  const { ProductionGuardError } = await import('./utils/errors');
  const calls: string[] = [];
  const request = { fetch: async (p: string, o: { method: string }) => (calls.push(`${o.method} ${p}`), { status: () => 200, ok: () => true, url: () => p }) };
  const api = new ApiClient(request as never);
  const live = env.baseUrl; // the project's own website: production
  const wasProduction = env.production;
  const staging = 'https://staging.shop-under-test.example/';
  const setSite = (baseUrl: string, production: boolean): void => void Object.assign(env, { baseUrl, production });
  try {
    // Act: on the live site, then on a test site that calls the live site by its full address
    await api.get('/products');
    const writeLive = api.post('/cart', { sku: 1 });
    setSite(staging, false);
    await api.post('/cart', { sku: 2 });
    const writeLiveFromStaging = api.post(new URL('/cart', live).href, { sku: 3 });
    // Assert
    assert.equal(wasProduction, true);
    await assert.rejects(writeLive, ProductionGuardError);
    await assert.rejects(writeLiveFromStaging, ProductionGuardError);
    assert.deepEqual(calls, ['GET /products', 'POST /cart']);
  } finally {
    setSite(live, wasProduction);
  }
});

test('Allure PDF rows: an "unknown" result is counted as broken', async () => {
  // Arrange
  const { rowsOf } = await import('../scripts/qa-forge/allure-report');
  // Act
  const rows = rowsOf([{ uuid: 'u1', historyId: 'u', name: 'T u', status: 'unknown', start: 0, stop: 1, labels: [] }]);
  // Assert
  assert.equal(rows[0].status, 'broken');
});

test('Allure PDF rows: the last try counts, a pass after a failure is flaky', async () => {
  // Arrange
  const { rowsOf } = await import('../scripts/qa-forge/allure-report');
  const r = (status: string, stop: number, historyId = 'a') => ({ uuid: `${historyId}${stop}`, historyId, name: `T ${historyId}`, status, start: stop - 1000, stop, labels: [{ name: 'parentSuite', value: 'chromium' }, { name: 'subSuite', value: 'search' }] });
  // Act
  const rows = rowsOf([r('failed', 1), r('passed', 2), r('failed', 3, 'b')]);
  // Assert
  assert.deepEqual(rows.map((x) => [x.name, x.status, x.tries, x.suite]), [['T a', 'flaky', 2, 'search'], ['T b', 'failed', 1, 'search']]);
});
