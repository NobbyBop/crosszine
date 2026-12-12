// Pure-Node Boatload decryptor (no browser). Pipeline reverse-engineered from Crossword.js:
// 1) outer: character-shuffle puz_data with Fisher-Yates driven by Cipher(q).d(0),
//    where q = numeric id of the "Loading crossword puzzle" <p> in the page source.
// 2) inner: hex-decode shuffled string, decrypt blocks with Cipher("fhe8U*#HLn1874")
//    (8-round substitution, CBC chaining vs previous ciphertext word).
// 3) plaintext: grid (size*size chars, '#' = black) + '\n' + across clues + down clues, '\n'-separated.
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
const i32 = x => x | 0;
function makeCipher(seedStr) {
  const a = Array.from({length:256}, (_,i)=>i);
  let d = 0, e = 0;
  for (let b = 255; b > 0; b--) {
    if (seedStr) { if (e === seedStr.length) e = 0; d = i32(d + seedStr.charCodeAt(e)); e++; }
    d = i32(i32(d * 1664525) + 1013904223);
    const k = d < 0 ? 0x100000000 + d : d;
    const i = Math.floor(k % (b + 1));
    [a[b], a[i]] = [a[i], a[b]];
  }
  const inv = new Array(256);
  a.forEach((v,i)=>{ inv[v]=i; });
  return { inv, state: d };
}
function block(m, tab, state) {
  let x = i32(m);
  for (let c = 0; c < 8; c++) {
    const db = (x >> 12) & 0xFF, eb = (x >> 4) & 0xFF;
    const fb = (((x << 4) & 0xF0) | (x >>> 28)) & 0xFF, gb = (x >> 20) & 0xFF;
    x = i32((tab[db] << 24) | (tab[eb] << 16) | (tab[fb] << 8) | tab[gb]);
  }
  return i32(x ^ state);
}
function unshuffle(s, q) {
  const c = makeCipher(q);
  const idx = Array.from({length:s.length}, (_,i)=>i);
  let state = c.state;
  for (let b = s.length - 1; b >= 0; b--) {
    const out = block(0, c.inv, state); state = 0;
    const g = (out & 0x7FFFFFFF) % (b + 1);
    [idx[b], idx[g]] = [idx[g], idx[b]];
  }
  return idx.map(i => s[i]).join('');
}
function innerDecrypt(hex) {
  const c = makeCipher('fhe8U*#HLn1874');
  const bytes = Buffer.from(hex, 'hex');
  let state = c.state; const out = [];
  let last = 0;
  for (let off = 0; off < bytes.length; off += 4) {
    const m = i32((bytes[off]<<24)|(bytes[off+1]<<16)|(bytes[off+2]<<8)|bytes[off+3]);
    const x = i32(block(m, c.inv, state) ^ 0); // block() already xors state? no: block returns rounds^state via param below
    out.push(x); last = x; state = m;
  }
  return { words: out, last };
}
export function decryptPage(html) {
  const num = +html.match(/boatload_puzzles_puz_num=(\d+)/)[1];
  const size = +html.match(/boatload_puzzles_grid_size=(\d+)/)[1];
  const dataBlock = html.match(/boatload_puzzles_puz_data=((?:'[^']+'\s*\+?\s*)+);/s)[1];
  const puzData = [...dataBlock.matchAll(/'([^']+)'/g)].map(m=>m[1]).join('');
  const q = html.match(/<p[^>]*\bid="(\d+)"[^>]*>\s*Loading/)[1];
  const g = unshuffle(puzData, q);
  const { words, last } = innerDecrypt(g);
  const totalBytes = words.length * 4;
  const keep = (totalBytes - 1) - (last & 3);
  const plain = Buffer.alloc(totalBytes);
  words.forEach((w,i)=>{ plain.writeUInt32BE(w >>> 0, i*4); });
  const text = plain.subarray(0, keep).toString('latin1');
  return parsePlaintext(num, size, text, q);
}
function parsePlaintext(num, size, text, q) {
  const cells = size * size;
  const gridStr = text.slice(0, cells);
  const grid = [];
  for (let r = 0; r < size; r++) grid.push(gridStr.slice(r*size, (r+1)*size));
  // numbering + clue counts
  const acrossStarts = [], downStarts = [];
  let n = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (grid[y][x] === '#') continue;
    const aStart = (x === 0 || grid[y][x-1] === '#') && x+1 < size && grid[y][x+1] !== '#';
    const dStart = (y === 0 || grid[y-1][x] === '#') && y+1 < size && grid[y+1][x] !== '#';
    if (aStart || dStart) { n++; if (aStart) acrossStarts.push({num:n,x,y}); if (dStart) downStarts.push({num:n,x,y}); }
  }
  const lines = text.slice(cells).split('\n'); // ['', ...across, ...down, '']
  const clues = lines.slice(1, 1 + acrossStarts.length + downStarts.length);
  const answer = (x, y, dir) => {
    let s = '';
    if (dir === 'across') { while (x < size && grid[y][x] !== '#') s += grid[y][x++]; }
    else { while (y < size && grid[y][x] !== '#') s += grid[y++][x]; }
    return s;
  };
  const across = acrossStarts.map((st,i)=>({num:st.num, clue:clues[i], answer:answer(st.x, st.y, 'across')}));
  const down = downStarts.map((st,i)=>({num:st.num, clue:clues[acrossStarts.length+i], answer:answer(st.x, st.y, 'down')}));
  return { puzzle: num, size, grid, across, down,
           source: `https://www.boatloadpuzzles.com/playcrossword?PuzNum=${num}`, shuffleId: q };
}
import { pathToFileURL } from 'url';
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const args = process.argv.slice(2);
  const opt = (k,d)=>{ const i=args.indexOf('--'+k); return i>=0?args[i+1]:d; };
  const START = parseInt(opt('start','1')), END = parseInt(opt('end','300000'));
  const CONC = Math.max(1, parseInt(opt('concurrency','16')));
  const OUT = opt('out', path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'puzzles'));
  const FORCE = args.includes('--force');
  let done=0, skipped=0, failed=0; const total = END-START+1;
  async function worker(queue) {
    while (queue.length) {
      const n = queue.shift();
      const dir = path.join(OUT, String(n)), dest = path.join(dir,'puzzle.json');
      if (!FORCE && fs.existsSync(dest)) { skipped++; done++; continue; }
      try {
        const res = await fetch(`https://www.boatloadpuzzles.com/playcrossword?PuzNum=${n}`, {headers:{'User-Agent':'Mozilla/5.0'}});
        if (!res.ok) throw new Error('HTTP '+res.status);
        const pz = decryptPage(await res.text());
        if (pz.puzzle !== n || !pz.across.length) throw new Error('unexpected puzzle '+pz.puzzle);
        await fsp.mkdir(dir,{recursive:true});
        await fsp.writeFile(dest, JSON.stringify(pz,null,2));
        await fsp.writeFile(path.join(dir,'puzzle.txt'),
          pz.grid.join('\n')+'\n\nACROSS\n'+pz.across.map(c=>`${c.num}. ${c.clue} = ${c.answer}`).join('\n')+
          '\n\nDOWN\n'+pz.down.map(c=>`${c.num}. ${c.clue} = ${c.answer}`).join('\n')+'\n');
      } catch(e) { failed++; console.error(`FAIL ${n}: ${e.message}`); }
      done++;
      if (done%50===0 || done===total) console.log(`progress ${done}/${total} (skipped ${skipped}, failed ${failed})`);
    }
  }
  const queue=[]; for (let n=START;n<=END;n++) queue.push(n);
  const t0=Date.now();
  await Promise.all(Array.from({length:CONC},()=>worker(queue)));
  console.log(`Done ${START}-${END} in ${((Date.now()-t0)/1000).toFixed(1)}s: ok=${total-skipped-failed} skipped=${skipped} failed=${failed}`);
}
