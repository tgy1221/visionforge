# Vision Forge

Outreach site for Vision Forge — computer vision & AI consultancy.
Live at **https://tgy1221.github.io/visionforge/**

Plain HTML pages styled with Tailwind, which is compiled at build time (no Play CDN).
GitHub Actions builds, checks and deploys every push to `main` — see [DEPLOY.md](DEPLOY.md).

This repo is public. Keep business notes (outreach templates, trackers, pricing strategy) out of it.
`npm install` turns on the git hooks in `.githooks/`, which block commits containing any word listed in the
git-ignored `.forbidden-terms` file (unpublished project names and similar; the list is never committed).

## Working on the site

```bash
npm install          # once
npm run dev          # http://localhost:4000/visionforge/ — Tailwind recompiles on save
npm test             # build _site/ and run every check CI runs
npm run preview      # serve the production build at http://localhost:4001/visionforge/
```

| What you're changing | Where |
|---|---|
| Page content | `index.html`, `blog/*.html` |
| Colours, fonts (Tailwind theme) | `tailwind.config.js` — one theme for every page |
| Share image / favicon | `assets/og.svg`, `assets/favicon.svg`, then `npm run render:images` (resvg, no browser; re-renders only what changed) and commit the PNGs |
| A new blog post | add `blog/<slug>.html` — it lands in the sitemap automatically; copy the `<head>` meta from an existing post |
| Which files get published, sitemap rules, site URL, honesty rules | `site.config.mjs` |
| The physical-AI page | `physical-ai.html`, hero animation `assets/physical-ai.js` |

## Layout

```
index.html, 404.html, blog/, assets/   the published site
robots.txt                             published as-is
site.config.mjs                        publish allow-list, sitemap rules, site URL
tailwind.config.js, src/tailwind.css   Tailwind theme + entry
scripts/build.mjs                      → _site/ (allow-listed files, compiled CSS, sitemap.xml)
scripts/check.mjs                      checks _site/ before deploy
scripts/render-images.mjs              og.svg → og.png, favicon.svg → apple-touch-icon.png
```

## What `npm run check` enforces

- every internal link, asset and `#anchor` resolves; no duplicate ids
- every sitemap page has a description, canonical URL, `og:*` tags and a PNG/JPEG share image
  (LinkedIn, X and Slack ignore SVG share images)
- every page is in the sitemap (or explicitly unlisted) and the sitemap lists only real pages
- `og.png` / `apple-touch-icon.png` match their current SVG sources
- no Tailwind Play CDN, no `.md`, `outreach/` or dotfiles in the published build
- warns (without failing) on time-sensitive copy that has gone stale, e.g. a quarter that has ended
- `physical-ai.html` keeps its honesty labels and avoids listed overclaims (`site.config.mjs`)
- no published file contains a word from `.forbidden-terms` (skipped with a notice when the list is absent, as in CI)
