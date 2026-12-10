// Site-wide constants used by the build and check scripts.
// If you move to a custom domain (e.g. visionforge.my), change `url` here and see
// DEPLOY.md: `npm run check` then flags canonical, og:url and share-image URLs that don't match.
export const site = {
  // The legal entity. While `ssm` is null no page may claim registration; once it is set, every
  // page footer, the privacy page and small-business must show "Vision Forge (SSM <number>)".
  business: { name: 'Vision Forge', ssm: null },

  url: 'https://tgy1221.github.io/visionforge',

  // Only these paths are published. Everything else in the repo (DEPLOY.md,
  // scripts, node_modules, ...) stays out of the deployed site.
  publish: ['index.html', 'about.html', 'factories.html', 'clinics.html', 'sellers.html', 'physical-ai.html', 'small-business.html', 'ai-ads.html', '3d-4d.html', 'interactive-3d.html', 'privacy.html', '404.html', 'robots.txt', 'blog', 'demos', 'assets'],

  // Never published, even if they sit inside a published folder.
  exclude: ['assets/.gitkeep', 'assets/tailwind.css', 'assets/og-preview.html'],

  // Sitemap entries: [path, changefreq, priority]. Every other .html page under
  // a published folder must be listed here or in `unlisted`, or the check fails.
  sitemap: [
    ['index.html', 'weekly', '1.0'],
    ['about.html', 'monthly', '0.6'],
    ['factories.html', 'monthly', '0.8'],
    ['clinics.html', 'monthly', '0.8'],
    ['sellers.html', 'monthly', '0.8'],
    ['physical-ai.html', 'monthly', '0.9'],
    ['small-business.html', 'monthly', '0.9'],
    ['ai-ads.html', 'monthly', '0.9'],
    ['3d-4d.html', 'monthly', '0.9'],
    ['interactive-3d.html', 'monthly', '0.9'],
    ['privacy.html', 'yearly', '0.3'],
    ['blog/index.html', 'weekly', '0.9'],
    ['blog/*.html', 'monthly', '0.8'],
  ],
  unlisted: ['404.html', 'assets/flag4d-demo.html', 'demos/cafe/index.html', 'demos/clinic/index.html', 'demos/clinic/treatments.html', 'demos/clinic/dentists.html', 'demos/clinic/new-patients.html', 'demos/clinic/book.html', 'demos/ads/index.html', 'demos/shop/index.html', 'demos/cafe-3d/index.html', 'demos/teh-tarik/index.html', 'demos/rainy-night/index.html', 'demos/configurator/index.html', 'demos/whatsapp/index.html', 'demos/app/index.html', 'demos/app/expo/index.html', 'demos/inspection/index.html', 'demos/growth/index.html', 'demos/districts/index.html', 'demos/character/index.html', 'demos/office-ai/index.html', 'demos/try/index.html'],

  // Honesty labels: text each page must contain.
  labelled: {
    // About carries the research and the founder's earlier work; Factories carries the AOI case.
    'about.html': ["founder's earlier work", 'Research-grade'],
    'factories.html': ["founder's earlier work"],
    'physical-ai.html': ['Research-grade', 'Illustrative example'],
    // AI video ads say plainly that they are made with AI.
    'ai-ads.html': ['AI-generated'],
    // Research results are shown as research on a public dataset, never as client work.
    '3d-4d.html': ['public NeRF-DS research dataset', 'Not client work'],
    // Demos are made-up businesses and must say so.
    // The café takes no money and its photo is AI-made.
    'demos/cafe/index.html': ['made-up business', 'no real payment', 'AI-generated'],
    // The clinic is five pages; its booking page keeps bookings in the browser and sends nothing.
    'demos/clinic/index.html': ['made-up business'],
    'demos/clinic/treatments.html': ['made-up business'],
    'demos/clinic/dentists.html': ['made-up business'],
    'demos/clinic/new-patients.html': ['made-up business'],
    'demos/clinic/book.html': ['made-up business', 'nothing is sent'],
    'demos/ads/index.html': ['made-up business', 'AI-generated'],
    // The shop demo takes no money and its photos are AI-made.
    'demos/shop/index.html': ['made-up business', 'no real payment', 'AI-generated'],
    'demos/cafe-3d/index.html': ['made-up business'],
    'demos/teh-tarik/index.html': ['made-up business'],
    'demos/rainy-night/index.html': ['made-up business'],
    'demos/configurator/index.html': ['made-up business'],
    // The 3D character is made in code and Blender, not with an AI image tool, and the page says so.
    'demos/character/index.html': ['made-up business', 'no AI image tool'],
    // The WhatsApp demo's bot is scripted, not AI.
    'demos/whatsapp/index.html': ['made-up business', 'scripted demo'],
    'demos/office-ai/index.html': ['made-up business', 'scripted demo', 'No AI runs on this page'],
    // The mobile app demo page and the Kopi Contoh app's web build it shows.
    'demos/app/index.html': ['made-up business', 'demo app'],
    'demos/app/expo/index.html': ['made-up business', 'demo app'],
    // The AOI inspection demo: a made-up factory, and its AI scores are written into the page, not computed.
    'demos/inspection/index.html': ['made-up business', 'made-up scores'],
    // The growth story: a made-up café and a made-up week, its numbers are examples, its chat is scripted, its ad and photos are AI-made.
    'demos/growth/index.html': ['made-up café', 'The numbers are examples, not results', 'AI-generated', 'scripted demo', 'no real messages are sent'],
    // The districts demo shows real places, not a made-up business: it says so, credits the map, and says heights are guessed.
    'demos/districts/index.html': ['real places', 'Map data © OpenStreetMap contributors', 'guessed'],
    // The try-it demo: the business is the visitor's own text (matched by words, never sent); its examples are made up;
    // its next step carries our real email, like small-business.
    'demos/try/index.html': ['word matching, no AI on this page', 'nothing leaves your browser', 'made-up businesses'],
  },

  // Overclaims: phrases a page must not use (case-insensitive) — physics
  // estimates are research-grade, so nothing may read as guaranteed or real.
  overclaims: {
    // The home page never promises results or ranks itself above others.
    'index.html': ['guaranteed', 'best in malaysia', 'number one', 'no. 1', 'cheapest', 'top-rated', '5-star'],
    // The audit and pilots are measured on the client's data, never promised in advance.
    'factories.html': ['guaranteed', 'never misses', 'zero escapes', '100% accurate', 'only pay if'],
    // Clinic copy never promises results or comfort, and never calls a clinic the best.
    'clinics.html': ['guaranteed', 'painless', 'cure', 'best dentist', 'no risk'],
    // Seller copy never promises reach, and never passes AI footage off as filmed.
    'sellers.html': ['guaranteed', 'go viral', 'goes viral', 'real footage', 'indistinguishable'],
    'physical-ai.html': ['real masses', 'guaranteed accuracy', 'production-ready', 'production ready'],
    // Ads never promise results or pass AI footage off as filmed.
    'ai-ads.html': ['guaranteed', 'go viral', 'goes viral', 'indistinguishable', 'real footage'],
    // 3D and motion work is measurement, not a promise of perfection or a medical tool.
    '3d-4d.html': ['guaranteed', 'perfect', 'indistinguishable', 'production-ready', 'production ready', 'medical-grade', 'clinically'],
    // 3D runs on most phones, not all, and nothing promises results.
    'interactive-3d.html': ['guaranteed', 'go viral', 'goes viral', 'any phone', 'every phone', 'all phones', 'any device', 'photorealistic'],
    // The inspection demo is made-up scores, so nothing may sound guaranteed or like the real project's result.
    'demos/inspection/index.html': ['guaranteed', 'never misses', 'zero escapes', '100% accurate', '+15%', 'production-ready', 'production ready'],
    // The growth story shows made-up numbers, so nothing may read as a promise of results.
    'demos/growth/index.html': ['guarantee', 'you will get', 'increase sales by', 'increase your sales', 'go viral'],
    // The districts demo is drawn from open map data with guessed heights: nothing may sound like a measured model.
    'demos/districts/index.html': ['accurate', 'exact height', 'survey', 'digital twin', 'to the metre'],
    // The café kitchen is pork-free, not certified: nothing may claim a certificate.
    'demos/cafe/index.html': ['halal-certified', 'halal certified'],
    // Dental advertising: no promises of results, no price offers, never "specialist".
    'demos/clinic/index.html': ['painless', 'pain-free', 'best dentist', 'guaranteed', 'specialist', 'promo', 'discount'],
    'demos/clinic/treatments.html': ['painless', 'pain-free', 'best dentist', 'guaranteed', 'specialist', 'promo', 'discount'],
    'demos/clinic/dentists.html': ['painless', 'pain-free', 'best dentist', 'guaranteed', 'specialist', 'promo', 'discount'],
    'demos/clinic/new-patients.html': ['painless', 'pain-free', 'best dentist', 'guaranteed', 'specialist', 'promo', 'discount'],
    'demos/clinic/book.html': ['painless', 'pain-free', 'best dentist', 'guaranteed', 'specialist', 'promo', 'discount'],
  },
};

// Public URL of a source path: index.html -> <url>/, blog/index.html -> <url>/blog/
export const pageUrl = (path) => `${site.url}/${path.replace(/(^|\/)index\.html$/, '$1')}`;

// URL path the site is served under on GitHub Pages ('/visionforge/').
export const basePath = new URL(`${site.url}/`).pathname;
