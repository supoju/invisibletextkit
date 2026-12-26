import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, relative, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {updateZalgoZeroGuide} from './build-zalgo-zero-guide.mjs';
import worker, {DEV} from './worker-domain.mjs';

const root = fileURLToPath(new URL('./', import.meta.url));
const asset = 'zalgo-text-generator/index.html';
const route = '/zalgo-text-generator';
const read = (name, directory = root) => readFileSync(join(directory, name), 'utf8');
const html = read('dist/' + asset);
const hint = /<p id="zalgo-zero-guide-hint">[^<]*<\/p>/;
const instructions = /<section id="zalgo-zero-guide" [^>]*>[\s\S]*?<\/section><section id="zalgo-zero-guide-example" [^>]*>[\s\S]*?<\/section>/;
const withoutGuide = html.replace(hint, '').replace(instructions, '');
const inventory = 'build-manifest-zalgo.json';

function exactlyOnce(source, marker) {
  assert.equal(source.split(marker).length, 2, marker);
}

test('one short hint follows the title; the two sections follow the tool in order', () => {
  assert.match(html, /<\/h1><p id="zalgo-zero-guide-hint">Set intensity to 0 to copy your input unchanged\.<\/p><p class="fancy-intro"/);
  assert.match(html, /<\/noscript><\/section><\/div><p class="privacy-note">[^<]*<a href="\/privacy">Privacy<\/a><\/p><article><section id="zalgo-zero-guide"/);
  const block = html.match(instructions)?.[0];
  assert.ok(block);
  for (const marker of ['id="zalgo-zero-guide-hint"', 'Can I remove Zalgo effects here?', 'Try the same input at Light and 0', 'id="zalgo-input"']) exactlyOnce(html, marker);
  assert.deepEqual([...block.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map(match => match[1]), [
    'Can I remove Zalgo effects here?', 'Try the same input at Light and 0'
  ]);
  assert.match(block, /adds no new combining marks, but it does not remove marks already in your input/);
  assert.deepEqual([...block.matchAll(/href="([^"]+)"/g)].map(match => match[1]), ['#zalgo-input']);
  assert.match(html, /<textarea id="zalgo-input"/);
  assert.match(block, /<strong>Use example<\/strong>/);
  assert.doesNotMatch(block, /<(?:script|style|form|textarea|button|input|pre)\b/);
  assert.equal(updateZalgoZeroGuide(withoutGuide), html);
  assert.equal(updateZalgoZeroGuide(html), html);
});

test('unrecognized pages, missing controls and broken insertions fail closed', () => {
  for (const marker of ['<html lang="en">', '<textarea id="zalgo-input"', 'id="zalgo-example"',
    'id="zalgo-copy"', '<article><h2>How to make Zalgo text</h2>']) {
    assert.throws(() => updateZalgoZeroGuide(withoutGuide.replace(marker, '')), /Zalgo zero guide/);
  }
  assert.throws(() => updateZalgoZeroGuide(withoutGuide.replace('</main>', '<div id="zalgo-input"></div></main>')), /Zalgo zero guide/);
  assert.throws(() => updateZalgoZeroGuide(html.replace(hint, '')), /Zalgo zero guide/);
  assert.throws(() => updateZalgoZeroGuide(html.replace(instructions, '') + html.match(instructions)[0]), /Zalgo zero guide/);
});

test('against pinned b38864786e52 build steps, the only asset deltas are the two English insertions', t => {
  const baseline = mkdtempSync(join(tmpdir(), 'zalgo-zero-baseline-'));
  t.after(() => rmSync(baseline, {recursive: true, force: true}));
  const excluded = new Set(['.git', '.wrangler', 'node_modules', 'dist', '.venv', '__pycache__']);
  cpSync(root, baseline, {recursive: true, filter(path) {
    const first = relative(root, path).split(sep)[0];
    return !excluded.has(first) && !first.startsWith('.env') && !first.startsWith('.dev.vars');
  }});
  // Reproduce the pinned build in an isolated tree: the sole new build step
  // is the final overlay. All previous postbuild steps run normally.
  const pkg = JSON.parse(read('package.json', baseline));
  const overlay = ' && node build-zalgo-zero-guide.mjs';
  assert.ok(pkg.scripts.postbuild.endsWith(overlay));
  pkg.scripts.postbuild = pkg.scripts.postbuild.slice(0, -overlay.length);
  writeFileSync(join(baseline, 'package.json'), JSON.stringify(pkg));
  const production = existsSync(join(root, 'dist/site-analytics.mjs'));
  execFileSync('npm', ['run', 'build'], {
    cwd: baseline,
    env: {...process.env, NEXT_PUBLIC_BUILD_ENV: production ? 'production' : 'preview', PYTHONDONTWRITEBYTECODE: '1'},
    stdio: ['ignore', 'pipe', 'inherit']
  });
  const files = directory => readdirSync(join(directory, 'dist'), {recursive: true, withFileTypes: true})
    .filter(entry => entry.isFile()).map(entry => relative(join(directory, 'dist'), join(entry.parentPath, entry.name))).sort();
  assert.deepEqual(files(root), files(baseline));
  for (const name of files(baseline)) {
    const original = readFileSync(join(baseline, 'dist', name));
    const candidate = name === asset ? Buffer.from(withoutGuide) : readFileSync(join(root, 'dist', name));
    assert.deepEqual(candidate, original, name);
  }
  const before = JSON.parse(read(inventory, baseline));
  assert.deepEqual(JSON.parse(read(inventory)), {
    ...before, files: {...before.files, [asset]: createHash('sha256').update(html).digest('hex')}
  });
});

const env = {ASSETS: {async fetch(request) {
  try { return new Response(readFileSync(join(root, 'dist', new URL(request.url).pathname))); }
  catch { return new Response(null, {status: 404}); }
}}};

test('isolated Chromium: first screen and native clipboard at Light, 0, and 0 with pasted marks', async t => {
  let chromium;
  try { ({chromium} = await import('playwright')); }
  catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND' || process.env.ZALGO_ZERO_GUIDE_BROWSER === '1') throw error;
    return t.skip('Requires the browser QA environment with Playwright');
  }
  const browser = await chromium.launch({headless: true});
  t.after(() => browser.close());
  const origin = 'https://' + DEV;
  const codePoints = value => Array.from(value, char => char.codePointAt(0));
  for (const viewport of [{width: 320, height: 568}, {width: 1365, height: 768}]) {
    const mobile = viewport.width === 320;
    const context = await browser.newContext({viewport, isMobile: mobile, hasTouch: mobile, permissions: ['clipboard-read', 'clipboard-write']});
    try {
      const page = await context.newPage();
      await page.route('**/*', async request => {
        const url = new URL(request.request().url());
        if (url.origin !== origin) return request.abort();
        if (url.pathname === '/api/_site/events') return request.fulfill({status: 204});
        const response = await worker.fetch(new Request(url), env);
        await request.fulfill({status: response.status, headers: Object.fromEntries(response.headers), body: Buffer.from(await response.arrayBuffer())});
      });
      const response = await page.goto(origin + route);
      assert.equal(response.status(), 200);
      await page.waitForSelector('html[data-zalgo-ready="true"]');
      const input = page.locator('#zalgo-input');
      assert.ok(await input.isEditable());
      assert.ok(await input.evaluate(el => {
        const box = el.getBoundingClientRect();
        const top = Math.max(0, box.top), bottom = Math.min(innerHeight, box.bottom);
        return scrollY === 0 && bottom - top >= 44 && document.elementFromPoint(box.left + box.width / 2, (top + bottom) / 2) === el;
      }), `Usable first-screen input at ${viewport.width}×${viewport.height}`);
      const steps = page.locator('#zalgo-zero-guide-example');
      assert.ok(await steps.evaluate(el => el.getBoundingClientRect().top >= document.querySelector('.zalgo-workbench').getBoundingClientRect().bottom));
      await steps.getByRole('link', {name: 'Go back to the generator'}).click();
      await page.waitForURL(origin + route + '#zalgo-input');
      assert.ok(await input.evaluate(el => el.getBoundingClientRect().top < innerHeight && el.getBoundingClientRect().bottom > 0));
      await page.getByRole('button', {name: 'Use example', exact: true}).click();
      const original = await input.inputValue();
      assert.equal(original, 'Hello');
      assert.doesNotMatch(original, /\p{M}/u);
      await page.getByRole('button', {name: 'Light', exact: true}).click();
      const slider = page.locator('#zalgo-intensity');
      assert.equal(await slider.inputValue(), '1');
      const write = value => page.evaluate(text => navigator.clipboard.writeText(text), value);
      const copy = async () => {
        await write('Clipboard sentinel');
        const button = page.getByRole('button', {name: 'Copy text', exact: true});
        if (mobile) await button.tap();
        else await button.click();
        await page.locator('#zalgo-output[data-copy-state="success"]').waitFor({state: 'attached'});
        return page.evaluate(() => navigator.clipboard.readText());
      };
      const marked = await copy();
      assert.match(marked, /\p{M}/u);
      assert.equal(marked.replace(/\p{M}/gu, ''), original);
      await slider.press('Home');
      assert.equal(await slider.inputValue(), '0');
      assert.deepEqual(codePoints(await input.inputValue()), codePoints(original));
      assert.deepEqual(codePoints(await copy()), codePoints(original));

      await write(marked);
      await input.press('ControlOrMeta+A');
      await input.press('ControlOrMeta+V');
      await page.waitForFunction(value => document.querySelector('#zalgo-input').value === value, marked);
      assert.deepEqual(codePoints(await input.inputValue()), codePoints(marked));
      assert.equal(await slider.inputValue(), '0');
      assert.deepEqual(codePoints(await copy()), codePoints(marked));
    } finally {
      await context.close();
    }
  }
});
