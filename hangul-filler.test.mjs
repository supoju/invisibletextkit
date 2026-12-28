import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import worker, {DEV, DOMAIN} from './worker-domain.mjs';
import {createCopyController} from './dist/controller.mjs';
import {event, inspect} from './dist/core.mjs';

const path = '/hangul-filler';
const read = file => readFileSync(new URL('./dist/' + file, import.meta.url));
const env = {ASSETS: {async fetch(request) {
  try { return new Response(read(new URL(request.url).pathname.slice(1))); }
  catch { return new Response(null, {status: 404}); }
}}};
const get = (host, target, method = 'GET') => worker.fetch(new Request('https://' + host + target, {method}), env);

test('guide inventory, metadata, actual samples and English navigation', async () => {
  const manifest = JSON.parse(readFileSync(new URL('./build-manifest-zalgo.json', import.meta.url), 'utf8'));
  const built = read('hangul-filler.html').toString();
  for (const file of ['hangul-filler.html', 'text-cleaner.html']) {
    assert.equal(manifest.files[file], createHash('sha256').update(read(file)).digest('hex'));
  }
  for (const host of [DOMAIN, DEV]) {
    const response = await get(host, path);
    assert.equal(response.status, 200);
    const html = await response.text();
    if (host === DEV) assert.equal(html, built);
    assert.match(html, /<html lang="en">/);
    for (const pattern of [/<title>([^<]+)<\/title>/g, /<meta name="description" content="([^"]+)">/g]) {
      const matches = [...html.matchAll(pattern)];
      assert.equal(matches.length, 1);
      assert.match(matches[0][1], /Hangul Filler U\+3164.*identify.*copy.*verify.*past|Hangul Filler U\+3164.*identify.*copy.*verify.*past/i);
    }
    assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m => m[1]), ['https://' + host + path]);
    const samples = [...html.matchAll(/\[<span data-hf-sample>([^<]*)<\/span>\]<\/code> — <span data-hf-count>(\d+)<\/span>/g)];
    assert.deepEqual(samples.map(m => Array.from(m[1], ch => ch.codePointAt(0))), [[0x3164], [0x20], []]);
    assert.deepEqual(samples.map(m => Number(m[2])), [1, 1, 0]);
    const cleaner = await get(host, '/text-cleaner');
    assert.equal(cleaner.status, 200);
    const entry = (await cleaner.text()).match(/<p>[^<]*<a href="(\/hangul-filler)">identify, copy and verify Hangul Filler \(U\+3164\)<\/a>[^<]*<\/p>/);
    assert.equal(entry?.[1], path);
    const links = [...html.matchAll(/<a href="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(links, ['/#copy-form', '/#inspect']);
    for (const link of links) {
      const target = new URL(link, 'https://' + host);
      const destination = await get(host, target.pathname);
      assert.equal(destination.status, 200);
      const home = await destination.text();
      assert.equal(home.split('id="' + target.hash.slice(1) + '"').length, 2);
      if (target.hash === '#inspect') assert.match(home, /<textarea\b[^>]*\bid="inspection"/);
    }
    const redirect = await get(host, path + '/?from=guide');
    assert.equal(redirect.status, 308);
    assert.equal(redirect.headers.get('location'), path + '?from=guide');
    const missing = await get(host, path + '.html');
    assert.equal(missing.status, 404);
    assert.match(missing.headers.get('x-robots-tag'), /noindex/);
  }
  const unavailable = await worker.fetch(new Request('https://' + DOMAIN + path), {ASSETS: {fetch: async () => new Response(null, {status: 404})}});
  assert.equal(unavailable.status, 503);
  assert.match(unavailable.headers.get('x-robots-tag'), /noindex/);
});

test('built controller sends exactly one Hangul Filler on default generate-and-copy', () => {
  const writes = [];
  const controller = createCopyController({
    render() {}, schedule() { return 0; }, cancel() {},
    modernWrite(text) { writes.push(text); },
  });
  assert.equal(controller.dispatch(event('generate_copy')).error, null);
  assert.deepEqual(writes, ['\u3164']);
  const result = inspect({text: writes[0]});
  assert.equal(result.code_point_count, 1);
  assert.deepEqual(result.displayed_code_points.map(row => row.code_point), ['U+3164']);
  controller.destroy();
});

test('browser QA: follow the preview guide, copy the default and paste into the checker', async t => {
  let chromium;
  try { ({chromium} = await import('playwright')); }
  catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    return t.skip('Requires the browser QA environment with Playwright');
  }
  const browser = await chromium.launch({headless: true});
  t.after(() => browser.close());
  const context = await browser.newContext({permissions: ['clipboard-read', 'clipboard-write']});
  const page = await context.newPage();
  const origin = 'https://' + DEV;
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/api/_site/events') return route.fulfill({status: 204});
    const response = await get(DEV, url.pathname + url.search, request.method());
    return route.fulfill({status: response.status, headers: Object.fromEntries(response.headers), body: Buffer.from(await response.arrayBuffer())});
  });
  await page.goto(origin + '/text-cleaner');
  const guide = page.getByRole('link', {name: 'identify, copy and verify Hangul Filler (U+3164)', exact: true});
  const [response] = await Promise.all([page.waitForResponse(origin + path), guide.click()]);
  assert.equal(response.status(), 200);
  assert.equal(response.headers()['x-robots-tag'], 'noindex, nofollow');
  assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex, nofollow');
  const checkerLink = await page.getByRole('link', {name: 'local paste checker', exact: true}).getAttribute('href');
  await page.getByRole('link', {name: 'invisible character copy tool', exact: true}).click();
  await page.getByRole('button', {name: 'Generate and copy', exact: true}).click();
  await page.getByText('Copied 1 blank characters. You can paste now.', {exact: true}).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '\u3164');
  await page.goto(new URL(checkerLink, origin).href);
  const field = page.locator('#inspection');
  await field.click();
  await field.press(process.platform === 'darwin' ? 'Meta+v' : 'Control+v');
  assert.deepEqual(Array.from(await field.inputValue(), ch => ch.codePointAt(0)), [0x3164]);
  await page.getByText('Detailed information', {exact: true}).click();
  await page.getByText('U+3164 — Hangul Filler', {exact: true}).waitFor();
});
