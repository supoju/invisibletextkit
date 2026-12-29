import {createHash} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {routes} from './routes-zalgo.mjs';
import {DEV, measurementEntry} from './worker-domain.mjs';
import {guidePath} from './narrow-no-break-space.mjs';
import {copyLink, inspectLink, hangulFillerPath} from './hangul-filler.mjs';
import {highlightPath, highlightFile, renderHighlightGuide} from './instagram-highlight-name-blank.mjs';

const asset = file => new URL('./dist/' + file, import.meta.url);
const read = file => readFileSync(asset(file), 'utf8');
const hash = value => createHash('sha256').update(value).digest('hex');
const inventory = new URL('./build-manifest-zalgo.json', import.meta.url);
const manifest = JSON.parse(readFileSync(inventory, 'utf8'));
const homes = routes.filter(route => route.path === '/');
if (homes.length !== 1 || homes[0].locale !== 'en' || homes[0].file !== 'index.html') {
  throw new Error('Unexpected English home route');
}
if ([guidePath, hangulFillerPath, ...routes.map(route => route.path)].some(path => path.replace(/\/$/, '') === highlightPath) ||
    routes.some(route => route.file === highlightFile)) {
  throw new Error('Instagram Highlight guide route conflict');
}
const homeFile = homes[0].file;
const home = read(homeFile);
const entry = measurementEntry(home);
if (!entry || manifest.files?.[homeFile] !== hash(home)) throw new Error('Missing measurement entry or stale English home inventory');
const anchor = '<section id="other-tools">';
const link = `<p><a href="${highlightPath}">How to check whether an Instagram Highlight name stays blank after saving</a></p>`;
const href = `href="${highlightPath}"`;
for (const marker of ['<html lang="en"', 'id="copy"', 'data-copy="tool.quick.one"', 'id="inspection"', 'id="code-points"', anchor, '</main>', entry]) {
  if (home.split(marker).length !== 2) throw new Error('Missing or duplicate English home marker: ' + marker);
}
for (const target of [copyLink, inspectLink]) {
  const [path, id] = target.split('#');
  if (path !== '/' || !id || home.split(`id="${id}"`).length !== 2) throw new Error('Invalid home tool link: ' + target);
}
if (home.indexOf(anchor) <= home.indexOf('id="code-points"') || home.indexOf(anchor) >= home.indexOf('</main>')) {
  throw new Error('Unsafe English home link position');
}
const guide = renderHighlightGuide('https://' + DEV, entry);
const present = existsSync(asset(highlightFile));
if (present !== Object.hasOwn(manifest.files, highlightFile) ||
    (present && (read(highlightFile) !== guide || manifest.files[highlightFile] !== hash(guide)))) {
  throw new Error('Conflicting Instagram Highlight guide asset');
}
if (home.includes(href) && (!present || home.split(href).length !== 2 || !home.includes(link + anchor))) {
  throw new Error('Conflicting Instagram Highlight guide link');
}
// Check the completed product and release overlays before adding any document or link.
for (const file of Object.keys(manifest.files).filter(file => file.endsWith('.html') && file !== highlightFile)) {
  const source = file === homeFile ? home.replace(link, '') : read(file);
  const text = source.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  if (source.includes(highlightPath) || (/(?:instagram|インスタグラム|इंस्टाग्राम)/i.test(text) &&
      /(?:highlights?|destaques?|destacadas?|sorotan|ハイライト|हाइलाइट)/i.test(text) &&
      /(?:blank|invisible|empty|em branco|en blanco|vazio|vacío|kosong|空白|खाली|अदृश्य)/i.test(text))) {
    throw new Error('Review possible duplicate Instagram Highlight guide before publishing: ' + file);
  }
}
const linked = home.includes(href) ? home : home.replace(anchor, () => link + anchor);
if (!present) writeFileSync(asset(highlightFile), guide, {flag: 'wx'});
if (linked !== home) writeFileSync(asset(homeFile), linked);
manifest.files[highlightFile] = hash(guide);
manifest.files[homeFile] = hash(linked);
writeFileSync(inventory, JSON.stringify(manifest, null, 2));
