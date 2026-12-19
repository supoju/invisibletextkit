import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {routes} from './route-data.mjs';

const title = 'Teks Kosong – Salin Karakter Kosong dan Cek Jumlahnya';
const description = 'Salin 1, 3, 5, atau sejumlah karakter kosong sesuai kebutuhan. Tempel kembali di sini untuk memeriksa jumlahnya dan melihat kode Unicode tiap karakter.';

function matchOne(source, pattern, label) {
  const matches = [...source.matchAll(pattern)];
  if (matches.length !== 1) {
    throw new Error('Expected one Indonesian home ' + label + ', found ' + matches.length);
  }
  return matches[0];
}

export function updateIdSearchMetadata(source) {
  const head = matchOne(source, /<head\b[^>]*>[\s\S]*?<\/head>/gi, 'head');
  const titleTag = matchOne(head[0], /<title\b[^>]*>([^<]*)<\/title>/gdi, 'title');
  const meta = matchOne(head[0], /<meta\b(?=[^>]*\sname\s*=\s*["']description["'])[^>]*>/gi, 'description meta');
  const content = matchOne(meta[0], /\scontent\s*=\s*(["'])(.*?)\1/gdis, 'description content attribute');

  // Replace only the two value ranges, working backwards to preserve offsets.
  const changes = [
    {range: titleTag.indices[1], value: title},
    {range: content.indices[2].map(offset => meta.index + offset), value: description}
  ].sort((a, b) => b.range[0] - a.range[0]);
  let html = source;
  for (const {range: [start, end], value} of changes) {
    html = html.slice(0, head.index + start) + value + html.slice(head.index + end);
  }
  return html;
}

export function buildIdSearchMetadata(root = new URL('./', import.meta.url)) {
  const homes = routes.filter(route => route.locale === 'id' && route.page === 'home');
  if (homes.length !== 1 || homes[0].path !== '/id/' || homes[0].file !== 'id/index.html') {
    throw new Error('Missing or unexpected Indonesian home route mapping');
  }
  const {file} = homes[0];
  const page = new URL('./dist/' + file, root);
  const inventory = new URL('./build-manifest-zalgo.json', root);
  const source = readFileSync(page, 'utf8');
  const html = updateIdSearchMetadata(source);
  const manifest = JSON.parse(readFileSync(inventory, 'utf8'));
  if (!manifest.files || !Object.hasOwn(manifest.files, file)) {
    throw new Error('Missing Indonesian home in build inventory: ' + file);
  }
  const hash = createHash('sha256').update(html).digest('hex');
  if (html !== source) writeFileSync(page, html);
  if (manifest.files[file] !== hash) {
    manifest.files[file] = hash;
    writeFileSync(inventory, JSON.stringify(manifest, null, 2));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) buildIdSearchMetadata();
