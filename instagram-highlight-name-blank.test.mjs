import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import worker, {DEV, measurementEntry} from './worker-domain.mjs';
import {routes} from './routes-zalgo.mjs';
import {highlightPath, highlightFile} from './instagram-highlight-name-blank.mjs';
import {event, initialState, reduceCopy, inspect} from './app/src/core.mjs';

const origin = 'https://invisibletextkit.com';
const path = '/instagram-highlight-name-blank';
const asset = file => readFileSync(new URL('./dist/' + file, import.meta.url));
const env = {ASSETS: {async fetch(request) {
  const url = new URL(request.url);
  try { return new Response(asset(url.pathname.slice(1))); }
  catch (error) {
    if (error.code === 'ENOENT') return new Response(null, {status: 404});
    throw error;
  }
}}};
const request = (target, method = 'GET', host = origin) => worker.fetch(new Request(host + target, {method}), env, {});
const count = (html, marker) => html.split(marker).length - 1;

test('English Highlight guide has one formal canonical, distinct metadata and inherited measurement', async () => {
  assert.equal(highlightPath, path);
  const response = await request(path + '?source=home');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('X-Robots-Tag'), 'index, follow');
  const html = await response.text();
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.equal(count(html, '<title>'), 1);
  assert.match(html, /<title>Instagram Highlight Name Blank\? Check After Saving<\/title>/);
  assert.equal(count(html, 'name="description"'), 1);
  assert.match(html, /<meta name="description" content="[^"]*Instagram Highlight name[^"]*Reopen your profile[^"]*">/);
  assert.equal(count(html, 'rel="canonical"'), 1);
  assert.ok(html.includes(`<link rel="canonical" href="${origin}${path}">`));
  assert.ok(!html.includes(DEV));
  assert.ok(html.includes('<meta name="robots" content="index, follow">'));
  const entry = measurementEntry(await (await request('/')).text());
  assert.ok(entry);
  assert.equal(count(html, entry), 1);
  const head = await request(path, 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  assert.equal(head.headers.get('Content-Security-Policy'), response.headers.get('Content-Security-Policy'));
  const redirect = await request(path + '/?from=link');
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.get('Location'), path + '?from=link');
  const preview = await request(path, 'GET', 'https://' + DEV);
  assert.equal(preview.status, 200);
  assert.equal(preview.headers.get('X-Robots-Tag'), 'noindex, nofollow');
  assert.match(await preview.text(), /<meta name="robots" content="noindex, nofollow">/);
  assert.equal((await request(path, 'POST')).status, 405);
  assert.equal((await request(path + '.html')).status, 404);
});

test('guide links to the real English copier and inspector and explains the saved result', async () => {
  const html = await (await request(path)).text();
  const home = await (await request('/')).text();
  assert.equal(count(home, `href="${path}"`), 1);
  assert.ok(home.indexOf(`href="${path}"`) > home.indexOf('id="code-points"'));
  assert.ok(home.indexOf(`href="${path}"`) < home.indexOf('</main>'));
  for (const id of ['copy-form', 'inspect']) {
    assert.equal(count(html, `href="/#${id}"`), 1);
    assert.equal(count(home, `id="${id}"`), 1);
  }
  assert.match(home, /<button[^>]*data-copy="tool.quick.one"[^>]*>Copy 1<\/button>/);
  assert.match(home, /<textarea[^>]*id="inspection"/);
  assert.match(home, /<ol[^>]*id="code-points"/);
  assert.match(html, /href="\/hangul-filler"/);
  assert.match(html, /href="\/">Back to the homepage tools/);
  assert.doesNotMatch(html, /<(?:button|input|textarea|form)\b/);
  const quick = reduceCopy(initialState(), event('quick', {quick_quantity: 1}));
  const payload = quick.effects.find(effect => effect.kind === 'modern_write').payload;
  const result = inspect({text: payload});
  assert.equal(result.code_point_count, 1);
  assert.equal(result.displayed_code_points[0].code_point, 'U+3164');
  for (const phrase of ['Write down the original name first', 'Copy 1', 'Code points: 1', 'U+3164 — Hangul Filler',
    'not whether Instagram will accept it', 'reopen your profile', 'label directly beneath it', 'The name stays blank',
    'The default title returns', 'Instagram rejects the save', 'Restore the original name', 'compare the label under the cover with your note']) {
    assert.ok(html.includes(phrase), phrase);
  }
});

test('sitemap lists the new guide once and retains inherited public routes and languages', async () => {
  const sitemap = await (await request('/sitemap.xml')).text();
  assert.equal(count(sitemap, `<loc>${origin}${path}</loc>`), 1);
  assert.equal(count(sitemap, path), 1);
  assert.ok(!sitemap.includes(DEV));
  for (const {path: previous, locale} of routes) {
    const response = await request(previous);
    assert.equal(response.status, 200, previous);
    const html = await response.text();
    assert.ok(html.includes(`<html lang="${locale}"`), previous);
    if (locale !== 'en') assert.ok(!html.includes(`href="${path}"`), previous);
    const canonical = previous === '/pt-BR/' ? '/pt-br' : previous;
    assert.equal(count(sitemap, `<loc>${origin}${canonical}</loc>`), 1, previous);
  }
  for (const previous of ['/pt-br', '/hangul-filler', '/narrow-no-break-space']) {
    assert.equal((await request(previous)).status, 200, previous);
    assert.equal(count(sitemap, `<loc>${origin}${previous}</loc>`), 1);
  }
  const manifest = JSON.parse(readFileSync(new URL('./build-manifest-zalgo.json', import.meta.url), 'utf8'));
  for (const file of [highlightFile, 'index.html']) {
    assert.equal(manifest.files[file], createHash('sha256').update(asset(file)).digest('hex'));
  }
});
