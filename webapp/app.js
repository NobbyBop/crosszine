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
  actions.append(routeLink('/generate', 'Generate a zine', 'button paper-cta'));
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
let titleBeforePrint = '';
window.addEventListener('beforeprint', () => {
  fitPrintClues();
  titleBeforePrint = document.title;
  document.title = 'Crosszine - Print';
});
window.addEventListener('afterprint', () => {
  if (titleBeforePrint) document.title = titleBeforePrint;
  titleBeforePrint = '';
});
function svgEscape(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
}
function svgText(x, y, value, size = 9, weight = 400, anchor = 'start') {
  return `<text x="${x}" y="${y}" font-family="Arial,Helvetica,sans-serif" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${svgEscape(value)}</text>`;
}
function wrapSvgText(text, maxWidth, fontSize) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const maxChars = Math.max(1, Math.floor(maxWidth / (fontSize * .52)));
    const pieces = word.length > maxChars ? word.match(new RegExp(`.{1,${maxChars}}`, 'g')) : [word];
    pieces.forEach((piece, pieceIndex) => {
      const candidate = line ? `${line} ${piece}` : piece;
      if (line && candidate.length * fontSize * .52 > maxWidth) { lines.push(line); line = piece; }
      else line = candidate;
      if (pieceIndex < pieces.length - 1) { lines.push(line); line = ''; }
    });
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}
function svgGrid(panel, x, y, width, puzzle) {
  const rows = [...panel.querySelectorAll('.crossword-grid .cell')];
  const size = Math.sqrt(rows.length);
  if (!size) return '';
  const cell = width / size;
  const numbers = cellNumbers(puzzle.grid);
  let out = `<g transform="translate(${x} ${y})">`;
  puzzle.grid.forEach((row, r) => [...row].forEach((value, c) => {
    const cx = c * cell, cy = r * cell;
    out += `<rect x="${cx}" y="${cy}" width="${cell}" height="${cell}" fill="${value === '#' ? '#000' : '#fff'}" stroke="#000" stroke-width=".55"/>`;
    if (value !== '#' && numbers.has(`${r},${c}`)) out += svgText(cx + 1.3, cy + 5.2, numbers.get(`${r},${c}`), Math.max(3.2, cell * .17));
  }));
  return out + '</g>';
}
function svgQr(panel, x, y, size) {
  const img = panel.querySelector('.qr-row img');
  if (!img) return '';
  const href = img.currentSrc || img.src;
  return `<image x="${x}" y="${y}" width="${size}" height="${size}" href="${svgEscape(href)}" preserveAspectRatio="none"/>${svgText(x + size + 4, y + size * .55, 'Answer key', 8, 700)}`;
}
function svgClueColumns(panel, x, y, width, height) {
  const columns = [...panel.querySelectorAll('.clue-section')];
  const gap = 5, colWidth = (width - gap * (columns.length - 1)) / columns.length;
  let out = '';
  columns.forEach((section, index) => {
    const cx = x + index * (colWidth + gap);
    out += svgText(cx, y + 9, section.querySelector('.clue-heading')?.textContent || '', 8, 700);
    let cy = y + 15;
    const items = [...section.querySelectorAll('.answer-entry')];
    const available = Math.max(1, height - 16);
    let font = 14;
    const textItems = items.map(item => ({
      num: item.querySelector('.clue-number')?.textContent || '',
      clue: item.querySelector('.clue-text')?.textContent || ''
    }));
    const contentHeight = size => textItems.reduce((sum, item) => sum + wrapSvgText(item.clue, colWidth - 13, size).length * size * 1.12 + 1, 0);
    while (font > 4.5 && contentHeight(font) > available) font = Math.max(4.5, font - .25);
    const lineHeight = font * 1.12;
    textItems.forEach(item => {
      const lines = wrapSvgText(item.clue, colWidth - 13, font);
      out += svgText(cx, cy + font, item.num, font, 700);
      lines.forEach((line, lineIndex) => { out += svgText(cx + 13, cy + font + lineIndex * lineHeight, line, font); });
      cy += Math.max(lineHeight, lines.length * lineHeight) + 1;
    });
  });
  return out;
}
function svgPuzzlePanel(panel, x, y, width, height, mode = 'full') {
  const label = panel.dataset.label || '';
  const number = label.match(/(\d+)$/)?.[1] || '1';
  const title = `Crossword #${number}`;
  const grid = panel.__puzzle;
  let out = `<g transform="translate(${x} ${y})"><rect width="${width}" height="${height}" fill="#fff"/>`;
  if (mode === 'mini-grid') {
    const qrSize = Math.min(72, height * .24);
    const qrGroupWidth = qrSize + 4 + 38;
    const gridWidth = Math.min(width - 18, height - qrSize - 20);
    out += svgGrid(panel, (width - gridWidth) / 2, 8, gridWidth, grid);
    out += svgQr(panel, (width - qrGroupWidth) / 2, height - qrSize - 3, qrSize);
    out += '</g>'; return out;
  }
  if (mode === 'mini-clues') {
    out += svgText(8, 13, title, 9, 700);
    out += svgClueColumns(panel, 8, 18, width - 16, height - 24);
    out += '</g>'; return out;
  }
  const top = 8, innerHeight = height - top - 16;
  const gridX = 10, gridAreaWidth = width * .39;
  const clueX = gridX + gridAreaWidth + 12, clueWidth = width - clueX - 10;
  out += svgText(clueX, top + 10, title, 11, 700);
  out += `<line x1="${clueX}" y1="${top + 14}" x2="${width - 10}" y2="${top + 14}" stroke="#000" stroke-width=".5"/>`;
  out += svgClueColumns(panel, clueX, top + 18, clueWidth, innerHeight - 18);
  const qrSize = Math.min(72, gridAreaWidth * .38, innerHeight * .22);
  const desired = Math.min(gridAreaWidth, innerHeight - qrSize - 12, mode === 'full-page' ? 255 : 190);
  const gridWidth = Math.min(desired, Math.max(40, gridAreaWidth - 2));
  const gx = gridX + (gridAreaWidth - gridWidth) / 2;
  const gy = top + Math.max(2, (innerHeight - gridWidth - qrSize - 7) / 2);
  out += svgGrid(panel, gx, gy, gridWidth, grid);
  const qrGroupWidth = qrSize + 4 + 38;
  out += svgQr(panel, gridX + (gridAreaWidth - qrGroupWidth) / 2, gy + gridWidth + 5, qrSize);
  out += '</g>'; return out;
}
function buildZineSvg() {
  fitPrintClues();
  const sheetNodes = [...document.querySelectorAll('.print-side .sheet')];
  if (!sheetNodes.length) throw new Error('Generate a zine first.');
  const pageW = 612, pageH = 792, margin = 7.2;
  const pages = sheetNodes.map(sheet => {
    const panels = [...sheet.querySelectorAll(':scope > .panel')];
    const fullBook = sheet.classList.contains('two-puzzles-per-side') && panels.length === 2 && panels.every(p => p.dataset.part === 'full') && panels.some(p => p.classList.contains('rotate-180'));
    const singleFull = panels.length === 1 && panels[0].dataset.part === 'full' && !panels[0].classList.contains('rotate-180');
    let out = `<svg xmlns="http://www.w3.org/2000/svg" width="8.5in" height="11in" viewBox="0 0 ${pageW} ${pageH}" role="img" aria-label="CrossZine printable sheet"><rect width="612" height="792" fill="#fff"/>`;
    if (singleFull) {
      const panel = panels[0]; panel.__puzzle = readPanelPuzzle(panel);
      out += svgPuzzlePanel(panel, margin, margin, pageW - margin * 2, pageH - margin * 2, 'full-page');
    } else if (fullBook) {
      const w = pageW - margin * 2, h = (pageH - margin * 2) / 2;
      panels.forEach((panel, i) => {
        panel.__puzzle = readPanelPuzzle(panel);
        const transform = panel.classList.contains('rotate-180') ? `translate(${margin + w} ${margin + i * h + h}) rotate(180)` : `translate(${margin} ${margin + i * h})`;
        out += `<g transform="${transform}">${svgPuzzlePanel(panel, 0, 0, w, h, 'full')}</g>`;
      });
    } else {
      const rows = 4, cols = 2, w = (pageW - margin * 2) / cols, h = (pageH - margin * 2) / rows;
      panels.forEach(panel => {
        panel.__puzzle = readPanelPuzzle(panel);
        const index = [...sheet.querySelectorAll(':scope > .panel')].indexOf(panel);
        const row = Math.floor(index / cols), col = index % cols;
        const x = margin + col * w, y = margin + row * h;
        if (panel.dataset.part === 'full') {
          const transform = panel.classList.contains('rotate-180') ? `translate(${x + w} ${y + h}) rotate(180)` : `translate(${x} ${y})`;
          out += `<g transform="${transform}">${svgPuzzlePanel(panel, 0, 0, w, h, 'full')}</g>`;
        } else {
          // Trade each puzzle's grid and clue locations while keeping its panel rotation.
          const pairedPanel = panels.find(other => other !== panel && other.dataset.label === panel.dataset.label);
          const sourcePanel = pairedPanel || panel;
          sourcePanel.__puzzle = readPanelPuzzle(sourcePanel);
          const sourceMode = sourcePanel.dataset.part === 'grid' ? 'mini-grid' : 'mini-clues';
          const rot = panel.classList.contains('counterclockwise') ? `translate(${x} ${y + h}) rotate(-90)` : `translate(${x + w} ${y}) rotate(90)`;
          out += `<g transform="${rot}">${svgPuzzlePanel(sourcePanel, 0, 0, h, w, sourceMode)}</g>`;
        }
      });
    }
    return out + '</svg>';
  });
  return pages.join('\n');
}
function readPanelPuzzle(panel) {
  const grid = [...panel.querySelectorAll('.crossword-grid .cell')];
  const size = Math.round(Math.sqrt(grid.length));
  const rows = Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => grid[r * size + c].classList.contains('black') ? '#' : '.').join(''));
  const clues = [...panel.querySelectorAll('.clue-section')].map(section => ({
    direction: section.querySelector('.clue-heading')?.textContent || '',
    entries: [...section.querySelectorAll('.answer-entry')].map(item => ({ num: item.querySelector('.clue-number')?.textContent || '', clue: item.querySelector('.clue-text')?.textContent || '' }))
  }));
  // Preserve actual puzzle letters/grid and clue data from the rendered panel's source model.
  const puzzle = panel.__sourcePuzzle;
  if (puzzle) return puzzle;
  return { grid: rows, across: clues[0]?.entries || [], down: clues[1]?.entries || [] };
}
const nativeWindowPrint = window.print ? window.print.bind(window) : null;
let zineSvgMarkup = '';
function hasZineSheets() { return !!document.querySelector('.print-side .sheet'); }
function printZine() {
  if (!zineSvgMarkup) return;
  nativeWindowPrint?.();
}
document.addEventListener('keydown', event => {
  if (!event.repeat && (event.ctrlKey || event.metaKey) && event.key?.toLowerCase() === 'p' && hasZineSheets()) {
    // Let the browser's native print command print the identical inline SVG shown below.
    if (zineSvgMarkup) { event.preventDefault(); nativeWindowPrint?.(); }
  }
});
function renderPanel(panel, puzzle) {
  panel.__sourcePuzzle = puzzle;
  panel.dataset.label = puzzle.label || puzzle.puzzle;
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
  head.append(heading);
  content.append(head);
  // The button opens the vector document; Ctrl/Cmd+P and browser Print use
  // the identical inline SVG pages and the same fixed Letter page geometry.
  const printButton = element('button', 'button', 'Print Zine');
  printButton.id = 'print-zine-btn';
  printButton.type = 'button';
  printButton.hidden = true;
  printButton.addEventListener('click', printZine);
  const controls = element('form', 'picker zine-controls');
  const ffLabel = element('label', '', 'Form factor');
  const ffSelect = element('select');
  ffSelect.setAttribute('aria-label', 'Form factor');
  for (const [key, ff] of Object.entries(FORM_FACTORS)) ffSelect.append(new Option(ff.label, key));
  ffSelect.value = 'mini';
  ffLabel.append(ffSelect);
  const composeButton = element('button', 'button small', 'Generate puzzles');
  composeButton.type = 'submit';
  controls.append(ffLabel, composeButton, printButton);
  content.append(controls);
  const status = element('p', 'status zine-controls');
  status.setAttribute('role', 'status');
  status.hidden = true;
  const sides = element('div');
  const printOutput = element('div', 'print-output');
  content.append(status, sides, printOutput);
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
    status.hidden = false;
    status.textContent = `Generating ${ff.count} fresh ${ff.size}×${ff.size} puzzle${ff.count > 1 ? 's' : ''}…`;
    zineSvgMarkup = '';
    printOutput.replaceChildren();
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
      sides.hidden = false;
      fitPrintSides();
      fitPrintClues();
      zineSvgMarkup = buildZineSvg();
      printOutput.innerHTML = zineSvgMarkup;
      sides.hidden = true;
      status.textContent = '';
      status.hidden = true;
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
    printOutput.replaceChildren();
    zineSvgMarkup = '';
    sides.hidden = true;
    status.textContent = '';
    status.hidden = true;
  });
}
function renderError(error) {
  const content = element('section');
  content.append(element('p', 'eyebrow', 'Something went wrong'));
  content.append(element('h1', '', 'Puzzle unavailable'));
  content.append(element('p', 'error', error.message));
  content.append(routeLink('/generate', 'Generate a zine', 'button'));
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
  if (parts[0] === 'create') {
    location.replace(routeUrl('/generate'));
    return;
  }
  if (parts[0] === 'zine' || parts[0] === 'generate') {
    renderCreate();
    return;
  }
  renderHome();
}
start();
