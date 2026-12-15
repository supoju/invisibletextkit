const serverOnly = new Set(['purchase', 'refund', 'checkout_started', 'checkout_completed', 'checkout_error']);
const bodyLimit = 8192;
const visitWindow = 60_000;
const visitLimit = 120;
const maxVisits = 8192;
const visits = new Map();
const eventHeaders = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff'
};

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const shortCode = value => typeof value === 'string' && /^[a-z0-9][a-z0-9_.+-]{0,79}$/.test(value);
const number = value => typeof value === 'number' && Number.isFinite(value);
const nonnegative = value => number(value) && value >= 0;
const oneOf = (...values) => value => values.includes(value);
const moment = oneOf('wait', 'limit', 'result', 'export', 'return', 'page');
const boolean = value => typeof value === 'boolean';
const reason = value => typeof value === 'string' && /^[a-z][a-z0-9_]{0,39}$/.test(value);
const genericProps = {
  reason, moment, retry: boolean, probe: oneOf(1, true),
  offer_id: shortCode, plan: shortCode, plan_id: shortCode, where: shortCode,
  format: shortCode, duration: nonnegative, ms: nonnegative,
  variant: value => typeof value === 'string' && value.length <= 160 && /^[a-z0-9_.-]+:[a-z0-9_.-]+(?:,[a-z0-9_.-]+:[a-z0-9_.-]+)*$/.test(value)
};
const pageProps = {
  entrance: boolean,
  referrer: value => typeof value === 'string' && value.length <= 253 && /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(value),
  utm_source: shortCode
};
const jobProps = {
  next: oneOf('play', 'download', 'adjust', 'retry', 'another', 'leave'),
  outcome: oneOf('ok', 'error', 'stopped'),
  reason, ms: nonnegative, lane: oneOf('device', 'cloud'),
  dur_s: nonnegative, fmt: value => typeof value === 'string' && value.length <= 40 && /^[a-z0-9]+(?:\+[a-z0-9]+)*$/.test(value),
  kbps: nonnegative, use: reason, probe: genericProps.probe
};

function reply(status, error, headers = {}) {
  const init = {status, headers: {...eventHeaders, ...headers}};
  return error ? Response.json({error}, init) : new Response(null, init);
}

function withinVisitLimit(request, now) {
  const qa = request.headers.get('x-shipsite-qa-visit');
  const ip = request.headers.get('cf-connecting-ip');
  const key = qa && /^[a-z0-9_.:-]{1,128}$/i.test(qa) ? `qa:${qa}` : `ip:${ip || 'local'}`;
  // Fixed per-isolate windows; these keys are never written to D1.
  for (const [oldKey, visit] of visits) {
    if (visit.until > now) break;
    visits.delete(oldKey);
  }
  const visit = visits.get(key);
  if (visit) return ++visit.count <= visitLimit;
  if (visits.size >= maxVisits) return false;
  visits.set(key, {until: now + visitWindow, count: 1});
  return true;
}

async function readBody(request) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', {fatal: true});
  let size = 0;
  let text = '';
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      size += value.byteLength;
      if (size > bodyLimit) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, {stream: true});
    }
  } finally {
    reader.releaseLock();
  }
}

function cleanProps(name, props) {
  const clean = {};
  const checks = name === 'tool_job' ? jobProps : name === 'page_view' ? {...genericProps, ...pageProps} : genericProps;
  let metrics = 0;
  for (const [key, value] of Object.entries(props)) {
    if (!boolean(value) && !number(value) && !(typeof value === 'string' && value.length <= 253)) return null;
    if (Object.hasOwn(checks, key)) {
      if (!checks[key](value)) return null;
      clean[key] = value;
    } else if (name === 'tool_job') {
      // The plan permits up to four additional numeric measurements, not identifiers.
      if (metrics < 4 && number(value) && /^[a-z][a-z0-9_]{0,39}$/.test(key) &&
          !Object.hasOwn(genericProps, key) && !Object.hasOwn(pageProps, key) &&
          !/(?:^|_)(?:id|sid|ref|reference|checkout|attempt|email|user|name|title|text|input|hash|fingerprint|token)(?:_|$)/.test(key)) {
        clean[key] = value;
        metrics++;
      }
    }
  }
  if (name === 'task_error' && !clean.reason) return null;
  if (name === 'tool_job' && (!clean.next || !clean.outcome || !clean.lane || clean.ms === undefined ||
      (clean.outcome === 'error' && !clean.reason))) return null;
  return clean;
}

function validate(body) {
  if (!record(body)) return null;
  const {name, path, props, sid} = body;
  if (typeof name !== 'string' || !/^[a-z][a-z0-9_]{1,39}$/.test(name) || serverOnly.has(name)) return null;
  if (typeof path !== 'string' || path.length > 512 || !path.startsWith('/') || path.startsWith('//') || /[\s?#\\\u0000-\u001f\u007f]/.test(path)) return null;
  if (!record(props) || Object.keys(props).length > 24) return null;
  if (sid !== undefined && sid !== '' && (typeof sid !== 'string' || !/^[a-f0-9]{16}$/.test(sid))) return null;
  const clean = cleanProps(name, props);
  return clean && {name, path, props: JSON.stringify(clean)};
}

// The host adapter passes its configured D1 binding before dispatching static assets.
export async function handleSiteEvent(request, db) {
  if (request.method !== 'POST') return reply(405, 'method_not_allowed', {Allow: 'POST'});
  const now = Date.now();
  if (!withinVisitLimit(request, now)) return reply(429, 'rate_limited', {'Retry-After': '60'});
  let event;
  try {
    event = validate(await readBody(request));
  } catch {
    return reply(400, 'invalid_event');
  }
  if (!event) return reply(400, 'invalid_event');
  try {
    const id = 'evt_' + Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, '0')).join('');
    // This site uses the plan's default aggregate mode: never persist a supplied sid.
    const result = await db.prepare('INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(id, event.name, event.path, event.props, new Date(now).toISOString(), '')
      .run();
    if (result?.success !== true || result.meta?.changes !== 1) return reply(503, 'events_unavailable');
    return reply(204);
  } catch {
    return reply(503, 'events_unavailable');
  }
}
