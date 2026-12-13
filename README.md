# CrossZine — pocket crosswords for zines

CrossZine makes fresh crossword puzzles and turns them into **printable,
pocket-sized crossword zines** you can fold and share.

## Documentation map

- [`webapp/README.md`](webapp/README.md) — v1 features, local run, print
  workflow, GitHub Pages deployment, and future custom-domain steps.
- [`clue-db/README.md`](clue-db/README.md) — clue-bank source, attribution,
  adaptation, and regeneration.
- [Boatload Puzzles scraper](https://github.com/NobbyBop/boatloadpuzzles-scraper)
  — separate private repository with scraper code and operating instructions.

## Project layout

```
webapp/    static crossword-zine app and GitHub Pages build
clue-db/   clue bank adapted from John Resig's NYT archive
```

## Status

- [x] **Static webapp** — browser-side puzzle generation and interactive
  answer keys, without a runtime backend.
- [x] **Zine generator** — `/create` composes fresh puzzles in three print
  formats and includes QR answer keys.
- [x] **GitHub Pages workflow** — deploys from `main` using GitHub Actions.
- [ ] **Physical print validation** — test fold, imposition, and clue
  readability on physical printers before production.

## Run locally

Start the local development server (Node 18+; no runtime dependencies):

```sh
node webapp/server.mjs
```

Open <http://localhost:4173> and visit `/create` to generate a zine. Test-fold
one sheet before printing a batch. For the deployed static site, Pages setup,
and custom-domain configuration, see [`webapp/README.md`](webapp/README.md).

## Puzzle generation and QR answer keys

Fresh puzzles use a word-to-clue bank adapted from
[John Resig's public NYT crossword archive](https://github.com/jeresig/nyt-crossword)
(1996–2012). `clue-db/build.mjs` regenerates `clue-db/clues.json`; the raw TSV
is not included. See [`clue-db/README.md`](clue-db/README.md) for attribution
and transformation details.

The deployed app runs dense slot-fill generation in the browser. It creates a
rotationally symmetric black-square pattern, then fills checked 3–8 letter
slots using a backtracking constraint solver; placement is available as a
fallback. The form factors are mini (eight 9×9 puzzles), pocket (four 12×12
puzzles), and full page (one 15×15 puzzle).

Puzzles are generated client-side and are not written to disk. Each QR code
contains a compact, gzip+base64url-encoded token with the grid and clue-bank
references. Scanning it reopens that puzzle's answer key without an API or
saved puzzle archive.

For Boatload extraction, use the separate private
[boatloadpuzzles-scraper repository](https://github.com/NobbyBop/boatloadpuzzles-scraper).
