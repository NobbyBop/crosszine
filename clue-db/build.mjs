// Build clue-db/clues.json from John Resig's public NYT crossword archive.
//
// Source: https://github.com/jeresig/nyt-crossword — 432,205 clue/answer
// pairs from The New York Times crossword, Oct 1996 – Dec 2012, in
// tab-delimited form (CLUE \t ANSWER \t YEAR \t MONTH, CR line endings).
// The year/month columns are dropped: our bank is word -> clue list only.
//
// Usage: node clue-db/build.mjs [path-to-local-clues.txt]
// Without an argument the dataset is downloaded from GitHub. The raw
// download is never kept in this repo — only the adapted output below
// (clues.json), so the bank travels with static hosting (GitHub Pages).
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = resolve(fileURLToPath(new URL('.', import.meta.url)));
const out = resolve(here, 'clues.json');
const SOURCE_URL = 'https://raw.githubusercontent.com/jeresig/nyt-crossword/master/clues.txt';

// --- Options ---------------------------------------------------------------

// Skip answers shorter than this; crosswords rarely use 1–2 letter answers.
const MIN_LENGTH = 3;
// Longest answer kept. The NYT set has a tail of 16+ letter theme phrases;
// 15 keeps the useful ones without bloating the bank.
const MAX_LENGTH = 15;
// A word must appear at least this many times (with a clue) to survive.
// One-off answers in this dataset are often corrupted/ciphered rows
// (e.g. "Bel ___ (Italian cheese)" -> "EXFLR"); real crossword entries
// recur across the 16-year span.
const MIN_OCCURRENCES = 2;
// Answers with no A/E/I/O/U are almost always garbage rows too. (Cost:
// a handful of real vowel-less words like TRYST are lost — acceptable.)
const VOWEL = /[AEIOU]/;
// Cap clues kept per word (top words have 250+). Alphabetical order after
// dedupe, matching the old scraper-built bank — clue indexes stored in
// generated puzzles' share tokens point into this exact list.
const MAX_CLUES_PER_WORD = 20;

// --- Helpers -----------------------------------------------------------------

// Dataset clues use CSV-style quoting: wrapped in double quotes with inner
// quotes doubled, e.g. """Ah, Wilderness!"" character ___ Miller".
function cleanClue(raw) {
  let clue = String(raw ?? '').trim();
  if (clue.length >= 2 && clue.startsWith('"') && clue.endsWith('"')) {
    clue = clue.slice(1, -1).replace(/""/g, '"');
  }
  return clue.trim();
}

// --- Main --------------------------------------------------------------------

async function main() {
  let text;
  const local = process.argv[2];
  if (local) {
    text = await readFile(resolve(local), 'utf8');
    console.log(`Read local dataset: ${local}`);
  } else {
    console.log(`Downloading ${SOURCE_URL} ...`);
    const response = await fetch(SOURCE_URL);
    if (!response.ok) throw new Error(`Download failed: HTTP ${response.status}`);
    text = await response.text();
  }

  // The source file uses CR-only line endings; accept CRLF/LF too.
  const lines = text.split(/\r\n|\r|\n/).filter(line => line.length > 0);
  console.log(`Source records: ${lines.length}`);

  const words = new Map(); // word -> { clues: Set<string>, count: number }
  let skippedRows = 0;
  for (const line of lines) {
    const [rawClue, rawAnswer] = line.split('\t');
    const clue = cleanClue(rawClue);
    const answer = String(rawAnswer || '').toUpperCase();
    if (!clue || !/^[A-Z]+$/.test(answer) || answer.length < MIN_LENGTH || answer.length > MAX_LENGTH) {
      skippedRows += 1;
      continue;
    }
    let rec = words.get(answer);
    if (!rec) {
      rec = { clues: new Set(), count: 0 };
      words.set(answer, rec);
    }
    rec.count += 1;
    rec.clues.add(clue);
  }

  // Survival filter: recurrent, vowel-bearing answers only (see above).
  const survivors = [...words.entries()].filter(([word, rec]) =>
    rec.count >= MIN_OCCURRENCES && VOWEL.test(word));
  console.log(`Rows skipped (empty clue / answer out of range): ${skippedRows}`);
  console.log(`Unique ${MIN_LENGTH}–${MAX_LENGTH} letter answers: ${words.size}`);
  console.log(`Survivors (>=${MIN_OCCURRENCES} occurrences, has vowel): ${survivors.length}`);

  const wordList = survivors.map(([word, rec]) => ({
    word,
    clues: [...rec.clues].sort().slice(0, MAX_CLUES_PER_WORD),
    count: rec.count
  }));

  // Sort by frequency desc, then alphabetically for stability.
  wordList.sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));

  const bank = {
    version: 1,
    generatedAt: new Date().toISOString(),
    source: {
      name: 'NYT crossword archive, Oct 1996 – Dec 2012',
      credit: 'John Resig',
      url: 'https://github.com/jeresig/nyt-crossword',
      records: lines.length
    },
    uniqueWords: wordList.length,
    minLength: MIN_LENGTH,
    minWordLength: Math.min(...wordList.map(w => w.word.length)),
    maxWordLength: Math.max(...wordList.map(w => w.word.length)),
    words: Object.fromEntries(wordList.map(w => [w.word, w]))
  };

  // Compact JSON: this file is served to static hosting and parsed once
  // per server start; pretty-printing would nearly double its size.
  await writeFile(out, JSON.stringify(bank));
  console.log(`Wrote ${out} (${wordList.length} words, length range ${bank.minWordLength}–${bank.maxWordLength})`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
