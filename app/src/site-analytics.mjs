let initialized = false;

function appendTag(src, { defer = false, attributes = {} } = {}) {
  const script = document.createElement('script');
  script.src = src;
  if (defer) script.defer = true;
  else script.async = true;
  for (const [name, value] of Object.entries(attributes)) {
    script.setAttribute(name, value);
  }
  document.head.appendChild(script);
}

function initializeAnalytics(buildEnv, siteConfig) {
  if (buildEnv !== 'production' || initialized) return;
  initialized = true;
  const { ga4, clarity, plausible, gtm, cloudflare } = siteConfig.analyticsTags ?? {};

  if (ga4 || gtm) window.dataLayer = window.dataLayer || [];
  if (ga4) {
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', ga4);
    appendTag('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ga4));
  }
  if (clarity) {
    window.clarity = window.clarity || function () {
      (window.clarity.q = window.clarity.q || []).push(arguments);
    };
    appendTag('https://www.clarity.ms/tag/' + encodeURIComponent(clarity));
  }
  if (gtm) {
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    appendTag('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(gtm));
  }
  if (cloudflare) {
    appendTag('https://static.cloudflareinsights.com/beacon.min.js', {
      defer: true,
      attributes: { 'data-cf-beacon': JSON.stringify({ token: cloudflare }) }
    });
  }
  if (plausible?.src && plausible?.domain) {
    window.plausible = window.plausible || function () {
      (window.plausible.q = window.plausible.q || []).push(arguments);
    };
    appendTag(plausible.src, {
      defer: true,
      attributes: { 'data-domain': plausible.domain }
    });
  }
}
