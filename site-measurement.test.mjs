import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {initializeAnalytics} from './site-analytics.mjs';
import {startSiteEvents, beginJob, exportResult} from './site-events-client.mjs';
import worker, {DOMAIN, DEV} from './worker-domain.mjs';
import {routes} from './routes-zalgo.mjs';

const settings = JSON.parse(readFileSync(new URL('./site-settings.json', import.meta.url)));
const asset = path => new URL('./dist/' + path, import.meta.url);
const assets = {fetch: async request => {
  const path = new URL(request.url).pathname.slice(1);
  return existsSync(asset(path)) ? new Response(request.method === 'HEAD' ? null : readFileSync(asset(path))) : new Response(null, {status: 404});
}};

test('configured vendor tags use external sources and correct bootstrap; setup is idempotent', async () => {
  const scripts = [], win = {};
  const doc = {
    createElement: tag => { assert.equal(tag, 'script'); return {attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }}; },
    head: {appendChild: script => scripts.push(script)}
  };
  initializeAnalytics(settings, win, doc);
  initializeAnalytics(settings, win, doc);
  const {ga4, clarity, plausible} = settings.analyticsTags;
  assert.deepEqual(scripts.map(s => s.src), [
    'https://www.googletagmanager.com/gtag/js?id=' + ga4, 'https://www.clarity.ms/tag/' + clarity, plausible.src
  ]);
  assert.ok(scripts.every(s => s.async && !('text' in s) && !('textContent' in s)));
  assert.deepEqual(scripts[2].attrs, {'data-domain': plausible.domain});
  assert.ok(win.dataLayer.some(row => row[0] === 'js' && row[1] instanceof Date));
  assert.equal(win.dataLayer.find(row => row[0] === 'config')[1], ga4);
  assert.equal(typeof win.clarity, 'function');
  const optional = await import('./site-analytics.mjs?optional');
  scripts.length = 0;
  optional.initializeAnalytics({analyticsTags: {gtm: 'GTM-TEST', cloudflare: 'test'}}, win, doc);
  assert.match(scripts[0].src, /\/gtm\.js\?id=GTM-TEST$/);
  assert.equal(win.dataLayer.at(-1).event, 'gtm.js');
  assert.deepEqual(JSON.parse(scripts[1].attrs['data-cf-beacon']), {token: 'test'});
});

test('all public pages and the Worker agree on production gating and CSP', async () => {
  const production = process.env.NEXT_PUBLIC_BUILD_ENV === 'production';
  for (const route of routes) {
    const html = readFileSync(asset(route.file), 'utf8');
    assert.equal((html.match(/src="\/site-analytics\.mjs"/g) || []).length, Number(production), route.path);
    assert.equal(html.includes('data-analytics-tags='), production);
  }
  for (const host of [DOMAIN, DEV]) {
    const response = await worker.fetch(new Request(`https://${host}/`), {ASSETS: assets});
    const csp = response.headers.get('content-security-policy');
    assert.ok(csp);
    assert.equal(csp.includes('www.googletagmanager.com'), production);
    assert.equal(csp.includes('www.clarity.ms'), production);
    assert.equal(csp.includes(new URL(settings.analyticsTags.plausible.src).hostname), production);
    assert.match(csp, /object-src 'none'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.doesNotMatch(csp, /static\.cloudflareinsights\.com/);
    const script = await worker.fetch(new Request(`https://${host}/site-analytics.mjs`), {ASSETS: assets});
    assert.equal(script.status, production ? 200 : 404);
  }
});

test('one entrance, real outcomes, export and one job per outcome with no identifiers', async t => {
  const posts = [], beacons = [], listeners = new Map();
  const globals = {
    window: {}, location: {pathname: '/', hostname: DOMAIN, search: '?utm_source=chatgpt.com'},
    document: {referrer: 'https://example.org/private/path', addEventListener() {}},
    navigator: {webdriver: false, sendBeacon(url, body) { assert.equal(url, '/api/_site/events'); beacons.push(JSON.parse(body)); return true; }},
    fetch: async (url, request) => { assert.equal(url, '/api/_site/events'); posts.push(JSON.parse(request.body)); },
    addEventListener: (type, callback) => listeners.set(type, callback)
  };
  for (const [key, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {value, configurable: true});
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
  }
  startSiteEvents();
  startSiteEvents();
  const done = beginJob();
  done(null);
  done(null);
  exportResult();
  await Promise.resolve();
  beginJob('adjust')('INPUT_LIMIT');
  listeners.get('pagehide')();
  listeners.get('pagehide')();
  assert.deepEqual(posts.map(e => e.name), ['page_view', 'task_start', 'task_complete', 'tool_job', 'export', 'task_start', 'task_error']);
  assert.deepEqual(posts[0].props, {entrance: true, referrer: 'example.org', utm_source: 'chatgpt.com'});
  assert.equal(posts[3].props.next, 'download');
  assert.deepEqual(posts[5].props, {retry: true});
  assert.deepEqual(posts[6].props, {reason: 'input_limit'});
  assert.equal(beacons.length, 1);
  assert.equal(beacons[0].props.next, 'leave');
  assert.ok([...posts, ...beacons].every(e => e.sid === '' && e.path === '/'));
});

test('event POST reaches the existing D1 binding on both hosts and refuses server-only events', async () => {
  const rows = [];
  const DB = {
    prepare: sql => ({bind: (...values) => ({sql, values})}),
    batch: async statements => { rows.push(statements[1].values); return [{success: true}, {success: true, meta: {changes: 1}}]; }
  };
  for (const host of [DOMAIN, DEV]) {
    const post = name => worker.fetch(new Request(`https://${host}/api/_site/events`, {
      method: 'POST', headers: {'x-shipsite-qa-visit': 'site-measurement-test'},
      body: JSON.stringify({name, path: '/', props: {probe: 1}, sid: '0123456789abcdef'})
    }), {DB});
    assert.equal((await post('page_view')).status, 204);
    assert.equal((await post('checkout_completed')).status, 400);
  }
  assert.equal(rows.length, 2);
  for (const row of rows) {
    assert.match(row[0], /^evt_[a-f0-9]{16}$/);
    assert.equal(row[5], '');
  }
});
