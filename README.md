# Crosswords — pocket crosswords for zines

A webapp that turns crossword puzzles into **printable, pocket-sized
crosswords** — small-format grids + clues laid out for printing and
folding into DIY zines.

The end result is not a scraper or a puzzle database for its own sake:
it's a tool where you pick (or get dealt) a puzzle and print a neat,
pocket-sized crossword page/pamphlet you can actually make with paper,
a printer, and a stapler/folder.

## Project layout

```
puzzles/<N>/puzzle.json/.txt   extracted puzzle data (grid, clues, answers)
scraper/                       data acquisition (Node app, see scraper/README.md)
webapp/                        (planned) the printable pocket-crossword webapp
```

## Status

- [x] **Scraper** — all 300,000 Boatload Puzzles are extractable in pure
  Node (no browser): fetch page source, unshuffle, decrypt. See
  `scraper/README.md` for the cracked cipher pipeline and `scraper/AGENTS.md`
  for how to run/pilot a scrape.
- [ ] **Puzzle store** — bulk extraction into `puzzles/<N>/`
  (resume-safe; samples 7–9 included as fixtures).
- [ ] **Webapp** — browse/pick puzzles and render pocket-sized printables.
- [ ] **Print/zine layout** — page sizes, margins, folding/imposition for
  mini zines; clue lists sized to fit small pages, answers optionally
  relegated to a back page / separate key.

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

See `scraper/AGENTS.md` before running large scrapes (rate limits,
resume behaviour, validation).
