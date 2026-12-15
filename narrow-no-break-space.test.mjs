import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import worker, {DOMAIN, DEV} from './worker-domain.mjs';
import {guidePath} from './narrow-no-break-space.mjs';
import {routes} from './routes-zalgo.mjs';

const origin = 'https://' + DOMAIN;
const canonical = origin + guidePath;
const clientPath = '/narrow-no-break-space-client.mjs';
const guideFile = guidePath + '.html';
const read = path => readFileSync(new URL('./dist' + path, import.meta.url));
const env = {ASSETS: {async fetch(request) {
  const url = new URL(request.url);
  try {
    const body = read(url.pathname);
    return new Response(request.method === 'HEAD' ? null : body);
  } catch { return new Response(null, {status: 404}); }
}}};
const get = (path, host = DOMAIN, method = 'GET') => worker.fetch(new Request('https://' + host + path, {method}), env);
const entries = html => html.match(/<script type="module" src="\/site-(?:analytics|events-preview)\.mjs"[^>]*><\/script>/g) || [];

test('built guide, exact asset mapping and final overlay inventory', async () => {
  assert.equal(guidePath, '/narrow-no-break-space');
  const html = read(guideFile).toString();
  assert.match(html, /<h1>Narrow no-break space U\+202F<\/h1>/);
  assert.match(html, /<main[^>]*data-clarity-mask="true"/);
  assert.ok(html.includes('src="' + clientPath + '"'));
  assert.equal(entries(html).length, 1);
  assert.deepEqual(entries(html), entries(read('/index.html').toString()));
  assert.equal(await (await get(guidePath, DEV)).text(), html);
  const manifest = JSON.parse(readFileSync(new URL('./build-manifest-zalgo.json', import.meta.url), 'utf8'));
  for (const path of [guideFile, clientPath, '/index.html', '/text-cleaner.html', '/text-repeater.html', '/about.html']) {
    assert.equal(manifest.files[path.slice(1)], createHash('sha256').update(read(path)).digest('hex'), path);
  }
  for (const host of [DOMAIN, DEV]) {
    const script = await get(clientPath + '?v=1', host);
    assert.equal(script.status, 200);
    assert.match(script.headers.get('content-type'), /^text\/javascript/);
    assert.match(script.headers.get('x-robots-tag'), /noindex/);
    assert.equal(await script.text(), read(clientPath).toString());
    const head = await get(clientPath, host, 'HEAD');
    assert.equal(head.status, 200);
    assert.equal(await head.text(), '');
    assert.equal((await get(clientPath, host, 'POST')).status, 405);
    assert.equal((await get('/style.css', host)).status, 200);
  }
});

test('canonical is reachable from both spellings and appears once in sitemap', async () => {
  const redirect = await get(guidePath + '/?from=tool');
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.get('location'), guidePath + '?from=tool');
  const response = await get(redirect.headers.get('location'));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-robots-tag'), 'index, follow');
  const html = await response.text();
  assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(match => match[1]), [canonical]);
  assert.match(html, /<h1>Narrow no-break space U\+202F<\/h1>/);
  assert.match(html, /25 kg/);
  assert.match(html, /25\u00a0kg/);
  assert.match(html, /25\u202fkg/);
  assert.doesNotMatch(html, /noindex|workers\.dev/);
  const sitemap = await (await get('/sitemap.xml')).text();
  const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.deepEqual(locations.filter(url => url.includes(guidePath)), [canonical]);
  for (const path of [guideFile, guidePath + '/index.html', guidePath + '/missing']) {
    const missing = await get(path);
    assert.equal(missing.status, 404);
    assert.match(missing.headers.get('x-robots-tag'), /noindex/);
  }
  const unavailable = await worker.fetch(new Request(canonical), {ASSETS: {fetch: async () => new Response(null, {status: 404})}});
  assert.equal(unavailable.status, 503);
  assert.match(unavailable.headers.get('x-robots-tag'), /noindex/);
});

test('English tool documents contain a visible contextual link before Worker adaptation', async () => {
  const anchor = '<a href="' + guidePath + '">narrow no-break space (U+202F)</a>';
  for (const path of ['/', '/text-repeater', '/text-cleaner', '/about']) {
    const route = routes.find(item => item.path === path);
    const built = read('/' + route.file).toString();
    const response = await get(path);
    assert.equal(response.status, 200);
    for (const html of [built, await response.text()]) {
      assert.equal(html.split(anchor).length, 2, path);
      assert.ok(html.slice(html.indexOf('<main'), html.indexOf('</main>')).includes(anchor), path);
    }
  }
  assert.ok(!read('/ja/index.html').toString().includes(anchor));
});

test('served copy module writes one code point, never reports text, and supports manual fallback', async () => {
  const html = await (await get(guidePath)).text();
  const value = html.match(/<textarea id="copy-space"[^>]*>([^<]*)<\/textarea>/)[1];
  assert.deepEqual(Array.from(value, ch => ch.codePointAt(0)), [0x202f]);
  assert.doesNotMatch(html, /data-shipsite-export/);
  const source = await (await get(clientPath)).text();
  assert.doesNotMatch(source, /site-events|site-analytics|sendBeacon|\bfetch\s*\(|\btrack\s*\(|\bgtag\s*\(|\bclarity\s*\(/);
  const writes = [], reports = [];
  let click, selected = false;
  const button = {hidden: true, setAttribute() {}, removeAttribute() {}, addEventListener(type, action) {assert.equal(type, 'click'); click = action;}};
  const status = {};
  const field = {value, focus() {}, select() {selected = true;}};
  const elements = {'copy-narrow-space': button, 'copy-status': status, 'copy-space': field};
  const navigator = {clipboard: {writeText: async text => writes.push(text)}, sendBeacon: (...args) => reports.push(args)};
  runInNewContext(source, {document: {getElementById: id => elements[id]}, navigator, setTimeout, clearTimeout, fetch: (...args) => reports.push(args)});
  assert.equal(button.hidden, false);
  await click();
  assert.deepEqual(writes, ['\u202f']);
  assert.match(status.textContent, /Copied/);
  navigator.clipboard = undefined;
  await click();
  assert.equal(selected, true);
  assert.match(status.textContent, /Could not copy/);
  assert.deepEqual(reports, []);
});

// Browser-enabled QA can exercise the actual Worker responses without contacting
// the live domain or sending any measurement traffic outside the test process.
test('desktop and phone: real line boxes and clipboard', async t => {
  let chromium;
  try { ({chromium} = await import('playwright')); }
  catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    return t.skip('Requires the browser QA environment with Playwright');
  }
  const browser = await chromium.launch({headless: true});
  t.after(() => browser.close());
  for (const viewport of [{width: 1280, height: 900}, {width: 390, height: 844}]) {
    const mobile = viewport.width < 500;
    const context = await browser.newContext({viewport, isMobile: mobile, hasTouch: mobile, permissions: ['clipboard-read', 'clipboard-write']});
    const page = await context.newPage();
    const reports = [];
    await page.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/api/_site/events') {
        reports.push(request.postData());
        return route.fulfill({status: 204});
      }
      const response = await get(url.pathname + url.search, DOMAIN, request.method());
      await route.fulfill({status: response.status, headers: Object.fromEntries(response.headers), body: Buffer.from(await response.arrayBuffer())});
    });
    await page.goto(canonical + '/');
    assert.equal(page.url(), canonical);
    const wraps = await page.locator('[data-space] span').evaluateAll(nodes => nodes.map(node => {
      const top = offset => {
        const range = document.createRange();
        range.setStart(node.firstChild, offset);
        range.setEnd(node.firstChild, offset + 1);
        return range.getBoundingClientRect().top;
      };
      return top(3) > top(0) + 1;
    }));
    assert.deepEqual(wraps, [true, false, false]);
    const button = page.locator('#copy-narrow-space');
    if (mobile) await button.tap(); else await button.click();
    await page.locator('#copy-status').filter({hasText: 'Copied one'}).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '\u202f');
    assert.ok(reports.every(body => !body.includes('\u202f')));
    await context.close();
  }
});
