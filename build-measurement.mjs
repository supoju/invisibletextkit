import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync, unlinkSync, copyFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {routes} from './routes-zalgo.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const asset = name => new URL('./dist/' + name, import.meta.url);
const production = process.env.NEXT_PUBLIC_BUILD_ENV === 'production';
const previewEntry = '<script type="module" src="/site-events-preview.mjs"></script>';
const settings = JSON.parse(readFileSync(new URL('./site-settings.json', import.meta.url), 'utf8'));
const encoded = JSON.stringify(settings.analyticsTags ?? {}).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll("'", '&#x27;');
const productionEntry = '<script type="module" src="/site-analytics.mjs" data-analytics-tags="' + encoded + '"></script>';
const entry = production ? productionEntry : previewEntry;

// The frozen builder always produces the uninstrumented product first. Apply its
// existing action hooks exactly once to generated copies, never to frozen sources.
const pages = new Map(routes.map(({file}) => [file, readFileSync(asset(file), 'utf8')]));
execFileSync('python3', ['-B', '-c', [
  'from pathlib import Path',
  'import runpy',
  'runpy.run_path("build-power.py")["add_measurement"](Path("dist"))'
].join('\n')], {cwd: root, stdio: 'inherit'});

const modules = ['site-events-client.mjs'];
if (production) {
  modules.push('site-analytics.mjs');
} else {
  unlinkSync(asset('site-analytics.mjs'));
  writeFileSync(asset('site-events-preview.mjs'), "import {startSiteEvents} from './site-events-client.mjs';\nstartSiteEvents();\n");
}
for (const file of modules) copyFileSync(new URL('./' + file, import.meta.url), asset(file));
if (!production) modules.push('site-events-preview.mjs');

for (const [file, original] of pages) {
  if (original.split('</head>').length !== 2) throw new Error('Missing unique head: ' + file);
  // Keep the production privacy disclosure and Clarity masking from the overlay.
  // Preview publishes neither the vendor configuration nor the vendor module.
  const html = production ? readFileSync(asset(file), 'utf8') : original.replace('</head>', () => entry + '</head>');
  const entries = html.match(/<script type="module" src="\/site-(?:analytics|events-preview)\.mjs"[^>]*><\/script>/g) || [];
  if (entries.length !== 1 || entries[0] !== entry) throw new Error('Invalid measurement entry: ' + file);
  if (!production) writeFileSync(asset(file), html);
}

// The guide postbuild inherits the shared home entry and updates its own hashes.
const manifestPath = new URL('./build-manifest-zalgo.json', import.meta.url);
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
for (const file of new Set([...Object.keys(manifest.files), ...modules])) {
  manifest.files[file] = createHash('sha256').update(readFileSync(asset(file))).digest('hex');
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
