import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {initializeAnalytics} from './site-analytics.mjs';
import {productionTags} from './site-production-analytics.mjs';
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
  const scripts = [], win = {location: new URL('https://' + DOMAIN + '/')};
  const doc = {
    createElement: tag => { assert.equal(tag, 'script'); return {attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }}; },
    head: {appendChild: script => scripts.push(script)}
  };
  initializeAnalytics(settings, win, doc, 'production');
  initializeAnalytics(settings, win, doc, 'production');
  const {ga4, clarity, plausible} = settings.analyticsTags;
  assert.deepEqual(scripts.map(s => s.src), [
    'https://www.googletagmanager.com/gtag/js?id=' + ga4, 'https://www.clarity.ms/tag/' + clarity, plausible.src
  ]);
  assert.ok(scripts.every(s => s.async && !('text' in s) && !('textContent' in s)));
  assert.deepEqual(scripts[2].attrs, {'data-domain': plausible.domain});
  assert.ok(win.dataLayer.some(row => row[0] === 'js' && row[1] instanceof Date));
  const config = win.dataLayer.find(row => row[0] === 'config');
  assert.equal(config[1], ga4);
  assert.equal(config[2].send_page_view, false);
  assert.equal(typeof win.clarity, 'function');
  win.clarity('event', 'task_complete');
  assert.deepEqual(Array.from(win.clarity.q.at(-1)), ['event', 'task_complete']);
  win.plausible('task_start', {props: {}});
  assert.equal(win.plausible.q.at(-1)[0], 'task_start');
  scripts.length = 0;
  const optionalDoc = {...doc};
  initializeAnalytics({analyticsTags: {gtm: 'GTM-TEST', cloudflare: 'test'}}, win, optionalDoc, 'production');
  assert.deepEqual(scripts.map(s => s.src), ['https://www.googletagmanager.com/gtm.js?id=GTM-TEST', 'https://static.cloudflareinsights.com/beacon.min.js']);
  assert.equal(win.dataLayer.at(-1).event, 'gtm.js');
  assert.ok(Number.isFinite(win.dataLayer.at(-1)['gtm.start']));
  assert.deepEqual(JSON.parse(scripts[1].attrs['data-cf-beacon']), {token: 'test'});
});

test('vendor setup fails closed outside production and for missing or incomplete settings', () => {
  const scripts = [], win = {location: new URL('https://' + DOMAIN + '/')};
  const doc = {
    createElement: () => ({attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }}),
    head: {appendChild: script => scripts.push(script)}
  };
  for (const env of ['', 'preview', 'development', 'test', 'Production']) {
    initializeAnalytics(settings, win, doc, env);
  }
  initializeAnalytics(settings, win, doc);
  for (const config of [
    undefined, {}, {analyticsTags: null}, {analyticsTags: {}}, {analyticsTags: []},
    {analyticsTags: {plausible: {domain: 'example.test'}}},
    {analyticsTags: {ga4: ' ', clarity: '\t', gtm: false, cloudflare: {}, plausible: {src: ' ', domain: 'example.test'}}},
    {analyticsTags: {ga4: 1, clarity: [], gtm: {}, cloudflare: '\n', plausible: {src: settings.analyticsTags.plausible.src, domain: ' '}}}
  ]) {
    initializeAnalytics(config, win, doc, 'production');
  }
  assert.deepEqual(scripts, []);
  assert.deepEqual(Object.keys(win), ['location']);
  const plausible = {src: 'https://metrics.example.test/custom.js', domain: 'example.test'};
  initializeAnalytics({analyticsTags: {plausible}}, win, doc, 'production');
  initializeAnalytics({analyticsTags: {plausible}}, win, doc, 'production');
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].src, plausible.src);
  assert.deepEqual(scripts[0].attrs, {'data-domain': plausible.domain});
  assert.equal(win.gtag, undefined);
  assert.equal(win.clarity, undefined);
  assert.equal(win.dataLayer, undefined);
  const source = readFileSync(new URL('./site-analytics.mjs', import.meta.url), 'utf8');
  assert.ok(!source.includes(settings.analyticsTags.plausible.src));
  assert.ok(!source.includes(settings.analyticsTags.ga4));
  assert.ok(!source.includes(settings.analyticsTags.clarity));
});

test('static tags fill gaps without changing explicit settings or enabling optional vendors', () => {
  const expected = {ga4: 'G-BDB8FEE0YP', clarity: 'zre055i6vi', gtm: 'GTM-MLKDGNFM', plausible: {src: 'https://plausible.shipsolo.io/js/script.js', domain: 'invisibletextkit.com'}};
  for (const config of [undefined, {}, {analyticsTags: null}, {analyticsTags: {ga4: ' ', plausible: {src: 'invalid'}}}]) {
    assert.deepEqual(productionTags(config), expected);
  }
  const input = {analyticsTags: {ga4: 'G-CUSTOM', clarity: false, plausible: false, gtm: 'GTM-TEST', cloudflare: 'test'}};
  assert.deepEqual(productionTags(input), input.analyticsTags);
  assert.deepEqual(productionTags({analyticsTags: {gtm: false}}), {...expected, gtm: false});
  assert.equal(productionTags({runtimePrivacy: {analytics: 'none'}}), false);
  assert.equal(productionTags({analyticsTags: false}), false);
});

test('production artifact cannot initialize vendors on preview, local or insecure origins', () => {
  for (const origin of ['https://' + DEV, 'https://preview.' + DOMAIN, 'http://localhost', 'http://127.0.0.1', 'http://' + DOMAIN, 'https://' + DOMAIN + ':8443']) {
    const win = {location: new URL(origin)};
    const doc = {createElement() { assert.fail('unexpected vendor on ' + origin); }};
    initializeAnalytics(settings, win, doc, 'production');
    assert.deepEqual(Object.keys(win), ['location']);
  }
});

test('existing GA4 script, queue and config are reused while missing vendors are added', () => {
  const ga4 = 'G-BDB8FEE0YP';
  const dataLayer = [['js', new Date()], ['config', ga4, {send_page_view: false}]];
  const gtag = function () { dataLayer.push(arguments); };
  const win = {location: new URL('https://' + DOMAIN), dataLayer, gtag};
  const scripts = [{src: 'https://www.googletagmanager.com/gtag/js?id=' + ga4 + '&l=dataLayer'}];
  let created = 0;
  const doc = {scripts, createElement(tag) {
    assert.equal(tag, 'script');
    created++;
    return {setAttribute(name, value) { this[name] = value; }};
  }, head: {appendChild(script) { scripts.push(script); }}};
  for (let i = 0; i < 2; i++) initializeAnalytics({analyticsTags: productionTags()}, win, doc, 'production');
  assert.equal(win.gtag, gtag);
  assert.equal(win.dataLayer, dataLayer);
  assert.equal(dataLayer.filter(row => row[0] === 'config' && row[1] === ga4).length, 1);
  assert.equal(created, 3);
  assert.equal(scripts.length, 4);
  assert.equal(scripts[2].src, 'https://www.googletagmanager.com/gtm.js?id=GTM-MLKDGNFM');
  assert.equal(scripts[3]['data-domain'], DOMAIN);
});

test('vendor loader contains only approved external addresses and no script text injection', () => {
  const source = readFileSync(new URL('./site-analytics.mjs', import.meta.url), 'utf8');
  const addresses = source.match(/https?:\/\/[^\s'"`]+/g) ?? [];
  assert.deepEqual(addresses.sort(), [
    'https://www.googletagmanager.com/gtag/js?id=',
    'https://www.clarity.ms/tag/',
    'https://www.googletagmanager.com/gtm.js?id=',
    'https://static.cloudflareinsights.com/beacon.min.js'
  ].sort());
  assert.doesNotMatch(source, /\.(?:text|textContent|innerHTML|outerHTML|innerText)\s*=|\b(?:createTextNode|insertAdjacentHTML|eval)\s*\(|\bdocument\.write(?:ln)?\s*\(/);
  assert.match(source, /doc\.createElement\('script'\)/);
  assert.match(source, /doc\.head\.appendChild\(script\)/);
});

test('each vendor queue and external script attribute is ready before insertion', () => {
  const tags = {...settings.analyticsTags, gtm: 'GTM-TEST', cloudflare: 'test'};
  const win = {location: new URL('https://' + DOMAIN + '/')}, inserted = [];
  const doc = {
    createElement(tag) {
      assert.equal(tag, 'script');
      return {attrs: {}, setAttribute(name, value) { this.attrs[name] = value; }};
    },
    head: {appendChild(script) {
      assert.equal(script.async, true);
      assert.ok(!('text' in script) && !('textContent' in script) && !('innerHTML' in script));
      switch (inserted.length) {
        case 0: {
          assert.equal(script.src, 'https://www.googletagmanager.com/gtag/js?id=' + tags.ga4);
          assert.equal(typeof win.gtag, 'function');
          const commands = win.dataLayer.filter(row => row[0] === 'js' || row[0] === 'config');
          assert.deepEqual(commands.map(row => row[0]), ['js', 'config']);
          assert.ok(commands[0][1] instanceof Date);
          assert.equal(commands[1][1], tags.ga4);
          break;
        }
        case 1:
          assert.equal(script.src, 'https://www.clarity.ms/tag/' + tags.clarity);
          assert.equal(typeof win.clarity, 'function');
          assert.ok(Array.isArray(win.clarity.q));
          break;
        case 2:
          assert.equal(script.src, 'https://www.googletagmanager.com/gtm.js?id=' + tags.gtm);
          assert.equal(win.dataLayer.at(-1).event, 'gtm.js');
          assert.ok(Number.isFinite(win.dataLayer.at(-1)['gtm.start']));
          break;
        case 3:
          assert.equal(script.src, 'https://static.cloudflareinsights.com/beacon.min.js');
          assert.deepEqual(script.attrs, {'data-cf-beacon': JSON.stringify({token: tags.cloudflare})});
          break;
        case 4:
          assert.equal(script.src, tags.plausible.src);
          assert.equal(typeof win.plausible, 'function');
          assert.deepEqual(script.attrs, {'data-domain': tags.plausible.domain});
          break;
        default: assert.fail('Duplicate or unexpected vendor script');
      }
      inserted.push(script);
    }}
  };
  initializeAnalytics({analyticsTags: tags}, win, doc, 'production');
  initializeAnalytics({analyticsTags: tags}, win, doc, 'production');
  assert.equal(inserted.length, 5);
  assert.equal(win.dataLayer.filter(row => row[0] === 'config').length, 1);
  assert.equal(win.dataLayer.filter(row => row.event === 'gtm.js').length, 1);
});

test('all public pages and the Worker agree on production gating and CSP', async () => {
  const production = existsSync(asset('site-analytics.mjs'));
  for (const route of routes) {
    const html = readFileSync(asset(route.file), 'utf8');
    assert.equal((html.match(/src="\/site-analytics\.mjs"/g) || []).length, Number(production), route.path);
    assert.equal(html.includes('data-analytics-tags='), production);
  }
  for (const host of [DOMAIN, DEV]) {
    const response = await worker.fetch(new Request(`https://${host}/`), {ASSETS: assets});
    const csp = response.headers.get('content-security-policy');
    assert.ok(csp);
    const vendors = production && host === DOMAIN;
    assert.equal(csp.includes('www.googletagmanager.com'), vendors);
    assert.equal(csp.includes('www.clarity.ms'), vendors);
    assert.equal(csp.includes(new URL(settings.analyticsTags.plausible.src).hostname), vendors);
    assert.match(csp, /object-src 'none'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.doesNotMatch(csp, /static\.cloudflareinsights\.com/);
    const script = await worker.fetch(new Request(`https://${host}/site-analytics.mjs`), {ASSETS: assets});
    assert.equal(script.status, production ? 200 : 404);
  }
});

test('one entrance, real outcomes, export and one job per outcome with no identifiers', async t => {
  const posts = [], beacons = [], listeners = new Map(), vendorCalls = [];
  const globals = {
    window: {
      gtag: (...args) => vendorCalls.push(args),
      plausible: (...args) => vendorCalls.push(args),
      clarity: (...args) => vendorCalls.push(args)
    }, location: {pathname: '/', hostname: DOMAIN, search: '?utm_source=chatgpt.com'},
    document: {referrer: 'https://example.org/private/path', addEventListener(type, callback) { listeners.set(type, callback); }},
    navigator: {webdriver: false, sendBeacon(url, body) { assert.equal(url, '/api/_site/events'); beacons.push(JSON.parse(body)); return true; }},
    fetch: async (url, request) => {
      posts.push({url, method: request.method, keepalive: request.keepalive, ...JSON.parse(request.body)});
    },
    addEventListener: (type, callback) => listeners.set(type, callback)
  };
  for (const [key, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {value, configurable: true});
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
  }
  beginJob()('INPUT_LIMIT');
  assert.equal(posts.length, 0);
  startSiteEvents();
  startSiteEvents();
  assert.deepEqual(posts.map(e => e.name), ['page_view']);
  const done = beginJob();
  assert.deepEqual(posts.map(e => e.name), ['page_view', 'task_start']);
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
  assert.ok(posts.every(e => e.url === '/api/_site/events' && e.method === 'POST' && e.keepalive === true));
  assert.deepEqual(vendorCalls, []);
  assert.deepEqual(window.__shipsiteEvents.map(e => e.name), [...posts, ...beacons].map(e => e.name));
  assert.ok(window.__shipsiteEvents.every(e => e.path === '/' && Number.isFinite(Date.parse(e.at))));
  const target = {closest: () => ({matches: () => false})};
  listeners.get('click')({isTrusted: false, target});
  assert.equal(posts.length, 7);
  listeners.get('click')({isTrusted: true, target});
  assert.equal(posts.at(-1).name, 'export');
});

test('production reporter sends configured vendor events once and never forwards text or identifiers', async t => {
  const client = await import('./site-events-client.mjs?production-reporter');
  const posts = [], ga = [], plausible = [], clarity = [];
  const globals = {
    window: {
      gtag: (...args) => ga.push(args),
      plausible: (...args) => plausible.push(args),
      clarity: (...args) => clarity.push(args)
    },
    document: {referrer: 'https://' + DOMAIN + '/about', addEventListener() {}},
    location: {pathname: '/', hostname: DOMAIN, search: '?text=private'},
    navigator: {webdriver: false},
    addEventListener() {},
    fetch: async (url, request) => { posts.push(JSON.parse(request.body)); }
  };
  for (const [key, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {value, configurable: true});
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
  }
  client.startSiteEvents(settings.analyticsTags);
  client.startSiteEvents(settings.analyticsTags);
  assert.deepEqual(posts.map(e => e.name), ['page_view']);
  assert.deepEqual(posts[0].props, {});
  const finish = client.beginJob();
  finish('private visitor text');
  finish(null);
  client.viewResult();
  client.viewResult();
  client.track('task_start', {retry: true, text: 'private visitor text', sid: 'private', attempt_id: 'private'});
  client.track('purchase', {plan: 'private'});
  const names = ['page_view', 'task_start', 'task_error', 'tool_job', 'task_start'];
  assert.deepEqual(posts.map(e => e.name), names);
  assert.deepEqual(posts[2].props, {reason: 'tool_error'});
  assert.equal(posts[3].props.next, 'play');
  assert.deepEqual(posts[4].props, {retry: true});
  assert.deepEqual(ga.map(args => args[1]), names);
  assert.deepEqual(plausible.map(args => args[0]), names);
  assert.deepEqual(clarity, names.flatMap(name => [['event', name], ['set', 'funnel_step', name]]));
  assert.doesNotMatch(JSON.stringify({posts, ga, plausible, clarity}), /private|attempt_id/);
  globals.navigator.webdriver = true;
  client.track('task_start');
  assert.deepEqual(posts.at(-1).props, {probe: 1});
  assert.equal(ga.length, names.length);
});

function browserFixture(t, options = {}) {
  const posts = [], scripts = [], listeners = new Map();
  const listen = (type, fn) => {
    assert.equal(listeners.has(type), false, 'duplicate listener: ' + type);
    listeners.set(type, fn);
  };
  const nav = {webdriver: true, ...options.navigator};
  const win = {navigator: nav, __shipsiteAnalyticsConsent: options.consent};
  const doc = {
    referrer: options.referrer ?? '', addEventListener: listen,
    querySelector: () => null,
    createElement(tag) {
      assert.equal(tag, 'script');
      return {attrs: {}, setAttribute(key, value) { this.attrs[key] = value; }};
    },
    head: {appendChild: script => scripts.push(script)}
  };
  const globals = {
    window: win, document: doc, navigator: nav, addEventListener: listen,
    location: {pathname: '/', hostname: DOMAIN, search: options.search ?? ''},
    performance: {now: () => 10, getEntriesByType: () => [{type: options.navigation ?? 'navigate'}]},
    fetch: async (url, request) => {
      assert.equal(url, '/api/_site/events');
      posts.push(JSON.parse(request.body));
    }
  };
  for (const [key, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {value, configurable: true});
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
  }
  return {posts, scripts, win, doc, nav, consent: detail => listeners.get('shipsite:analytics-consent')({detail})};
}

for (const [label, navigator] of [['DNT', {doNotTrack: '1'}], ['GPC', {globalPrivacyControl: true}]]) {
  test(label + ' blocks vendors and every first-party action even after a consent signal', async t => {
    const b = browserFixture(t, {navigator});
    const client = await import('./site-events-client.mjs?privacy=' + label);
    const init = () => initializeAnalytics(settings, b.win, b.doc, 'production');
    client.startSiteEvents(settings.analyticsTags, init);
    client.startSiteEvents(settings.analyticsTags, init);
    b.consent(true);
    init();
    client.beginJob()();
    client.exportResult();
    await Promise.resolve();
    assert.deepEqual(b.posts, []);
    assert.deepEqual(b.scripts, []);
    assert.equal(b.win.__shipsiteEvents, undefined);
  });
}

test('consent starts once, cancels pending outcomes on withdrawal and never replays a visit', async t => {
  const b = browserFixture(t, {consent: false});
  const client = await import('./site-events-client.mjs?consent-cycle');
  const init = () => initializeAnalytics(settings, b.win, b.doc, 'production');
  client.startSiteEvents(settings.analyticsTags, init);
  client.startSiteEvents(settings.analyticsTags, init);
  client.beginJob()();
  assert.deepEqual(b.posts, []);
  assert.deepEqual(b.scripts, []);
  b.consent(true);
  b.consent(true);
  assert.equal(b.scripts.length, 3);
  assert.deepEqual(b.posts.map(row => row.name), ['page_view']);
  const finish = client.beginJob();
  client.exportResult();
  b.consent(false);
  client.track('export');
  b.consent(true);
  finish(null);
  await Promise.resolve();
  assert.deepEqual(b.posts.map(row => row.name), ['page_view', 'task_start']);
  assert.equal(b.scripts.length, 3);
  client.beginJob()();
  client.viewResult();
  client.viewResult();
  assert.deepEqual(b.posts.map(row => row.name), ['page_view', 'task_start', 'task_start', 'task_complete', 'tool_job']);
  assert.ok(b.posts.every(row => row.props.probe === 1 && row.sid === ''));
});

for (const [label, options, expected] of [
  ['external', {referrer: 'https://example.org/private?token=secret', search: '?utm_source=ChatGPT.com&utm_medium=Referral&utm_campaign=launch-1&utm_content=shipsite:sidebar&input=secret'}, {entrance: true, referrer: 'example.org', utm_source: 'chatgpt.com', utm_medium: 'referral', utm_campaign: 'launch-1', utm_content: 'shipsite:sidebar'}],
  ['internal', {referrer: 'https://' + DOMAIN + '/about', search: '?utm_source=internal'}, {}],
  ['reload', {navigation: 'reload', search: '?utm_source=reload'}, {}],
  ['invalid', {search: '?utm_source=https%3A%2F%2Fsecret.example&utm_medium=a%40b.com&utm_campaign=' + 'x'.repeat(81) + '&utm_content=arbitrary-text'}, {entrance: true}],
  ['ambiguous', {search: '?utm_source=one&utm_source=two&utm_content=shipsite%3Ahttps%3A%2F%2Fsecret.example'}, {entrance: true}]
]) test('anonymous entrance attribution: ' + label, async t => {
  const b = browserFixture(t, options);
  const client = await import('./site-events-client.mjs?entrance=' + label);
  client.startSiteEvents();
  assert.deepEqual(b.posts, [{name: 'page_view', path: '/', props: {...expected, probe: 1}, sid: ''}]);
  assert.doesNotMatch(JSON.stringify(b.posts), /secret|private|input=|https:|\?/);
});

test('the final built entry executes once with the shared action module', async t => {
  const production = existsSync(asset('site-analytics.mjs'));
  if (process.env.NEXT_PUBLIC_BUILD_ENV !== undefined) {
    assert.equal(production, process.env.NEXT_PUBLIC_BUILD_ENV === 'production');
  }
  const b = browserFixture(t);
  const html = readFileSync(asset('index.html'), 'utf8');
  const head = html.split('</head>')[0];
  assert.equal((head.match(/src="\/site-(?:analytics|events-preview)\.mjs"/g) || []).length, 1);
  assert.equal(head.includes('data-analytics-tags='), production);
  assert.equal(existsSync(asset('site-events-preview.mjs')), !production);
  const entry = html.match(/<script type="module" src="\/(site-(?:analytics|events-preview)\.mjs)"(?: data-analytics-tags="([^"]*)")?><\/script>/);
  assert.ok(entry);
  if (production) {
    const analyticsTags = entry[2].replaceAll('&quot;', '"').replaceAll('&#x27;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
    assert.deepEqual(JSON.parse(analyticsTags), productionTags(settings));
    b.doc.querySelector = selector => selector === 'script[src="/site-analytics.mjs"]' ? {dataset: {analyticsTags}} : null;
  }
  await import(asset(entry[1]).href);
  await import(asset(entry[1]).href);
  const client = await import(asset('site-events-client.mjs').href);
  const {ga4, clarity, gtm, cloudflare, plausible} = (production && productionTags(settings)) || {};
  const expected = [];
  if (ga4) expected.push('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ga4));
  if (clarity) expected.push('https://www.clarity.ms/tag/' + encodeURIComponent(clarity));
  if (gtm) expected.push('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(gtm));
  if (cloudflare) expected.push('https://static.cloudflareinsights.com/beacon.min.js');
  if (plausible?.src && plausible?.domain) expected.push(plausible.src);
  assert.deepEqual(b.scripts.map(script => script.src), expected);
  assert.ok(b.scripts.every(script => script.async && !('text' in script) && !('textContent' in script)));
  if (plausible?.src && plausible?.domain) assert.equal(b.scripts.at(-1).attrs['data-domain'], plausible.domain);
  if (cloudflare) {
    const beacon = b.scripts.find(script => script.attrs['data-cf-beacon']);
    assert.deepEqual(JSON.parse(beacon.attrs['data-cf-beacon']), {token: cloudflare});
  }
  assert.deepEqual(b.posts.map(row => row.name), ['page_view']);
  client.beginJob()();
  client.exportResult();
  await Promise.resolve();
  assert.deepEqual(b.posts.map(row => row.name), ['page_view', 'task_start', 'task_complete', 'tool_job', 'export']);
  assert.ok(b.posts.every(row => row.props.probe === 1));
  assert.equal(b.posts[3].props.next, 'download');
});

test('event POST reaches the existing D1 binding on both hosts and refuses server-only events', async () => {
  const rows = [];
  const execute = statement => {
    assert.match(statement.sql, /^INSERT INTO shipsite_events\b/i);
    rows.push(statement.values);
    return {success: true, meta: {changes: 1}};
  };
  const DB = {
    prepare: sql => ({bind: (...values) => ({sql, values, async run() { return execute(this); }})}),
    batch: async statements => statements.map(execute)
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
