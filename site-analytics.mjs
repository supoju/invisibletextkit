import {startSiteEvents, measurementAllowed} from './site-events-client.mjs';

const initialized = new WeakSet();

// The static build supplies the environment through its production-only entry.
// A Worker rendering the entry directly can pass the same build environment.
export function initializeAnalytics(siteConfig, win = window, doc = document, buildEnv = '') {
  if (buildEnv !== 'production' || initialized.has(doc) || !measurementAllowed(win)) return;
  const tags = siteConfig?.analyticsTags;
  if (!tags || typeof tags !== 'object' || Array.isArray(tags)) return;
  const configured = value => typeof value === 'string' && value.trim() ? value : undefined;
  const ga4 = configured(tags.ga4);
  const clarity = configured(tags.clarity);
  const gtm = configured(tags.gtm);
  const token = configured(tags.cloudflare);
  const plausible = configured(tags.plausible?.src) && configured(tags.plausible?.domain) ? tags.plausible : undefined;
  if (!ga4 && !clarity && !gtm && !token && !plausible) return;
  initialized.add(doc);
  function append(src, attrs = {}) {
    const script = doc.createElement('script');
    script.src = src;
    script.async = true;
    for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
    doc.head.appendChild(script);
  }
  if (ga4 || gtm) win.dataLayer = win.dataLayer || [];
  if (ga4) {
    win.gtag = function () { win.dataLayer.push(arguments); };
    win.gtag('consent', 'default', {
      analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'
    });
    win.gtag('js', new Date());
    // The shared reporter owns page_view; don't also send GA4's automatic one.
    win.gtag('config', ga4, {send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false});
    append('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ga4));
  }
  if (clarity) {
    win.clarity = win.clarity || function () { (win.clarity.q = win.clarity.q || []).push(arguments); };
    win.clarity('consentv2', {ad_Storage: 'denied', analytics_Storage: 'denied'});
    append('https://www.clarity.ms/tag/' + encodeURIComponent(clarity));
  }
  if (gtm) {
    win.dataLayer.push({'gtm.start': Date.now(), event: 'gtm.js'});
    append('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(gtm));
  }
  if (token) append('https://static.cloudflareinsights.com/beacon.min.js', {'data-cf-beacon': JSON.stringify({token})});
  if (plausible) {
    win.plausible = win.plausible || function () { (win.plausible.q = win.plausible.q || []).push(arguments); };
    append(plausible.src, {'data-domain': plausible.domain});
  }
}

// Shared entry for the static overlay and the formal Worker's page adapter.
export function startMeasurement(siteConfig, buildEnv = '') {
  const tags = buildEnv === 'production' ? siteConfig?.analyticsTags : undefined;
  startSiteEvents(tags, () => initializeAnalytics(siteConfig, window, document, buildEnv));
}

// The measurement postbuild publishes this entry and its settings only for
// NEXT_PUBLIC_BUILD_ENV=production. Preview imports the event client directly.
const entry = globalThis.document?.querySelector('script[src="/site-analytics.mjs"]');
if (entry) {
  const {analyticsTags, buildEnv} = entry.dataset;
  // Only the production overlay publishes this module with a configuration
  // attribute. An explicit environment from a page adapter always takes priority.
  const environment = buildEnv ?? (analyticsTags !== undefined ? 'production' : '');
  const siteConfig = {};
  if (environment === 'production' && analyticsTags) {
    try {
      const tags = JSON.parse(analyticsTags);
      if (tags && typeof tags === 'object' && !Array.isArray(tags)) siteConfig.analyticsTags = tags;
    } catch { /* Site events remain available without vendor configuration. */ }
  }
  startMeasurement(siteConfig, environment);
}
