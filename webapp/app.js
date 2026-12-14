const app = document.getElementById('app');
const baseUrl = new URL(document.documentElement.dataset.basePath || '/', location.href);
const assetUrl = path => new URL(path.replace(/^\//, ''), baseUrl).href;
const layoutUrls = {
  pocket: assetUrl('layout.json'),
  twoPerSide: assetUrl('layout-two-per-side.json')
};
let clueBankPromise;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function routeLink(href, text, className = '') {
  const link = element('a', className, text);
  link.href = href.startsWith('http') ? href : routeUrl(href);
  return link;
}
function routeUrl(path) {
  return new URL(path.replace(/^\//, ''), baseUrl).href;
}
function shell(content, active = '') {
  const wrap = element('div', `shell${active ? '' : ' home-shell'}`);
  if (active) {
    const header = element('header', 'topbar');
    header.append(
      routeLink('/', '✳  CrossZine', 'brand'),
      element('span', 'topbar-edition', `THE POCKET PUZZLE PAPER  ·  ${active.toUpperCase()}`)
    );
    wrap.append(header);
  }
  const main = element('main', 'main');
  main.append(content);
  wrap.append(main);
  app.replaceChildren(wrap);
  document.title = active ? `CrossZine - ${active}` : 'CrossZine - Home';
}
function qrLink(puzzle) {
  const answerUrl = new URL(baseUrl.href);
  answerUrl.searchParams.set('p', puzzle.shareToken);
  return answerUrl.href;
}
function makeQr(puzzle, compact = false) {
  const row = element('a', `qr-row${compact ? ' compact' : ''}`);
  row.href = qrLink(puzzle);
  row.target = '_blank';
  row.rel = 'noreferrer';
  row.setAttribute('aria-label', `Scan QR code to open answers for crossword ${puzzle.puzzle}`);
  const image = element('img');
  image.alt = `QR code: answers for crossword ${puzzle.puzzle}`;
  image.width = 512;
  image.height = 512;
  image.loading = 'lazy';
  image.src = `https://api.qrserver.com/v1/create-qr-code/?size=512x512&data=${encodeURIComponent(qrLink(puzzle))}`;
  const caption = element('span', 'qr-caption');
  caption.append(element('strong', '', 'Answer key'));
  row.append(image, caption);
  return row;
}
function cellNumbers(rows) {
  const numbers = new Map();
  let number = 0;
  rows.forEach((row, r) => [...row].forEach((value, c) => {
    if (value === '#') return;
    const across = c === 0 || row[c - 1] === '#';
    const down = r === 0 || rows[r - 1][c] === '#';
    if (across || down) numbers.set(`${r},${c}`, ++number);
  }));
  return numbers;
}
function clueCells(puzzle, direction, number) {
  const start = [...cellNumbers(puzzle.grid)].find(([, n]) => n === Number(number));
  if (!start) return [];
  const [r0, c0] = start[0].split(',').map(Number);
  const dr = direction === 'Down' ? 1 : 0;
  const dc = direction === 'Across' ? 1 : 0;
  const cells = [];
  let r = r0, c = c0;
  while (r < puzzle.grid.length && c < puzzle.grid[r].length && puzzle.grid[r][c] !== '#') {
    cells.push([r, c]); r += dr; c += dc;
  }
  return cells;
}
function renderGrid(puzzle, options = {}) {
  const { revealed = new Set() } = options;
  const rows = puzzle.grid;
  const numbers = cellNumbers(rows);
  const grid = element('div', 'crossword-grid');
  grid.style.gridTemplateColumns = `repeat(${rows[0].length}, minmax(0, 1fr))`;
  grid.style.gridTemplateRows = `repeat(${rows.length}, minmax(0, 1fr))`;
  grid.setAttribute('role', 'img');
  grid.setAttribute('aria-label', `${rows.length} by ${rows[0].length} crossword grid${revealed.size ? ' with revealed letters' : ''}`);
  rows.forEach((row, r) => [...row].forEach((value, c) => {
    const key = `${r},${c}`;
    const isBlock = value === '#';
    const cell = element('div', `cell${isBlock ? ' black' : ''}${revealed.has(key) ? ' revealed' : ''}`);
    if (!isBlock) {
      if (numbers.has(key)) cell.append(element('span', 'cell-num', numbers.get(key)));
      if (revealed.has(key)) cell.append(element('span', 'cell-letter', value));
    }
    grid.append(cell);
  }));
  return grid;
}
function renderClueSections(puzzle, interactive, revealClue = () => {}, revealedClues = new Set()) {
  const columns = element('div', 'clue-columns');
  for (const [direction, clues] of [['Across', puzzle.across], ['Down', puzzle.down]]) {
    const section = element('section', 'clue-section');
    section.append(element('h2', 'clue-heading', direction));
    const list = element('ul', 'clue-list');
    clues.forEach(item => {
      const key = `${direction}-${item.num}`;
      const li = element('li', `answer-entry${revealedClues.has(key) ? ' revealed' : ''}`);
      li.append(element('span', 'clue-number', `${item.num}.`));
      const text = interactive ? element('button', 'clue-reveal clue-text', item.clue) : element('span', 'clue-text', item.clue);
      if (interactive) {
        text.type = 'button';
        text.setAttribute('aria-label', `${revealedClues.has(key) ? 'Hide' : 'Reveal'} ${direction.toLowerCase()} ${item.num}: ${item.clue}`);
        text.addEventListener('click', () => revealClue(direction, item));
      }
      li.append(text);
      if (interactive && revealedClues.has(key)) li.append(element('span', 'answer-text', item.answer || 'Answer unavailable'));
      list.append(li);
    });
    section.append(list);
    columns.append(section);
  }
  return columns;
}
function renderHome() {
  const content = element('section', 'newspaper-home');

  const issueLine = element('div', 'paper-issue-line');
  issueLine.append(
    element('span', '', 'VOL. 01  ·  NO. 01'),
    element('span', 'paper-edition-name', 'THE POCKET PUZZLE EDITION'),
    element('span', 'paper-price', 'SAMPLE ISSUE  ·  50¢')
  );

  const masthead = element('header', 'paper-masthead');
  masthead.append(element('div', 'paper-wordmark', 'CrossZine'), element('p', 'paper-masthead-note', 'Pocket-sized puzzles, ready to print and fold into zines.'));

  const lead = element('section', 'paper-lead');
  lead.setAttribute('aria-labelledby', 'paper-headline');
  const story = element('div', 'paper-story');
  story.append(element('p', 'paper-kicker', 'THE CROSSWORD, REIMAGINED'));
  story.append(element('h1', '', 'The crossword section, now foldable.'));
  story.lastElementChild.id = 'paper-headline';
  story.append(element('p', 'paper-deck', 'Turn fresh crosswords into pocket-sized zines. Print a set, fold it down, and take your next favorite pastime with you.'));
  const actions = element('div', 'paper-actions');
  actions.append(routeLink('/create', 'Generate a zine', 'button paper-cta'));
  story.append(actions);

  const credit = element('p', 'paper-credit');
  const archiveLink = routeLink('https://github.com/jeresig/nyt-crossword', 'John Resig’s NYT crossword archive', 'credit-link');
  archiveLink.target = '_blank';
  archiveLink.rel = 'noreferrer';
  credit.append(document.createTextNode('Clues adapted from '), archiveLink, document.createTextNode(' (1996–2012).'));
  story.append(credit);

  const preview = element('aside', 'paper-puzzle');
  preview.setAttribute('aria-label', 'Sample crossword preview');
  const previewHead = element('div', 'paper-puzzle-head');
  previewHead.append(element('span', '', 'PUZZLE No. 01'), element('span', '', 'SAMPLE GRID'));
  preview.append(previewHead);
  const gridFrame = element('div', 'paper-grid-frame');
  gridFrame.append(renderGrid({ grid: ['##...##', '#.....#', '.......', '...#...', '.......', '#.....#', '##...##'] }));
  preview.append(gridFrame);
  const previewFoot = element('div', 'paper-puzzle-foot');
  previewFoot.append(element('span', '', 'A crossword for your coat pocket.'), element('span', '', 'ANSWERS BY QR'));
  preview.append(previewFoot);
  lead.append(story, preview);

  const explainer = element('section', 'paper-explainer');
  explainer.id = 'how-it-works';
  explainer.setAttribute('aria-labelledby', 'explainer-heading');
  const explainerHead = element('div', 'paper-explainer-head');
  explainerHead.append(element('p', 'paper-kicker', 'THE SMALL-PAPER PLAN'));
  explainerHead.append(element('h2', '', 'From screen to pocket in three easy folds.'));
  explainerHead.lastElementChild.id = 'explainer-heading';
  const steps = element('div', 'paper-steps');
  for (const [number, title, copy] of [
    ['01', 'Pick your format', 'Choose a mini zine, pocket book, or full-page puzzle.'],
    ['02', 'Print & fold', 'Get a ready-to-print layout made for paper and pencils.'],
    ['03', 'Solve anywhere', 'Scan the QR code when you want a nudge—or the answers.']
  ]) {
    const step = element('article', 'paper-step');
    step.append(element('span', 'paper-step-number', number));
    step.append(element('h3', '', title));
    step.append(element('p', '', copy));
    steps.append(step);
  }
  explainer.append(explainerHead, steps);

  const colophon = element('footer', 'paper-colophon');
  colophon.append(element('span', '', 'MADE FOR MARGINS, POCKETS & ZINE TABLES'), element('span', '', 'CROSSZINE  ·  THE PUZZLE EDITION'));
  content.append(issueLine, masthead, lead, explainer, colophon);
  shell(content);
}
async function renderPuzzle(puzzle) {
  try {
    const revealed = new Set();
    const revealedClues = new Set();
    const content = element('section', 'puzzle-layout');
    const left = element('div');
    const heading = element('header', 'puzzle-heading');
    const title = element('div');
    title.append(element('p', 'eyebrow', 'Generated puzzle · tap a clue'));
    title.append(element('h1', '', 'Answer Key'));
    heading.append(title);
    left.append(heading);
    left.append(element('p', 'answer-note', 'Tap a clue to reveal or hide its answer.'));
    const frame = element('div', 'grid-frame');
    const gridMount = element('div');
    frame.append(gridMount);
    left.append(frame);
    function syncRevealed() {
      revealed.clear();
      for (const clueKey of revealedClues) {
        const [direction, number] = clueKey.split('-');
        clueCells(puzzle, direction, number).forEach(([r, c]) => revealed.add(`${r},${c}`));
      }
    }
    function refreshGrid() { gridMount.replaceChildren(renderGrid(puzzle, { revealed })); }
    refreshGrid();
    function revealClue(direction, clue) {
      const key = `${direction}-${clue.num}`;
      if (revealedClues.has(key)) revealedClues.delete(key);
      else revealedClues.add(key);
      syncRevealed();
      refreshGrid();
      clueMount.replaceChildren(renderClueSections(puzzle, true, revealClue, revealedClues));
    }
    const right = element('section', 'clue-panel');
    right.append(element('p', 'clue-intro', 'Tap any clue to reveal or hide its answer.'));
    const clueMount = element('div');
    clueMount.append(renderClueSections(puzzle, true, revealClue, revealedClues));
    right.append(clueMount);
    content.append(left, right);
    shell(content, 'Answer Key');
  } catch (error) { renderError(error); }
}
function fitPrintSides() {
  document.querySelectorAll('.print-side').forEach(side => {
    const sheet = side.querySelector('.sheet');
    const fit = side.querySelector('.sheet-fit');
    if (!sheet || !fit) return;
    const sheetWidth = sheet.offsetWidth || 796.8;
    const sheetHeight = sheet.offsetHeight || 1036.8;
    const scale = Math.min(1, fit.clientWidth / sheetWidth);
    sheet.style.transform = scale >= 1 ? '' : `scale(${scale})`;
    fit.style.height = `${sheetHeight * scale}px`;
  });
}
window.addEventListener('resize', fitPrintSides, { passive: true });
function fitPrintClues() {
  document.querySelectorAll('.page .clue-section').forEach(section => {
    const list = section.querySelector('.clue-list');
    for (let size = 14; size >= 5; size -= .25) {
      section.style.setProperty('--clue-size', `${size}pt`);
      if (list.scrollHeight <= list.clientHeight + 1 && list.scrollWidth <= list.clientWidth + 1) break;
    }
  });
}
window.addEventListener('beforeprint', fitPrintClues);
function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src; s.async = true;
    let settled = false;
    const timer = setTimeout(() => { if (!settled) { settled = true; reject(new Error('Timed out loading the PDF library — check your connection and try again.')); } }, 20000);
    s.onload = () => { if (!settled) { settled = true; clearTimeout(timer); resolve(); } };
    s.onerror = () => { if (!settled) { settled = true; clearTimeout(timer); reject(new Error('Could not load the PDF library (needs internet for the CDN).')); } };
    document.head.append(s);
  });
}
const nativeWindowPrint = window.print ? window.print.bind(window) : null;
let zinePdfInFlight = false;
function hasZineSheets() { return !!document.querySelector('.print-side .sheet'); }
function setZineStatus(message) { const s = document.querySelector('.status'); if (s) s.textContent = message; }
function setPrintBusy(busy) {
  const b = document.getElementById('print-zine-btn');
  if (!b) return;
  b.disabled = busy;
  b.textContent = busy ? 'Preparing PDF…' : 'Print zine (PDF)';
}
async function buildZinePdfBlob() {
  fitPrintClues();
  const sides = [...document.querySelectorAll('.print-side .sheet')];
  if (!sides.length) throw new Error('Generate a zine first.');
  // Wait for QR images so canvas capture does not taint / miss them.
  await Promise.all([...document.querySelectorAll('.print-side img')].map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = img.onerror = r; })));
  await Promise.all([
    loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'),
    loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js')
  ]);
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'in', format: 'letter', orientation: 'portrait', compress: true });
  for (let i = 0; i < sides.length; i++) {
    const sheet = sides[i];
    // Clone at true print size (8.5in x 11in @96dpi) without on-screen scale transform.
    const clone = sheet.cloneNode(true);
    clone.style.transform = 'none';
    clone.style.width = '816px';
    clone.style.height = '1056px';
    clone.style.flex = 'none';
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;left:-10000px;top:0;width:816px;height:1056px;overflow:hidden;background:#fff;';
    wrap.append(clone);
    document.body.append(wrap);
    // Let layout settle. Deliberately NOT requestAnimationFrame: it never
    // fires while the tab is hidden, which hung generation forever.
    void clone.offsetHeight;
    await new Promise(r => setTimeout(r, 50));
    let canvas;
    try {
      canvas = await window.html2canvas(clone, { scale: 2, backgroundColor: '#ffffff', useCORS: true, allowTaint: true, logging: false, width: 816, height: 1056 });
    } finally { wrap.remove(); }
    const img = canvas.toDataURL('image/jpeg', 0.92);
    if (i > 0) doc.addPage('letter', 'portrait');
    doc.addImage(img, 'JPEG', 0, 0, 8.5, 11);
  }
  return doc.output('blob');
}
// Deliver AFTER generation, while this page is still visible. Do not pre-open
// a blank tab before building: it steals focus, stalls rendering in this tab
// (the hang), and navigating an about:blank popup to a blob URL trips
// Firefox's "may not load or link to file:///" security error.
function deliverPdfBlob(blob) {
  const url = URL.createObjectURL(blob);
  let opened = false;
  try { opened = !!window.open(url, '_blank'); } catch { opened = false; }
  if (!opened) {
    const a = document.createElement('a');
    a.href = url; a.download = 'crosszine.pdf';
    document.body.append(a); a.click(); a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(url), 120000);
  return opened ? 'opened' : 'downloaded';
}
async function printZineAsPdf() {
  if (zinePdfInFlight) return;
  if (!hasZineSheets()) { nativeWindowPrint?.(); return; }
  zinePdfInFlight = true;
  setPrintBusy(true);
  try {
    const blob = await buildZinePdfBlob();
    const pageCount = document.querySelectorAll('.print-side .sheet').length;
    const how = deliverPdfBlob(blob);
    setZineStatus(`PDF ${how} (${pageCount} page${pageCount === 1 ? '' : 's'}). Print the PDF at 100% / Actual size, US Letter, duplex flip on long edge. QR codes open each puzzle’s answer key.`);
  } catch (e) {
    setZineStatus(`Could not create print PDF: ${e.message}`);
  } finally {
    zinePdfInFlight = false;
    setPrintBusy(false);
  }
}
// Every in-app print path goes through the same fixed-page PDF:
// the Print button, window.print(), and Ctrl/Cmd+P on the zine page.
// (A browser menu's Print item cannot be intercepted by any page; the
// @media print CSS remains only as a same-size fallback for that case.)
try { window.print = () => { void printZineAsPdf(); }; } catch { /* read-only in some browsers; button + shortcut below still cover it */ }
document.addEventListener('keydown', event => {
  if (!event.repeat && (event.ctrlKey || event.metaKey) && event.key?.toLowerCase() === 'p' && hasZineSheets()) {
    event.preventDefault();
    void printZineAsPdf();
  }
});
function renderPanel(panel, puzzle) {
  const isFullPuzzle = panel.dataset.part === 'full';
  const page = element('div', `page${isFullPuzzle ? ' full-puzzle-page' : ''}`);
  if (isFullPuzzle) {
    const heading = element('header', 'page-head');
    heading.append(element('h2', '', `Crossword ${puzzle.label || puzzle.puzzle}`), element('span', '', 'Clues left · grid right'));
    page.append(heading);
    const content = element('div', 'full-puzzle-content');
    const clues = element('div', 'full-puzzle-clues');
    clues.append(renderClueSections(puzzle, false));
    const grid = element('div', 'full-puzzle-grid');
    const gridWrap = element('div', 'grid-wrap');
    gridWrap.append(renderGrid(puzzle));
    grid.append(gridWrap, makeQr(puzzle, true));
    content.append(clues, grid);
    page.append(content);
  } else if (panel.dataset.part === 'grid') {
    const heading = element('header', 'page-head');
    heading.append(element('h2', '', `Crossword ${puzzle.label || puzzle.puzzle}`), element('span', '', 'Grid'));
    page.append(heading);
    const gridWrap = element('div', 'grid-wrap');
    gridWrap.append(renderGrid(puzzle));
    page.append(gridWrap, makeQr(puzzle, true));
  } else {
    page.append(renderClueSections(puzzle, false));
  }
  panel.append(page);
}
const FORM_FACTORS = {
  mini: { label: 'Mini Zine', size: 9, count: 8, layout: 'pocket', short: 'Mini Zine' },
  pocket: { label: 'Book', size: 12, count: 4, layout: 'twoPerSide', short: 'Book' },
  full: { label: 'Full Page', size: 15, count: 1, layout: 'single', short: 'Full Page' }
};
async function renderCreate() {
  const content = element('section');
  const head = element('div', 'zine-head zine-controls');
  const heading = element('div');
  heading.append(element('p', 'eyebrow', 'Fresh puzzles · print · fold · solve on paper'));
  heading.append(element('h1', '', 'Generate a CrossZine'));
  // Single print path everywhere: this button, Ctrl/Cmd+P, and window.print()
  // all build the same fixed-page PDF (Full = 1 page, Mini/Book = 2 pages)
  // and open/download it, so iOS Safari and desktop produce identical output.
  const printButton = element('button', 'button', 'Print zine (PDF)');
  printButton.id = 'print-zine-btn';
  printButton.type = 'button';
  printButton.hidden = true;
  printButton.addEventListener('click', () => { void printZineAsPdf(); });
  head.append(heading, printButton);
  content.append(head);
  const controls = element('form', 'picker zine-controls');
  const ffLabel = element('label', '', 'Form factor');
  const ffSelect = element('select');
  ffSelect.setAttribute('aria-label', 'Form factor');
  for (const [key, ff] of Object.entries(FORM_FACTORS)) ffSelect.append(new Option(ff.label, key));
  ffSelect.value = 'mini';
  ffLabel.append(ffSelect);
  const composeButton = element('button', 'button small', 'Generate puzzles');
  composeButton.type = 'submit';
  controls.append(ffLabel, composeButton);
  content.append(controls);
  const status = element('p', 'status zine-controls');
  status.setAttribute('role', 'status');
  const sides = element('div');
  content.append(status, sides);
  shell(content, 'Generate');

  function renderSidesFromLayout(layout, puzzles) {
    for (const sideLayout of layout.sides) {
      const side = element('section', 'print-side');
      const sheet = element('div', `sheet${layout.layoutType === 'full-puzzle-pages' ? ' two-puzzles-per-side' : ''}`);
      sideLayout.panels.forEach(row => row.forEach((cell, columnIndex) => {
        const puzzle = puzzles[cell.slot - 1];
        const panelClasses = ['panel', layout.layoutType === 'full-puzzle-pages' ? 'full-puzzle-panel' : '', cell.rotation || layout.rotationByColumn?.[columnIndex] || ''].filter(Boolean).join(' ');
        const panel = element('section', panelClasses);
        panel.dataset.puzzle = puzzle.puzzle;
        panel.dataset.part = cell.part;
        panel.setAttribute('aria-label', `Crossword ${puzzle.label || puzzle.puzzle} ${cell.part}`);
        renderPanel(panel, puzzle);
        sheet.append(panel);
      }));
      const fit = element('div', 'sheet-fit');
      fit.append(sheet);
      side.append(fit);
      sides.append(side);
    }
  }
  function renderSingleFull(puzzle) {
    const side = element('section', 'print-side');
    const sheet = element('div', 'sheet two-puzzles-per-side');
    sheet.style.gridTemplate = 'minmax(0,1fr)/minmax(0,1fr)';
    const panel = element('section', 'panel full-puzzle-panel');
    panel.dataset.puzzle = puzzle.puzzle;
    panel.dataset.part = 'full';
    panel.setAttribute('aria-label', `Crossword ${puzzle.label} full page`);
    renderPanel(panel, puzzle);
    sheet.append(panel);
    const fit = element('div', 'sheet-fit');
    fit.append(sheet);
    side.append(fit);
    sides.append(side);
  }
  async function compose() {
    const ff = FORM_FACTORS[ffSelect.value];
    if (!ff) return;
    composeButton.disabled = true;
    ffSelect.disabled = true;
    printButton.hidden = true;
    status.textContent = `Generating ${ff.count} fresh ${ff.size}×${ff.size} puzzle${ff.count > 1 ? 's' : ''}…`;
    sides.replaceChildren();
    try {
      const seed = Math.floor(Math.random() * 1e9);
      const payload = await generatePuzzles({ size: ff.size, count: ff.count, seed });
      const puzzles = payload.puzzles ?? [payload];
      puzzles.forEach((p, i) => { p.label = ff.count === 1 ? ff.short : `${ff.short} ${i + 1}`; });
      if (ff.layout === 'single') renderSingleFull(puzzles[0]);
      else {
        const layout = await fetch(layoutUrls[ff.layout]).then(r => { if (!r.ok) throw new Error('Could not load zine layout.'); return r.json(); });
        renderSidesFromLayout(layout, puzzles);
      }
      fitPrintSides();
      fitPrintClues();
      status.textContent = `Ready: ${puzzles.length} fresh ${ff.size}×${ff.size}. “Print zine (PDF)” (or Ctrl/Cmd+P) creates a fixed ${ff.layout === 'single' ? '1' : '2'}-page PDF on every device — print that PDF at 100%, US Letter, duplex flip on long edge. QR codes open each puzzle’s answer key.`;
      printButton.hidden = false;
    } catch (error) {
      status.textContent = error.message;
    } finally {
      composeButton.disabled = false;
      ffSelect.disabled = false;
    }
  }
  controls.addEventListener('submit', event => { event.preventDefault(); compose(); });
  ffSelect.addEventListener('change', () => {
    printButton.hidden = true;
    sides.replaceChildren();
    status.textContent = '';
  });
}
function renderError(error) {
  const content = element('section');
  content.append(element('p', 'eyebrow', 'Something went wrong'));
  content.append(element('h1', '', 'Puzzle unavailable'));
  content.append(element('p', 'error', error.message));
  content.append(routeLink('/create', 'Generate a zine', 'button'));
  shell(content, 'Puzzle unavailable');
}
async function loadClueBank() {
  clueBankPromise ??= fetch(assetUrl('clues.json')).then(response => {
    if (!response.ok) throw new Error('Could not load the crossword clue bank.');
    return response.json();
  });
  return clueBankPromise;
}
async function generatePuzzles({ size, count, seed }) {
  const [generator, bank] = await Promise.all([import(assetUrl('generate.mjs')), loadClueBank()]);
  const puzzles = [];
  for (let i = 0; i < count; i++) {
    const result = generator.generateSlotFill(bank, {
      size, seed: seed + i * 7919, deadlineMs: 1200,
      maxSteps: 50000, fillAttempts: 8, patternAttempts: 4, maxWords: 500
    });
    const base = {
      size,
      grid: result.grid.map(row => row.join('')),
      across: result.across.map(word => ({ num: word.num, clue: word.clue ?? '', answer: word.word })),
      down: result.down.map(word => ({ num: word.num, clue: word.clue ?? '', answer: word.word }))
    };
    const canonical = JSON.stringify({
      size, grid: base.grid,
      across: base.across.map(word => [word.num, word.clue, word.answer]),
      down: base.down.map(word => [word.num, word.clue, word.answer])
    });
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical)));
    const puzzleId = [...digest.slice(0, 8)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    const clueRef = word => {
      const clues = bank.words[word.word]?.clues;
      const index = clues && word.clue ? clues.indexOf(word.clue) : -1;
      return index >= 0 ? index : (word.clue ?? '');
    };
    const token = [2, puzzleId, size, base.grid, result.across.map(clueRef), result.down.map(clueRef)];
    const bytes = new TextEncoder().encode(JSON.stringify(token));
    const compressed = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    let binary = '';
    for (const byte of compressed) binary += String.fromCharCode(byte);
    base.puzzle = puzzleId;
    puzzles.push({
      generated: true, ...base,
      stats: { method: result.method, elapsedMs: result.elapsedMs, density: result.density },
      shareToken: btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    });
  }
  return count === 1 ? puzzles[0] : { puzzles };
}
async function decodePuzzleToken(token) {
  const base64 = token.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - base64.length % 4) % 4);
  const bytes = Uint8Array.from(atob(padded), char => char.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const [version, id, size, grid, acrossRefs, downRefs] = await new Response(stream).json();
  if (version !== 2 || !Number.isInteger(size) || !Array.isArray(grid) || grid.length !== size ||
      grid.some(row => typeof row !== 'string' || row.length !== size) ||
      !Array.isArray(acrossRefs) || !Array.isArray(downRefs)) {
    throw new Error('This QR code does not contain a valid puzzle.');
  }
  const numbers = Array.from({ length: size }, () => new Array(size).fill(0));
  let number = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === '#') continue;
      const across = (c === 0 || grid[r][c - 1] === '#') && c + 1 < size && grid[r][c + 1] !== '#';
      const down = (r === 0 || grid[r - 1][c] === '#') && r + 1 < size && grid[r + 1][c] !== '#';
      if (across || down) numbers[r][c] = ++number;
    }
  }
  function entries(direction) {
    const result = [];
    const vertical = direction === 'Down';
    for (let major = 0; major < size; major++) {
      let minor = 0;
      while (minor < size) {
        const at = index => vertical ? grid[index][major] : grid[major][index];
        if (at(minor) === '#') { minor++; continue; }
        const start = minor;
        while (minor < size && at(minor) !== '#') minor++;
        if (minor - start < 3) continue;
        const r = vertical ? start : major;
        const c = vertical ? major : start;
        result.push({ num: numbers[r][c], answer: vertical ? grid.slice(start, minor).map(row => row[major]).join('') : grid[major].slice(start, minor) });
      }
    }
    return result.sort((a, b) => a.num - b.num);
  }
  const across = entries('Across');
  const down = entries('Down');
  const pairs = [[across, acrossRefs], [down, downRefs]];
  for (const [words, refs] of pairs) {
    if (words.length !== refs.length || refs.some(ref => typeof ref !== 'string' && !(Number.isInteger(ref) && ref >= 0))) {
      throw new Error('This QR code has incomplete puzzle clues.');
    }
  }
  const wanted = new Map();
  for (const [words, refs] of pairs) {
    words.forEach((word, i) => { if (typeof refs[i] === 'number') wanted.set(`${word.answer}:${refs[i]}`, null); });
  }
  if (wanted.size) {
    const bank = await loadClueBank();
    for (const key of wanted.keys()) {
      const [word, index] = key.split(':');
      wanted.set(key, bank.words[word]?.clues?.[Number(index)] ?? null);
    }
    if ([...wanted.values()].some(clue => clue === null)) throw new Error('Could not load clue list for this answer key.');
  }
  const withClues = (words, refs) => words.map((word, i) => ({
    ...word,
    clue: typeof refs[i] === 'string' ? refs[i] : (wanted.get(`${word.answer}:${refs[i]}`) ?? '')
  }));
  return { puzzle: id, size, grid, across: withClues(across, acrossRefs), down: withClues(down, downRefs) };
}
function start() {
  const token = new URLSearchParams(location.search).get('p');
  if (token) {
    decodePuzzleToken(token).then(renderPuzzle).catch(renderError);
    return;
  }
  const path = location.pathname.replace(/\/$/, '');
  const basePath = baseUrl.pathname.replace(/\/$/, '');
  const relativePath = path.slice(basePath.length).replace(/^\//, '');
  const parts = relativePath.split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'create' || parts[0] === 'zine' || parts[0] === 'generate') {
    renderCreate();
    return;
  }
  renderHome();
}
start();
