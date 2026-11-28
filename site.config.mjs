// Site-wide constants used by the build and check scripts.
// If you move to a custom domain (e.g. visionforge.my), change `url` here —
// `npm run check` will then flag every hard-coded old URL left in the HTML.
export const site = {
  url: 'https://tgy1221.github.io/visionforge',

  // Only these paths are published. Everything else in the repo (outreach/,
  // DEPLOY.md, scripts, node_modules, ...) stays out of the deployed site.
  publish: ['index.html', '404.html', 'robots.txt', 'blog', 'assets'],

  // Never published, even if they sit inside a published folder.
  exclude: ['assets/.gitkeep', 'assets/tailwind.css', 'assets/og-preview.html'],

  // Sitemap entries: [path, changefreq, priority]. Every other .html page under
  // a published folder must be listed here or in `unlisted`, or the check fails.
  sitemap: [
    ['index.html', 'weekly', '1.0'],
    ['blog/index.html', 'weekly', '0.9'],
    ['blog/*.html', 'monthly', '0.8'],
  ],
  unlisted: ['404.html', 'assets/flag4d-demo.html'],
};

// Public URL of a source path: index.html -> <url>/, blog/index.html -> <url>/blog/
export const pageUrl = (path) => `${site.url}/${path.replace(/(^|\/)index\.html$/, '$1')}`;

// URL path the site is served under on GitHub Pages ('/visionforge/').
export const basePath = new URL(`${site.url}/`).pathname;
