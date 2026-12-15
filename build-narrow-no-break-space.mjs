import {copyFileSync, readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {routes} from './routes-zalgo.mjs';
import {guidePath, renderGuide, addGuideLink} from './narrow-no-break-space.mjs';
import {DEV, measurementEntry} from './worker-domain.mjs';
import {applyReleaseOverlay} from './build-release-overlay.mjs';

// Run after the accepted product and measurement builds. Only generated
// documents are overlaid; the inherited route tables and locks stay intact.
const asset = file => new URL('./dist/' + file, import.meta.url);
const read = file => readFileSync(asset(file), 'utf8');
const guideFile = guidePath.slice(1) + '.html';
const client = 'narrow-no-break-space-client.mjs';
const entry = measurementEntry(read('index.html'));
if (!entry) throw new Error('Missing measurement build entry');
if (routes.some(route => route.path === guidePath || route.file === guideFile)) {
  throw new Error('Guide conflicts with an inherited route');
}

const html = renderGuide('https://' + DEV);
if (html.split('</head>').length !== 2 || !html.includes('src="/' + client + '"')) {
  throw new Error('Guide asset or head anchor changed');
}
writeFileSync(asset(guideFile), html.replace('</head>', () => entry + '</head>'));
copyFileSync(new URL('./' + client, import.meta.url), asset(client));

const changed = [guideFile, client];
for (const path of ['/', '/text-repeater', '/text-cleaner', '/about']) {
  const route = routes.find(item => item.locale === 'en' && item.path === path);
  if (!route) throw new Error('Missing English guide entry route: ' + path);
  const source = read(route.file);
  const link = 'href="' + guidePath + '"';
  const linked = source.includes(link) ? source : addGuideLink(source);
  if (linked.split(link).length !== 2 || !linked.includes('</main>')) {
    throw new Error('Missing or duplicate guide link: ' + path);
  }
  writeFileSync(asset(route.file), linked);
  changed.push(route.file);
}

// Apply product overlays after the guide, before hashing final document bytes.
changed.push(...applyReleaseOverlay());

// Keep the final asset inventory truthful, including the two new files.
const manifestPath = new URL('./build-manifest-zalgo.json', import.meta.url);
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
for (const file of changed) {
  manifest.files[file] = createHash('sha256').update(readFileSync(asset(file))).digest('hex');
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
