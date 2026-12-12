# AGENTS.md — crosswords project root

**End goal:** a webapp that outputs printable, pocket-sized crosswords
for making zines. The scraper is only the data-acquisition subsystem;
don't mistake extracting puzzles for the product.

## Layout

```
puzzles/<N>/        extracted puzzle data (fixtures 7–9; bulk output regenerable)
scraper/            Node scraper app — see scraper/AGENTS.md for scrape ops
webapp/             (planned) printable pocket-crossword webapp
README.md           project overview/status
```

## Routing

- Scrape/extraction tasks → follow `scraper/AGENTS.md`.
- Puzzle format changes → update both `puzzles/` consumers and the
  format docs in `scraper/README.md` + root `README.md`.
- Webapp/print work → new `webapp/` package; keep print output
  pocket-sized by default (small page, readable clue type, answers
  separable from the puzzle page).

## Conventions

- Run scraper commands from `scraper/` (`cd scraper && npm i`, then
  `node decrypt.mjs ...`); default output is repo-root `puzzles/`.
- Never commit `node_modules/`. Bulk puzzle output is regenerable —
  confirm before committing large batches; keep small fixtures.
- Validate any data-format change against puzzle 7
  (grid starts `GIST#ACHE#APP`, 1-Across "Essence").
