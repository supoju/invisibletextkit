import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {addTextRepeaterEmptyFaq, buildTextRepeaterEmptyFaq} from './build-text-repeater-empty-faq.mjs';
import {addTextRepeaterExamples} from './build-text-repeater-examples.mjs';
import {messages} from './dist/text-copy.mjs';
import {repeat} from './app/src/text-engine.mjs';
import {event, initialState, reduceCopy, inspect, summarizePaste} from './app/src/core.mjs';
import worker, {DOMAIN} from './worker-domain.mjs';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const hash = value => createHash('sha256').update(value).digest('hex');
const filename = 'text-repeater.html';
const built = read('./dist/' + filename);
const heading = 'Why does my repeated text look empty?';
const exampleHeading = 'Repeat one character with or without spaces';
const marker = /<!-- text-repeater-empty-faq:start -->[\s\S]*?<!-- text-repeater-empty-faq:end -->/g;
const original = built.replace(marker, '');
const faq = built.match(marker)?.[0];

function ordered(text, parts) {
  let offset = 0;
  for (const part of parts) {
    const index = text.indexOf(part, offset);
    assert.ok(index >= offset, 'Missing or out-of-order content: ' + part);
    offset = index + part.length;
  }
}

const plain = html => html.replace(/<[^>]*>/g, '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');

test('one English FAQ follows the original example and introduction without changing tool or measurement bytes', () => {
  assert.equal(built.match(marker)?.length, 1);
  assert.equal(built.split(heading).length, 2);
  assert.equal(built.split(exampleHeading).length, 2);
  assert.ok(faq.includes('<h2>' + heading + '</h2>'));
  assert.equal(faq.match(/<h2>/g)?.length, 1);
  assert.doesNotMatch(faq, /<(?:script|style|form|input|textarea|button|select|a)\b/i);
  ordered(built, ['<html lang="en"', 'data-tool="repeater"', '</h1>', 'class="text-workbench"', 'id="repeat-input"', 'id="text-primary"', 'id="text-result"', 'id="text-copy"', 'id="text-measures"', '</details>', exampleHeading, '<pre>AAA</pre><pre>A A A</pre>', '<!-- text-repeater-examples:end -->', 'class="intro"', faq, '</main>']);
  assert.equal(plain(built.slice(built.indexOf('</h1>') + 5, built.indexOf('class="text-workbench"'))).trim(), '');
  assert.match(original, /<a\b[^>]*\bhref="\/"[^>]*>/);
  assert.match(original, /src="\/site-(?:events-preview|analytics)\.mjs"/);
  assert.equal(addTextRepeaterExamples(original), original);
  assert.equal(addTextRepeaterExamples(built), built);
  assert.equal(addTextRepeaterEmptyFaq(original), built);
  assert.equal(addTextRepeaterEmptyFaq(built), built);
  const fixture = original.replace('</main>', '<p>Keep existing content &amp; links.</p>\r\n</main>');
  assert.equal(addTextRepeaterEmptyFaq(fixture).replace(marker, ''), fixture);
  assert.equal(JSON.parse(read('./build-manifest-zalgo.json')).files[filename], hash(built));
});

test('feedback, invisible character, copy, verification and troubleshooting appear in order', () => {
  const text = plain(faq);
  const feedback = messages['invalid.input_empty'];
  assert.ok(feedback?.trim());
  ordered(text, [heading, 'Your text', 'Repeat & Copy', feedback, 'invisible character', 'U+3164', 'home page', 'Copy 1', 'one U+3164', 'Return to Text Repeater', 'paste once', 'Your text', 'Number of copies', '2', 'None', 'Between copies', 'Repeat & Copy', 'home page', 'paste once', 'Your test text', '2 target characters', '0 ordinary spaces', 'If the count is different', 'original input', 'exactly one U+3164', 'Between copies', 'None']);
  const settings = {tool: 'repeater', count: '2', separator: ''};
  assert.equal(repeat({...settings, input: ''}).error, 'EMPTY_INPUT');
  const quick = reduceCopy(initialState(), event('quick', {quick_quantity: 1, modern_available: true}));
  const input = quick.effects.find(effect => effect.kind === 'modern_write').payload;
  assert.equal(input, '\u3164');
  const result = repeat({...settings, input});
  assert.equal(result.ok, true);
  assert.equal(result.text, '\u3164\u3164');
  const inspected = inspect({text: result.text});
  assert.equal(inspected.code_point_count, 2);
  assert.deepEqual(inspected.displayed_code_points.map(row => row.code_point), ['U+3164', 'U+3164']);
  const summary = summarizePaste({text: result.text});
  assert.equal(summary.known_count, 2);
  assert.equal(summary.other_count, 0);
});

test('missing, ambiguous, partial and misplaced FAQ anchors fail closed', () => {
  for (const anchor of ['<html lang="en"', 'data-tool="repeater"', 'id="repeat-input"', 'id="text-details"', '<!-- text-repeater-examples:end -->', 'class="intro"', '</main>']) {
    assert.throws(() => addTextRepeaterEmptyFaq(original.replace(anchor, '')), /Text Repeater/);
  }
  assert.throws(() => addTextRepeaterEmptyFaq(original.replaceAll('href="/"', 'href="/about"')), /home link/);
  assert.throws(() => addTextRepeaterEmptyFaq(original + heading), /Conflicting/);
  assert.throws(() => addTextRepeaterEmptyFaq(built + faq), /duplicated/);
  assert.throws(() => addTextRepeaterEmptyFaq(built.replace('<!-- text-repeater-empty-faq:end -->', '')), /missing/);
  assert.throws(() => addTextRepeaterEmptyFaq(built.replace(faq, faq.replace('2 target characters', '3 target characters'))), /Incomplete/);
  assert.throws(() => addTextRepeaterEmptyFaq(original.replace('</main>', faq + '</main>')), /misplaced/);
});

test('two overlay passes only change the English repeater and its inventory hash', t => {
  const directory = mkdtempSync(join(tmpdir(), 'repeater-empty-faq-'));
  t.after(() => rmSync(directory, {recursive: true, force: true}));
  const root = pathToFileURL(directory + '/');
  const file = name => new URL(name, root);
  mkdirSync(file('dist/ja/'), {recursive: true});
  mkdirSync(file('dist/id/'), {recursive: true});
  const page = file('dist/' + filename);
  const inventory = file('build-manifest-zalgo.json');
  const files = {[filename]: hash(original)};
  writeFileSync(page, original);
  const others = ['index.html', 'ja/index.html', 'id/index.html', 'text-cleaner.html', 'text-ui.mjs', 'site-events-client.mjs'];
  for (const name of others) {
    const source = read('./dist/' + name);
    assert.ok(!source.includes(heading), name);
    assert.ok(!source.includes('<!-- text-repeater-empty-faq:'), name);
    writeFileSync(file('dist/' + name), source);
    files[name] = hash(source);
  }
  writeFileSync(inventory, JSON.stringify({files: {}}));
  assert.throws(() => buildTextRepeaterEmptyFaq(root), /inventory/);
  assert.equal(readFileSync(page, 'utf8'), original);
  writeFileSync(inventory, JSON.stringify({status: 'fixture', files}));
  const entries = readdirSync(file('dist/'), {recursive: true}).sort();
  buildTextRepeaterEmptyFaq(root);
  const first = readFileSync(inventory, 'utf8');
  assert.equal(readFileSync(page, 'utf8'), built);
  assert.deepEqual(JSON.parse(first), {status: 'fixture', files: {...files, [filename]: hash(built)}});
  buildTextRepeaterEmptyFaq(root);
  assert.equal(readFileSync(page, 'utf8'), built);
  assert.equal(readFileSync(inventory, 'utf8'), first);
  assert.deepEqual(readdirSync(file('dist/'), {recursive: true}).sort(), entries);
  for (const name of others) assert.equal(readFileSync(file('dist/' + name), 'utf8'), read('./dist/' + name));
  const manifest = JSON.parse(read('./build-manifest-zalgo.json'));
  for (const name of Object.keys(manifest.files).filter(name => name.endsWith('.html') && name !== filename)) {
    assert.ok(!read('./dist/' + name).includes(heading), name);
  }
});

test('isolated phone and desktop preview: empty feedback and Copy 1 → Repeat & Copy → home paste check', async t => {
  let chromium;
  try { ({chromium} = await import('playwright')); }
  catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    return t.skip('Requires the browser QA environment with Playwright');
  }
  const browser = await chromium.launch({headless: true});
  t.after(() => browser.close());
  const origin = 'https://' + DOMAIN;
  const env = {ASSETS: {async fetch(request) {
    try { return new Response(readFileSync(new URL('./dist' + new URL(request.url).pathname, import.meta.url))); }
    catch { return new Response(null, {status: 404}); }
  }}};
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
    const home = async () => {
      await page.locator('a[href="/"]:visible').first().click();
      await page.waitForURL(origin + '/');
      await page.waitForSelector('html[data-ready="true"]');
    };
    const paste = async selector => {
      const field = page.locator(selector);
      await field.fill('');
      await field.focus();
      await page.keyboard.press('ControlOrMeta+v');
    };
    await page.goto(origin + '/text-repeater');
    await page.waitForSelector('html[data-text-ready="true"]');
    const input = page.locator('#repeat-input');
    assert.ok(await input.isEditable());
    assert.ok(await input.evaluate(el => {
      const box = el.getBoundingClientRect();
      const top = Math.max(0, box.top), bottom = Math.min(innerHeight, box.bottom);
      const range = document.createRange();
      range.setStartAfter(document.querySelector('main h1'));
      range.setEndBefore(document.querySelector('.text-workbench'));
      return !range.toString().trim() && scrollY === 0 && bottom - top >= 44 && document.elementFromPoint(box.left + box.width / 2, (top + bottom) / 2) === el;
    }), 'First-screen input at ' + viewport.width);
    const faqHeading = page.getByRole('heading', {level: 2, name: heading, exact: true});
    assert.equal(await faqHeading.count(), 1);
    assert.equal(await page.getByRole('heading', {level: 2, name: exampleHeading, exact: true}).count(), 1);
    assert.ok(await faqHeading.evaluate(node => node.getBoundingClientRect().top >= document.querySelector('#text-details').getBoundingClientRect().bottom && !document.querySelector('.text-workbench').contains(node)));
    assert.equal(await input.inputValue(), '');
    await page.locator('#text-primary').click();
    const status = page.locator('#text-status[data-message="invalid.input_empty"]');
    await status.waitFor();
    const feedback = await status.innerText();
    assert.ok(feedback.trim());
    assert.ok((await faqHeading.locator('..').locator('p').first().innerText()).includes(feedback));
    assert.ok(await page.locator('#text-copy').isDisabled());
    await home();
    await page.evaluate(() => navigator.clipboard.writeText('before Copy 1'));
    await page.locator('[data-copy="tool.quick.one"]').click();
    await page.waitForFunction(async () => (await navigator.clipboard.readText()) === '\u3164');
    await page.goBack();
    await page.waitForSelector('html[data-text-ready="true"]');
    await paste('#repeat-input');
    assert.equal(await input.inputValue(), '\u3164');
    await page.locator('#repeat-count').fill('2');
    await page.locator('#repeat-separator').selectOption('none');
    await page.locator('#text-primary').click();
    await page.locator('#text-status[data-state="success"]').waitFor();
    assert.equal(await page.locator('#text-result').inputValue(), '\u3164\u3164');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '\u3164\u3164');
    await home();
    await paste('#inspection');
    assert.equal(await page.locator('#inspection').inputValue(), '\u3164\u3164');
    await page.getByText(/Target characters \(U\+3164\): 2\. Ordinary spaces \(U\+0020\): 0\./).first().waitFor();
    await context.close();
  }
});
