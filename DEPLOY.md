# Deploying Vision Forge

## How it works

`.github/workflows/deploy.yml` runs on every push and pull request:

1. `npm ci`
2. `npm run build` — copies only the allow-listed site files into `_site/`, compiles Tailwind,
   generates `sitemap.xml` (each page's `<lastmod>` is its last git commit)
3. `npm run check` — fails the run on broken links, missing share/SEO metadata, stale PNGs, etc.
4. On `main` only: uploads `_site/` and deploys it to GitHub Pages

A failed check means nothing is deployed and the previous version stays live.
Pull requests get the build and the checks but never deploy.

## One-time switch (from the old branch build)

The site used to be published by GitHub's "Deploy from a branch" (legacy) build, which served
every file in the repo — including `outreach/` and this file. Pages must be pointed at the
workflow **before** the first push of this pipeline, otherwise the legacy build would publish
the new source tree, which no longer contains compiled CSS:

```bash
gh api repos/tgy1221/visionforge/pages --method PUT --field build_type=workflow
```

(Same as repo Settings → Pages → Source → "GitHub Actions".) Then push `main` and watch the
run under the Actions tab.

To roll back: `gh api repos/tgy1221/visionforge/pages --method PUT --field build_type=legacy`
— but the legacy build cannot compile Tailwind, so revert the pipeline commit first.

## Custom domain (later)

To serve the site from a domain such as `visionforge.my` (registered 2026-04-03, currently an empty
hosting page; confirm you own it first):

1. `site.config.mjs` → `url: 'https://visionforge.my'`; put the domain back on `assets/og.svg`
   and run `npm run render:images`
2. `404.html` → `<base href="/" />`
3. Replace the old URL everywhere it's hard-coded (canonical, `og:*`, JSON-LD, `robots.txt`):
   `grep -rl "tgy1221.github.io/visionforge" index.html blog robots.txt`
   — then `npm test` fails on any canonical, `og:url` or share-image URL you missed
4. Set the domain on GitHub (Actions deploys ignore a `CNAME` file):
   `gh api repos/tgy1221/visionforge/pages --method PUT --field cname=visionforge.my`
5. DNS: apex `A` records → GitHub Pages IPs, `www` `CNAME` → `tgy1221.github.io`

## Booking flow

The contact section embeds Cal.com event `tgy1221/discovery` (checked live 2026-11-28). If the
embed shows blank, confirm the event type slug in Cal.com is exactly `discovery`.
