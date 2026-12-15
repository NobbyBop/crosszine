// GitHub Pages build for CrossZine. Emits a self-contained static site into
// webapp/dist; generation and clue lookups run in the visitor's browser.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const webapp = resolve(root, 'webapp');
const output = resolve(webapp, 'dist');
const basePath = process.env.BASE_PATH || '/crosswords/';
if (!basePath.startsWith('/') || (basePath !== '/' && !basePath.endsWith('/'))) {
  throw new Error('BASE_PATH must start and end with / (for example /crosswords/).');
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const name of ['app.css', 'app.js', 'generate.mjs', 'layout.json', 'layout-two-per-side.json', 'index.html']) {
  await cp(resolve(webapp, name), resolve(output, name));
}
await cp(resolve(root, 'clue-db/clues.json'), resolve(output, 'clues.json'));
await writeFile(resolve(output, 'puzzle-ids.json'), '[]');

const htmlPath = resolve(output, 'index.html');
let html = await readFile(htmlPath, 'utf8');
html = html.replace('data-base-path="/"', `data-base-path="${basePath}"`)
  .replace('</head>', `  <link rel="canonical" href="${basePath}">\n</head>`);
await writeFile(htmlPath, html);

// Clean routes are emitted as folders for GitHub Pages. Query-string QR links
// use the root index, and unknown routes fall back to the same route-aware app.
// Asset refs in index.html are relative, so nested route folders step up one
// level; 404.html is served at arbitrary URLs, so it keeps absolute refs.
const routeHtml = html
  .replaceAll('href="app.css"', 'href="../app.css"')
  .replaceAll('src="app.js"', 'src="../app.js"');
for (const route of ['zine', 'generate']) {
  const path = resolve(output, route);
  await mkdir(path, { recursive: true });
  await writeFile(resolve(path, 'index.html'), routeHtml);
}
// Preserve old links, but make /create canonicalize to /generate.
const legacyCreate = resolve(output, 'create');
await mkdir(legacyCreate, { recursive: true });
await writeFile(resolve(legacyCreate, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=../generate/"><link rel="canonical" href="../generate/"><title>Redirecting…</title></head><body><p>Moved to <a href="../generate/">/generate</a>.</p><script>location.replace('../generate/' + location.search + location.hash)</script></body></html>`);
const notFoundHtml = html
  .replaceAll('href="app.css"', `href="${basePath}app.css"`)
  .replaceAll('src="app.js"', `src="${basePath}app.js"`);
await writeFile(resolve(output, '404.html'), notFoundHtml);
await writeFile(resolve(output, '.nojekyll'), '');
console.log(`Built ${output} (base path: ${basePath}).`);
