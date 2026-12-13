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
- Standalone answer pages for the small fixture set included in `puzzles/`.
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
static HTTP server; do not open `index.html` directly as a `file://` URL.

## GitHub Pages

The workflow at `.github/workflows/pages.yml` builds and deploys on each push
to `main`. It builds with the repository-name base path, as required for a
project Pages URL (`https://<owner>.github.io/<repository>/`). To activate it,
open **Settings → Pages** in the repository and choose **GitHub Actions** as
the build and deployment source.

### Later: custom domain

When ready to switch to `crosszine.nicholasmirigliani.com`:

1. Add `crosszine.nicholasmirigliani.com` as the Pages custom domain in the
   repository's **Settings → Pages**.
2. At the DNS provider, create a CNAME from `crosszine` to
   `NobbyBop.github.io` (confirm the account's GitHub Pages host if it differs).
3. Change the workflow's `BASE_PATH` to `/` so assets and routes use the domain
   root instead of `/crosswords/`.
4. Redeploy and enable **Enforce HTTPS** once GitHub verifies the DNS record.

The custom domain must be entered in the Pages settings before the deployment
workflow generates a root-path `CNAME` file; do not add a CNAME file until the
domain is intentionally being configured.

## Clue bank and attribution

The static build includes `clue-db/clues.json`, adapted from
[John Resig's NYT crossword archive](https://github.com/jeresig/nyt-crossword)
(1996–2012). See [`../clue-db/README.md`](../clue-db/README.md) for its source,
transformation and regeneration notes. The original project license and
attribution should be reviewed before public deployment.

## Print notes

Choose the desired form factor, generate, and use the **Print zine** button.
Use US Letter portrait, duplex printing, flip on the long edge, 100% scale, and
leave the browser's margins at their defaults. Preview and test-fold a sheet
before printing a batch; printers vary in how they handle borderless regions
and scaling. QR code images are currently requested from the external QR Server
image API, so QR generation needs an internet connection and sends each
answer URL to that service.

## Implementation notes

- `app.js` contains the UI, static route handling and QR token decoder.
- `generate.mjs` implements the word-placement and dense slot-fill generators.
- `static.mjs` copies the production assets, fixture puzzles and clue bank to
  `dist/` and emits direct-route entrypoints for GitHub Pages.
- `server.mjs` is an optional Node development server; it is not deployed to
  GitHub Pages.
