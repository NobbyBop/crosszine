# clue-db — word → clue bank

CrossZine's generated puzzles draw words and clues from this bank:
one word, many clues (`words: { WORD: { word, clues: [...], count } }`).

## Source & credit

Adapted from **[John Resig's NYT crossword archive](https://github.com/jeresig/nyt-crossword)**
— 432,205 clue/answer pairs from The New York Times crossword,
October 1996 through December 2012 (2006 is missing upstream).
Thank you, John Resig!

The raw TSV (`clues.txt`, 13.1 MB) is **not** kept in this repo.
`clues.json` — our adapted, compact form — is committed instead, so the
bank is available wherever the repo is hosted statically (GitHub Pages).

## Rebuild

```sh
node clue-db/build.mjs              # downloads the dataset from GitHub, writes clues.json
node clue-db/build.mjs path/to/clues.txt   # or convert a local copy
```

## Adaptation rules (build.mjs)

- Input columns are `CLUE \t ANSWER \t YEAR \t MONTH` (CR line endings);
  year/month are dropped — the bank is word → clues only.
- Clues are unescaped from CSV-style quoting (`"""Ah, Wilderness!"" …`
  → `"Ah, Wilderness!" …`) and trimmed; rows with empty clues are skipped.
- Answers kept: 3–15 letters, `A–Z` only.
- A word survives only if it occurs ≥ 2 times with a clue and contains a
  vowel. One-off rows in this dataset are often corrupted/ciphered
  (e.g. *Bel ___ (Italian cheese)* → `EXFLR`); real entries recur across
  the 16-year span. This drops the noise without needing a dictionary.
- Clues per word are deduped, sorted alphabetically, capped at 20.
- Output is compact JSON in the same shape `webapp/generate.mjs` expects
  (`words`, `count`, `maxWordLength`, …). No `wordsByLength` index —
  nothing consumed it, and it would double the file size.

Result: ~38,700 words (old scraper-built bank: 11,706), rich in 3–8
letter entries. Note some NYT clues are era-specific (1990s/2000s
references) — that's inherent to the archive.

## Use

`index.mjs` is the app-facing API: `loadClueBank()` (cached),
`resolveClueRefs()` for the server's `/api/clues` endpoint, and
`clueRefFor()` when minting v2 share tokens. `webapp/server.mjs` wires
these to the HTTP routes; generated share tokens store indexes into
this bank's clue lists, so don't edit `clues.json` by hand — rerun the
build instead.
