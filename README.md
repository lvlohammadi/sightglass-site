# sightglass-site

The website for [Sightglass](https://github.com/lvlohammadi/sightglass), a macOS menu bar monitor: the landing page, install guide, tutorials, feature list, benchmarks and comparison, changelog, downloads, and the full documentation.

## Build and preview

Needs Node.js 22.23.4 or later (Astro 7's minimum) and git.

```bash
npm ci && npm run build      # builds the whole site into dist/
npm run preview              # serves dist/ at http://localhost:4321/
```

`npm run build` first runs `npm run docs`, which clones the Sightglass wiki at the commit pinned in `sources.json` (into `.cache/`) and fetches the app's `CHANGELOG.md` at its pinned commit, so a clean clone needs network access for that step. `npm run dev` does the same and starts a live-reloading server.

| Command | What it does |
|---|---|
| `npm run docs` | Regenerates `src/content/docs/docs/` (34 pages), the docs sidebar and `src/content/docs/changelog.md` from their sources |
| `npm run build` | `docs`, then the static build with the offline search index |
| `npm run check` | Checks `dist/`: internal links and anchors, image alt text, one `h1` per page, and that no page loads anything from another host. `npm run check -- --external` also requests every external link |
| `npm run releases` | Refreshes `src/data/releases.json` (release files, sizes, SHA-256) from GitHub's API; run after a release |
| `npm run images -- <folder>` | Re-creates the WebP images in `public/img/` from the app repository's `docs/screenshots/` |

## One source of truth

Nothing in the documentation is edited here. `scripts/build-docs.mjs` turns every page of the [wiki](https://github.com/lvlohammadi/sightglass/wiki) into a docs page (wiki links become site links; the wiki's sidebar becomes the docs sidebar) and the repository's `CHANGELOG.md` into the changelog. To change the docs, edit the wiki, then move the pinned commit in `sources.json`. For local work against checkouts instead of the pinned commits:

```bash
WIKI_DIR=../sightglass-wiki APP_DIR=../sightglass npm run dev
```

The landing page, install guide, tutorials, features, benchmarks, download, privacy and licence pages are written for the site and checked against the wiki and the code. Product images are drawn by the app from demo data.

## Why Astro with Starlight

- **Static output, no runtime.** Every page is plain HTML and CSS. Reading needs no JavaScript; scripts are limited to the search box and a Copy button.
- **Docs and a designed landing page in one build.** Starlight gives the docs a sidebar, page navigation, a table of contents and accessible defaults; the landing page is a hand-built Astro page with its own layout, sharing the same tokens.
- **Search that works offline.** Starlight indexes the site with Pagefind at build time; the index ships with the site and runs in the browser. No search service.
- **Nothing from other hosts.** No web fonts (the system font, as in the app), no analytics, no CDN. `npm run check` fails the build if any page loads a resource from another host.
- **Served from the root.** On Vercel the production host is read from the build environment; for a custom domain build with `SITE_URL=https://example.org npm run build`, and set `SITE_BASE=/path/` only to serve under a path.
- **Current and maintained.** Astro 7 and Starlight 0.43, MIT licensed.

## Design

Colours, type, spacing, radii and motion come from `docs/DESIGN.md` in the app repository and live in `src/styles/tokens.css`: the window and surface colours, the text levels, the accent, and one hue per resource. The site follows the system's light or dark setting and nothing else. The glyph (a ring with one wave below centre) and the favicon are drawn from the app's own icon sources. Motion is limited to a gentle glyph wave and a fade on scroll where the browser supports scroll-driven animation; both are off under Reduce Motion.

## Layout

```
src/pages/index.astro        landing page (src/layouts/Site.astro, src/styles/site.css)
src/content/docs/            install, tutorials/, features, benchmarks, download, privacy, licence
src/content/docs/docs/       generated from the wiki (not committed)
src/data/                    releases.json, comparison.json, benchmarks.json, images.json
benchmarks/                  measure-monitor.sh, summarise.mjs, results/ (raw runs, log, settings)
scripts/                     build-docs.mjs, check-site.mjs, refresh-releases.mjs, optimise-images.mjs
public/img/                  optimised screenshots (WebP, two widths each)
```

## Publishing

Not published yet. When it is, a GitHub Actions workflow will run `npm ci && npm run build && npm run check` and deploy `dist/` to GitHub Pages.

## Licence

MIT, see [LICENSE](LICENSE). Sightglass itself is MIT as well.
