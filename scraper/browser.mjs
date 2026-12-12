// Scrape Boatload Puzzles by number: ?PuzNum=N -> click "Solve Puzzle" -> save puzzle.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const START = parseInt(opt('start', '1')), END = parseInt(opt('end', '300000'));
const CONC = Math.max(1, parseInt(opt('concurrency', '4')));
const FORCE = args.includes('--force'), TIMEOUT = parseInt(opt('timeout', '45000'));
const EDGE = opt('edge', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = opt('out', path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'puzzles'));
const BLOCK = [/doubleclick/, /googlesyndication/, /googleadservices/, /adtrafficquality/, /recaptcha/, /googletagmanager/, /analytics/, /\.gif(\?|$)/];
function parsePuzzle(n, d) {
  const size = Math.round(Math.sqrt(d.lets.length + d.blacks.length));
  const cell = 25, grid = Array.from({length:size}, () => Array(size).fill('#'));
  const xy = o => [Math.round(parseFloat(o.left)/cell), Math.round(parseFloat(o.top)/cell)];
  for (const l of d.lets) if (l.text.trim()) { const [x,y]=xy(l); if(grid[y]) grid[y][x]=l.text.trim(); }
  const rows = grid.map(r => r.join(''));
  const nums = {}; for (const m of d.nums) nums[m.text.trim()] = xy(m);
  const ans = (num, dir) => { let [x,y]=nums[num]; if(x===undefined) return null; let s='';
    if(dir==='across'){ while(x<size && grid[y][x]!=='#') s+=grid[y][x++]; }
    else { while(y<size && grid[y][x]!=='#') s+=grid[y++][x]; } return s; };
  const idx = d.txt.indexOf('1.\t');
  const body = idx>=0 ? d.txt.slice(idx) : '';
  const across=[], down=[];
  let m; const re = /^(\d+)\.\t(.+)$/gm;
  const seenDown = {v:false};
  while ((m = re.exec(body))) {
    const num=+m[1], clue=m[2].trim();
    if (num===1 && across.length && !seenDown.v) { seenDown.v=true; down.push({num,clue,answer:ans(num,'down')}); continue; }
    (seenDown.v?down:across).push({num,clue,answer:ans(num, seenDown.v?'down':'across')});
  }
  return {puzzle:n, size, grid:rows, across, down,
    source:`https://www.boatloadpuzzles.com/playcrossword?PuzNum=${n}`};
}
async function extractPuzzle(page, n) {
  await page.goto(`https://www.boatloadpuzzles.com/playcrossword?PuzNum=${n}`,
    {waitUntil:'domcontentloaded', timeout:60000});
  let frame=null, ok=false, deadline=Date.now()+TIMEOUT;
  while (Date.now()<deadline && !ok) {
    frame = page.frames().find(f=>f.url().includes('srcdoc')) || page.frames()[1];
    if (frame) { try { ok = await frame.evaluate((nn)=>{
      const t=document.body.innerText; return t.includes('Crossword '+nn) && t.includes('Solve Puzzle'); }, n); } catch {} }
    if (!ok) await sleep(500);
  }
  if (!ok || !frame) throw new Error('game frame/puzzle did not render');
  const clicked = await frame.evaluate(()=>{
    const els=[...document.querySelectorAll('*')].filter(e=>e.children.length===0 && e.textContent.trim()==='Solve Puzzle');
    if(!els[0]) return 0;
    els[0].dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));
    els[0].dispatchEvent(new MouseEvent('mouseup',{bubbles:true})); els[0].click(); return 1; });
  if (!clicked) throw new Error('"Solve Puzzle" button not found');
  deadline=Date.now()+20000; let done=false;
  while (Date.now()<deadline && !done) {
    try { done = await frame.evaluate(()=>document.body.innerText.includes('Puzzle complete')); } catch {}
    if(!done) await sleep(400);
  }
  if (!done) throw new Error('solve did not complete');
  const d = await frame.evaluate(()=>{
    const divs=[...document.querySelectorAll('div')];
    const pick = cls => divs.filter(x=>x.className.includes(cls))
      .map(x=>({left:x.style.left, top:x.style.top, text:x.textContent}));
    return {txt:document.body.innerText, blacks:pick('gblacksquare'), lets:pick('glet'), nums:pick('gnum')};
  });
  if (!d.lets.some(l=>l.text.trim())) throw new Error('no solution letters extracted');
  return {puzzle:parsePuzzle(n,d), raw:d};
}
const browser = await puppeteer.launch({executablePath:EDGE, headless:true,
  args:['--no-sandbox','--disable-gpu','--window-size=1100,1000']});
let done=0, skipped=0, failed=0; const total = END-START+1;
async function worker(queue) {
  const page = await browser.newPage();
  await page.setViewport({width:1100,height:1000});
  await page.setRequestInterception(true);
  page.on('request', r => BLOCK.some(re=>re.test(r.url())) ? r.abort() : r.continue());
  page.on('pageerror', ()=>{});
  while (queue.length) {
    const n = queue.shift();
    const dir = path.join(OUT, String(n)), dest = path.join(dir,'puzzle.json');
    if (!FORCE && fs.existsSync(dest)) { skipped++; done++; continue; }
    let lastErr;
    for (let attempt=1; attempt<=3 && !lastErr; attempt++) {
      try {
        const {puzzle, raw} = await extractPuzzle(page, n);
        await fsp.mkdir(dir,{recursive:true});
        await fsp.writeFile(dest, JSON.stringify(puzzle,null,2));
        await fsp.writeFile(path.join(dir,'raw.json'), JSON.stringify(raw,null,2));
        await fsp.writeFile(path.join(dir,'puzzle.txt'),
          puzzle.grid.join('\n')+'\n\nACROSS\n'+puzzle.across.map(c=>`${c.num}. ${c.clue} = ${c.answer}`).join('\n')+
          '\n\nDOWN\n'+puzzle.down.map(c=>`${c.num}. ${c.clue} = ${c.answer}`).join('\n')+'\n');
        lastErr=null; break;
      } catch(e) { lastErr=e; await sleep(1000*attempt); }
    }
    if (lastErr) { failed++; console.error(`FAIL ${n}: ${lastErr.message}`); }
    done++;
    if (done%10===0 || done===total) console.log(`progress ${done}/${total} (skipped ${skipped}, failed ${failed})`);
  }
  await page.close();
}
const queue=[]; for(let n=START;n<=END;n++) queue.push(n);
const t0=Date.now();
await Promise.all(Array.from({length:CONC},()=>worker(queue)));
await browser.close();
console.log(`Done ${START}-${END} in ${((Date.now()-t0)/1000).toFixed(1)}s: ok=${total-skipped-failed} skipped=${skipped} failed=${failed}`);
