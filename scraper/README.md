# Scraper (subsystem of the crosswords project)

Extracts crossword puzzles (grid, clues, answers) from
<https://www.boatloadpuzzles.com/playcrossword> by number, outputting one
folder per puzzle: `../puzzles/<number>/{puzzle.json, puzzle.txt}`.

This is the data-acquisition part of the project; the end product is a
webapp that renders pocket-sized printable crosswords for zines
(see ../README.md). For agent instructions see AGENTS.md in this folder.

## Usage

```sh
npm i puppeteer-core
node browser.mjs --start 7 --end 9 --concurrency 2      # test range
node browser.mjs --start 1 --end 300000 --concurrency 8 # full site (long!)
```

Existing puzzles are skipped (resume-safe); pass `--force` to redo them.
Options: `--start`, `--end`, `--concurrency`, `--out`, `--edge`, `--timeout`.

## How it works (the original winning script, `extract3.mjs`)

1. A plain `curl` of the page only yields an *encrypted* payload
   (`boatload_puzzles_puz_data` hex + `boatload_puzzles_key`), decoded by the
   heavily obfuscated `Crossword.js`. Rather than reversing that cipher, let
   the site decrypt and render it.
2. Launch headless Edge via `puppeteer-core`, load `/playcrossword`, find the
   `about:srcdoc` iframe the game renders into, and click its
   **"Solve Puzzle"** button (`mousedown`/`mouseup`/`click`).
3. Read the solved DOM: `div.glet` (letters, positioned at `left/top` px on a
   25px cell grid), `div.gblacksquare`, `div.gnum`, plus `body.innerText`
   for the Across/Down clue lists.
4. Rebuild the NxN grid from cell coordinates (`#` = black square), then
   derive each clue's answer by walking from its numbered cell until a `#`
   or the edge. Save as structured JSON.

## Puzzle-specific navigation

`?PuzNum=N` loads puzzle N directly (verified: `?PuzNum=42` → Crossword 42).
`?AltPuzNum=N` is the classic-collection offset. The scraper also blocks
ad/analytics requests and polls the iframe until `Crossword N` appears and
"Puzzle complete" shows, which cuts a puzzle to ~1s.

## Output format (`../puzzles/<number>/puzzle.json`)

```json
{ "puzzle": 7, "size": 13,
  "grid": ["GIST#ACHE#APP", "..."],
  "across": [{"num": 1, "clue": "Essence", "answer": "GIST"}],
  "down":   [{"num": 1, "clue": "Lassie",  "answer": "GIRL"}],
  "source": "https://www.boatloadpuzzles.com/playcrossword?PuzNum=7" }
```

`raw.json` keeps the extracted cell positions/text so the grid can be
re-derived independently; `puzzle.txt` is a human-readable rendering.

## Scale warning

There are 300,000 puzzles. At ~1s/puzzle even concurrency 8 implies many
hours and heavy load on the site — run ranges, be polite, and expect to
checkpoint with the resume behaviour rather than a single full run.

## Low-overhead decryption — `scraper/decrypt.mjs` (solved, no browser)

```sh
node decrypt.mjs --start 1 --end 300000 --concurrency 16
```

`fetch` the page source (~8 KB), then decrypt in pure Node. The pipeline
was reverse-engineered from `Crossword.js` by dynamic tracing in Edge
(breakpoints in the cipher constructor / parse function, dumping the
permutation, seed, and plaintext):

1. **Outer shuffle:** `puz_data` characters are permuted by Fisher–Yates
   driven by `Cipher(q).d(0)`, where `q` is the numeric id of the
   "Loading crossword puzzle" `<p>` element in the page source.
2. **Inner cipher:** hex-decode the shuffled string; decrypt 4-byte blocks
   with `Cipher("fhe8U*#HLn1874")` — LCG-seeded (`1664525*x+1013904223`)
   256-byte permutation (inverse table), 8 substitution rounds
   (`(a>>12)&FF`, `(a>>4)&FF`, `((a<<4)&0xF0)|(a>>>28)`, `(a>>20)&FF`),
   CBC chaining against the previous ciphertext word; plaintext length
   `n-1-(last&3)`. (The per-request `boatload_puzzles_key` is not needed
   for decryption.)
3. **Plaintext format:** `grid(size*size, '#' = black) + '\n' + across
   clues + down clues` (`\n`-separated); numbering/counts recomputed
   from the grid.

Verified byte-identical to the browser-scraped puzzle 7. Rate so far:
100 puzzles in 0.6s at concurrency 16 (~30 min extrapolated for 300k,
server permitting; resume-safe via existing-file skip).

`scraper/fetch.mjs` (payload-only collection) and `scraper/browser.mjs` (browser fallback)
remain available.
