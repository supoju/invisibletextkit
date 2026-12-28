import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {updateTextCleanerExample, buildTextCleanerExample, emojiNotes} from './build-text-cleaner-example.mjs';
import {clean, defaultOptions} from './dist/text-engine.mjs';
import {createTextSession} from './dist/text-session.mjs';
import worker, {DOMAIN, DEV, measurementEntry} from './worker-domain.mjs';
import release from './text-cleaner-release-overlay.json' with {type: 'json'};

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const hash = value => createHash('sha256').update(value).digest('hex');
const filename = 'text-cleaner.html';
const built = read('./dist/' + filename);
const heading = 'Clean up spacing around a heading and emoji';
const input = '📌 Team   notes\n\nRoom   4';
const output = '📌 Team notes\nRoom 4';
const marker = /<!-- text-cleaner-example:start -->[\s\S]*?<!-- text-cleaner-example:end -->/g;
const example = built.match(marker)?.[0];
const legacy = '<pre>A   B → A B</pre>';
const fixture = built.replace(marker, legacy);
const env = {ASSETS: {async fetch(request) {
  try { return new Response(readFileSync(new URL('./dist' + new URL(request.url).pathname, import.meta.url))); }
  catch { return new Response(null, {status: 404}); }
}}};

function ordered(source, parts) {
  let offset = 0;
  for (const part of parts) {
    const index = source.indexOf(part, offset);
    assert.ok(index >= offset, 'Missing or out of order: ' + part);
    offset = index + part.length;
  }
}

test('one exact English example follows the workbench and links only to its real input', () => {
  assert.equal(built.match(marker)?.length, 1);
  assert.equal(built.split(heading).length, 2);
  assert.ok(example.includes('<h3>' + heading + '</h3>'));
  assert.deepEqual([...example.matchAll(/<pre>([^<]*)<\/pre>/g)].map(m => m[1]), [input, output]);
  ordered(example, [heading, '<pre>' + input + '</pre>', 'Select only', '<strong>Merge repeated spaces</strong>', '<strong>Remove blank lines</strong>', 'then click <strong>Clean text</strong>', '<pre>' + output + '</pre>', 'Cleaning plain text cannot change the font size of a heading.', 'href="#clean-input"', 'Copy result']);
  assert.deepEqual([...example.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/g)].map(m => m[1]), ['#clean-input']);
  assert.doesNotMatch(example, /<(?:script|style|button|textarea|form|input|select)\b/i);
  assert.equal(emojiNotes(built).length, 1);
  assert.equal(built.match(/<textarea\b[^>]*\bid="clean-input"[^>]*>/g)?.length, 1);
  ordered(built, ['</h1>', 'class="text-workbench"', 'id="cleaner-form"', 'id="clean-input"', 'id="text-primary"', 'id="text-result"', 'id="text-copy"', 'id="text-measures"', '</details>', 'id="tool-article"', example, 'Related tools', '</main>']);
  const hint = built.slice(built.indexOf('</h1>') + 5, built.indexOf('<div class="text-workbench"')).replace(/<[^>]*>/g, '').trim();
  assert.ok(hint.length <= 150 && (hint.match(/[.!?](?:\s|$)/g) || []).length <= 1, 'At most one short introduction');
  assert.ok(measurementEntry(built));
  for (const anchor of ['src="/text-ui.mjs"', 'href="/text-repeater"', 'href="/narrow-no-break-space"', 'href="/pt-br"', 'href="/"']) assert.ok(built.includes(anchor), anchor);
  if (built.includes('These examples use visible labels')) {
    ordered(built, [example, 'These examples use visible labels', ...release.examples.map(item => '<h3>' + item.heading + '</h3>')]);
    for (const [question] of release.faq) assert.ok(built.includes(question), question);
    assert.ok(built.includes('href="/#inspect"'));
    assert.equal(built.split(release.intro).length, 2);
  }
  assert.equal(JSON.parse(read('./build-manifest-zalgo.json')).files[filename], hash(built));
});

test('built engine and the existing cleaner session produce the displayed copy payload', () => {
  const options = defaultOptions();
  assert.ok(Object.values(options).every(value => value === false));
  const enabled = ['collapse_ascii_space', 'remove_blank_lines'];
  for (const key of enabled) {
    assert.equal(built.split('data-option="' + key + '"').length, 2);
    options[key] = true;
  }
  const result = clean({tool: 'cleaner', input, options});
  assert.equal(result.ok, true);
  assert.equal(result.text, output);
  for (const key of enabled) assert.notEqual(clean({tool: 'cleaner', input, options: {...options, [key]: false}}).text, output);
  const writes = [];
  let state;
  const session = createTextSession('cleaner', {
    render(value) { state = value; }, schedule: () => 0, cancel() {}, select: () => false,
    modernWrite(payload, identity) {
      writes.push(payload);
      session.copyController.dispatch({type: 'modern_resolve', identity});
    },
    legacyWrite() { assert.fail('Unexpected legacy copy'); }
  });
  try {
    session.render();
    session.dispatch({type: 'edit_input', value: input, trusted: true});
    for (const key of enabled) session.dispatch({type: 'edit_option', key, value: true, trusted: true});
    session.dispatch({type: 'compute', trusted: true, modern: true});
    assert.equal(state.input, input);
    assert.equal(state.result.text, output);
    assert.deepEqual(state.options, options);
    assert.deepEqual(writes, []);
    session.dispatch({type: 'copy', trusted: true, modern: true});
    assert.deepEqual(writes, [output]);
    assert.equal(state.copy.status, 'success');
  } finally { session.destroy(); }
});

test('exact legacy replacement preserves neighboring examples, links, owner copy and existing emoji information', () => {
  assert.equal(updateTextCleanerExample(built), built);
  assert.equal(updateTextCleanerExample(fixture), built);
  const neighbors = '<pre>A  B\tC</pre><p>Owner copy &amp; punctuation.</p>\r\n<pre>A\n\nB</pre><a href="/about">About</a>';
  const source = fixture.replace(legacy, legacy + neighbors);
  const patched = updateTextCleanerExample(source);
  assert.equal(patched.replace(marker, legacy), source);
  assert.equal(updateTextCleanerExample(patched), patched);
  if (!emojiNotes(fixture).length) {
    const withNote = fixture.replace(legacy, '<p>Text Cleaner keeps emojis intact.</p>' + legacy);
    const updated = updateTextCleanerExample(withNote);
    assert.equal(emojiNotes(updated).length, 1);
    assert.equal(updated.replace(marker, legacy), withNote);
    assert.ok(!updated.match(marker)[0].includes('Text Cleaner keeps the emoji.'));
  }
  const short = fixture.replace(/<p class="intro">[^<]*<\/p>/, '').replace('</h1>', '</h1><p class="intro">Paste your text to get started.</p>');
  assert.equal(updateTextCleanerExample(short).replace(marker, legacy), short);
});

test('unrecognized examples, ambiguous pairs, damaged blocks and invalid tool anchors fail closed', () => {
  for (const replacement of ['<pre>A  B\tC</pre>', '<pre>Owner example</pre>', legacy + legacy, '<pre>A\n\nB</pre>']) {
    assert.throws(() => updateTextCleanerExample(fixture.replace(legacy, replacement)), /Text Cleaner/);
  }
  for (const anchor of ['<html lang="en"', 'data-tool="cleaner"', 'id="clean-input"', 'id="text-copy"', 'id="tool-article"', 'data-option="remove_blank_lines"']) {
    assert.throws(() => updateTextCleanerExample(fixture.replace(anchor, '')), /Text Cleaner/);
  }
  assert.throws(() => updateTextCleanerExample(built + example), /Text Cleaner/);
  assert.throws(() => updateTextCleanerExample(built.replace(output, output + ' ')), /Text Cleaner/);
  assert.throws(() => updateTextCleanerExample(built.replace('<!-- text-cleaner-example:end -->', '')), /Text Cleaner/);
  assert.throws(() => updateTextCleanerExample(fixture + heading), /Text Cleaner/);
});

test('only English cleaner HTML and its inventory hash change across two passes', t => {
  const directory = mkdtempSync(join(tmpdir(), 'cleaner-example-'));
  t.after(() => rmSync(directory, {recursive: true, force: true}));
  const root = pathToFileURL(directory + '/');
  const file = name => new URL(name, root);
  for (const locale of ['ja', 'id', 'pt-BR']) mkdirSync(file('dist/' + locale + '/'), {recursive: true});
  const others = ['index.html', 'text-repeater.html', 'ja/index.html', 'id/index.html', 'pt-BR/index.html', 'text-ui.mjs', 'site-events-client.mjs'];
  const files = {[filename]: hash(fixture)};
  writeFileSync(file('dist/' + filename), fixture);
  for (const name of others) {
    const value = read('./dist/' + name);
    writeFileSync(file('dist/' + name), value);
    files[name] = hash(value);
  }
  const inventory = file('build-manifest-zalgo.json');
  writeFileSync(inventory, JSON.stringify({files: {}}));
  assert.throws(() => buildTextCleanerExample(root), /inventory/);
  assert.equal(readFileSync(file('dist/' + filename), 'utf8'), fixture);
  writeFileSync(inventory, JSON.stringify({status: 'fixture', files}));
  buildTextCleanerExample(root);
  const first = readFileSync(inventory, 'utf8');
  assert.deepEqual(JSON.parse(first), {status: 'fixture', files: {...files, [filename]: hash(built)}});
  buildTextCleanerExample(root);
  assert.equal(readFileSync(inventory, 'utf8'), first);
  assert.equal(readFileSync(file('dist/' + filename), 'utf8'), built);
  for (const name of others) assert.equal(readFileSync(file('dist/' + name), 'utf8'), read('./dist/' + name));
  const manifest = JSON.parse(read('./build-manifest-zalgo.json'));
  for (const name of Object.keys(manifest.files).filter(name => name.endsWith('.html') && name !== filename)) assert.ok(!read('./dist/' + name).includes(heading), name);
});

for (const host of [DOMAIN, DEV]) test('domain adapter serves the built example on ' + host, async () => {
  const response = await worker.fetch(new Request('https://' + host + '/text-cleaner'), env);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.equal(html.match(marker)?.length, 1);
  assert.equal(html.match(marker)[0], example);
  assert.equal(measurementEntry(html), measurementEntry(built));
  if (host === DEV) assert.equal(html, built);
  else assert.equal(html, built.replaceAll('https://' + DEV, 'https://' + DOMAIN).replace('<meta name="robots" content="noindex, nofollow">', '<meta name="robots" content="index, follow">'));
});

test('isolated phone and desktop: first screen, preserved whitespace, compare, return and copy', async t => {
  let chromium;
  try { ({chromium} = await import('playwright')); }
  catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    return t.skip('Requires the browser QA environment with Playwright');
  }
  const browser = await chromium.launch({headless: true});
  t.after(() => browser.close());
  const origin = 'https://' + DOMAIN;
  for (const viewport of [{width: 320, height: 568}, {width: 1365, height: 768}]) {
    const mobile = viewport.width === 320;
    const context = await browser.newContext({viewport, isMobile: mobile, hasTouch: mobile, permissions: ['clipboard-read', 'clipboard-write']});
    const page = await context.newPage();
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/api/_site/events') return route.fulfill({status: 204});
      const response = await worker.fetch(new Request(url), env);
      await route.fulfill({status: response.status, headers: Object.fromEntries(response.headers), body: Buffer.from(await response.arrayBuffer())});
    });
    await page.goto(origin + '/text-cleaner');
    await page.waitForSelector('html[data-text-ready="true"]');
    const field = page.locator('#clean-input');
    assert.ok(await field.isEditable());
    assert.ok(await field.evaluate(el => {
      const box = el.getBoundingClientRect();
      const top = Math.max(0, box.top), bottom = Math.min(innerHeight, box.bottom);
      return scrollY === 0 && bottom - top >= 44 && document.elementFromPoint(box.left + box.width / 2, (top + bottom) / 2) === el;
    }), 'Usable first-screen input at ' + viewport.width);
    const block = page.locator('[data-cleaner-example="heading-spacing"]');
    assert.equal(await block.count(), 1);
    assert.equal(await block.getByRole('heading', {name: heading, exact: true}).count(), 1);
    assert.deepEqual(await block.locator('pre').allTextContents(), [input, output]);
    assert.ok(await block.evaluate(el => el.getBoundingClientRect().top >= document.querySelector('#text-details').getBoundingClientRect().bottom && document.documentElement.scrollWidth <= innerWidth && [...el.querySelectorAll('pre')].every(pre => ['pre', 'pre-wrap', 'break-spaces'].includes(getComputedStyle(pre).whiteSpace) && pre.scrollWidth <= pre.clientWidth)));
    await field.fill(input);
    for (const key of ['collapse_ascii_space', 'remove_blank_lines']) await page.locator('[data-option="' + key + '"]').check();
    assert.deepEqual(await page.locator('[data-option]:checked').evaluateAll(nodes => nodes.map(el => el.dataset.option)), ['collapse_ascii_space', 'remove_blank_lines']);
    await page.locator('#text-primary').click();
    assert.equal(await page.locator('#text-result').inputValue(), output);
    assert.equal(await field.inputValue(), input);
    assert.equal(await block.locator('a').count(), 1);
    await block.locator('a[href="#clean-input"]').click();
    await page.waitForURL(origin + '/text-cleaner#clean-input');
    assert.ok(await field.evaluate(el => el.getBoundingClientRect().top < innerHeight && el.getBoundingClientRect().bottom > 0));
    assert.equal(await field.inputValue(), input);
    assert.equal(await page.locator('#text-result').inputValue(), output);
    await page.locator('#text-copy').click();
    await page.locator('#text-status[data-state="success"]').waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), output);
    await context.close();
  }
});
