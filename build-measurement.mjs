import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync, unlinkSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {routes} from './routes-zalgo.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const asset = name => new URL('./dist/' + name, import.meta.url);
const production = process.env.NEXT_PUBLIC_BUILD_ENV === 'production';
const previewEntry = '<script type="module" src="/site-events-preview.mjs"></script>';

// The Power builder owns the product and its action instrumentation. Reuse its
// overlay for preview without publishing vendor configuration or vendor code.
if (!production) {
  const pages = new Map(routes.map(({file}) => [file, readFileSync(asset(file), 'utf8')]));
  execFileSync('python3', ['-B', '-c', [
    'from pathlib import Path',
    'import runpy',
    'runpy.run_path("build-power.py")["add_measurement"](Path("dist"))'
  ].join('\n')], {cwd: root, stdio: 'inherit'});
  for (const [file, html] of pages) {
    if (html.split('</head>').length !== 2) throw new Error('Missing unique head: ' + file);
    writeFileSync(asset(file), html.replace('</head>', previewEntry + '</head>'));
  }
  unlinkSync(asset('site-analytics.mjs'));
  writeFileSync(asset('site-events-preview.mjs'), "import {startSiteEvents} from './site-events-client.mjs';\nstartSiteEvents();\n");

  // Keep the generated asset inventory accurate after the preview overlay.
  const manifestPath = new URL('./build-manifest-zalgo.json', import.meta.url);
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  for (const file of [...Object.keys(manifest.files), 'site-events-client.mjs', 'site-events-preview.mjs']) {
    manifest.files[file] = createHash('sha256').update(readFileSync(asset(file))).digest('hex');
  }
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
}

for (const {file} of routes) {
  const html = readFileSync(asset(file), 'utf8');
  const entries = html.match(/<script type="module" src="\/site-(?:analytics|events-preview)\.mjs"[^>]*><\/script>/g) || [];
  if (entries.length !== 1 || (production ? !entries[0].includes('data-analytics-tags=') : entries[0] !== previewEntry)) {
    throw new Error('Invalid measurement entry: ' + file);
  }
}
