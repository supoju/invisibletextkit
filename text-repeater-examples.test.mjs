import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {addTextRepeaterExamples, buildTextRepeaterExamples} from './build-text-repeater-examples.mjs';
import {repeat} from './app/src/text-engine.mjs';
import {createTextCopyController} from './app/src/text-controller.mjs';
import worker, {DOMAIN} from './worker-domain.mjs';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const built = read('./dist/text-repeater.html');
const hash = text => createHash('sha256').update(text).digest('hex');
const heading = 'Repeat one character with or without spaces';
const oldHeadings = ['Repeating one character with and without a separator', 'Repeat a single character with no spaces', 'Add a separator between copies'];
const cases = [
  {value: 'none', separator: '', expected: 'AAA'},
  {value: 'space', separator: ' ', expected: 'A A A'}
];
const marker = /<!-- text-repeater-examples:start -->[\s\S]*?<!-- text-repeater-examples:end -->/g;
const added = built.match(marker)?.[0];
const intro = built.match(/<p\b[^>]*\bclass="intro"[^>]*>[^<]*<\/p>/)?.[0];

function restore(html) {
  assert.ok(added && intro);
  return html.replace(added + intro, '').replace('</h1>', () => '</h1>' + intro);
}

test('English tool comes first, followed by one character repeat example and all inherited content', () => {
  assert.equal(built.match(marker)?.length, 1);
  for (const boundary of ['start', 'end']) {
    assert.equal(built.split(`<!-- text-repeater-examples:${boundary} -->`).length, 2);
  }
  for (const oldHeading of oldHeadings) assert.ok(!built.includes(oldHeading));
  assert.doesNotMatch(added, /<pre>(?:AAAAA|A,A,A,A,A)<\/pre>/);
  assert.match(built, /<title>[^<]*Text Repeater[^<]*<\/title>/);
  assert.match(built, /<h1\b[^>]*>Text Repeater<\/h1>/);
  const between = built.slice(built.indexOf('</h1>') + 5, built.indexOf('class="text-workbench"'));
  assert.equal(between.replace(/<[^>]*>?/g, '').trim(), '');
  assert.ok(built.indexOf('id="text-copy"') < built.indexOf(added));
  assert.ok(built.indexOf('id="text-measures"') < built.indexOf(added));
  assert.ok(built.includes('</details>' + added + intro));
  assert.ok(built.indexOf(added) + added.length < built.indexOf('</main>'));
  assert.equal(added.match(/<section\b/g)?.length, 1);
  assert.equal(added.match(/<\/section>/g)?.length, 1);
  assert.deepEqual([...added.matchAll(/<h2>([^<]+)<\/h2>/g)].map(row => row[1]), [heading]);
  assert.equal(built.split(heading).length, 2);
  assert.match(added, /<p>[^<]*\bcharacter repeat\b/);
  assert.match(added, /\btext repeater\b/);
  assert.match(added, /Neither result has a trailing space\./);
  const paragraphs = [...added.matchAll(/<p>([^]*?)<\/p>/g)].map(row => row[1]);
  assert.equal(new Set(paragraphs).size, paragraphs.length);
  assert.doesNotMatch(added, /<(?:script|form|button|textarea|input|select)\b/i);
  const original = restore(built);
  for (const anchor of ['id="repeat-input"', 'id="repeat-count"', 'id="repeat-separator"', 'id="text-primary"',
    'id="text-result"', 'id="text-copy"', 'src="/text-ui.mjs"', 'href="/narrow-no-break-space"', 'href="/pt-br"', 'Related tools']) {
    assert.ok(original.includes(anchor), anchor);
  }
  assert.equal(addTextRepeaterExamples(original), built);
  assert.equal(addTextRepeaterExamples(built), built);
  const fixture = original.replace('</main>', '<p>Keep this &amp; all existing copy.</p>\r\n</main>');
  const patched = addTextRepeaterExamples(fixture);
  assert.equal(restore(patched), fixture);
  assert.equal(addTextRepeaterExamples(patched), patched);
  assert.equal(patched.match(marker)?.length, 1);
  assert.equal(patched.split(heading).length, 2);
  assert.equal(JSON.parse(read('./build-manifest-zalgo.json')).files['text-repeater.html'], hash(built));
});

test('one example uses real separator controls and matches both full engine and copy payloads', () => {
  const original = restore(built);
  const sections = [...added.matchAll(/<section>([\s\S]*?)<\/section>/g)].map(row => row[1]);
  assert.equal(sections.length, 1);
  const section = sections[0];
  for (const label of ['Your text', 'Number of copies', 'Between copies', 'None', 'Space', 'Repeat &amp; Copy']) {
    assert.ok(original.includes('>' + label + '<'), label);
    assert.ok(section.includes('<strong>' + label + '</strong>'), label);
  }
  assert.match(section, /type <code>A<\/code> in <strong>Your text<\/strong> and set <strong>Number of copies<\/strong> to <code>3<\/code>/);
  assert.match(section, /<strong>Between copies<\/strong>, choose <strong>None<\/strong> for no spaces or <strong>Space<\/strong> for a single space between letters/);
  assert.match(section, /Select <strong>Repeat &amp; Copy<\/strong> to generate and copy the result/);
  assert.match(original, /<option\b[^>]*value="none"[^>]*>None<\/option>/);
  assert.match(original, /<option\b[^>]*value="space"[^>]*>Space<\/option>/);
  assert.ok(original.includes('id="repeat-custom"'));
  assert.match(section, /<div class="repeat-settings">\s*<strong>No spaces<\/strong><strong>One space<\/strong>\s*<pre>AAA<\/pre><pre>A A A<\/pre>\s*<\/div>/);
  const outputs = [...section.matchAll(/<pre>([^<]*)<\/pre>/g)].map(row => row[1]);
  assert.deepEqual(outputs, cases.map(row => row.expected));
  for (const output of outputs) assert.equal(output, output.trimEnd());
  const writes = [];
  const controller = createTextCopyController({
    render() {}, schedule: () => 0, cancel() {},
    modernWrite(text, identity) { writes.push(text); controller.dispatch({type: 'modern_resolve', identity}); },
    legacyWrite() { assert.fail('Unexpected legacy fallback'); }
  });
  const settings = {tool: 'repeater', input: 'A', count: '3'};
  for (const [index, {separator, expected}] of cases.entries()) {
    const result = repeat({...settings, separator});
    assert.equal(result.ok, true);
    assert.equal(result.text, expected);
    assert.equal(outputs[index], result.text);
    controller.dispatch({type: 'edit'});
    controller.dispatch({type: 'generate_copy', trusted: true, modern: true, payload: result.text});
    assert.equal(controller.state().status, 'success');
    assert.equal(controller.state().snapshot.text, outputs[index]);
    controller.dispatch({type: 'copy', trusted: true, modern: true});
    assert.equal(controller.state().status, 'success');
  }
  assert.deepEqual(writes, outputs.flatMap(text => [text, text]));
});

test('missing, duplicate, ambiguous and damaged anchors fail without guessing', () => {
  const original = restore(built);
  for (const anchor of ['<html lang="en"', 'data-tool="repeater"', '<main ', '</h1>', intro, 'class="text-workbench"',
    'id="repeater-form"', 'id="repeat-input"', 'id="repeat-count"', 'id="repeat-separator"', 'id="text-primary"',
    'id="text-result"', 'id="text-copy"', 'id="text-details"', 'id="text-measures"', '</main>']) {
    assert.throws(() => addTextRepeaterExamples(original.replace(anchor, '')), /Text Repeater/, anchor);
  }
  for (const anchor of [intro, '<h1>Text Repeater</h1>', 'id="repeat-input"', 'id="text-details"', '</main>']) {
    assert.throws(() => addTextRepeaterExamples(original + anchor), /Text Repeater/);
  }
  assert.throws(() => addTextRepeaterExamples(original + heading), /Conflicting/);
  assert.throws(() => addTextRepeaterExamples(built + heading), /duplicated/);
  assert.throws(() => addTextRepeaterExamples(built + added), /duplicated/);
  assert.throws(() => addTextRepeaterExamples(built.replace(added, '').replace('</h1>', '</h1>' + added)), /misplaced/);
  for (const boundary of ['start', 'end']) {
    assert.throws(() => addTextRepeaterExamples(built.replace(`<!-- text-repeater-examples:${boundary} -->`, '')), /missing/);
  }
  for (const {expected} of cases) {
    const damaged = added.replace(`<pre>${expected}</pre>`, `<pre>${expected} </pre>`);
    assert.throws(() => addTextRepeaterExamples(built.replace(added, damaged)), /Incomplete/);
  }
});

test('two build passes affect only the English repeater and its generated inventory entry', t => {
  const directory = mkdtempSync(join(tmpdir(), 'repeater-examples-'));
  t.after(() => rmSync(directory, {recursive: true, force: true}));
  const root = pathToFileURL(directory + '/');
  const file = path => new URL(path, root);
  mkdirSync(file('dist/ja/'), {recursive: true});
  const page = file('dist/text-repeater.html');
  const inventory = file('build-manifest-zalgo.json');
  const original = restore(built);
  const others = ['index.html', 'text-cleaner.html', 'ja/index.html'];
  const files = {'text-repeater.html': hash(original)};
  for (const name of others) {
    const text = read('./dist/' + name);
    assert.ok(!text.includes(heading));
    assert.ok(!text.includes('<!-- text-repeater-examples:'));
    writeFileSync(file('dist/' + name), text);
    files[name] = hash(text);
  }
  writeFileSync(inventory, JSON.stringify({status: 'fixture', files}));
  assert.throws(() => buildTextRepeaterExamples(root), /ENOENT/);
  writeFileSync(page, original);
  const entries = readdirSync(file('dist/'), {recursive: true}).sort();
  buildTextRepeaterExamples(root);
  const first = readFileSync(inventory, 'utf8');
  assert.equal(readFileSync(page, 'utf8'), built);
  assert.deepEqual(JSON.parse(first), {status: 'fixture', files: {...files, 'text-repeater.html': hash(built)}});
  buildTextRepeaterExamples(root);
  assert.equal(readFileSync(page, 'utf8'), built);
  assert.equal(readFileSync(inventory, 'utf8'), first);
  assert.deepEqual(readdirSync(file('dist/'), {recursive: true}).sort(), entries);
  for (const name of others) assert.equal(readFileSync(file('dist/' + name), 'utf8'), read('./dist/' + name));
});

test('phone and desktop: first-screen input and exact clipboard contents through existing controls', async t => {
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
    await page.goto(origin + '/text-repeater');
    await page.waitForSelector('html[data-text-ready="true"]');
    assert.deepEqual(await page.locator('main h1').allTextContents(), ['Text Repeater']);
    assert.ok(await page.locator('main h1').evaluate(node => {
      const range = document.createRange();
      range.setStartAfter(node);
      range.setEndBefore(document.querySelector('.text-workbench'));
      return range.toString().trim() === '';
    }), 'No introductory text should push the tool below the heading');
    const input = page.locator('#repeat-input');
    assert.ok(await input.isEditable());
    assert.ok(await input.evaluate(el => {
      const box = el.getBoundingClientRect();
      const top = Math.max(0, box.top), bottom = Math.min(innerHeight, box.bottom);
      return scrollY === 0 && bottom - top >= 44 && document.elementFromPoint(box.left + box.width / 2, (top + bottom) / 2) === el;
    }), 'Input must be usable before scrolling at ' + viewport.width);
    const exampleHeading = page.getByRole('heading', {level: 2, name: heading, exact: true});
    assert.equal(await exampleHeading.count(), 1);
    assert.ok(await exampleHeading.evaluate(node => {
      const details = document.querySelector('#text-details');
      return !details.contains(node) && Boolean(details.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) &&
        node.getBoundingClientRect().top >= details.getBoundingClientRect().bottom;
    }));
    assert.deepEqual(await page.locator('main h2').evaluateAll(nodes => nodes.filter(node => document.querySelector('.text-workbench').compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING).slice(0, 1).map(node => node.textContent)), [heading]);
    const examples = exampleHeading.locator('..').locator('pre');
    const exampleOutputs = await examples.allTextContents();
    assert.deepEqual(exampleOutputs, cases.map(row => row.expected));
    assert.ok(await examples.evaluateAll(nodes => {
      const [left, right] = nodes.map(node => node.getBoundingClientRect());
      return nodes.every(node => node.clientWidth > 0 && node.clientHeight > 0 && node.scrollWidth <= node.clientWidth) &&
        Math.abs(left.top - right.top) < 1 && left.right <= right.left && left.left >= 0 && right.right <= innerWidth;
    }), 'Both exact outputs must fit side by side at ' + viewport.width);
    await input.fill('A');
    await page.locator('#repeat-count').fill('3');
    const separator = page.locator('#repeat-separator');
    for (const [index, {value, expected}] of cases.entries()) {
      await separator.selectOption(value);
      assert.equal(await separator.inputValue(), value);
      assert.equal(await input.inputValue(), 'A');
      assert.equal(await page.locator('#repeat-count').inputValue(), '3');
      assert.equal(exampleOutputs[index], expected);
      await page.locator('#text-primary').click();
      await page.locator('#text-status[data-state="success"]').waitFor();
      assert.equal(await page.locator('#text-result').inputValue(), expected);
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), expected);
      await page.evaluate(() => navigator.clipboard.writeText('clipboard check'));
      await page.locator('#text-copy').click();
      await page.locator('#text-status[data-state="success"]').waitFor();
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), expected);
    }
    await context.close();
  }
});
