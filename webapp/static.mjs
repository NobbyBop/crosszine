// GitHub Pages build for CrossZine. Emits a self-contained static site into
// webapp/dist; generation and clue lookups run in the visitor's browser.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const webapp = resolve(root, 'webapp');
const output = resolve(webapp, 'dist');
const basePath = process.env.BASE_PATH || '/crosswords/';
if (!basePath.startsWith('/') || !basePath.endsWith('/')) {
  throw new Error('BASE_PATH must start and end with / (for example /crosswords/).');
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const name of ['app.css', 'app.js', 'generate.mjs', 'layout.json', 'layout-two-per-side.json', 'index.html']) {
  await cp(resolve(webapp, name), resolve(output, name));
}
await cp(resolve(root, 'clue-db/clues.json'), resolve(output, 'clues.json'));

const puzzleRoot = resolve(root, 'puzzles');
const puzzleEntries = await readdir(puzzleRoot, { withFileTypes: true });
const ids = puzzleEntries
  .filter(entry => entry.isDirectory() && /^\d+$/.test(entry.name))
  .map(entry => Number(entry.name))
  .sort((a, b) => a - b);
const puzzlesOut = resolve(output, 'puzzles');
await mkdir(puzzlesOut, { recursive: true });
for (const id of ids) {
  const source = resolve(puzzleRoot, String(id), 'puzzle.json');
  try {
    await cp(source, resolve(puzzlesOut, `${id}.json`));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}
await writeFile(resolve(output, 'puzzle-ids.json'), JSON.stringify(ids));

const htmlPath = resolve(output, 'index.html');
let html = await readFile(htmlPath, 'utf8');
html = html.replace('data-base-path="/"', `data-base-path="${basePath}"`)
  .replaceAll('href="/app.css"', `href="${basePath}app.css"`)
  .replaceAll('src="/app.js"', `src="${basePath}app.js"`)
  .replace('</head>', `  <link rel="canonical" href="${basePath}">\n</head>`);
await writeFile(htmlPath, html);

// GitHub Pages supports clean paths only through duplicated static entrypoints.
// Query-only QR links land on index.html, so no custom 404 page is required.
for (const route of ['create', 'zine', 'generate']) {
  const path = resolve(output, route);
  await mkdir(path, { recursive: true });
  await cp(htmlPath, resolve(path, 'index.html'));
}
for (const id of ids) {
  const path = resolve(output, String(id));
  await mkdir(path, { recursive: true });
  await cp(htmlPath, resolve(path, 'index.html'));
}
await writeFile(resolve(output, '404.html'), html);
await writeFile(resolve(output, '.nojekyll'), '');
console.log(`Built ${output} with ${ids.length} fixture puzzles (base path: ${basePath}).`);
