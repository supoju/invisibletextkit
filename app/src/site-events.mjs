// Browser overlay for the frozen static tools. Loading it only installs listeners.
const endpoint = '/api/_site/events';
const production = new URL(import.meta.url).searchParams.get('build') === 'production';
const $ = selector => document.querySelector(selector);
const now = () => performance.now();
let attemptId, started = false, completed = false, failed = false;

function track(name, props = {}) {
  try {
    const path = location.pathname;
    const at = new Date().toISOString();
    (window.__shipsiteEvents ??= []).push({name, path, at});
  } catch {}
  if (production) {
    try { window.gtag?.('event', name, props); } catch {}
    try { window.plausible?.(name, {props}); } catch {}
    try {
      window.clarity?.('event', name);
      window.clarity?.('set', 'funnel_step', name);
    } catch {}
  }
  try {
    // This site uses anonymous aggregate measurement: no sid or browser storage.
    const body = new Blob([JSON.stringify({name, path: location.pathname, props})], {type: 'application/json'});
    try { if (navigator.sendBeacon?.(endpoint, body)) return; } catch {}
    void fetch(endpoint, {method: 'POST', body, keepalive: true})
      .then(response => response.body?.cancel()).catch(() => {});
  } catch {}
}

const jobs = new Map();
const actions = new WeakMap();
const errors = {
  'invalid.input_empty': 'empty_input', 'invalid.count': 'invalid_count',
  'invalid.invalid_unicode': 'invalid_unicode', 'invalid.input_limit': 'too_large',
  'invalid.separator': 'separator_limit', 'invalid.output_limit': 'output_limit',
  'invalid.options': 'invalid_options'
};

function finishJob(tool, next) {
  const job = jobs.get(tool);
  if (!job) return;
  jobs.delete(tool);
  track('tool_job', {...job, next});
}

function recordJob(action, reason, elapsed) {
  const {tool, next} = action;
  finishJob(tool, next);
  attemptId ??= Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, '0')).join('');
  track('task_start', started ? {attempt_id: attemptId, retry: true} : {attempt_id: attemptId});
  started = true;
  jobs.set(tool, {lane: 'device', ms: elapsed, outcome: reason ? 'error' : 'ok', ...(reason ? {reason} : {})});
  if (reason && !failed) {
    failed = true;
    track('task_error', {attempt_id: attemptId, reason});
  } else if (!reason && !completed) {
    completed = true;
    track('task_complete', {attempt_id: attemptId});
  }
}

function resultReason(tool) {
  switch (tool) {
    case 'generator': return $('#result-summary').hidden ? 'invalid_quantity' : null;
    case 'inspector': return $('#inspection').getAttribute('aria-invalid') === 'true' ? 'too_large' : null;
    case 'text': {
      const status = $('#text-status').dataset;
      return status.state === 'invalid' ? errors[status.message] ?? 'invalid_input' : null;
    }
    case 'fancy': return $('#fancy-input').getAttribute('aria-invalid') === 'true' ? 'transform_error' : null;
    case 'zalgo': return $('#zalgo-input').getAttribute('aria-invalid') === 'true' ? 'transform_error' : null;
  }
}

function copyState(tool, target) {
  switch (tool) {
    case 'generator': return $('#generator-status').dataset.copy?.split('.').at(-1);
    case 'text': return $('#text-status').dataset.state;
    case 'fancy': return target.closest('.style-card')?.dataset.copyState;
    case 'zalgo': return $('#zalgo-output').dataset.copyState;
  }
}

let pendingCopy;
function observeCopy(tool, target) {
  track('export');
  pendingCopy = {tool, target, job: jobs.get(tool)};
  settleCopy();
}

function settleCopy() {
  if (!pendingCopy) return;
  const {tool, target, job} = pendingCopy;
  const state = copyState(tool, target);
  if (state === 'pending' || state === 'hang') return;
  pendingCopy = undefined;
  if (state === 'success' && job && jobs.get(tool) === job) finishJob(tool, 'download');
}

let textChange;
const composing = new WeakSet();
function classify(event, node) {
  const job = (tool, next, autoCopy = false) => ({tool, next, autoCopy, kind: 'job'});
  if (event.type === 'submit') {
    if (node.matches('#copy-form') && !$('[data-copy="tool.generate"]').disabled) return job('generator', textChange === 'generator' ? 'adjust' : 'retry', true);
    const tool = document.body.dataset.tool;
    if ((tool === 'repeater' || tool === 'cleaner') && node.id === `${tool}-form` && !node.querySelector('textarea')?.disabled && !$('#text-reset').disabled) {
      return job('text', typeof textChange === 'object' ? textChange.next : 'retry', tool === 'repeater');
    }
  }
  if (event.type === 'input' || event.type === 'compositionend') {
    if (event.type === 'input' && (event.isComposing || composing.has(node))) return;
    if (node.matches('#quantity')) textChange = 'generator';
    if (node.matches('#repeat-input, #clean-input')) textChange = {next: 'another'};
    if (node.matches('#repeat-count, #repeat-custom') && textChange?.next !== 'another') textChange = {next: 'adjust'};
    if (node.matches('#inspection, #fancy-input, #zalgo-input') && !node.disabled) {
      const tool = node.id === 'inspection' ? 'inspector' : node.id === 'fancy-input' ? 'fancy' : 'zalgo';
      return node.value ? job(tool, 'another') : {tool, next: 'another', kind: 'follow'};
    }
    if (node.matches('#zalgo-intensity') && !node.disabled && $('#zalgo-input').value) return job('zalgo', 'adjust');
  }
  if (event.type === 'change' && !node.disabled) {
    if (node.matches('#repeat-separator, [data-option]') && textChange?.next !== 'another') textChange = {next: 'adjust'};
    if (node.matches('[data-direction]') && $('#zalgo-input')?.value) return job('zalgo', 'adjust');
  }
  if (event.type !== 'click') return;
  const control = node.closest('button, a, [data-shipsite-export]');
  if (control?.disabled) return;
  if (control?.matches('[data-copy="tool.quick.one"], [data-copy="tool.quick.three"], [data-copy="tool.quick.five"]')) return job('generator', 'adjust', true);
  if (control?.matches('#use-example')) return job('fancy', 'another');
  if (control?.matches('#zalgo-example')) return job('zalgo', 'another');
  if (control?.matches('#zalgo-shuffle')) return job('zalgo', 'retry');
  if (control?.matches('#zalgo-reset, [data-level]') && $('#zalgo-input')?.value) return job('zalgo', 'adjust');
  if (control?.matches('[data-copy="tool.copy"], #text-copy, .style-card button[data-copy], #zalgo-copy')) {
    const tool = control.id === 'text-copy' ? 'text' : control.id === 'zalgo-copy' ? 'zalgo' : control.closest('.style-card') ? 'fancy' : 'generator';
    return {kind: 'copy', tool, target: control};
  }
  if (control?.matches('a[download], [data-shipsite-export]')) return {kind: 'export'};
  for (const [tool, selector] of [
    ['generator', '#generated, [data-copy="tool.select"]'],
    ['inspector', '#inspection-summary, #code-points'],
    ['text', '#text-result, #text-select, #raw-result'],
    ['fancy', '.styled-output, .style-card button[data-select]'],
    ['zalgo', '#zalgo-output, #zalgo-select']
  ]) if (node.closest(selector)) return {tool, next: 'play', kind: 'follow'};
}

if (typeof window !== 'undefined' && !window.__invisibleTextActionEvents) {
  window.__invisibleTextActionEvents = true;
  window.addEventListener('compositionstart', event => composing.add(event.target), true);
  for (const type of ['submit', 'click', 'input', 'change', 'compositionend']) {
    window.addEventListener(type, event => {
      if (!event.isTrusted || !(event.target instanceof Element)) return;
      try {
        if (type === 'compositionend') composing.delete(event.target);
        const action = classify(event, event.target);
        if (action) actions.set(event, {...action, start: now()});
      } catch {}
    }, true);
    window.addEventListener(type, event => {
      const action = actions.get(event);
      if (!action) return;
      try {
        if (action.kind === 'job') {
          const elapsed = Math.max(0, Math.round(now() - action.start));
          const reason = resultReason(action.tool);
          if (action.tool === 'generator' || action.tool === 'text') textChange = undefined;
          recordJob(action, reason, elapsed);
          if (!reason && action.autoCopy) observeCopy(action.tool, event.target);
        } else if (action.kind === 'copy') {
          observeCopy(action.tool, action.target);
        } else if (action.kind === 'export') {
          track('export');
          for (const tool of jobs.keys()) finishJob(tool, 'download');
        } else if (action.kind === 'follow') {
          finishJob(action.tool, action.next);
        }
      } catch {}
    });
  }
  const workbench = $('#generator-status')?.parentElement ?? $('#text-status')?.parentElement ?? $('.zalgo-workbench') ?? $('#style-list');
  if (workbench) {
    new MutationObserver(() => { try { settleCopy(); } catch {} }).observe(workbench, {
      subtree: true, attributes: true, attributeFilter: ['data-copy', 'data-copy-state', 'data-state']
    });
  }
  const leave = () => { for (const tool of jobs.keys()) finishJob(tool, 'leave'); };
  window.addEventListener('pagehide', leave);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') leave(); });
}
