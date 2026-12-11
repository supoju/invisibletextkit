import siteConfig from '../../lib/site-config.json' with { type: 'json' };

export function loadAnalytics(config = siteConfig) {
  const { ga4, clarity, gtm, cloudflare, plausible } = config.analyticsTags ?? {};

  function appendScript(src, attributes = {}) {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    for (const [name, value] of Object.entries(attributes)) {
      script.setAttribute(name, value);
    }
    document.head.appendChild(script);
  }

  if (ga4) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', ga4);
    appendScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`);
  }

  if (clarity) {
    window.clarity = window.clarity || function () {
      (window.clarity.q = window.clarity.q || []).push(arguments);
    };
    appendScript(`https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`);
  }

  if (gtm) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    appendScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`);
  }

  if (cloudflare) {
    appendScript('https://static.cloudflareinsights.com/beacon.min.js', {
      'data-cf-beacon': JSON.stringify({ token: cloudflare }),
    });
  }

  if (plausible?.src && plausible.domain) {
    appendScript(plausible.src, { 'data-domain': plausible.domain });
  }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  loadAnalytics();
}
