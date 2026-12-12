// Stage 1 (no browser): GET ?PuzNum=N page source, save encrypted payload
// to puzzles/<N>/source.json. Decryption to puzzle.json is stage 2 (TODO:
// reimplement Crossword.js cipher; browser scraper in scrape.mjs is fallback).
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const START = parseInt(opt('start', '1')), END = parseInt(opt('end', '300000'));
const CONC = Math.max(1, parseInt(opt('concurrency', '16')));
const OUT = opt('out', path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'puzzles'));
const FORCE = args.includes('--force');
function parsePayload(html, n) {
  const num = html.match(/boatload_puzzles_puz_num=(\d+)/);
  const size = html.match(/boatload_puzzles_grid_size=(\d+)/);
  const dataBlock = html.match(/boatload_puzzles_puz_data=((?:'[^']+'\s*\+?\s*)+);/s);
  const key = html.match(/boatload_puzzles_key='([0-9A-Fa-f]+)'/);
  if (!num || !dataBlock || !key) throw new Error('payload vars not found in page source');
  const puz_data = [...dataBlock[1].matchAll(/'([^']+)'/g)].map(m => m[1]).join('');
  return { puzzle: +num[1], requested: n, size: size ? +size[1] : null,
           puz_data, key: key[1],
           source: `https://www.boatloadpuzzles.com/playcrossword?PuzNum=${n}` };
}
async function fetchOne(n) {
  const res = await fetch(`https://www.boatloadpuzzles.com/playcrossword?PuzNum=${n}`,
    { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return parsePayload(await res.text(), n);
}
let done = 0, skipped = 0, failed = 0; const total = END - START + 1;
async function worker(queue) {
  while (queue.length) {
    const n = queue.shift();
    const dir = path.join(OUT, String(n)), dest = path.join(dir, 'source.json');
    if (!FORCE && fs.existsSync(dest)) { skipped++; done++; continue; }
    try {
      const payload = await fetchOne(n);
      await fsp.mkdir(dir, { recursive: true });
      await fsp.writeFile(dest, JSON.stringify(payload, null, 2));
    } catch (e) { failed++; console.error(`FAIL ${n}: ${e.message}`); }
    done++;
    if (done % 50 === 0 || done === total)
      console.log(`progress ${done}/${total} (skipped ${skipped}, failed ${failed})`);
  }
}
const queue = []; for (let n = START; n <= END; n++) queue.push(n);
const t0 = Date.now();
await Promise.all(Array.from({ length: CONC }, () => worker(queue)));
console.log(`Done ${START}-${END} in ${((Date.now()-t0)/1000).toFixed(1)}s: ok=${total-skipped-failed} skipped=${skipped} failed=${failed}`);
