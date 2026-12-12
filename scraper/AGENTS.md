# AGENTS.md — piloting the Boatload Puzzles scrape (scraper subsystem)

Part of the crosswords project (see ../README.md for the overall webapp
goal). This file covers only the scraper in this folder.

Goal: extract all Boatload Puzzles crosswords (1–300000) into `puzzles/`,
en route to a webapp. This repo is currently **scraper-only**.

## Layout

```
scraper/decrypt.mjs   # MAIN: pure-Node HTTP fetch + decrypt (no browser)
scraper/fetch.mjs     # stage-1 only: saves encrypted payloads to puzzles/<N>/source.json
scraper/browser.mjs   # FALLBACK: headless Edge + "Solve Puzzle" click + DOM scrape
puzzles/<N>/puzzle.json   # {puzzle,size,grid[],across[{num,clue,answer}],down[],source,shuffleId}
puzzles/<N>/puzzle.txt    # human-readable grid + clues with answers
puzzles/<N>/source.json   # (fetch.mjs only) raw puz_data + key + size
```

The Node package lives in `scraper/` — run commands from there. Default `--out` resolves to the repo-root `puzzles/` regardless of cwd.

## Commands

```sh
cd scraper && npm i         # puppeteer-core only needed for browser.mjs fallback
node decrypt.mjs --start 1 --end 1000 --concurrency 8     # pilot range first!
node decrypt.mjs --start 1 --end 300000 --concurrency 16  # full run (long)
node decrypt.mjs --start 7 --end 7 --force                # redo one puzzle
node fetch.mjs              --start 1 --end 1000          # payloads only
node browser.mjs            --start 7 --end 9 --concurrency 2  # fallback
```

Scripts are resume-safe: existing `puzzle.json` is skipped unless `--force`.
Options: `--start --end --concurrency --out --force` (+ `--edge --timeout` on browser.mjs).

## How decryption works (verified, byte-identical to browser scrape)

Source: `GET https://www.boatloadpuzzles.com/playcrossword?PuzNum=N` (~8 KB HTML).

1. Extract `boatload_puzzles_puz_data` (hex), `grid_size`, and `q` = numeric
   id of the "Loading crossword puzzle" `<p>` in the page source.
   (`boatload_puzzles_key` is present but **not needed** for decryption.)
2. Outer layer: character-shuffle `puz_data` by Fisher–Yates driven by
   `Cipher(q).d(0)` (see `makeCipher`/`unshuffle` in decrypt.mjs).
3. Inner cipher: hex-decode; decrypt blocks with `Cipher("fhe8U*#HLn1874")`
   — LCG `1664525*x+1013904223` seeded 256-permutation (inverse table),
   8 substitution rounds, CBC chaining vs previous ciphertext word,
   plaintext length `n-1-(last&3)`.
4. Plaintext: `grid(size*size, '#' = black) + '\n' + across clues + down
   clues` (`\n`-separated); numbering/answers recomputed from the grid.

Details + discovery method (CDP tracing in Edge) are in README.md.

## Piloting rules

- **Pilot small first** (e.g. `--start 1 --end 100`), verify output, then scale.
- **Be polite to the server:** default concurrency 8–16 max; watch for
  failures (`FAIL` lines). If many HTTP errors / 429s appear, stop, lower
  concurrency, and resume later — resume-skip makes this safe.
- Expected pace: ~100 puzzles/0.6s at concurrency 16 locally; a full
  300k run is on the order of tens of minutes if the server cooperates.
  Run it in ranges and check `puzzles/` counts between ranges.
- **Validate after a pilot range:**
  - every `puzzles/<N>/puzzle.json` has `puzzle == N`, `size` 13,
    `grid` rows all length 13, across+down counts match grid numbering;
  - spot-check puzzle 7 against the known solution (grid starts
    `GIST#ACHE#APP`).
- Never commit `node_modules/`. Sample puzzles under `puzzles/7`–`9` are
  kept as fixtures; bulk output is regenerable — confirm with the user
  before committing large puzzle batches.

## If decryption breaks

- Re-verify against puzzle 7 (`--force`, compare grid/clues to fixture).
- Fallback: `scraper/browser.mjs` (headless Edge, needs Edge installed;
  override path with `--edge`). It clicks the in-game "Solve Puzzle"
  button and scrapes the DOM — slower (~1s/puzzle) but independent of
  the cipher reimplementation.
- The cipher was recovered by CDP-breakpoint tracing of the public
  `Crossword.js` in Edge (constructor entry, parse entry at
  `new h.i(this.J())`, block function). Reuse that approach if the site
  changes its obfuscation: break at the LCG constant `1664525`.
