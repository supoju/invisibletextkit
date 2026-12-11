const serverOnly = new Set(['purchase', 'refund', 'checkout_started', 'checkout_completed']);
const eventName = /^[a-z][a-z0-9_]{1,39}$/;
const sidPattern = /^[0-9a-f]{16}$/;
const propKey = /^[a-z][a-z0-9_]{0,39}$/;
const shortValue = /^[a-zA-Z0-9_.:+,%-]{1,120}$/;
const reason = /^[a-z][a-z0-9_]{0,39}$/;
const maxBodyBytes = 4096;
const maxPerMinute = 120;
const maxVisitors = 4096;
const retentionMs = 90 * 24 * 60 * 60 * 1000;
const minuteMs = 60_000;
let rateWindow = -1;
const visitorCounts = new Map();

function reply(status, body, extra = {}) {
  return Response.json(body, {status, headers: {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra}});
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isPath(value) {
  return typeof value === 'string' && value.length <= 512 && /^\/(?!\/)[^?#\\\s\u0000-\u001f\u007f]*$/u.test(value);
}

async function readPayload(request) {
  if (!request.body || Number(request.headers.get('Content-Length')) > maxBodyBytes) throw new Error('invalid body');
  const reader = request.body.getReader();
  const bytes = new Uint8Array(maxBodyBytes);
  let size = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      if (size + value.byteLength > bytes.length) {
        await reader.cancel();
        throw new Error('body too large');
      }
      bytes.set(value, size);
      size += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes.subarray(0, size)));
}

function allowedVisitor(request, now) {
  const window = Math.floor(now / minuteMs);
  if (window !== rateWindow) {
    visitorCounts.clear();
    rateWindow = window;
  }
  const qa = request.headers.get('x-shipsite-qa-visit');
  const key = qa && /^[a-zA-Z0-9_.:-]{1,128}$/.test(qa)
    ? `qa:${qa}` : `ip:${request.headers.get('CF-Connecting-IP') || 'unknown'}`;
  const count = visitorCounts.get(key) ?? 0;
  if (count >= maxPerMinute || (count === 0 && visitorCounts.size >= maxVisitors)) return false;
  visitorCounts.set(key, count + 1);
  return true;
}

const jobFields = {
  outcome: value => ['ok', 'error', 'stopped'].includes(value),
  next: value => ['play', 'download', 'adjust', 'retry', 'another', 'leave'].includes(value),
  reason: value => typeof value === 'string' && reason.test(value),
  lane: value => ['device', 'cloud'].includes(value),
  fmt: value => typeof value === 'string' && value.length <= 40 && /^[a-z0-9]+(?:\+[a-z0-9]+)*$/.test(value),
  ms: value => Number.isFinite(value) && value >= 0,
  dur_s: value => Number.isFinite(value) && value >= 0,
  kbps: value => Number.isFinite(value) && value >= 0,
  probe: value => value === 1
};

function cleanProps(name, props, session) {
  if (props === undefined) props = {};
  if (!isObject(props)) return null;
  const result = Object.create(null);
  const entries = Object.entries(props);
  if (name === 'tool_job') {
    let metrics = 0;
    for (const [key, value] of entries) {
      if (Object.hasOwn(jobFields, key)) {
        if (jobFields[key](value)) result[key] = value;
      } else if (key !== 'sid' && key !== 'landing' && propKey.test(key) && Number.isFinite(value) && metrics < 4) {
        result[key] = value;
        metrics++;
      }
    }
    return result;
  }
  if (entries.length > 16) return null;
  for (const [key, value] of entries) {
    if (!propKey.test(key)) return null;
    if (key === 'sid' || (!session && (key === 'landing' || key === 'returning'))) continue;
    if (key === 'landing') {
      if (!isPath(value)) return null;
    } else if (!(typeof value === 'boolean' || Number.isFinite(value) || (typeof value === 'string' && shortValue.test(value)))) {
      return null;
    }
    result[key] = value;
  }
  if (name === 'task_error' && (typeof result.reason !== 'string' || !reason.test(result.reason))) return null;
  return result;
}

export async function handleSiteEvents(request, env, {analyticsMode = 'aggregate'} = {}) {
  if (request.method !== 'POST') return reply(405, {error: 'method_not_allowed'}, {Allow: 'POST'});
  let payload;
  try {
    payload = await readPayload(request);
  } catch {
    return reply(400, {error: 'invalid_event'});
  }
  if (!isObject(payload) || typeof payload.name !== 'string' || !eventName.test(payload.name) ||
      serverOnly.has(payload.name) || !isPath(payload.path)) {
    return reply(400, {error: 'invalid_event'});
  }
  const session = analyticsMode === 'session';
  if (session && (typeof payload.sid !== 'string' || !sidPattern.test(payload.sid))) {
    return reply(400, {error: 'invalid_event'});
  }
  const props = cleanProps(payload.name, payload.props, session);
  if (props === null) return reply(400, {error: 'invalid_event'});
  const db = env?.DB;
  if (!db) return reply(503, {error: 'events_unavailable'});
  const now = Date.now();
  if (!allowedVisitor(request, now)) return reply(429, {error: 'rate_limited'}, {'Retry-After': String(Math.ceil((minuteMs - now % minuteMs) / 1000))});
  const id = 'evt_' + Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, '0')).join('');
  try {
    const results = await db.batch([
      db.prepare('DELETE FROM shipsite_events WHERE occurred_at < ?').bind(new Date(now - retentionMs).toISOString()),
      db.prepare('INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(id, payload.name, payload.path, JSON.stringify(props), new Date(now).toISOString(), session ? payload.sid : null)
    ]);
    if (results.length !== 2 || results.some(result => !result.success)) return reply(503, {error: 'events_unavailable'});
  } catch {
    return reply(503, {error: 'events_unavailable'});
  }
  return reply(200, {ok: true});
}

export default handleSiteEvents;
