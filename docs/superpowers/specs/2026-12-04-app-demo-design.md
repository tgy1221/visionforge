# Mobile app demo (Kopi Contoh loyalty app) — design (2026-12-04)

Size: a project (a real Expo app, its web build, a demo page around it, site wiring). Builder calls are marked "(call)".

## Why
Every small-business package should have a demo a prospect can click. The Mobile App MVP package (RM 7,000: iOS +
Android from one codebase, React Native + Expo, up to 8 screens, authentication + push notifications, Firebase or a
custom backend, app store submission, 14–21 days) is the only one with none. A café owner should get it in under a
minute: "my regulars order ahead and collect stamps on their phone, and when I tap Ready, their phone tells them."

Yuan picked the café loyalty app over a workshop app, and picked **a real Expo app** over a plain web page that only
looks like one: the demo is built with the same tools a client's app is built with.

## Goals
- A real React Native + Expo app for **Kopi Contoh** (the café of `demos/cafe/`), with **8 screens**, the package's
  limit:
  - Customer (6): 1 **Sign in** (email, then a code), 2 **Home** (stamp card, current order, latest promo),
    3 **Menu**, 4 **Cart & pickup** (quantities, pickup time, total, "Pay at the counter"), 5 **Order status**
    (received → preparing → ready → collected), 6 **Rewards** (stamps, redeem a free drink).
  - Staff (2): 7 **Orders** (incoming orders; Start, Ready, Collected), 8 **Stamps & promos** (stamp a walk-in
    visit, send a promo notification).
- A demo page, `demos/app/`, that shows the app's web build twice, side by side: **the customer's phone** and **the
  café's phone (staff)**. When staff tap Ready, a "Your order is ready" notification slides into the customer's
  phone. When staff send a promo, it arrives the same way.
- The same code also runs on a real phone in Expo Go (iPhone or Android), with both sides in one app and a switch
  between them (Yuan, 2026-12-04: "Yes, phone too"). Yuan checks it once on his own phone.
- The app's source code lives in this public repo, and the demo page links to it: proof of "you own the code".
- Works on a 320 px phone, keyboard and screen reader friendly, honest labels everywhere.

## Non-goals
Real accounts, a real backend (Firebase or other), real push notifications, real payments, App Store or Play Store
listings, store builds (native iPhone or Android binaries), a public Expo Go QR code or EAS updates on the site (both need
an Expo account: a sign-up, Yuan's call, maybe later), saved state between visits (call), Malay or Chinese screens,
orders flowing into the shop or WhatsApp demos.

## Anti-goals
- Looking like any real coffee chain's app: no copied layout, colours or names. Kopi Contoh's own browns and cream.
- Phone numbers anywhere: sign-in is email only (site rule "email first, no phone"). No `tel:`, `sms:` or WhatsApp
  links.
- Collecting real data: the email field is prefilled with an `example.com` address, nothing is sent anywhere, and the
  "code" is shown on screen.
- Overclaiming: the page never says the app is on the App Store or Play Store. It says this is the web build of the
  app's code, and that a real build adds a backend, real push and store submission.
- Prices or facts the café page does not state. Promos are labelled as examples the owner would write.

## Constraints
- Site rules (repo CLAUDE.md): "Contoh" names, the "made-up business" banner, `noindex`, unlisted in
  `site.config.mjs`, contact links to `hello@example.com`, nothing private in the repo, words in `.forbidden-terms`
  never in the repo or the site.
- Static site on GitHub Pages under `/visionforge/`: no server, no API keys.
- CI runs `npm test` on Node 26 and must not need Expo's packages: only the committed web build is published.
- This Mac: short on memory (check before installing or exporting), about 19 GB of disk free, Node 25.
  Expo SDK 58 (current) supports Node 22, 24 and 26, not 25.
- Motion only under `prefers-reduced-motion: no-preference`.

## Approaches
- A. A plain web app in a phone frame, built like the WhatsApp demo (no framework). Lightest and fits every check,
  but it is not the code a client would get. Recommended by Claude.
- **B. A real Expo app, exported for the web (picked by Yuan, 2026-12-04).** React Native + Expo Router, the same
  stack the package sells. Its web build is committed under `demos/app/` and shown in two iframes. Costs: about
  0.5 GB of packages in its own folder, a bundle of roughly 1 MB, a build step that must be re-run by hand, and the
  Node version question above.
- C. A plus "Add to home screen" (an installable web app with an offline cache). A small wow, but the cache can serve
  stale pages after updates and real push still needs a server. Not now.

## How (calls)

### Files
- `apps/kopi-app/`: the Expo project (call: JavaScript, not TypeScript, to match the repo and let `node:test` import
  the logic). Its own `package.json`, `package-lock.json` and `.gitignore` (`node_modules/`, `.expo/`, `dist/`). Not
  published (`site.config.mjs` publishes only listed paths).
  - `app/`: Expo Router screens: `(customer)/` with the 6 customer screens, `(staff)/` with the 2 staff screens.
  - Which side shows: in the demo page's iframes the URL fixes it (`?side=customer` or `?side=staff`) and the switch
    is hidden. Everywhere else (a phone in Expo Go, or the web build opened on its own) a small "Customer · Café
    staff" switch at the top flips between the two sides of one app (call).
  - `lib/`: pure modules, no React, no DOM, no clock (`now` is passed in): café data, stamps, orders, pickup slots,
    the shared-state reducer. Imported both by the app and by `scripts/lib/app-demo.test.mjs`.
  - `README.md`: what it is (a demo for a made-up café), how to run it on your own phone with Expo Go
    (`npx expo start`, scan the QR code on the same Wi-Fi; no account needed), and what a store build would add.
- `demos/app/index.html`: the demo page (own `<style>`, like `demos/whatsapp/`).
- `demos/app/expo/`: the committed web export (`expo export --platform web`, web output "single", base URL
  `/visionforge/demos/app/expo`). The export's `index.html` carries a hash of the app's source files in a
  `<meta name="source-hash">` tag (call: not a `.json` file, which the site check rejects in the built site).
- `scripts/lib/app-demo.test.mjs` and `scripts/lib/app-demo-page.test.mjs`.

### Toolchain (calls)
- Expo SDK 58 with Expo Router, `react-native-web`, system fonts (no font download).
- Approving this design approves `npm install` inside `apps/kopi-app/` (about 0.5 GB from the npm registry). Nothing
  is installed at the repo root.
- Node: try the install and export on the Mac's Node 25 first (Expo's Node range is advisory to npm). If Expo
  refuses, ask Yuan before installing Node 24 (a download).
- Re-export by hand after any change to `apps/kopi-app/` (`npm run export:web` inside it). A test fails when the
  source hash in the export's `index.html` no longer matches the source, so a stale build cannot be deployed.
- Before committing the export, run the leak guard over it like any other file (the hooks already scan staged files).

### Facts the app uses (copied once into `lib/cafe.js`; a test checks them against `demos/cafe/`)
- Menu: Kopi O RM 3.50 · Kaya butter toast RM 6.00 · Flat white RM 11.00 · Half-boiled eggs RM 4.50 · Pandan chiffon
  RM 7.50 · Iced teh tarik RM 5.00.
- Hours: Monday 7.30am–6pm, Tuesday closed, Wednesday to Friday 7.30am–6pm, Saturday and Sunday 8am–8pm.
- Taman Contoh, Selangor (made up). Staff name on the café's phone: "Mei, Kopi Contoh team" (as in the WhatsApp demo).
- Loyalty (new, made up, stated on the Rewards screen and the demo page): 1 stamp per collected order, plus a stamp
  staff can give for a walk-in visit; 10 stamps = a free Kopi O or Iced teh tarik (call). The visitor starts with
  4 stamps (call), so the reward is reachable in a short visit.
- Pickup time: every 15 minutes, from 30 minutes after now, within opening hours; when the café is closed or today
  has no slot left, the next open day's first slots (same rule as the WhatsApp demo).
- Promos: two ready-made examples ("Pandan chiffon 20% off this weekend", "New: iced teh tarik is back") and a
  free-text box, all labelled as examples the owner writes. Typed text stays in the browser.

### One state, two ways to share it (call)
- The reducer in `lib/` is the same everywhere. Only the way state is shared changes, picked by platform:
  - **On a phone (Expo Go):** one in-memory store inside the app. Both sides read it, so tapping Ready on the staff
    side and switching back shows the notification on the customer side.
  - **On the web (the demo page):** each phone is its own iframe running the same build, as below.
- On the web, each phone is its own iframe running the same build. They talk over a `BroadcastChannel` whose name carries a
  random id the page passes to both iframes (call), so other open tabs never join in. State lives in memory (no
  storage). A phone that loads second asks the other for the current state. "Start over" on the page resets both.
- The staff phone starts with two example orders from other customers ("Siti Contoh", "Wei Jie Contoh") so it is
  never empty (call).
- Refreshing a sub-screen of the app directly shows the site's 404 page. Only someone who opens the build on its own
  can hit this; the demo page always loads the app's start screen (call: accepted).
- One reducer in `lib/` applies every action (sign in, add to cart, place order, start, ready, collected, stamp,
  redeem, send promo), so both phones always agree and the tests can replay any sequence.
- Order numbers like "K-1043" (call). Orders never move on by themselves: nothing happens until someone taps
  (call), so the visitor controls the story.

### Sign in (screen 1)
Email field prefilled with `you@example.com` → "Send code" → "Demo: your code is 2468. A real app emails it." →
enter the code → Home. Any email works; nothing is sent. The staff phone opens already signed in as Mei.

### Notifications
- On the customer's phone, an in-app banner slides down from the top: "Kopi Contoh · now — Order K-1043 is ready.
  Show this screen at the counter." Tapping it opens Order status. It is announced to screen readers (a polite live
  region).
- On a phone in Expo Go it is the same in-app banner (real push needs a store or development build).
- The demo page says once: in a real build these are push notifications to iPhone and Android, sent through Expo's
  push service.

### The demo page (`demos/app/`)
- Banner: "Demo by Vision Forge — a made-up business, not a real one." plus "Back to Vision Forge →".
- Intro: kicker "Mobile app · demo", a short headline and lede (copy left to the builder), then the two phones.
- Wide screens: two phones side by side, labelled "Customer's phone" and "Café's phone (staff)". Phones (below about
  900 px): one phone at a time with a two-tab toggle, and a dot on the other tab when something new arrives there.
- Below: "What the package includes, and what this demo shows", one line per package bullet (one codebase for iPhone
  and Android: this is its web build, and the same code runs on phones in Expo Go; up to 8 screens: all 8 are here; sign-in and push: shown, not real; backend:
  in a real build Firebase or our own, here it lives in your browser; store submission: done for you, not shown).
- "See the app's code on GitHub →" to `apps/kopi-app/` in this repo.
- Each iframe has a title. The page itself makes no network calls of its own.

### Site changes
- Small-business Demos section: a fifth card, "Mobile app" with "Matches: Mobile App MVP", iframe preview like the
  others (lazy-loaded); on wide screens it spans both columns of the 2 × 2 grid (call).
- Café demo: a "Get the Kopi Contoh app (demo) →" link to `demos/app/` (call: next to the WhatsApp link).
- `site.config.mjs`: `demos/app/index.html` and `demos/app/expo/index.html` unlisted; both labelled
  (`'made-up business'` and `'demo app'`). The export's `index.html` template (Expo's `public/index.html`) carries
  `noindex`, the labels and a slim "Demo app for a made-up business · Vision Forge" strip, so the build also stands
  alone if opened directly (call).

### Tests (node:test)
- Stamps: a collected order adds one; walk-in stamps add one; 10 unlocks the reward; redeeming takes 10 and never
  goes below 0.
- Orders: the lifecycle only moves forward (received → preparing → ready → collected); totals are right in sen; the
  ready action creates exactly one notification for that order's customer.
- Pickup slots: Tuesday is never offered; slots are 15 minutes apart, at least 30 minutes ahead, inside hours.
- Facts: every menu price and the hours match `demos/cafe/`.
- The reducer: two phones replaying the same actions end in the same state; one store holding both sides (the
  phone case) gives the customer the ready notification; unknown or stale actions change nothing.
- Guards: no phone number in any string of `lib/` or `app/` (`findPhoneNumbers`); names are "Contoh"; the app's own
  source makes no `fetch` and uses no storage.
- Build: the export's `source-hash` matches the hash of the current source; its `index.html` has `noindex` and
  the labels.
- Page: `noindex`, labels, iframe titles, the GitHub link, local scripts only; small-business has 5 demo cards (the
  small-business and WhatsApp page tests that count 4 are raised to 5); the café links to `demos/app/`.

### Checking on a real phone
- The builder runs `npx expo start` on the Mac; Yuan installs the free Expo Go app (no account) and scans the QR
  code on the same Wi-Fi. If macOS asks to allow incoming connections for Node, that click is Yuan's.
- He walks one order through: sign in, order, switch to staff, Ready, switch back, see the notification, collect,
  see the stamp. Anything that breaks is fixed before the final review. The Mac has no iPhone or Android simulator,
  so this is the only device check.

## Left to the builder
Exact copy, screen layouts and styles within the café's colours, icons (drawn or from `@expo/vector-icons`),
animation details, the order of tabs, the source-hash method, and how the page lays out the package lines.
