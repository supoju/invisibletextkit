import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import worker, {DEV, DOMAIN} from './worker-domain.mjs';
import {handleSiteEvent} from './site-events-worker.mjs';

const route = '/api/_site/events';
const payload = {name: 'page_view', path: '/', props: {entrance: true, probe: 1}, sid: ''};
const send = (env, body = payload, host = DOMAIN, visit, headers = {}) => worker.fetch(new Request(`https://${host}${route}`, {
  method: 'POST',
  headers: {...headers, ...(visit ? {'x-shipsite-qa-visit': visit} : {})},
  body: typeof body === 'string' ? body : JSON.stringify(body)
}), env);

function fixture(runResult) {
  const writes = [];
  let assetCalls = 0;
  const env = {
    ASSETS: {fetch: async () => { assetCalls++; return new Response(null, {status: 405}); }},
    DB: {
      prepare(sql) {
        return {bind: (...params) => ({
          async run() {
            writes.push({sql, params});
            return runResult ? runResult() : {success: true, meta: {changes: 1}};
          }
        })};
      }
    }
  };
  return {env, writes, get assetCalls() { return assetCalls; }};
}

for (const host of [DOMAIN, DEV, 'localhost']) test(`event POST at ${host} reaches D1 before assets`, async () => {
  const f = fixture();
  const before = Date.now();
  const res = await send(f.env, payload, host);
  assert.equal(res.status, 204);
  assert.match(res.headers.get('x-robots-tag'), /noindex/);
  assert.equal(f.assetCalls, 0);
  assert.equal(f.writes.length, 1);
  const insert = f.writes[0];
  assert.equal(insert.sql, 'INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)');
  assert.equal(insert.params.length, 6);
  const [id, name, path, props, at, sid] = insert.params;
  assert.match(id, /^evt_[0-9a-f]{16}$/);
  assert.equal(name, payload.name);
  assert.equal(path, payload.path);
  assert.deepEqual(JSON.parse(props), payload.props);
  assert.equal(sid, '');
  assert.ok(Date.parse(at) >= before && Date.parse(at) <= Date.now());
  assert.equal(new Date(at).toISOString(), at);
  assert.equal(await res.text(), '');
});

test('invalid or server-only events do not write', async () => {
  const f = fixture();
  const invalid = [
    '{', ' '.repeat(8193), [], {...payload, name: 'BAD'}, {...payload, path: '//other.example'},
    {...payload, path: '/?secret=yes'}, {...payload, props: []}, {...payload, props: {entrance: {value: true}}},
    {...payload, sid: 'invalid'}, {...payload, sid: null}, {...payload, name: 'a'},
    {...payload, name: 'a'.repeat(41)}, {...payload, path: '/bad#fragment'},
    {...payload, path: 'https://other.example/'}, {...payload, path: '/' + 'a'.repeat(512)},
    {...payload, props: null}, {...payload, props: {entrance: 'true'}},
    {...payload, props: {unknown: [1]}}, {...payload, props: {unknown: 'a'.repeat(254)}},
    {...payload, props: Object.fromEntries(Array.from({length: 25}, (_, i) => [`p${i}`, i]))},
    {...payload, name: 'task_error', props: {}},
    {...payload, name: 'task_error', props: {reason: 'visitor supplied text'}},
    {...payload, name: 'tool_job', props: {outcome: 'ok', next: 'leave', ms: -1, lane: 'device'}},
    {...payload, name: 'tool_job', props: {outcome: 'error', next: 'leave', ms: 1, lane: 'device'}},
    {...payload, name: 'tool_job', props: {outcome: 'ok', next: 'leave', ms: 1, lane: 'device', extra: {}}},
    ...['purchase', 'refund', 'checkout_started', 'checkout_completed', 'checkout_error'].map(name => ({...payload, name}))
  ];
  for (const body of invalid) assert.equal((await send(f.env, body)).status, 400);
  assert.equal(f.writes.length, 0);
  assert.equal(f.assetCalls, 0);
});

test('aggregate events retain funnel tags but not identifiers or visitor content', async () => {
  const f = fixture();
  const kept = {retry: true, probe: 1, moment: 'limit', offer_id: 'pro-monthly', variant: 'trial:a'};
  const event = {...payload, name: 'cta_click', sid: 'abcdef0123456789', props: {
    ...kept, attempt_id: 'attempt-123', ref: 'abcdef0123456789', checkout_reference: 'checkout-123', input: 'person@example.com'
  }};
  assert.equal((await send(f.env, event)).status, 204);
  const params = f.writes[0].params;
  assert.deepEqual(JSON.parse(params[3]), kept);
  assert.equal(params[5], '');
});

test('tool_job drops unrecognized content and keeps at most four extra numeric measurements', async () => {
  const f = fixture();
  const kept = {outcome: 'ok', next: 'download', ms: 3, lane: 'device', a: 1, b: 2, c: 3, d: 4};
  const event = {...payload, name: 'tool_job', props: {...kept, e: 5, filename: 'private.txt', input_id: 123}};
  assert.equal((await send(f.env, event)).status, 204);
  assert.deepEqual(JSON.parse(f.writes[0].params[3]), kept);
});

test('D1 failure or missing binding never returns success', async () => {
  const failed = fixture(() => { throw new Error('unavailable'); });
  const refused = fixture(() => ({success: false, meta: {changes: 1}}));
  const unchanged = fixture(() => ({success: true, meta: {changes: 0}}));
  const unconfirmed = fixture(() => ({success: true}));
  const missing = fixture(() => undefined);
  for (const env of [failed.env, refused.env, unchanged.env, unconfirmed.env, missing.env, {}, {DB: {}}]) {
    const res = await send(env);
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), {error: 'events_unavailable'});
  }
});

test('handler accepts the bound database independently of its environment key', async () => {
  const f = fixture();
  const env = {SITE_DATA: f.env.DB};
  const url = `https://${DOMAIN}${route}`;
  const get = await handleSiteEvent(new Request(url), env.SITE_DATA);
  assert.equal(get.status, 405);
  assert.equal(get.headers.get('allow'), 'POST');
  assert.equal(f.writes.length, 0);
  for (const [name, props] of [
    ['page_view', {entrance: true, referrer: 'example.org', utm_source: 'chatgpt.com'}],
    ['task_start', {retry: true, probe: 1}], ['task_complete', {}],
    ['task_error', {reason: 'tool_error'}], ['export', {format: 'text'}],
    ['tool_job', {outcome: 'error', reason: 'tool_error', next: 'leave', ms: 0, lane: 'device', probe: 1}]
  ]) {
    const request = new Request(url, {method: 'POST', headers: {'Content-Type': name === 'tool_job' ? 'text/plain;charset=UTF-8' : 'application/json'}, body: JSON.stringify({name, path: '/', props, sid: ''})});
    const response = await handleSiteEvent(request, env.SITE_DATA);
    assert.equal(response.status, 204);
    const {params} = f.writes.at(-1);
    assert.equal(params[1], name);
    assert.deepEqual(JSON.parse(params[3]), props);
  }
  assert.equal(f.writes.length, 6);
  assert.equal(new Set(f.writes.map(write => write.params[0])).size, 6);
});

test('rejects missing, malformed UTF-8 and oversized JSON bodies before writing', async () => {
  const f = fixture();
  const json = JSON.stringify(payload);
  for (const body of [undefined, new Uint8Array([0xff, 0xfe]), json + ' '.repeat(8193), JSON.stringify({...payload, extra: '界'.repeat(3000)})]) {
    const request = new Request(`https://${DOMAIN}${route}`, {method: 'POST', body});
    assert.equal((await handleSiteEvent(request, f.env.DB)).status, 400);
  }
  assert.equal(f.writes.length, 0);
});

test('existing additive migration supports the parameterized insert and preserves older rows', async () => {
  const migration = readFileSync(new URL('./migrations/0001_shipsite_events.sql', import.meta.url), 'utf8');
  const handler = readFileSync(new URL('./site-events-worker.mjs', import.meta.url), 'utf8');
  const statements = migration.split(';').map(sql => sql.trim()).filter(Boolean);
  assert.equal(statements.length, 2);
  assert.match(statements[0], /^CREATE TABLE (?:IF NOT EXISTS )?shipsite_events\s*\(/i);
  assert.match(statements[1], /^CREATE INDEX (?:IF NOT EXISTS )?shipsite_events_occurred_at_idx ON shipsite_events\s*\(occurred_at\)$/i);
  assert.doesNotMatch(migration, /\b(?:DELETE|DROP|TRIGGER|ALTER|UPDATE|REPLACE)\b/i);
  assert.doesNotMatch(handler, /\b(?:DELETE\s+FROM|CREATE\s+TRIGGER|DROP\s+TABLE|retention|cutoff|scheduled)\b/i);
  const f = fixture();
  const path = '/text-cleaner';
  assert.equal((await send(f.env, {...payload, path})).status, 204);
  assert.equal(f.writes.length, 1);
  const {sql, params} = f.writes[0];
  assert.ok(!sql.includes(path));
  assert.match(params[0], /^evt_[0-9a-f]{16}$/);
  const result = execFileSync('python3', ['-c', `
import json, sqlite3, sys
args = json.load(sys.stdin)
db = sqlite3.connect(':memory:')
db.executescript(args['migration'])
columns = db.execute('PRAGMA table_info(shipsite_events)').fetchall()
assert [c[1] for c in columns] == ['id', 'name', 'path', 'props', 'occurred_at', 'sid']
assert all(c[2].upper() == 'TEXT' for c in columns)
assert columns[0][5] == 1
assert [c[2] for c in db.execute('PRAGMA index_info(shipsite_events_occurred_at_idx)')] == ['occurred_at']
assert not db.execute("SELECT 1 FROM sqlite_master WHERE type = 'trigger'").fetchall()
old = ['evt_0000000000000000', 'page_view', '/', '{}', '2000-01-01T00:00:00.000Z', '']
db.execute(args['sql'], old)
assert db.execute(args['sql'], args['params']).rowcount == 1
assert db.execute('SELECT COUNT(*) FROM shipsite_events').fetchone()[0] == 2
assert list(db.execute('SELECT * FROM shipsite_events WHERE id = ?', [old[0]]).fetchone()) == old
print(json.dumps(db.execute('SELECT * FROM shipsite_events WHERE id = ?', [args['params'][0]]).fetchone()))
`], {input: JSON.stringify({migration, sql, params}), encoding: 'utf8'});
  assert.deepEqual(JSON.parse(result), params);
});

test('formal handler marks header and automation probes without marking ordinary visits', async () => {
  const f = fixture();
  for (const [headers, props, expected] of [
    [{'x-shipsite-probe': '1'}, {probe: false}, {probe: 1}],
    [{'x-shipsite-qa-visit': 'automation'}, {}, {probe: 1}],
    [{}, {probe: 1}, {probe: 1}],
    [{}, {probe: true}, {probe: 1}],
    [{}, {}, {}]
  ]) {
    const response = await send(f.env, {...payload, props}, DOMAIN, undefined, headers);
    assert.equal(response.status, 204);
    assert.deepEqual(JSON.parse(f.writes.at(-1).params[3]), expected);
  }
  assert.equal(f.writes.length, 5);
  assert.equal(f.assetCalls, 0);
});

test('privacy signals, cross-site requests and noncanonical paths never reach D1', async () => {
  const f = fixture();
  for (const headers of [{DNT: '1'}, {'Sec-GPC': '1'}, {'x-shipsite-consent': 'denied'},
    {'x-shipsite-analytics-consent': '0'}, {Origin: 'https://other.example'}, {'Sec-Fetch-Site': 'cross-site'}]) {
    assert.equal((await send(f.env, payload, DOMAIN, undefined, headers)).status, 403);
  }
  for (const patch of [{consent: false}, {consent: 'denied'}, {consent: {analytics: false}},
    {analyticsConsent: false}, {props: {consent: false}}]) {
    assert.equal((await send(f.env, {...payload, ...patch})).status, 403);
  }
  for (const path of ['/../privacy', '/%2fsecret', '/a//b', '/text-cleaner/', '/visitor-123', '/?q=secret']) {
    assert.equal((await send(f.env, {...payload, path})).status, 400);
  }
  assert.equal((await send(f.env, {...payload, name: 'visitor_secret'})).status, 400);
  assert.equal((await send(f.env, {...payload, name: 'tool_job', props: {next: 'leave', outcome: 'ok', lane: 'device', ms: 86400001}})).status, 400);
  assert.equal(f.writes.length, 0);
  assert.equal(f.assetCalls, 0);
});

test('only safe entrance attribution survives; aggregate identifiers and client times do not', async () => {
  const f = fixture();
  const safe = {entrance: true, referrer: 'example.org', utm_source: 'chatgpt.com', utm_medium: 'referral', utm_campaign: 'spring-launch', utm_content: 'hero'};
  const unsafe = {email: 'private@example.org', user_id: '123', input: 'private', attempt_id: 'abcdef0123456789', url: 'https://example.org/?secret=1'};
  for (const [props, expected] of [
    [{...safe, ...unsafe}, safe],
    [{...safe, entrance: false}, {entrance: false}],
    [{entrance: true, referrer: 'https://example.org/private', utm_source: 'person@example.org', utm_medium: 'email?key=1', utm_campaign: 'user-12345678', utm_content: 'visitor-secret'}, {entrance: true}]
  ]) {
    const body = {...payload, props, sid: '0123456789abcdef', occurred_at: '2000-01-01T00:00:00.000Z'};
    assert.equal((await send(f.env, body)).status, 204);
    const params = f.writes.at(-1).params;
    assert.deepEqual(JSON.parse(params[3]), expected);
    assert.equal(params[5], '');
    assert.notEqual(params[4], body.occurred_at);
  }
});

test('production config resolves to the tested entry and existing D1 migration directory', async () => {
  const release = JSON.parse(readFileSync(new URL('./wrangler-domain.jsonc', import.meta.url), 'utf8'));
  const entry = await import(new URL('./' + release.main, import.meta.url));
  assert.equal(entry.default, worker);
  const binding = release.d1_databases.find(item => item.database_name === 'invisibletextkit-events');
  assert.equal(binding.binding, 'DB');
  assert.equal(binding.migrations_dir, 'migrations');
  assert.ok(binding.database_id && binding.preview_database_id);
  const f = fixture();
  const response = await entry.default.fetch(new Request(`https://${DOMAIN}${route}`, {
    method: 'POST', headers: {'x-shipsite-probe': '1'}, body: JSON.stringify({...payload, props: {}})
  }), {[binding.binding]: f.env.DB, ASSETS: f.env.ASSETS});
  assert.equal(response.status, 204);
  assert.equal(f.writes.length, 1);
  assert.equal(f.assetCalls, 0);
  assert.deepEqual(JSON.parse(f.writes[0].params[3]), {probe: 1});
});

test('a saturated QA visitor does not block another visitor', async () => {
  const f = fixture();
  for (let i = 0; i < 120; i++) assert.equal((await send(f.env, payload, DOMAIN, 'limited-visit')).status, 204);
  assert.equal((await send(f.env, payload, DOMAIN, 'limited-visit')).status, 429);
  assert.equal(f.writes.length, 120);
  assert.equal((await send(f.env, payload, DOMAIN, 'another-visit')).status, 204);
});

test('event POST still obeys the existing host policy', async () => {
  const f = fixture();
  assert.equal((await send(f.env, payload, 'unrecognized.example')).status, 403);
  const redirected = await send(f.env, payload, `www.${DOMAIN}`);
  assert.equal(redirected.status, 308);
  assert.equal(redirected.headers.get('location'), `https://${DOMAIN}${route}`);
  assert.equal(f.writes.length, 0);
});
