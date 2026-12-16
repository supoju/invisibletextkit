import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import worker, {DOMAIN, DEV} from './worker-domain.mjs';
import {routes} from './routes-zalgo.mjs';
import {guidePath} from './narrow-no-break-space.mjs';
import settings from './site-settings.json' with {type: 'json'};

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const production = existsSync(new URL('./dist/site-analytics.mjs', import.meta.url));
const previewEntry = '<script type="module" src="/site-events-preview.mjs"></script>';
const encoded = JSON.stringify(settings.analyticsTags).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll("'", '&#x27;');
const productionEntry = '<script type="module" src="/site-analytics.mjs" data-analytics-tags="' + encoded + '"></script>';
const assets = {async fetch(request) {
  const path = new URL(request.url).pathname;
  try {
    const body = read('./dist' + path);
    return new Response(request.method === 'HEAD' ? null : body);
  } catch { return new Response(null, {status: 404}); }
}};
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
  for (const source of ['https://www.googletagmanager.com', ...googleReporting, 'https://*.clarity.ms', 'https://c.bing.com', plausible.origin]) {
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
  assert.equal(pkg.scripts.postbuild, 'node build-narrow-no-break-space.mjs && node build-home-empty-text.mjs');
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
  for (const file of [selected, 'site-events-client.mjs', ...routes.map(route => route.file), guidePath.slice(1) + '.html']) {
    const source = read('./dist/' + file);
    assert.equal(manifest.files[file], createHash('sha256').update(source).digest('hex'), file);
    if (!production) {
      for (const value of [settings.analyticsTags.ga4, settings.analyticsTags.clarity, settings.analyticsTags.plausible.src]) {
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
    for (const path of [...routes.map(route => route.path), guidePath]) {
      const response = await get(host, path);
      assert.equal(response.status, 200, path);
      const html = await response.text();
      assert.equal(html.split(entry).length, 2, path);
      assert.equal((html.match(/src="\/site-(?:analytics|events-preview)\.mjs"/g) || []).length, 1, path);
      assert.equal(html.includes('data-analytics-tags='), production, path);
      assert.equal(response.headers.get('x-robots-tag'), host === DOMAIN ? 'index, follow' : 'noindex, nofollow');
      checkPolicy(response.headers.get('content-security-policy'), production);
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
      checkPolicy(csp, enabled);
      const head = await get(host, path, fixture, 'HEAD');
      assert.equal(head.headers.get('content-security-policy'), csp);
      assert.equal(await head.text(), '');
    }
  }
});

test('event POST precedes static dispatch and only accepts browser-owned events', async () => {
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
