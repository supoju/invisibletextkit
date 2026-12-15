import siteConfig from './site-settings.json' with {type: 'json'};

const browserEvents = new Set(['page_view', 'task_start', 'task_complete', 'task_error', 'export', 'tool_job', 'cta_click', 'paywall_shown', 'first_paid_use']);
const measurementMode = siteConfig.runtimePrivacy?.analytics ?? 'aggregate';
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
const nonnegative = value => number(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER;
const elapsed = value => nonnegative(value) && value <= 86_400_000;
const oneOf = (...values) => value => values.includes(value);
const moment = oneOf('wait', 'limit', 'result', 'export', 'return', 'page');
const boolean = value => typeof value === 'boolean';
const reason = value => typeof value === 'string' && /^[a-z][a-z0-9_]{0,39}$/.test(value);
const genericProps = {
  reason, moment, retry: boolean, probe: oneOf(1, true),
  offer_id: shortCode, plan: shortCode, plan_id: shortCode, where: shortCode,
  format: oneOf('text'), duration: nonnegative, ms: elapsed,
  variant: value => typeof value === 'string' && value.length <= 160 && /^[a-z0-9_.-]+:[a-z0-9_.-]+(?:,[a-z0-9_.-]+:[a-z0-9_.-]+)*$/.test(value)
};
const attributionCode = value => typeof value === 'string' && /^[a-z][a-z0-9_.-]{0,39}$/.test(value) &&
  !/(?:^|[_.-])(?:uid|user|sid|email|token|visitor|account|id)(?:[_.-]|$)|[a-f0-9]{16,}|\d{8,}/i.test(value);
const attribution = {
  referrer: value => typeof value === 'string' && value.length <= 253 &&
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(value) &&
    !/(?:^|\.)[a-f0-9]{16,}\./i.test(value),
  utm_source: attributionCode,
  utm_medium: attributionCode,
  utm_campaign: attributionCode,
  utm_content: oneOf('header', 'footer', 'hero', 'sidebar', 'nav', 'navigation', 'body', 'inline', 'banner', 'button', 'link', 'card', 'top', 'bottom', 'cta', 'result', 'pricing')
};
const pageProps = {entrance: boolean, probe: genericProps.probe, ...attribution};
const jobProps = {
  next: oneOf('play', 'download', 'adjust', 'retry', 'another', 'leave'),
  outcome: oneOf('ok', 'error', 'stopped'),
  reason, ms: elapsed, lane: oneOf('device', 'cloud'),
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

function cleanProps(name, props, probe) {
  const clean = {};
  const checks = name === 'tool_job' ? jobProps : name === 'page_view' ? pageProps : genericProps;
  let metrics = 0;
  for (const [key, value] of Object.entries(props)) {
    if (!boolean(value) && !number(value) && !(typeof value === 'string' && value.length <= 253)) return null;
    if (key === 'probe' && probe) continue;
    if (Object.hasOwn(attribution, key)) {
      // Attribution belongs only to an entrance, never to subsequent tool events.
      if (name === 'page_view' && props.entrance === true && attribution[key](value)) clean[key] = value;
      continue;
    }
    if (Object.hasOwn(checks, key)) {
      if (!checks[key](value)) return null;
      clean[key] = key === 'probe' ? 1 : value;
    } else if (name === 'tool_job') {
      // The plan permits up to four additional numeric measurements, not identifiers.
      if (metrics < 4 && nonnegative(value) && value <= 1_000_000 && /^[a-z][a-z0-9_]{0,39}$/.test(key) &&
          !Object.hasOwn(genericProps, key) && !Object.hasOwn(pageProps, key) &&
          !/(?:id|ref|checkout|attempt|email|user|name|title|text|input|hash|fingerprint|token|phone|account|visitor|session|cookie|address|url|query|consent|timestamp|utm)/i.test(key)) {
        clean[key] = value;
        metrics++;
      }
    }
  }
  if (probe) clean.probe = 1;
  if (name === 'task_error' && !clean.reason) return null;
  if (name === 'tool_job' && (!clean.next || !clean.outcome || !clean.lane || clean.ms === undefined ||
      (clean.outcome === 'error' && !clean.reason))) return null;
  return clean;
}

function validate(body, publicPaths, probe, consented) {
  if (!record(body)) return null;
  const {name, path, props, sid} = body;
  if (typeof name !== 'string' || !/^[a-z][a-z0-9_]{1,39}$/.test(name) || !browserEvents.has(name)) return null;
  if (typeof path !== 'string' || path.length > 512 || !/^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]*$/.test(path) ||
      (publicPaths && !publicPaths.has(path))) return null;
  if (!record(props) || Object.keys(props).length > 24) return null;
  if (sid !== undefined && sid !== '' && (typeof sid !== 'string' || !/^[a-f0-9]{16}$/.test(sid))) return null;
  const session = measurementMode === 'session' && consented;
  if (session && !sid) return null;
  const clean = cleanProps(name, props, probe);
  return clean && {name, path, props: JSON.stringify(clean), sid: session ? sid : ''};
}

function denied(value) {
  return value === false || value === 0 || (typeof value === 'string' && /^(?:0|false|denied|rejected|no|off|withdrawn)$/i.test(value));
}

function privacyBlocked(request, body) {
  const headers = request.headers;
  return !['aggregate', 'session'].includes(measurementMode) ||
    headers.get('dnt') === '1' || headers.get('sec-gpc') === '1' ||
    denied(headers.get('x-shipsite-consent')) || denied(headers.get('x-shipsite-analytics-consent')) ||
    denied(body?.consent) || denied(body?.analyticsConsent) || denied(body?.props?.consent) ||
    denied(body?.consent?.analytics) || body?.dnt === true || body?.gpc === true;
}

// The host adapter passes its configured D1 binding before dispatching static assets.
export async function handleSiteEvent(request, db, publicPaths) {
  if (request.method !== 'POST') return reply(405, 'method_not_allowed', {Allow: 'POST'});
  const now = Date.now();
  if (!withinVisitLimit(request, now)) return reply(429, 'rate_limited', {'Retry-After': '60'});
  if (Number(request.headers.get('content-length')) > bodyLimit) return reply(400, 'invalid_event');
  const origin = request.headers.get('origin');
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get('sec-fetch-site') === 'cross-site') return reply(403, 'invalid_origin');
  let event;
  try {
    const body = await readBody(request);
    if (privacyBlocked(request, body)) return reply(403, 'measurement_disabled');
    const consented = body?.consent === true || body?.consent?.analytics === true || body?.analyticsConsent === true;
    if (measurementMode === 'session' && !consented) return reply(403, 'consent_required');
    const probe = request.headers.get('x-shipsite-probe') === '1' || request.headers.has('x-shipsite-qa-visit');
    event = validate(body, publicPaths, probe, consented);
  } catch {
    return reply(400, 'invalid_event');
  }
  if (!event) return reply(400, 'invalid_event');
  try {
    const id = 'evt_' + Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, '0')).join('');
    // The Worker owns the timestamp; aggregate events always have an empty sid.
    const result = await db.prepare('INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(id, event.name, event.path, event.props, new Date(now).toISOString(), event.sid)
      .run();
    if (result?.success !== true || result.meta?.changes !== 1) return reply(503, 'events_unavailable');
    return reply(204);
  } catch {
    return reply(503, 'events_unavailable');
  }
}
