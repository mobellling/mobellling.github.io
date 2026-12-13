import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const root = new URL('../dist/', import.meta.url);
const read = (name) => readFileSync(new URL(name.split('/').map(encodeURIComponent).join('/'), root));
const files = readdirSync(root, { recursive: true, withFileTypes: true });
const paths = new Set(readdirSync(root, { recursive: true }).map((name) => name.replaceAll('\\', '/')));
const pages = [...paths].filter((path) => path.endsWith('.html'));
const manifest = new Map(
  read('_hash')
    .toString()
    .trimEnd()
    .split('\n')
    .map((line) => {
      const end = line.lastIndexOf(' ');
      return [line.slice(1, end), line.slice(end + 1)];
    })
);
const version = read('_content-version').toString().trim();
assert.match(version, /^v1:[0-9a-f]{64}$/);
if (process.argv[2]) assert.equal(version, process.argv[2], 'Content changed on repeat build');
assert.equal(manifest.size, files.filter((f) => f.isFile()).length - 1);
for (const [path, hash] of manifest) {
  assert.equal(createHash('sha256').update(read(path)).digest('hex').slice(0, 16), hash, path);
}
let total = 0,
  largest = 0;
const errors = new Set();
const targets = new Map();
const links = [];
for (const page of pages) {
  const buffer = read(page);
  total += buffer.length;
  largest = Math.max(largest, buffer.length);
  const html = buffer.toString().replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  const base = new URL(page, 'https://mobellling.github.io/');
  for (const [, url] of html.matchAll(/<input\b[^>]*name="redirectTo"[^>]*value="([^"]+)"/gi)) {
    const target = new URL(url, base);
    if (target.origin === base.origin && !paths.has(target.pathname.slice(1).replace(/\/?$/, '/') + 'index.html'))
      errors.add(page + ' → ' + url);
  }
  targets.set(page, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1])));
  for (const [tag, kind, href] of html.matchAll(/<(a|link)\b[^>]*?\shref="([^"]*)"[^>]*>/gi)) {
    if (kind === 'link' && !tag.includes('hreflang=')) continue;
    const url = new URL(href, base);
    if (url.origin !== base.origin) continue;
    const path = decodeURIComponent(url.pathname.slice(1));
    const target =
      paths.has(path) && !path.endsWith('/') && !paths.has(path + '/index.html')
        ? path
        : path.replace(/\/?$/, '/') + 'index.html';
    const name = path ? target : 'index.html';
    if (!paths.has(name)) errors.add(page + ' → ' + href);
    if (url.hash && /\/chapter-\d+\//.test(url.pathname))
      links.push([page, name, decodeURIComponent(url.hash.slice(1))]);
  }
}
for (const [page, name, id] of links) if (!targets.get(name)?.has(id)) errors.add(page + ' → ' + name + '#' + id);
console.log(
  pages.length +
    ' HTML, ' +
    (total / 1e6).toFixed(2) +
    ' MB, largest ' +
    (largest / 1e6).toFixed(2) +
    ' MB, ' +
    links.length +
    ' chapter anchors'
);
if (largest > 2e6) console.warn('Large HTML file exceeds 2 MB');
assert.deepEqual([...errors], []);
