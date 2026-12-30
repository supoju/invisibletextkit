import {createHash} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {routes} from './routes-zalgo.mjs';
import {DEV, measurementEntry} from './worker-domain.mjs';
import {guidePath} from './narrow-no-break-space.mjs';
import {hangulFillerPath, copyLink, inspectLink} from './hangul-filler.mjs';
import {highlightPath} from './instagram-highlight-name-blank.mjs';
import {freeFirePath, freeFireFile, renderFreeFireGuide} from './free-fire-name-space.mjs';
import {event, initialState, reduceCopy} from './dist/core.mjs';

const asset = file => new URL('./dist/' + file, import.meta.url);
const read = file => readFileSync(asset(file), 'utf8');
const hash = source => createHash('sha256').update(source).digest('hex');
const inventory = new URL('./build-manifest-zalgo.json', import.meta.url);
const manifest = JSON.parse(readFileSync(inventory, 'utf8'));

function englishFile(path) {
  const matches = routes.filter(route => route.path === path);
  if (matches.length !== 1 || matches[0].locale !== 'en') throw new Error('Missing unique English route: ' + path);
  return matches[0].file;
}

function verified(file) {
  const source = read(file);
  if (manifest.files?.[file] !== hash(source)) throw new Error('Stale build inventory: ' + file);
  return source;
}

function unique(source, marker) {
  if (!marker || source.split(marker).length !== 2) throw new Error('Missing or duplicate Free Fire overlay anchor: ' + marker);
  return source.indexOf(marker);
}

if ([guidePath, hangulFillerPath, highlightPath, ...routes.map(route => route.path)].some(path => path.replace(/\/$/, '') === freeFirePath) ||
    routes.some(route => route.file === freeFireFile)) {
  throw new Error('Free Fire guide route conflict');
}

const home = verified(englishFile('/'));
const entry = measurementEntry(home);
for (const marker of ['<html lang="en"', 'data-copy="tool.quick.one"', 'id="inspection"', 'id="code-points"', entry]) unique(home, marker);
for (const target of [copyLink, inspectLink]) {
  const [path, id] = target.split('#');
  if (path !== '/' || !id) throw new Error('Unexpected English tool destination: ' + target);
  unique(home, `id="${id}"`);
}
const quick = reduceCopy(initialState(), event('quick', {quick_quantity: 1}));
const writes = quick.effects.filter(effect => effect.kind === 'modern_write');
if (writes.length !== 1 || writes[0].payload !== '\u3164') throw new Error('Copy 1 must produce exactly one U+3164');

// The English cleaner article already explains how to verify a pasted filler.
// Keep its existing paragraph, tool controls and all other locales intact.
const entryFile = englishFile('/text-cleaner');
const source = verified(entryFile);
const anchor = `<p>If a sample looks blank, learn how to <a href="${hangulFillerPath}">identify, copy and verify Hangul Filler (U+3164)</a> before deciding whether to clean it.</p>`;
const link = `<p>Checking a game nickname before you change it? <a href="${freeFirePath}">Compare Free Fire name spacing before confirming a rename</a> to see whether the gap survives pasting.</p>`;
const position = unique(source, anchor);
if (position <= unique(source, 'id="tool-article"') || position >= unique(source, '</main>')) {
  throw new Error('Unsafe English guide link position');
}
const guide = renderFreeFireGuide('https://' + DEV, entry);
const present = existsSync(asset(freeFireFile));
if (present !== Object.hasOwn(manifest.files, freeFireFile) || (present && verified(freeFireFile) !== guide)) {
  throw new Error('Conflicting Free Fire guide asset');
}
if (source.includes(freeFirePath) && (!present || !source.includes(anchor + link) || source.split(freeFirePath).length !== 2)) {
  throw new Error('Conflicting Free Fire guide link');
}

// Inspect the completed inventory, including earlier postbuild guides. A different
// URL with the same player task must stop the build before any overlay is written.
for (const file of Object.keys(manifest.files).filter(file => file.endsWith('.html') && file !== freeFireFile)) {
  const html = file === entryFile ? source.replace(link, '') : verified(file);
  const text = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ').replace(/\s+/g, ' ');
  const game = /\bfree[\s-]*fire\b/i.test(text);
  const nickname = /\b(?:nicknames?|names?|renam\w*|gamer[ -]?tags?|player[ -]?ids?)\b/i.test(text);
  const spacing = /\b(?:spaces?|spacing|gaps?|blank|invisible|filler|u\+3164)\b/i.test(text);
  if (html.includes(freeFirePath) || (game && nickname && spacing)) {
    throw new Error('Review possible duplicate Free Fire nickname spacing content before publishing: ' + file);
  }
}

const linked = source.includes(link) ? source : source.replace(anchor, () => anchor + link);
unique(linked, `href="${freeFirePath}"`);
if (!present) writeFileSync(asset(freeFireFile), guide, {flag: 'wx'});
if (linked !== source) writeFileSync(asset(entryFile), linked);
manifest.files[freeFireFile] = hash(guide);
manifest.files[entryFile] = hash(linked);
writeFileSync(inventory, JSON.stringify(manifest, null, 2));
