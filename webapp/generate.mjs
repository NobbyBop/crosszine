/**
 * Crossword generator — Baeldung "Repeated Word Placement" algorithm,
 * adapted to a fixed N×N grid, scored for density + squareness.
 *
 * Strategy:
 *   1. Place words from the wordbank into an N×N grid (repeated word placement).
 *   2. Extract words from the finished grid (runs of 2+ letters across/down).
 *   3. Number them standardly (reading order) and look up clues in the wordbank.
 * This guarantees the clues always match the printed grid, even if placed words
 * merge into longer grid words.
 */

export function generateCrossword(wordbank, opts = {}) {
  const size = opts.size ?? 11;
  const maxWords = opts.maxWords ?? 200;
  const iterations = opts.iterations ?? 0;
  const seed = opts.seed ?? null;
  const minWordLen = opts.minWordLen ?? 3;
  const t0 = Date.now();
  let best;
  if (iterations > 0) {
    best = bestOf(wordbank, { size, maxWords, iterations, seed, minWordLen });
  } else {
    best = placeOnce(wordbank, { size, maxWords, seed, minWordLen });
  }
  best.method = best.method ?? 'placement';
  best.elapsedMs = Date.now() - t0;
  return best;
}

function bestOf(wordbank, { size, maxWords, iterations, seed, minWordLen }) {
  let best = null;
  for (let i = 0; i < iterations; i++) {
    const r = placeOnce(wordbank, { size, maxWords, seed: seed != null ? seed + i : null, minWordLen });
    if (!best || r.score > best.score) best = r;
  }
  return best;
}

function placeOnce(wordbank, { size, maxWords, seed, minWordLen }) {
  const rng = makeRng(seed);
  const grid = Array.from({ length: size }, () => new Array(size).fill(null));

  // Candidate words: shuffle wordbank keys, cap at maxWords.
  // Prefer words that fit within the grid.
  const candidates = shuffle(Object.keys(wordbank.words), rng)
    .filter(w => w.length >= minWordLen && w.length <= size)
    .slice(0, maxWords);
  if (candidates.length === 0) return makeResult(size, grid, wordbank, minWordLen, rng);

  // Place first word across the middle row.
  const first = candidates[0];
  const midRow = Math.floor(size / 2);
  const midCol = Math.max(0, Math.floor((size - first.length) / 2));
  if (!tryApply(grid, first, 'across', midRow, midCol)) {
    tryApply(grid, first, 'down', midRow, midCol);
  }

  // Place remaining words at their best legal spot.
  for (let i = 1; i < candidates.length; i++) {
    const word = candidates[i];
    const best = findBestPlacement(grid, word, size);
    if (best) apply(grid, word, best.dir, best.row, best.col, best.positions);
  }

  return makeResult(size, grid, wordbank, minWordLen, rng);
}

function tryApply(grid, word, dir, row, col) {
  const positions = tryPlace(grid, word, dir, row, col);
  if (!positions) return false;
  apply(grid, word, dir, row, col, positions);
  return true;
}

function tryPlace(grid, word, dir, row, col) {
  const positions = [];
  const size = grid.length;
  const cellAt = (r, c) => (r < 0 || r >= size || c < 0 || c >= size) ? null : grid[r][c];
  const dr = dir === 'down' ? 1 : 0;
  const dc = dir === 'across' ? 1 : 0;

  for (let i = 0; i < word.length; i++) {
    const r = row + dr * i;
    const c = col + dc * i;
    if (r < 0 || r >= size || c < 0 || c >= size) return null;
    const existing = grid[r][c];
    if (existing !== null && existing !== word[i]) return null;

    // Perpendicular adjacency: where this word places a NEW letter, the cells
    // beside it (perpendicular) must be empty — otherwise it would merge with
    // or sit tight against an unrelated word, creating nonsense runs like
    // "MOLTENGAGE". Crossing cells (already filled) are exempt: their
    // perpendicular neighbours belong to the crossed word.
    if (existing === null) {
      const pr = dc; // perpendicular row-step (1 for across words: up/down neighbours)
      const pc = dr; // perpendicular col-step (1 for down words: left/right neighbours)
      if (cellAt(r - pr, c - pc) !== null) return null;
      if (cellAt(r + pr, c + pc) !== null) return null;
    }
    positions.push({ r, c, idx: i, letter: word[i] });
  }

  // End caps: the cells just before/after the word (along its direction)
  // must be empty, or the word merges into a longer run.
  if (cellAt(row - dr, col - dc) !== null) return null;
  if (cellAt(row + dr * word.length, col + dc * word.length) !== null) return null;

  return positions;
}

function apply(grid, word, dir, row, col, positions) {
  for (const p of positions) grid[p.r][p.c] = p.letter;
}

/**
 * Enumerate every legal placement for `word`; return the one with the highest
 * board score (density + squareness + intersection bonus), or null.
 */
function findBestPlacement(grid, word, size) {
  let best = null;
  let bestScore = -Infinity;
  const hasAny = grid.some(row => row.some(c => c !== null));

  for (const dir of ['across', 'down']) {
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const positions = tryPlace(grid, word, dir, row, col);
        if (!positions) continue;

        const intersections = positions.filter(p => grid[p.r][p.c] !== null).length;
        if (hasAny && intersections === 0) continue; // keep puzzle connected

        // Temporarily apply, score the board, restore.
        const prev = positions.map(p => grid[p.r][p.c]);
        for (const p of positions) grid[p.r][p.c] = p.letter;
        const boardScore = scoreBoard(grid, size);
        for (let i = 0; i < positions.length; i++) grid[positions[i].r][positions[i].c] = prev[i];

        // Bonus for intersections (creates checked letters / density) minus edge bias.
        const edgePenalty = (row === 0 || col === 0 || row + word.length >= size || col + word.length >= size) ? 2 : 0;
        const total = boardScore + intersections * 5 - edgePenalty;
        if (total > bestScore) {
          bestScore = total;
          best = { dir, row, col, positions };
        }
      }
    }
  }
  return best;
}

/** Baeldung score: squareness*10 + (filled/empty)*20. Grid is N×N so dimRatio=1. */
function scoreBoard(grid, size) {
  let filled = 0;
  let empty = 0;
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++)
      if (grid[r][c] === null) empty++; else filled++;
  const filledRatio = empty > 0 ? filled / empty : filled * 10;
  return 10 + filledRatio * 20;
}

/**
 * Extract words from the finished grid and number them.
 * A word is a maximal run of >=2 letters horizontally (across) or vertically (down).
 * Numbering follows standard crossword rules (reading order).
 */
function extractWords(grid, size, minWordLen) {
  const across = [];
  const down = [];
  const numbers = Array.from({ length: size }, () => new Array(size).fill(0));
  let num = 1;

  // Determine which cells start a word, in reading order.
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === null) continue;
      const startsAcross = (c === 0 || grid[r][c - 1] === null) && c + 1 < size && grid[r][c + 1] !== null;
      const startsDown = (r === 0 || grid[r - 1][c] === null) && r + 1 < size && grid[r + 1][c] !== null;
      if (startsAcross || startsDown) numbers[r][c] = num++;
    }
  }

  // Collect across words.
  for (let r = 0; r < size; r++) {
    let c = 0;
    while (c < size) {
      if (grid[r][c] === null) { c++; continue; }
      const start = c;
      while (c < size && grid[r][c] !== null) c++;
      const len = c - start;
      if (len >= minWordLen) {
        const word = grid[r].slice(start, c).join('');
        across.push({ num: numbers[r][start], dir: 'across', row: r, col: start, word, length: len });
      }
    }
  }

  // Collect down words.
  for (let c = 0; c < size; c++) {
    let r = 0;
    while (r < size) {
      if (grid[r][c] === null) { r++; continue; }
      const start = r;
      while (r < size && grid[r][c] !== null) r++;
      const len = r - start;
      if (len >= minWordLen) {
        let word = '';
        for (let rr = start; rr < start + len; rr++) word += grid[rr][c];
        down.push({ num: numbers[start][c], dir: 'down', row: start, col: c, word, length: len });
      }
    }
  }

  across.sort((a, b) => a.num - b.num);
  down.sort((a, b) => a.num - b.num);
  return { across, down, numbers };
}

function makeResult(size, grid, wordbank, minWordLen = 3, rng = Math.random) {
  let filled = 0;
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++)
      if (grid[r][c] !== null) filled++;

  const density = size > 0 ? filled / (size * size) : 0;
  const { across, down, numbers } = extractWords(grid, size, minWordLen);
  const totalWords = across.length + down.length;
  const balance = totalWords > 0 ? Math.abs(across.length - down.length) / totalWords : 0;
  const squareness = 1 - balance;
  const score = density * 100 + squareness * 20 + totalWords * 0.5;

  const outGrid = grid.map(row => row.map(cell => cell ?? '#'));

  const clueByWord = new Map();
  const attachClues = list => list.map(w => {
    const rec = wordbank.words[w.word];
    if (!clueByWord.has(w.word)) {
      const clues = rec?.clues ?? [];
      clueByWord.set(w.word, clues.length ? clues[Math.floor(rng() * clues.length)] : null);
    }
    return { ...w, clue: clueByWord.get(w.word), inBank: !!rec };
  });

  return {
    size,
    grid: outGrid,
    numbers,
    across: attachClues(across),
    down: attachClues(down),
    density: +(density * 100).toFixed(1),
    squareness: +squareness.toFixed(2),
    score: +score.toFixed(2),
    placedCount: totalWords,
    withClues: [...across, ...down].filter(w => wordbank.words[w.word]).length
  };
}

function shuffle(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeRng(seed) {
  if (seed == null) return Math.random;
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Dense slot-fill generation (American-style construction):
//   1. Generate a rotationally symmetric black-square pattern in which every
//      white run is between minWordLen and maxRun (no 1/2-letter words; every
//      letter checked across AND down), white cells connected. Runs are capped
//      at bank-rich lengths (<=8) because this bank has few 9-11 letter words
//      (263-411) vs thousands of 5-8 letter words — long slots make the CSP
//      fill fail. Patterns are found by local search (toggle symmetric pairs
//      to minimise a violation score), then densified greedily.
//   2. Fill slots with a backtracking CSP using incrementally maintained
//      candidate lists per slot (MRV choice; placing a word filters only its
//      crossing slots' lists, restored by reference swap on backtrack),
//      frequency-ordered values, no word reuse, strict budgets + restarts;
//      falls back to word placement on repeated failure.
// Standard construction method for dense grids (Wikipedia, "Crossword":
// grids are "usually rotationally symmetric"; NYT-style rules prohibit
// two-letter entries, require diagonal symmetry). Density ~70-85% vs
// ~45-59% for the placement method above.
// ---------------------------------------------------------------------------

export function generateSlotFill(wordbank, opts = {}) {
  const size = opts.size ?? 11;
  const seed = opts.seed ?? null;
  const minWordLen = opts.minWordLen ?? 3;
  const maxWordLen = wordbank.maxWordLength ?? 11;
  const maxRun = Math.min(opts.maxRun ?? 8, maxWordLen);
  const t0 = Date.now();
  const deadlineMs = opts.deadlineMs ?? 10000;
  const rng = makeRng(seed);
  const index = buildWordIndex(wordbank);

  const patternAttempts = opts.patternAttempts ?? 6;
  const fillAttempts = opts.fillAttempts ?? 12;
  const targetDensity = opts.targetDensity ?? (size <= 9 ? 0.72 : 0.75);

  for (let pa = 0; pa < patternAttempts; pa++) {
    if (Date.now() - t0 > deadlineMs) break;
    const pattern = makePattern(size, rng, { minWordLen, maxRun, targetDensity });
    if (!pattern) continue;
    const slots = extractSlots(pattern, size);
    buildCrossings(slots, size);
    for (let fa = 0; fa < fillAttempts; fa++) {
      if (Date.now() - t0 > deadlineMs) break;
      const filled = fillSlots(slots, size, index, rng, {
        maxSteps: opts.maxSteps ?? 25000,
        deadline: t0 + deadlineMs
      });
      if (filled) {
        const result = makeResult(size, filled, wordbank, minWordLen, rng);
        result.method = 'fill';
        result.elapsedMs = Date.now() - t0;
        return result;
      }
    }
  }

  const fallback = placeOnce(wordbank, { size, maxWords: opts.maxWords ?? 2000, seed, minWordLen });
  fallback.method = 'placement-fallback';
  fallback.elapsedMs = Date.now() - t0;
  return fallback;
}

function symmetricPairs(size) {
  const pairs = [];
  const seen = new Set();
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const r2 = size - 1 - r;
      const c2 = size - 1 - c;
      const id = Math.min(r * size + c, r2 * size + c2);
      if (seen.has(id)) continue;
      seen.add(id);
      pairs.push([[r, c], [r2, c2]]);
    }
  }
  return pairs;
}

/** 0 iff pattern is valid: all runs in [minWordLen, maxRun], whites connected. */
function patternViolation(white, size, minWordLen, maxRun) {
  let v = 0;
  const scan = (get) => {
    for (let i = 0; i < size; i++) {
      let run = 0;
      for (let j = 0; j <= size; j++) {
        const w = j < size && get(i, j);
        if (w) run++;
        else {
          if (run > maxRun) v += (run - maxRun) * 4;
          else if (run > 0 && run < minWordLen) v += (minWordLen - run) * 6 + 4;
          run = 0;
        }
      }
    }
  };
  scan((r, c) => white[r][c]);
  scan((r, c) => white[c][r]);

  const visited = Array.from({ length: size }, () => new Array(size).fill(false));
  let components = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!white[r][c] || visited[r][c]) continue;
      components++;
      const stack = [[r, c]];
      visited[r][c] = true;
      while (stack.length) {
        const [cr, cc] = stack.pop();
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
          if (!white[nr][nc] || visited[nr][nc]) continue;
          visited[nr][nc] = true;
          stack.push([nr, nc]);
        }
      }
    }
  }
  if (components > 1) v += (components - 1) * 30;
  return v;
}

function makePattern(size, rng, { minWordLen = 3, maxRun = 8, targetDensity = 0.75, minDensity = 0.66 } = {}) {
  const pairs = symmetricPairs(size);
  const total = size * size;

  for (let restart = 0; restart < 4; restart++) {
    const white = Array.from({ length: size }, () => new Array(size).fill(true));
    const seedPairs = shuffle(pairs.slice(), rng);
    const seedCount = Math.floor(pairs.length * (0.08 + rng() * 0.1));
    for (let i = 0; i < seedCount; i++) {
      const [[r1, c1], [r2, c2]] = seedPairs[i];
      white[r1][c1] = false;
      white[r2][c2] = false;
    }
    let violation = patternViolation(white, size, minWordLen, maxRun);
    let bestViolation = violation;
    let bestSnapshot = white.map(row => row.slice());

    let temp = 2.5;
    for (let step = 0; step < 4000 && violation > 0; step++) {
      const [[r1, c1], [r2, c2]] = pairs[Math.floor(rng() * pairs.length)];
      const was1 = white[r1][c1];
      const was2 = white[r2][c2];
      white[r1][c1] = !was1;
      white[r2][c2] = !was2;
      const nv = patternViolation(white, size, minWordLen, maxRun);
      const delta = nv - violation;
      if (delta <= 0 || rng() < Math.exp(-delta / temp)) {
        violation = nv;
        if (nv < bestViolation) {
          bestViolation = nv;
          bestSnapshot = white.map(row => row.slice());
        }
      } else {
        white[r1][c1] = was1;
        white[r2][c2] = was2;
      }
      temp = Math.max(0.15, temp * 0.998);
    }
    if (bestViolation > 0) continue;

    const w2 = bestSnapshot;
    let whiteCount = 0;
    for (const row of w2) for (const x of row) if (x) whiteCount++;
    const order = shuffle(pairs.slice(), rng);
    for (const [[r1, c1], [r2, c2]] of order) {
      if (whiteCount / total <= targetDensity) break;
      if (!w2[r1][c1] && !w2[r2][c2]) continue;
      const was1 = w2[r1][c1];
      const was2 = w2[r2][c2];
      w2[r1][c1] = false;
      w2[r2][c2] = false;
      if (patternViolation(w2, size, minWordLen, maxRun) > 0) {
        w2[r1][c1] = was1;
        w2[r2][c2] = was2;
      } else {
        whiteCount -= (was1 ? 1 : 0) + (was2 ? 1 : 0);
      }
    }
    if (whiteCount / total < minDensity) continue;
    return w2;
  }
  return null;
}

function extractSlots(pattern, size) {
  const slots = [];
  for (let r = 0; r < size; r++) {
    let c = 0;
    while (c < size) {
      if (!pattern[r][c]) { c++; continue; }
      const cells = [];
      while (c < size && pattern[r][c]) { cells.push([r, c]); c++; }
      slots.push({ dir: 'across', cells, length: cells.length, crossings: [] });
    }
  }
  for (let c = 0; c < size; c++) {
    let r = 0;
    while (r < size) {
      if (!pattern[r][c]) { r++; continue; }
      const cells = [];
      while (r < size && pattern[r][c]) { cells.push([r, c]); r++; }
      slots.push({ dir: 'down', cells, length: cells.length, crossings: [] });
    }
  }
  return slots;
}

function buildCrossings(slots, size) {
  const at = Array.from({ length: size }, () => new Array(size).fill(null));
  slots.forEach((slot, si) => {
    slot.cells.forEach(([r, c], ci) => {
      const prev = at[r][c];
      if (!prev) {
        at[r][c] = { si, ci };
      } else {
        slot.crossings.push({ other: prev.si, myPos: ci, theirPos: prev.ci });
        slots[prev.si].crossings.push({ other: si, myPos: prev.ci, theirPos: ci });
      }
    });
  });
}

// The index is a pure function of the wordbank, which the server parses
// once and reuses for every request — build it once per wordbank object
// instead of on every generation attempt (callers only read/slice it).
const wordIndexCache = new WeakMap();
function buildWordIndex(wordbank) {
  const cached = wordIndexCache.get(wordbank);
  if (cached) return cached;
  const byLength = new Map();
  const byPos = new Map();
  const counts = new Map();
  for (const [word, rec] of Object.entries(wordbank.words)) {
    counts.set(word, rec.count ?? 1);
    const len = word.length;
    if (!byLength.has(len)) byLength.set(len, []);
    byLength.get(len).push(word);
    for (let i = 0; i < len; i++) {
      const key = `${len}:${i}:${word[i]}`;
      let bucket = byPos.get(key);
      if (!bucket) { bucket = []; byPos.set(key, bucket); }
      bucket.push(word);
    }
  }
  const index = { byLength, byPos, counts };
  wordIndexCache.set(wordbank, index);
  return index;
}

function fillSlots(slots, size, index, rng, { maxSteps = 60000, deadline = Infinity } = {}) {
  const grid = Array.from({ length: size }, () => new Array(size).fill(null));
  const used = new Set();
  const assignment = new Array(slots.length).fill(null);
  let candLists = slots.map(s => (index.byLength.get(s.length) || []).slice());
  let steps = 0;
  let aborted = false;

  function solve(assignedCount) {
    if (aborted) return false;
    if (assignedCount === slots.length) return true;
    if (++steps > maxSteps) { aborted = true; return false; }
    if ((steps & 127) === 0 && Date.now() > deadline) { aborted = true; return false; }

    let bestSlot = -1;
    let bestLen = Infinity;
    for (let s = 0; s < slots.length; s++) {
      if (assignment[s] !== null) continue;
      const len = candLists[s].length;
      if (len === 0) return false;
      if (len < bestLen) {
        bestLen = len;
        bestSlot = s;
        if (len === 1) break;
      }
    }
    if (bestSlot < 0) return false;

    const slot = slots[bestSlot];
    let cands = candLists[bestSlot].filter(w => !used.has(w));
    if (cands.length === 0) return false;
    shuffle(cands, rng);
    cands.sort((a, b) => (index.counts.get(b) ?? 1) - (index.counts.get(a) ?? 1));

    for (const w of cands) {
      const prevCells = slot.cells.map(([r, c]) => grid[r][c]);
      const savedLists = slot.crossings.map(cr => candLists[cr.other]);

      slot.cells.forEach(([r, c], i) => { grid[r][c] = w[i]; });
      assignment[bestSlot] = w;
      used.add(w);

      let ok = true;
      slot.crossings.forEach((cr) => {
        if (assignment[cr.other] !== null) return;
        const need = w[cr.myPos];
        const pos = cr.theirPos;
        const filtered = candLists[cr.other].filter(x => x[pos] === need);
        candLists[cr.other] = filtered;
        if (filtered.length === 0) ok = false;
      });

      if (ok && solve(assignedCount + 1)) return true;
      if (aborted) return false;

      slot.crossings.forEach((cr, idx) => { candLists[cr.other] = savedLists[idx]; });
      assignment[bestSlot] = null;
      used.delete(w);
      slot.cells.forEach(([r, c], i) => { grid[r][c] = prevCells[i]; });
    }
    return false;
  }

  return solve(0) ? grid : null;
}

export { makePattern, patternViolation, extractSlots, buildWordIndex, buildCrossings, fillSlots };
