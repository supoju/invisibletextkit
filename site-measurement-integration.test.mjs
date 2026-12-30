import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync, cpSync, mkdtempSync, rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join, relative, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import worker, {DOMAIN, DEV} from './worker-domain.mjs';
import {routes} from './routes-zalgo.mjs';
import {guidePath} from './narrow-no-break-space.mjs';
import settings from './site-settings.json' with {type: 'json'};
import {productionTags} from './site-production-analytics.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const production = existsSync(new URL('./dist/site-analytics.mjs', import.meta.url));
const previewEntry = '<script type="module" src="/site-events-preview.mjs"></script>';
const releaseTags = productionTags(settings);
const encoded = JSON.stringify(releaseTags).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll("'", '&#x27;');
const productionEntry = '<script type="module" src="/site-analytics.mjs" data-analytics-tags="' + encoded + '"></script>';
function builtAssets(root) {
  return {async fetch(request) {
    const path = new URL(request.url).pathname;
    try {
      const body = readFileSync(new URL('./dist' + path, root));
      return new Response(request.method === 'HEAD' ? null : body);
    } catch { return new Response(null, {status: 404}); }
  }};
}
const assets = builtAssets(import.meta.url);
const get = (host, path, ASSETS = assets, method = 'GET') => worker.fetch(new Request('https://' + host + path, {method}), {ASSETS});
const directive = (csp, name) => csp.split(';').map(value => value.trim()).find(value => value.startsWith(name + ' '))?.split(/\s+/).slice(1) || [];

function checkPolicy(csp, enabled) {
  const script = directive(csp, 'script-src');
  const connect = directive(csp, 'connect-src');
  const img = directive(csp, 'img-src');
  assert.ok(script.includes("'self'"));
  assert.ok(connect.includes("'self'"));
  assert.ok(!connect.includes("'none'"));
  assert.ok(!script.includes("'unsafe-inline'"));
  assert.ok(!script.includes("'unsafe-eval'"));
  assert.deepEqual(directive(csp, 'object-src'), ["'none'"]);
  assert.deepEqual(directive(csp, 'frame-ancestors'), ["'none'"]);
  assert.deepEqual(directive(csp, 'form-action'), ["'none'"]);
  const plausible = new URL(settings.analyticsTags.plausible.src);
  for (const source of ['https://www.googletagmanager.com', 'https://www.clarity.ms', 'https://scripts.clarity.ms', plausible.origin + plausible.pathname]) {
    assert.equal(script.includes(source), enabled, source);
  }
  const googleReporting = ['https://*.google-analytics.com', 'https://analytics.google.com', 'https://*.analytics.google.com'];
  for (const source of ['https://www.googletagmanager.com', 'https://www.google.com', ...googleReporting, 'https://*.clarity.ms', 'https://c.bing.com', plausible.origin]) {
    assert.equal(connect.includes(source), enabled, source);
  }
  for (const source of [...googleReporting, 'https://*.clarity.ms', 'https://c.bing.com']) {
    assert.equal(img.includes(source), enabled, source);
  }
  const beacon = enabled && Boolean(settings.analyticsTags.cloudflare);
  assert.equal(script.includes('https://static.cloudflareinsights.com'), beacon);
  assert.equal(connect.includes('https://cloudflareinsights.com'), beacon);
  for (const sources of [script, connect, img]) {
    assert.ok(!sources.includes('*'));
    assert.ok(!sources.includes('https:'));
  }
  assert.ok(!script.includes(plausible.origin), 'Plausible script permission stays restricted to its configured path');
}

test('formal release target, D1 binding and product build remain authoritative', () => {
  const release = JSON.parse(read('./wrangler-domain.jsonc'));
  const pkg = JSON.parse(read('./package.json'));
  assert.equal(release.name, 'invisible-character-dev-preview');
  assert.equal(release.main, 'worker-domain.mjs');
  assert.deepEqual(release.routes, [DOMAIN, 'www.' + DOMAIN].map(pattern => ({pattern, custom_domain: true})));
  assert.equal(release.assets.run_worker_first, true);
  assert.equal(release.assets.binding, 'ASSETS');
  const db = release.d1_databases.find(item => item.binding === 'DB');
  assert.equal(db.database_name, 'invisibletextkit-events');
  assert.match(db.database_id, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
  assert.equal(db.migrations_dir, 'migrations');
  assert.equal(pkg.scripts.deploy, 'wrangler deploy --config wrangler-domain.jsonc');
  assert.equal(pkg.scripts.build, 'NEXT_PUBLIC_BUILD_ENV=preview python3 -B build-power.py preview && node build-measurement.mjs');
  assert.equal(pkg.scripts.postbuild, 'node build-narrow-no-break-space.mjs && node build-home-empty-text.mjs && node build-text-repeater-examples.mjs && node build-text-repeater-empty-faq.mjs && node build-id-search-metadata.mjs && node build-text-cleaner-example.mjs && node build-hangul-filler.mjs && node build-zalgo-zero-guide.mjs && node build-instagram-highlight-name-blank.mjs && node build-free-fire-name-space.mjs');
  assert.match(pkg.scripts.ci, /power-tests\/contract\.py && npm run build && npm test$/);
  assert.match(pkg.scripts.ci, /python3 power-tests\/contract\.py/);
  assert.match(release.build.command, /NEXT_PUBLIC_BUILD_ENV=production/);
  assert.match(release.build.command, /npm run build/);
});

test('final inventory publishes the shared client and only the selected entry', () => {
  if (process.env.NEXT_PUBLIC_BUILD_ENV !== undefined) {
    assert.equal(production, process.env.NEXT_PUBLIC_BUILD_ENV === 'production');
  }
  const manifest = JSON.parse(read('./build-manifest-zalgo.json'));
  const selected = production ? 'site-analytics.mjs' : 'site-events-preview.mjs';
  const excluded = production ? 'site-events-preview.mjs' : 'site-analytics.mjs';
  assert.equal(existsSync(new URL('./dist/' + excluded, import.meta.url)), false);
  assert.equal(Object.hasOwn(manifest.files, excluded), false);
  assert.equal(existsSync(new URL('./dist/site-production-analytics.mjs', import.meta.url)), production);
  assert.equal(Object.hasOwn(manifest.files, 'site-production-analytics.mjs'), production);
  for (const file of [selected, 'site-events-client.mjs', ...routes.map(route => route.file), guidePath.slice(1) + '.html', 'free-fire-name-space.html']) {
    const source = read('./dist/' + file);
    assert.equal(manifest.files[file], createHash('sha256').update(source).digest('hex'), file);
    if (!production) {
      for (const value of [releaseTags.ga4, releaseTags.clarity, releaseTags.gtm, releaseTags.plausible.src]) {
        assert.equal(source.includes(value), false, file);
      }
    }
  }
  assert.equal(read('./dist/site-events-client.mjs'), read('./site-events-client.mjs'));
  if (production) assert.equal(read('./dist/site-analytics.mjs'), read('./site-analytics.mjs'));
  else assert.match(read('./dist/site-events-preview.mjs'), /startSiteEvents\(\)/);
});

test('built public documents expose one matching entry and usable modules', async () => {
  const entry = production ? productionEntry : previewEntry;
  for (const host of [DOMAIN, DEV]) {
    for (const path of [...routes.map(route => route.path), guidePath, '/free-fire-name-space']) {
      const response = await get(host, path);
      assert.equal(response.status, 200, path);
      const html = await response.text();
      assert.equal(html.split(entry).length, 2, path);
      assert.equal((html.match(/src="\/site-(?:analytics|events-preview)\.mjs"/g) || []).length, 1, path);
      assert.equal(html.includes('data-analytics-tags='), production, path);
      assert.equal(response.headers.get('x-robots-tag'), host === DOMAIN ? 'index, follow' : 'noindex, nofollow');
      checkPolicy(response.headers.get('content-security-policy'), production && host === DOMAIN);
    }
    for (const path of ['/site-events-client.mjs', production ? '/site-analytics.mjs' : '/site-events-preview.mjs']) {
      const response = await get(host, path);
      assert.equal(response.status, 200, path);
      assert.match(response.headers.get('content-type'), /^text\/javascript/);
      assert.equal(await response.text(), read('./dist' + path));
    }
    assert.equal((await get(host, production ? '/site-events-preview.mjs' : '/site-analytics.mjs')).status, 404);
  }
  for (const file of ['ui.mjs', 'text-ui.mjs', 'fancy/ui.mjs', 'zalgo/ui.mjs']) {
    const source = read('./dist/' + file);
    assert.match(source, /import \{beginJob, exportResult, viewResult\} from '[.\/]+site-events-client\.mjs'/);
    assert.match(source, /beginJob\(/);
    assert.match(source, /exportResult\(/);
  }
});

for (const enabled of [false, true]) test('Worker follows explicit build artifact, not host name: production=' + enabled, async () => {
  const entry = enabled ? productionEntry : previewEntry;
  const fixture = {async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/index.html') return new Response('<html><head>' + entry + '</head><body><main>test</main></body></html>');
    return assets.fetch(request);
  }};
  for (const host of [DOMAIN, DEV]) {
    for (const path of ['/', guidePath]) {
      const response = await get(host, path, fixture);
      const html = await response.text();
      assert.equal(html.split(entry).length, 2);
      const csp = response.headers.get('content-security-policy');
      checkPolicy(csp, enabled && host === DOMAIN);
      const head = await get(host, path, fixture, 'HEAD');
      assert.equal(head.headers.get('content-security-policy'), csp);
      assert.equal(await head.text(), '');
    }
  }
});

// CI normally builds preview. Build the other environment in isolation so the
// real npm postbuild chain runs without changing dist under parallel tests.
function buildRoot(t, enabled) {
  if (enabled === production) return new URL('./', import.meta.url);
  const source = fileURLToPath(new URL('./', import.meta.url));
  const directory = mkdtempSync(join(tmpdir(), 'site-measurement-'));
  t.after(() => rmSync(directory, {recursive: true, force: true}));
  const excluded = new Set(['.git', '.wrangler', 'node_modules', 'dist', '.venv', '__pycache__']);
  cpSync(source, directory, {recursive: true, filter(path) {
    const first = relative(source, path).split(sep)[0];
    return !excluded.has(first) && !first.startsWith('.env') && !first.startsWith('.dev.vars');
  }});
  execFileSync('npm', ['run', 'build'], {
    cwd: directory,
    env: {...process.env, NEXT_PUBLIC_BUILD_ENV: enabled ? 'production' : 'preview', PYTHONDONTWRITEBYTECODE: '1'},
    stdio: ['ignore', 'pipe', 'inherit']
  });
  return pathToFileURL(directory + sep);
}

function checkHomePolicy(response, html, enabled, formal) {
  const policies = response.headers.get('content-security-policy').split(',').map(value => value.trim());
  checkPolicy(policies[0], enabled && formal);
  // A second policy is enforced independently, not merged with the first.
  // The formal build must never inherit the preview host's restrictive policy.
  assert.equal(policies.length, !formal && enabled ? 2 : 1);
  assert.doesNotMatch(html, /<meta\b[^>]*http-equiv\s*=\s*['"]?content-security-policy\b/i);
  for (const policy of policies) {
    const elementPolicy = policy.split(';').map(value => value.trim()).find(value => /^script-src-elem(?:\s|$)/.test(value));
    const scripts = directive(policy, elementPolicy ? 'script-src-elem' : 'script-src');
    assert.ok(scripts.includes("'self'"), 'local measurement modules must execute');
    assert.ok(!scripts.includes("'strict-dynamic'"), 'the module entry has no nonce');
    assert.ok(directive(policy, 'connect-src').includes("'self'"), 'local event POST must be allowed');
    if (formal && enabled) {
      const plausible = new URL(settings.analyticsTags.plausible.src);
      for (const source of ['https://www.googletagmanager.com', 'https://www.clarity.ms', 'https://scripts.clarity.ms', plausible.origin + plausible.pathname]) {
        assert.ok(scripts.includes(source), 'effective script policy blocks ' + source);
      }
    } else if (!enabled || policy !== policies[0]) {
      assert.deepEqual(scripts, ["'self'"]);
      assert.deepEqual(directive(policy, 'connect-src'), ["'self'"]);
      assert.ok(directive(policy, 'img-src').every(source => ["'self'", 'data:'].includes(source)));
    }
  }
}

function homeBrowser(t, entry, dataset) {
  const scripts = [], requests = [], listeners = new Map();
  const navigator = {webdriver: false};
  const win = {navigator};
  const listen = (name, fn) => {
    assert.ok(!listeners.has(name), 'duplicate listener: ' + name);
    listeners.set(name, fn);
  };
  const doc = {
    referrer: '', addEventListener: listen,
    querySelector: selector => selector === `script[src="/${entry}"]` ? {dataset} : null,
    createElement(tag) {
      assert.equal(tag, 'script');
      return {attrs: {}, setAttribute(name, value) { this.attrs[name] = value; }};
    },
    // Record insertions only. No vendor script is downloaded or executed.
    head: {appendChild(script) { scripts.push(script); }}
  };
  const globals = {
    window: win, document: doc, navigator, addEventListener: listen,
    location: new URL('https://' + DOMAIN + '/'),
    performance: {getEntriesByType: () => [{type: 'navigate'}]},
    fetch: async (url, init) => { requests.push({url, init}); return new Response(null, {status: 204}); }
  };
  for (const [key, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {value, configurable: true});
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
  }
  return {win, doc, scripts, requests, listeners};
}

for (const enabled of [false, true]) test('final formal home executes ' + (enabled ? 'production analytics' : 'preview events only'), async t => {
  const root = buildRoot(t, enabled);
  const built = builtAssets(root);
  const home = readFileSync(new URL('./dist/index.html', root), 'utf8');
  const inventory = JSON.parse(readFileSync(new URL('./build-manifest-zalgo.json', root), 'utf8'));
  assert.equal(inventory.files['index.html'], createHash('sha256').update(home).digest('hex'));
  assert.match(home, /<!-- home-empty-text:start -->/, 'last homepage overlay must have completed');
  assert.ok(home.includes('href="' + guidePath + '"'), 'guide postbuild must have completed');
  const response = await get(DOMAIN, '/', built);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^text\/html/);
  const html = await response.text();
  assert.match(html, /<!-- home-empty-text:start -->/);
  assert.ok(!html.includes('https://' + DEV));
  const expectedEntry = enabled ? productionEntry : previewEntry;
  for (const page of [home, html]) {
    assert.equal(page.split('</head>')[0].split(expectedEntry).length, 2);
    assert.equal((page.match(/src="\/site-(?:analytics|events-preview)\.mjs"/g) || []).length, 1);
    assert.equal(page.includes('data-analytics-tags='), enabled);
    assert.doesNotMatch(page, /<script\b[^>]*\bsrc\s*=\s*['"](?:https?:)?\/\//i);
  }
  checkHomePolicy(response, html, enabled, true);
  const preview = await get(DEV, '/', built);
  assert.equal(preview.status, 200);
  checkHomePolicy(preview, await preview.text(), enabled, false);
  const match = html.split('</head>')[0].match(/<script type="module" src="\/(site-(?:analytics|events-preview)\.mjs)"(?: data-analytics-tags="([^"]*)")?><\/script>/);
  assert.ok(match);
  const [, entry, encodedTags] = match;
  const dataset = {};
  if (enabled) {
    dataset.analyticsTags = encodedTags.replaceAll('&quot;', '"').replaceAll('&#x27;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
    assert.deepEqual(JSON.parse(dataset.analyticsTags), {
      ga4: 'G-BDB8FEE0YP', clarity: 'zre055i6vi', gtm: 'GTM-MLKDGNFM',
      plausible: {src: 'https://plausible.shipsolo.io/js/script.js', domain: 'invisibletextkit.com'}
    });
  } else {
    assert.equal(encodedTags, undefined);
    for (const value of [releaseTags.ga4, releaseTags.clarity, releaseTags.gtm, releaseTags.plausible.src]) assert.ok(!html.includes(value));
  }
  for (const file of [entry, 'site-events-client.mjs', ...(enabled ? ['site-production-analytics.mjs'] : [])]) {
    const module = await get(DOMAIN, '/' + file, built);
    assert.equal(module.status, 200);
    assert.match(module.headers.get('content-type'), /^text\/javascript/);
    const source = await module.text();
    assert.equal(source, readFileSync(new URL('./dist/' + file, root), 'utf8'));
    assert.equal(inventory.files[file], createHash('sha256').update(source).digest('hex'));
  }
  assert.equal((await get(DOMAIN, enabled ? '/site-events-preview.mjs' : '/site-analytics.mjs', built)).status, 404);
  const b = homeBrowser(t, entry, dataset);
  const moduleUrl = new URL('./dist/' + entry, root);
  const loader = await import(moduleUrl.href);
  // Re-evaluate the entry rather than relying on the ESM cache for deduplication.
  await import(moduleUrl.href + '?repeat');
  const {ga4, clarity, gtm, plausible} = releaseTags;
  if (enabled) {
    for (const value of [ga4, clarity, gtm, plausible.src, plausible.domain]) assert.ok(value?.trim());
    const config = {analyticsTags: JSON.parse(dataset.analyticsTags)};
    loader.startMeasurement(config, 'production');
    loader.initializeAnalytics(config, b.win, b.doc, 'production');
    assert.deepEqual(b.scripts.map(script => script.src), [
      'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ga4),
      'https://www.clarity.ms/tag/' + encodeURIComponent(clarity),
      'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(gtm), plausible.src
    ]);
    assert.ok(b.scripts.every(script => (script.async || script.defer) && !('text' in script) && !('textContent' in script) && !('innerHTML' in script)));
    assert.deepEqual(b.scripts[3].attrs, {'data-domain': plausible.domain});
    assert.equal(b.win.dataLayer.filter(row => row.event === 'gtm.js').length, 1);
    assert.equal(typeof b.win.gtag, 'function');
    const commands = b.win.dataLayer.filter(row => ['js', 'config'].includes(row[0]));
    assert.deepEqual(commands.map(row => row[0]), ['js', 'config']);
    assert.ok(commands[0][1] instanceof Date);
    assert.equal(commands[1][1], ga4);
    assert.equal(commands[1][2].send_page_view, false);
    assert.equal(b.win.dataLayer.filter(row => row[0] === 'event' && row[1] === 'page_view').length, 1);
    assert.equal(b.win.clarity.q.filter(row => row[0] === 'event' && row[1] === 'page_view').length, 1);
    assert.equal(b.win.plausible.q.filter(row => row[0] === 'page_view').length, 1);
    const skipped = [], isolated = {};
    const doc = {...b.doc, head: {appendChild: script => skipped.push(script)}};
    loader.initializeAnalytics(settings, isolated, doc, 'preview');
    loader.initializeAnalytics({}, isolated, doc, 'production');
    loader.initializeAnalytics({analyticsTags: {ga4: ' ', plausible: {src: plausible.src}}}, isolated, doc, 'production');
    assert.deepEqual(skipped, []);
    assert.deepEqual(isolated, {});
    const partial = {analyticsTags: {plausible}};
    loader.initializeAnalytics(partial, isolated, doc, 'production');
    loader.initializeAnalytics(partial, isolated, doc, 'production');
    assert.deepEqual(skipped.map(script => script.src), [plausible.src]);
    assert.equal(skipped[0].attrs['data-domain'], plausible.domain);
    assert.equal(isolated.dataLayer, undefined);
    assert.equal(isolated.clarity, undefined);
  } else {
    assert.deepEqual(b.scripts, []);
    for (const key of ['gtag', 'dataLayer', 'clarity', 'plausible']) assert.equal(b.win[key], undefined);
  }
  assert.equal(b.requests.length, 1);
  const [{url, init}] = b.requests;
  assert.equal(url, '/api/_site/events');
  assert.equal(init.method, 'POST');
  assert.deepEqual(JSON.parse(init.body), {name: 'page_view', path: '/', props: {entrance: true}, sid: ''});
  const {env, rows} = eventFixture();
  const request = new Request(new URL(url, 'https://' + DOMAIN), init);
  request.headers.set('x-shipsite-probe', '1');
  const result = await worker.fetch(request, env);
  assert.equal(result.status, 204);
  assert.equal(await result.text(), '');
  assert.equal(rows.length, 1);
  assert.equal(rows[0][1], 'page_view');
  assert.equal(rows[0][2], '/');
  assert.deepEqual(JSON.parse(rows[0][3]), {entrance: true, probe: 1});
  assert.equal(rows[0][5], '');
});

test('production home initializes once with unusable settings and no settings service', async t => {
  const b = homeBrowser(t, 'site-analytics.mjs', {analyticsTags: '{invalid'});
  const requests = [];
  const unavailable = async url => {
    requests.push(url);
    throw new Error('settings and event services unavailable');
  };
  Object.defineProperty(globalThis, 'fetch', {value: unavailable, configurable: true});
  b.win.fetch = unavailable;
  b.win.__shipsiteAnalyticsConsent = false;
  const loader = await import('./site-analytics.mjs?unavailable-settings');
  assert.deepEqual(b.scripts, []);
  assert.deepEqual(requests, []);
  b.listeners.get('shipsite:analytics-consent')({detail: true});
  loader.startMeasurement(undefined, 'production');
  await import('./site-analytics.mjs?unavailable-settings-repeat');
  b.listeners.get('shipsite:analytics-consent')({detail: true});
  assert.deepEqual(requests, ['/api/_site/events'], 'no settings request may delay initialization');
  assert.deepEqual(b.scripts.map(script => script.src), [
    'https://www.googletagmanager.com/gtag/js?id=G-BDB8FEE0YP',
    'https://www.clarity.ms/tag/zre055i6vi',
    'https://www.googletagmanager.com/gtm.js?id=GTM-MLKDGNFM',
    'https://plausible.shipsolo.io/js/script.js'
  ]);
  assert.equal(b.scripts[3].attrs['data-domain'], 'invisibletextkit.com');
  assert.equal(b.win.dataLayer.filter(row => row.event === 'gtm.js').length, 1);
  assert.equal(b.win.dataLayer.filter(row => row[0] === 'config' && row[1] === 'G-BDB8FEE0YP').length, 1);
  assert.equal(b.win.dataLayer.filter(row => row[0] === 'js').length, 1);
  assert.equal(b.win.dataLayer.filter(row => row[0] === 'event' && row[1] === 'page_view').length, 1);
  b.listeners.get('shipsite:analytics-consent')({detail: false});
  assert.equal(b.win['ga-disable-G-BDB8FEE0YP'], true);
});

test('explicit GTM opt-out survives production bootstrap and consent', async t => {
  const b = homeBrowser(t, 'site-analytics.mjs', {analyticsTags: JSON.stringify({gtm: false})});
  b.win.__shipsiteAnalyticsConsent = false;
  await import('./site-analytics.mjs?gtm-opt-out');
  assert.deepEqual(b.scripts, []);
  b.listeners.get('shipsite:analytics-consent')({detail: true});
  assert.deepEqual(b.scripts.map(script => script.src), [
    'https://www.googletagmanager.com/gtag/js?id=G-BDB8FEE0YP',
    'https://www.clarity.ms/tag/zre055i6vi',
    'https://plausible.shipsolo.io/js/script.js'
  ]);
  assert.equal(b.win.dataLayer.some(row => row.event === 'gtm.js'), false);
});

function eventFixture() {
  const rows = [];
  const DB = {prepare(sql) {
    assert.match(sql, /^INSERT INTO shipsite_events /);
    return {bind: (...values) => ({async run() {
      rows.push(values);
      return {success: true, meta: {changes: 1}};
    }})};
  }};
  const release = JSON.parse(read('./wrangler-domain.jsonc'));
  const binding = release.d1_databases.find(item => item.database_name === 'invisibletextkit-events').binding;
  const env = {[binding]: DB, ASSETS: {fetch() { throw new Error('events must not enter static dispatch'); }}};
  return {env, rows};
}

test('event POST precedes static dispatch and only accepts browser-owned events', async () => {
  const {env, rows} = eventFixture();
  for (const host of [DOMAIN, DEV]) {
    const post = name => worker.fetch(new Request('https://' + host + '/api/_site/events', {
      method: 'POST', headers: {'Content-Type': 'application/json', 'x-shipsite-qa-visit': 'integration-' + host},
      body: JSON.stringify({name, path: '/', props: {entrance: true}, sid: ''})
    }), env);
    assert.equal((await post('page_view')).status, 204);
    for (const name of ['purchase', 'refund', 'checkout_started', 'checkout_completed']) {
      assert.equal((await post(name)).status, 400, name);
    }
    const rejected = await worker.fetch(new Request('https://' + host + '/api/_site/events', {method: 'GET'}), env);
    assert.equal(rejected.status, 405);
    assert.equal(rejected.headers.get('allow'), 'POST');
  }
  assert.equal(rows.length, 2);
  for (const [id, name, path, props, at, sid] of rows) {
    assert.match(id, /^evt_[0-9a-f]{16}$/);
    assert.equal(name, 'page_view');
    assert.equal(path, '/');
    assert.deepEqual(JSON.parse(props), {entrance: true, probe: 1});
    assert.equal(new Date(at).toISOString(), at);
    assert.equal(sid, '');
  }
});
