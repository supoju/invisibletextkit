(() => {
 const loader=document.currentScript;
 if(!loader||loader.dataset.loaded==='true')return;
 const siteConfig=JSON.parse(loader.dataset.siteConfig);
 const {ga4,clarity,gtm,cloudflare,plausible}=siteConfig.analyticsTags;
 loader.dataset.loaded='true';

 function append(src,attribute,value){
  const script=document.createElement('script');
  script.src=src;
  script.async=true;
  if(attribute)script.setAttribute(attribute,value);
  document.head.appendChild(script);
 }

 if(ga4){
  window.dataLayer=window.dataLayer||[];
  window.gtag=function(){window.dataLayer.push(arguments);};
  window.gtag('js',new Date());
  window.gtag('config',ga4);
  append('https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(ga4));
 }
 if(clarity){
  window.clarity=window.clarity||function(){(window.clarity.q=window.clarity.q||[]).push(arguments);};
  append('https://www.clarity.ms/tag/'+encodeURIComponent(clarity));
 }
 if(gtm){
  window.dataLayer=window.dataLayer||[];
  window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});
  append('https://www.googletagmanager.com/gtm.js?id='+encodeURIComponent(gtm));
 }
 if(cloudflare)append('https://static.cloudflareinsights.com/beacon.min.js','data-cf-beacon',JSON.stringify({token:cloudflare}));
 if(plausible?.src&&plausible.domain)append(plausible.src,'data-domain',plausible.domain);
})();
