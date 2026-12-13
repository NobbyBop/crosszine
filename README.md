# Crosswords — pocket crosswords for zines

A webapp that turns crossword puzzles into **printable, pocket-sized
crosswords** — small-format grids + clues laid out for printing and
folding into DIY zines.

The end result is not a scraper or a puzzle database for its own sake:
it's a tool where you pick (or get dealt) a puzzle and print a neat,
pocket-sized crossword page/pamphlet you can actually make with paper,
a printer, and a stapler/folder.

## Documentation map

- [`webapp/README.md`](webapp/README.md) — current v1 features, local run,
  print workflow, GitHub Pages build/deployment, and custom-domain follow-up.
- [Boatload scraper repository](https://github.com/NobbyBop/boatloadpuzzles-scraper)
  — isolated scraper code and operational instructions.
- [`clue-db/README.md`](clue-db/README.md) — clue-bank source, attribution,
  adaptation, and regeneration.

## Project layout

```
puzzles/<N>/puzzle.json/.txt   extracted puzzle fixtures (grid, clues, answers)
webapp/                        static printable crossword-zine webapp + GitHub Pages build
https://github.com/NobbyBop/boatloadpuzzles-scraper  separate scraper repository
clue-db/                       word → clue bank: clues.json adapted from John Resig's NYT archive (regenerable: `node clue-db/build.mjs`)
```

## Status

- [x] **Scraper** — maintained separately in
  [`boatloadpuzzles-scraper`](https://github.com/NobbyBop/boatloadpuzzles-scraper);
  this repo keeps the small puzzle fixtures only.
- [ ] **Puzzle store** — bulk extraction into `puzzles/<N>/`
  (resume-safe; sample fixtures 7–9 retained; no bulk scrape is committed).
- [x] **Saved print layouts** — `webapp/layout.json` defines the compact
  eight-puzzle imposition; `webapp/layout-two-per-side.json` has roomier
  foldable pages with two crosswords per side, clues left of the grid, and
  puzzle tops facing the center fold.
- [x] **Puzzle answer pages** — `/<id>` is the interactive answer page, with
  full-clue reveals. Zine grid pages link there with a QR code.
- [x] **Zine generator** — `/create` composes fresh puzzle sets in three print
  sizes and adds QR answer keys.
- [x] **Word bank + generator** — `clue-db/build.mjs` adapts
  [John Resig's NYT crossword archive](https://github.com/jeresig/nyt-crossword)
  (1996–2012) into `clue-db/clues.json` (word → clue list; ~38,700 words).
  `webapp/generate.mjs` composes fresh N×N puzzles from the bank in the
  browser (form factors: mini 9×9×8, pocket 12×12×4, full-page 15×15×1).
  Generated puzzles are the
  product — scraped Boatload puzzles are never reused as generated output.
  Two generators (below).
- [ ] **Print validation** — browser-tested layouts are in place; check folding,
  imposition, and clue readability on physical printers before production.

## Webapp and GitHub Pages

The v1 webapp is a static browser app. It generates puzzles locally in the
browser and uses QR tokens plus the bundled clue bank for shareable answer
keys; GitHub Pages does not need a running Node server. See
[`webapp/README.md`](webapp/README.md) for usage, print setup and deployment
notes. A GitHub Actions workflow at `.github/workflows/pages.yml` builds and
deploys on pushes to `main`; enable **Settings → Pages → GitHub Actions** to
activate it. The project Pages URL uses `/crosswords/`; the future custom
domain configuration is documented in the webapp README.

For local development, use the included Node server (Node 18+; no runtime
dependencies required):

```sh
node webapp/server.mjs
```

Open <http://localhost:4173>. Visit `/create` to generate a zine or `/<id>` to
open one of the small scraped fixture puzzles. Generated answers are accessed
with their encoded QR token. Test-fold one sheet before producing a batch.

## Puzzle generation

Fresh puzzles are composed from a word→clue bank adapted from
[John Resig's public NYT crossword archive](https://github.com/jeresig/nyt-crossword)
(1996–2012) by `clue-db/build.mjs` into `clue-db/clues.json` — no scraping
involved, and the raw source TSV is not kept in this repo. Scraped Boatload
puzzles remain available only as their own answer pages (`/<id>`). The current
static webapp uses dense slot-fill generation in the browser; classic placement
is retained in the generator module for experimentation. Both methods score
for density and squareness:

- **Classic placement** (Baeldung, "Generating a Crossword Puzzle"): words
  are placed one at a time into an N×N grid; every legal placement is scored
  and the best kept (repeated word placement + best-of-N). Words may only
  touch by crossing, so grids are sparse (~45–59% filled) but instant.
- **Dense slot-fill**: generate a rotationally symmetric black-square
  pattern whose slots are 3–8 letters and fully checked across and down,
  then fill them from the bank with a backtracking constraint solver. Runs
  are capped at 8 letters where the bank has many candidate entries. If the
  pattern cannot be filled within its search budget, a placement fallback
  ensures a result.

The deployed static app imports `webapp/generate.mjs` and runs generation in
the visitor's browser; GitHub Pages serves the clue bank and app assets as
static files.

**Addressing / QR codes.** Puzzles are generated in the browser and are not
written to disk. Each generated puzzle's ID is the first 16 hex characters
of the SHA-256 of its canonical JSON (size, grid, clue/answer triples). The
QR code carries a compact gzip+base64url token:
`[2, id, size, grid, acrossClueRefs, downClueRefs]`. Clue references are
indexes into the bundled clue bank, or literal clue strings for words not in
the bank. Only the small scraped fixture puzzles have direct `/<id>` answer
pages; generated answer keys are reopened from their complete QR tokens.
The `/create` page composes a form factor —
**mini** (8× 9×9, default), **pocket** (4× 12×12), or **full page**
(1× 15×15) — and lays it out for duplex printing/folding; `/zine` and
`/generate` are legacy aliases of `/create`.

## Data format

`puzzles/<N>/puzzle.json`:

```json
{ "puzzle": 7, "size": 13,
  "grid": ["GIST#ACHE#APP", "..."],
  "across": [{"num": 1, "clue": "Essence", "answer": "GIST"}],
  "down":   [{"num": 1, "clue": "Lassie",  "answer": "GIRL"}],
  "source": "https://www.boatloadpuzzles.com/playcrossword?PuzNum=7" }
```

## Quick start

```sh
cd scraper && npm i
node decrypt.mjs --start 1 --end 1000 --concurrency 8   # pilot range
```

For extraction commands, rate limits, resume behaviour, and validation, see
the [scraper repository](https://github.com/NobbyBop/boatloadpuzzles-scraper).
