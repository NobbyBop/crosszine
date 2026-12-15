import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const webapp = resolve(root, 'webapp');
const port = Number(process.env.PORT || 4173);
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png'
};

function lanAddress() {
  const addresses = Object.values(networkInterfaces()).flatMap(items => items || [])
    .filter(item => item.family === 'IPv4' && !item.internal)
    .map(item => item.address);
  return addresses.find(ip => /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(ip)) || addresses[0] || '127.0.0.1';
}

createServer(async (request, response) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
  catch {
    response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Bad request');
    return;
  }
  const asset = pathname.split('/').pop();
  const webappAssets = new Set(['app.js', 'app.css', 'generate.mjs', 'layout.json', 'layout-two-per-side.json']);
  let file;
  if (pathname === '/create' || pathname === '/create/') {
    response.writeHead(308, { Location: '/generate' });
    response.end();
    return;
  }
  if (pathname === '/' || pathname === '/zine' || pathname === '/generate' || pathname === '/generate/') {
    file = resolve(webapp, 'index.html');
  } else if (asset === 'clues.json') {
    file = resolve(root, 'clue-db/clues.json');
  } else if (webappAssets.has(asset)) {
    // index.html uses relative asset refs, so nested routes resolve assets too.
    file = resolve(webapp, asset);
  } else if (pathname.startsWith('/webapp/')) {
    file = resolve(root, `.${pathname}`);
  }
  if (!file || !file.startsWith(root + sep)) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Not found');
    return;
  }
  try {
    const info = await stat(file);
    if (!info.isFile()) throw new Error('Not a file');
    response.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    response.end(await readFile(file));
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Not found');
  }
}).listen(port, '0.0.0.0', () => {
  console.log(`CrossZine local server listening on port ${port}. Open http://localhost:${port} here, or http://${lanAddress()}:${port} from another device on your network.`);
});
