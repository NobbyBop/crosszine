// Clue bank access: load clue-db/clues.json once and resolve clue
// references against it. The bank is adapted from John Resig's public
// NYT crossword archive — see build.mjs in this folder (regenerate with
// `node clue-db/build.mjs`).
//
// Bank shape (consumed by webapp/generate.mjs):
//   { words: { WORD: { word, clues: string[], count } }, maxWordLength, ... }
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const bankPath = resolve(fileURLToPath(new URL('.', import.meta.url)), 'clues.json');

let bankCache = null;

/** Load (once, cached) the clue bank from clues.json next to this module. */
export async function loadClueBank() {
  if (!bankCache) {
    try {
      bankCache = JSON.parse(await readFile(bankPath, 'utf8'));
    } catch {
      throw new Error('clue-db/clues.json not found — build it with: node clue-db/build.mjs');
    }
  }
  return bankCache;
}

/** Resolve "WORD:index" clue references (v2 share tokens) to clue text.
 *  Unknown words/indexes resolve to null. */
export function resolveClueRefs(bank, items) {
  return items.map(item => {
    const match = /^([A-Z]+):(\d+)$/.exec(item);
    return match ? (bank.words[match[1]]?.clues?.[Number(match[2])] ?? null) : null;
  });
}

/** Inverse: for a generated puzzle entry, produce its v2 token clue
 *  reference — the index into the word's clue list when word+clue are in
 *  the bank, else the literal clue string as fallback. */
export function clueRefFor(bank, word, clue) {
  const clues = bank.words[word]?.clues;
  const index = clues && clue ? clues.indexOf(clue) : -1;
  return index >= 0 ? index : (clue ?? '');
}
