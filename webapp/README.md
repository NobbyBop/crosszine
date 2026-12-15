# CrossZine webapp

CrossZine turns fresh crossword puzzles into small print-and-fold zines. This is
an entirely static, browser-based app when hosted on GitHub Pages. The Node
server remains available for local development and LAN preview.

## Features

- Generate an 8-puzzle mini zine (9×9), a 4-puzzle folded book (12×12), or a
  single full-page puzzle (15×15).
- Print-ready Letter layouts, with fold and duplex instructions.
- QR answer keys that work without a backend. The compressed puzzle is in the
  QR URL; the clue bank and answer grid ship as static assets.
- Tap a clue on an answer page to reveal its answer and letters in the grid.

## Run locally

From the repository root:

```sh
node webapp/server.mjs
```

Visit <http://localhost:4173>. The local server is needed for clean route
handling and serves the same browser-side generator and answer-key flow as the
Pages build. For a production-like static build:

```sh
BASE_PATH=/crosswords/ node webapp/static.mjs
```

The generated site is written to `webapp/dist/`. Serve that directory with a
static HTTP server (`node webapp/server.mjs` for local dev); opening
`index.html` as a `file://` URL loads the styles but the clue-bank fetch
needs HTTP.

## GitHub Pages

The workflow at `.github/workflows/pages.yml` builds and deploys on each push
to `main`. It builds with the repository-name base path, as required for a
project Pages URL (`https://<owner>.github.io/<repository>/`). To activate it,
open **Settings → Pages** in the repository and choose **GitHub Actions** as
the build and deployment source.

### Later: custom domain

When ready to switch to `crosszine.nickmirig.com`:

1. Add `crosszine.nickmirig.com` as the Pages custom domain in the
   repository's **Settings → Pages**.
2. At the DNS provider, create a CNAME from `crosszine` to
   `NobbyBop.github.io` (confirm the account's GitHub Pages host if it differs).
3. The workflow builds at `/` for the custom domain. Keep this root base path
   while the domain is connected.
4. Enable **Enforce HTTPS** in Pages settings after GitHub verifies DNS. DNS
   and certificate changes can take time to propagate.

## Clue bank and attribution

The static build includes `clue-db/clues.json`, adapted from
[John Resig's NYT crossword archive](https://github.com/jeresig/nyt-crossword)
(1996–2012). See [`../clue-db/README.md`](../clue-db/README.md) for its source,
transformation and regeneration notes. The original project license and
attribution should be reviewed before public deployment.

## Print notes

Choose a form factor and generate the puzzles. The generated fixed-size SVG
pages are shown on the Generate page as a preview. **Print Zine** opens the
browser's native print dialog for those same SVG pages; Ctrl/Cmd+P and the
browser's Print command use them too. Full Page is one sheet; Mini and Book
are two. The SVGs use fixed Letter dimensions and vector text/lines, avoiding
raster capture and PDF-viewer dependencies.

In the print dialog choose US Letter portrait, Actual Size / 100%, and duplex
flip on the long edge. Browser print dialogs and physical printers can still
apply margins or scaling differently, so the web app cannot guarantee
identical physical output across every device; inspect the preview and test
fold a sheet before a batch. QR images are still loaded from the external QR
Server API, so they require internet access and the answer URLs are sent to
that service.

## Implementation notes

- `app.js` contains the UI, static route handling and QR token decoder.
- `generate.mjs` implements the word-placement and dense slot-fill generators.
- `static.mjs` copies the production assets and clue bank to `dist/` and emits
  direct-route entrypoints for GitHub Pages.
- `server.mjs` is an optional Node development server; it is not deployed to
  GitHub Pages.
