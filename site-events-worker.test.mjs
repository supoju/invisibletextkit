import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {DEV, DOMAIN} from './worker-domain.mjs';

const route = '/api/_site/events';
const payload = {name: 'page_view', path: '/', props: {entrance: true, probe: 1}, sid: ''};
const send = (env, body = payload, host = DOMAIN, visit = 'worker-event-tests') => worker.fetch(new Request(`https://${host}${route}`, {
  method: 'POST',
  headers: {'x-shipsite-qa-visit': visit},
  body: typeof body === 'string' ? body : JSON.stringify(body)
}), env);

function fixture(batchResult) {
  const writes = [];
  let assetCalls = 0;
  const env = {
    ASSETS: {fetch: async () => { assetCalls++; return new Response(null, {status: 405}); }},
    DB: {
      prepare(sql) { return {bind: (...params) => ({sql, params})}; },
      async batch(statements) {
        writes.push(statements);
        return batchResult ? batchResult() : [{success: true}, {success: true, meta: {changes: 1}}];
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
  const [cleanup, insert] = f.writes[0];
  assert.equal(cleanup.sql, 'DELETE FROM shipsite_events WHERE occurred_at < ?');
  assert.match(insert.sql, /^INSERT INTO shipsite_events .* VALUES \(\?, \?, \?, \?, \?, \?\)$/);
  const [id, name, path, props, at, sid] = insert.params;
  assert.match(id, /^evt_[0-9a-f]{16}$/);
  assert.equal(name, payload.name);
  assert.equal(path, payload.path);
  assert.deepEqual(JSON.parse(props), payload.props);
  assert.equal(sid, '');
  assert.ok(Date.parse(at) >= before && Date.parse(at) <= Date.now());
  assert.equal(Date.parse(at) - Date.parse(cleanup.params[0]), 90 * 86_400_000);
});

test('invalid or server-only events do not write', async () => {
  const f = fixture();
  const invalid = [
    '{', ' '.repeat(8193), [], {...payload, name: 'BAD'}, {...payload, path: '//other.example'},
    {...payload, path: '/?secret=yes'}, {...payload, props: []}, {...payload, props: {entrance: {value: true}}},
    {...payload, sid: 'invalid'},
    ...['purchase', 'refund', 'checkout_started', 'checkout_completed'].map(name => ({...payload, name}))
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
  const params = f.writes[0][1].params;
  assert.deepEqual(JSON.parse(params[3]), kept);
  assert.equal(params[5], '');
});

test('tool_job drops unrecognized content and keeps at most four extra numeric measurements', async () => {
  const f = fixture();
  const kept = {outcome: 'ok', next: 'download', ms: 3, lane: 'device', a: 1, b: 2, c: 3, d: 4};
  const event = {...payload, name: 'tool_job', props: {...kept, e: 5, filename: 'private.txt', input_id: 123}};
  assert.equal((await send(f.env, event)).status, 204);
  assert.deepEqual(JSON.parse(f.writes[0][1].params[3]), kept);
});

test('D1 failure or missing binding never returns success', async () => {
  const failed = fixture(() => { throw new Error('unavailable'); });
  const refused = fixture(() => [{success: true}, {success: false}]);
  const unchanged = fixture(() => [{success: true}, {success: true, meta: {changes: 0}}]);
  for (const env of [failed.env, refused.env, unchanged.env, {}]) {
    assert.equal((await send(env)).status, 503);
  }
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
