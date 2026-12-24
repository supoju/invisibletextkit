import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {routes} from './routes-zalgo.mjs';
import {DEV} from './worker-domain.mjs';
import {hangulFillerPath, hangulFillerFile, copyLink, inspectLink, renderHangulFiller} from './hangul-filler.mjs';

const asset = file => new URL('./dist/' + file, import.meta.url);
const read = file => readFileSync(asset(file), 'utf8');
const hash = text => createHash('sha256').update(text).digest('hex');

function englishRoute(path) {
  const matches = routes.filter(route => route.path === path);
  if (matches.length !== 1 || matches[0].locale !== 'en') throw new Error('Missing unique English route: ' + path);
  return matches[0];
}

if (routes.some(route => [hangulFillerPath, hangulFillerPath + '/'].includes(route.path) || route.file === hangulFillerFile)) {
  throw new Error('Hangul Filler conflicts with an inherited route');
}
for (const link of [copyLink, inspectLink]) {
  const [path, id] = link.split('#');
  if (read(englishRoute(path).file).split(`id="${id}"`).length !== 2) throw new Error('Missing unique tool target: ' + link);
}

const {file: entryFile} = englishRoute('/text-cleaner');
const source = read(entryFile);
const anchor = `<a href="${inspectLink}">Check pasted text for invisible characters on the homepage</a>`;
const entryLink = `<p>If a sample looks blank, learn how to <a href="${hangulFillerPath}">identify, copy and verify Hangul Filler (U+3164)</a> before deciding whether to clean it.</p>`;
const mainOpen = source.indexOf('<main ');
const mainClose = source.indexOf('</main>');
const anchorAt = source.indexOf(anchor);
const paragraphEnd = source.indexOf('</p>', anchorAt + anchor.length);
if (source.split(anchor).length !== 2 || mainOpen < 0 || anchorAt <= mainOpen || paragraphEnd < 0 || paragraphEnd >= mainClose) {
  throw new Error('Unexpected English Text Cleaner paste-check paragraph');
}
const insertAt = paragraphEnd + '</p>'.length;
const href = `href="${hangulFillerPath}"`;
let linked;
if (source.includes(href)) {
  if (source.split(href).length !== 2 || !source.startsWith(entryLink, insertAt)) throw new Error('Conflicting Hangul Filler entry link');
  linked = source;
} else {
  linked = source.slice(0, insertAt) + entryLink + source.slice(insertAt);
}

const manifestPath = new URL('./build-manifest-zalgo.json', import.meta.url);
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
if (manifest.files?.[entryFile] !== hash(source)) throw new Error('Text Cleaner asset does not match the build inventory');
const guide = renderHangulFiller('https://' + DEV);
const guideAsset = asset(hangulFillerFile);
const hasGuide = existsSync(guideAsset);
if (hasGuide !== Object.hasOwn(manifest.files, hangulFillerFile) ||
    (hasGuide && (read(hangulFillerFile) !== guide || manifest.files[hangulFillerFile] !== hash(guide)))) {
  throw new Error('Conflicting Hangul Filler build asset');
}

if (!hasGuide) writeFileSync(guideAsset, guide);
if (linked !== source) writeFileSync(asset(entryFile), linked);
manifest.files[hangulFillerFile] = hash(guide);
manifest.files[entryFile] = hash(linked);
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
