import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import worker, {DEV, DOMAIN, measurementEntry} from './worker-domain.mjs';
import {routes} from './routes-zalgo.mjs';
import {event, initialState, reduceCopy, inspect} from './dist/core.mjs';
import {freeFirePath, freeFireFile} from './free-fire-name-space.mjs';

const path = '/free-fire-name-space';
const asset = file => readFileSync(new URL('./dist/' + file, import.meta.url));
const env = {ASSETS: {async fetch(request) {
  try { return new Response(asset(new URL(request.url).pathname.slice(1))); }
  catch (error) {
    if (error.code === 'ENOENT') return new Response(null, {status: 404});
    throw error;
  }
}}};
const get = (host, target, method = 'GET') => worker.fetch(new Request('https://' + host + target, {method}), env, {});
const count = (html, marker) => html.split(marker).length - 1;
const points = value => Array.from(value, character => character.codePointAt(0));
const expected = [[], [0x20], [0x3164]].map(middle => [78, 111, 118, 97, ...middle, 83, 116, 97, 114]);

for (const host of [DOMAIN, DEV]) test('Free Fire guide metadata, indexing and request boundaries on ' + host, async () => {
  assert.equal(freeFirePath, path);
  assert.equal(freeFireFile, 'free-fire-name-space.html');
  const response = await get(host, path + '?from=guide');
  assert.equal(response.status, 200);
  const robots = host === DOMAIN ? 'index, follow' : 'noindex, nofollow';
  assert.equal(response.headers.get('x-robots-tag'), robots);
  const html = await response.text();
  assert.equal(count(html, `<meta name="robots" content="${robots}">`), 1);
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.equal(count(html, '<title>'), 1);
  assert.match(html, /<title>Free Fire Name Space: Check the Gap Before Renaming<\/title>/);
  assert.equal(count(html, 'name="description"'), 1);
  assert.match(html, /<meta name="description" content="Compare a Free Fire nickname[^"\n]*before confirming a rename[^"\n]*">/);
  assert.equal(count(html, '<h1>'), 1);
  assert.match(html, /<h1>Does the space in your Free Fire nickname survive pasting\?<\/h1>/);
  assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(match => match[1]), ['https://' + host + path]);
  if (host === DOMAIN) {
    assert.equal(DOMAIN, 'invisibletextkit.com');
    assert.ok(!html.includes(DEV));
  } else assert.equal(html, asset(freeFireFile).toString());
  const home = await (await get(host, '/')).text();
  const entry = measurementEntry(home);
  assert.ok(entry);
  assert.equal(count(html, entry), 1);
  const head = await get(host, path, 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('x-robots-tag'), robots);
  assert.equal(head.headers.get('content-security-policy'), response.headers.get('content-security-policy'));
  assert.equal(await head.text(), '');
  const redirect = await get(host, path + '/?from=guide');
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.get('location'), path + '?from=guide');
  assert.match(redirect.headers.get('x-robots-tag'), /noindex/);
  for (const [target, method, status] of [[path, 'POST', 405], [path + '.html', 'GET', 404], [path + '/missing', 'GET', 404]]) {
    const rejected = await get(host, target, method);
    assert.equal(rejected.status, status);
    assert.match(rejected.headers.get('x-robots-tag'), /noindex/);
  }
});

test('selectable nickname text uses the exact three separator sequences and safe instructions', async () => {
  const html = await (await get(DOMAIN, path)).text();
  const samples = [...html.matchAll(/<textarea id="name-([a-z]+)" data-name-sample="([a-z]+)"[^>]*readonly[^>]*>([^<]*)<\/textarea>/g)];
  assert.deepEqual(samples.map(match => match[2]), ['joined', 'ordinary', 'filler']);
  assert.deepEqual(samples.map(match => points(match[3])), expected);
  for (const [, id, sample, text] of samples) {
    assert.equal(id, sample);
    assert.equal(count(html, `for="name-${id}"`), 1);
    assert.equal(count(html, `id="detail-${id}"`), 1);
    const result = inspect({text});
    assert.equal(result.code_point_count, points(text).length);
    assert.deepEqual(result.displayed_code_points.map(row => row.code_point), points(text).map(value => 'U+' + value.toString(16).toUpperCase().padStart(4, '0')));
  }
  for (const phrase of ['No character between Nova and Star', 'One U+0020 between Nova and Star', 'One U+3164 between Nova and Star',
    'Stay in the editor or the preview shown before confirmation', 'Cancel the rename. Do not confirm it',
    'the gap disappears', 'a box appears', 'rejects the input', 'cannot tell whether the spacing was preserved',
    'does not guarantee that Free Fire will accept or save the name', 'Cancel the test without saving']) {
    assert.ok(html.includes(phrase), phrase);
  }
  assert.doesNotMatch(html, /<(?:form|button)\b|(?:letter|word)-spacing\s*:/i);
});

test('English article links to the guide and the built copier produces one U+3164', async () => {
  const article = await (await get(DOMAIN, '/text-cleaner')).text();
  const link = `<a href="${path}">Compare Free Fire name spacing before confirming a rename</a>`;
  assert.equal(count(article, link), 1);
  assert.ok(article.indexOf(link) > article.indexOf('href="/hangul-filler"'));
  assert.ok(article.indexOf(link) < article.indexOf('</main>'));
  const html = await (await get(DOMAIN, path)).text();
  for (const id of ['copy-form', 'inspect']) {
    const href = '/#' + id;
    assert.equal(count(html, `href="${href}"`), 1);
    const target = new URL(href, 'https://' + DOMAIN);
    const destination = await get(DOMAIN, target.pathname);
    assert.equal(destination.status, 200);
    const home = await destination.text();
    assert.equal(count(home, `id="${id}"`), 1);
    assert.match(home, /<button[^>]*data-copy="tool.quick.one"[^>]*>Copy 1<\/button>/);
    assert.match(home, /<textarea[^>]*id="inspection"/);
  }
  const quick = reduceCopy(initialState(), event('quick', {quick_quantity: 1}));
  const writes = quick.effects.filter(effect => effect.kind === 'modern_write');
  assert.equal(writes.length, 1);
  assert.deepEqual(points(writes[0].payload), [0x3164]);
  assert.deepEqual(points('Nova' + writes[0].payload + 'Star'), expected[2]);
});

test('formal sitemap, prior routes, non-English documents and final inventory', async () => {
  const sitemap = await (await get(DOMAIN, '/sitemap.xml')).text();
  assert.equal(count(sitemap, `<loc>https://invisibletextkit.com${path}</loc>`), 1);
  assert.equal(count(sitemap, path), 1);
  assert.ok(!sitemap.includes(DEV));
  assert.equal((await get(DEV, '/sitemap.xml')).status, 404);
  for (const route of routes) {
    const previous = route.path === '/pt-BR/' ? '/pt-br' : route.path;
    assert.equal(count(sitemap, `<loc>https://${DOMAIN}${previous}</loc>`), 1);
    if (route.locale !== 'en') assert.ok(!asset(route.file).toString().includes(`href="${path}"`));
  }
  const manifest = JSON.parse(readFileSync(new URL('./build-manifest-zalgo.json', import.meta.url), 'utf8'));
  for (const file of [freeFireFile, 'text-cleaner.html']) {
    assert.equal(manifest.files[file], createHash('sha256').update(asset(file)).digest('hex'));
  }
});

// Browser QA is an additional release gate. The repository's npm dependencies
// do not install Playwright; run this suite with it available in browser QA.
test('browser QA: mobile and desktop selection, clipboard round trip and Copy 1', async t => {
  let chromium;
  try { ({chromium} = await import('playwright')); }
  catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    return t.skip('Playwright unavailable: mobile and desktop QA is outstanding; do not release');
  }
  const browser = await chromium.launch({headless: true});
  t.after(() => browser.close());
  const origin = 'https://' + DEV;
  for (const [width, height, mobile] of [[375, 812, true], [1366, 900, false]]) {
    const context = await browser.newContext({viewport: {width, height}, isMobile: mobile, hasTouch: mobile, permissions: ['clipboard-read', 'clipboard-write']});
    try {
      const page = await context.newPage();
      await page.route('**/*', async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin !== origin) return route.abort();
        if (url.pathname === '/api/_site/events') return route.fulfill({status: 204});
        const response = await get(DEV, url.pathname + url.search, request.method());
        return route.fulfill({status: response.status, headers: Object.fromEntries(response.headers), body: Buffer.from(await response.arrayBuffer())});
      });
      await page.goto(origin + '/text-cleaner');
      await page.locator(`a[href="${path}"]`).click();
      await page.waitForURL(origin + path);
      const fields = page.locator('textarea[data-name-sample]');
      assert.equal(await fields.count(), 3);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
      const shortcut = process.platform === 'darwin' ? 'Meta' : 'Control';
      for (let i = 0; i < 3; i++) {
        const field = fields.nth(i);
        assert.ok(await field.isVisible());
        assert.deepEqual(points(await field.textContent()), expected[i]);
        assert.deepEqual(points(await field.inputValue()), expected[i]);
        assert.equal(await field.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight), true);
        if (mobile) await field.tap(); else await field.click();
        await field.press(shortcut + '+a');
        assert.equal(await field.evaluate(el => el.selectionStart === 0 && el.selectionEnd === el.value.length), true);
        await field.press(shortcut + '+c');
        assert.deepEqual(points(await page.evaluate(() => navigator.clipboard.readText())), expected[i]);
        await page.locator('a[href="/#inspect"]').click();
        const paste = page.locator('#inspection');
        await paste.fill('');
        await paste.press(shortcut + '+v');
        assert.deepEqual(points(await paste.inputValue()), expected[i]);
        await page.goto(origin + path);
      }
      await page.locator('a[href="/#copy-form"]').click();
      await page.getByRole('button', {name: 'Copy 1', exact: true}).click();
      await page.getByText('Copied 1 blank characters. You can paste now.', {exact: true}).waitFor();
      assert.deepEqual(points(await page.evaluate(() => navigator.clipboard.readText())), [0x3164]);
      const paste = page.locator('#inspection');
      await paste.fill('');
      await paste.press(shortcut + '+v');
      assert.deepEqual(points(await paste.inputValue()), [0x3164]);
    } finally { await context.close(); }
  }
});
