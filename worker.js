import {handleSiteEvent} from './site-events-worker.mjs';

// Called after host authorization and canonical redirects, before static dispatch.
// A non-event request belongs to the existing domain adapter.
export function handleEventRequest(request, env, publicPaths) {
  if (request.method !== 'POST' || new URL(request.url).pathname !== '/api/_site/events') return null;
  return handleSiteEvent(request, env.DB, publicPaths);
}
