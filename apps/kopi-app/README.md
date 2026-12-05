# Kopi Contoh app (demo)

A demo mobile app by [Vision Forge](https://tgy1221.github.io/visionforge/) for **Kopi Contoh, a made-up café**
("contoh" is Malay for "example"). It shows what the Mobile App MVP package builds: one React Native + Expo codebase
for iPhone and Android. Nothing here is a real business, and nothing is sent anywhere.

Try it in the browser: [tgy1221.github.io/visionforge/demos/app/](https://tgy1221.github.io/visionforge/demos/app/)
shows the customer's phone and the café's phone side by side.

## The 8 screens

Customer (6): **Sign in** (email, then a code shown on screen), **Home** (stamp card, current order, latest promo),
**Menu**, **Cart & pickup** (quantities, a pickup time inside opening hours, the total, pay at the counter),
**Order status** (received → preparing → ready → collected) and **Rewards** (10 stamps = a free drink).

Café staff (2): **Orders** (move each order to the next step) and **Stamps & promos** (a stamp for a walk-in visit,
promos sent to the customer's phone).

When the café marks an order ready, the customer's phone shows an in-app notification banner.

## Run it on your phone

1. Install **Expo Go** from the App Store or Google Play. No account is needed.
2. On a computer on the same Wi-Fi, in this folder: `npm install`, then `npx expo start`.
3. Scan the QR code: with the Camera app on iPhone, or from inside Expo Go on Android.

On a phone one app holds both sides: the "Customer · Café staff" switch at the top flips between them.

## How it is built

- `app/`: the screens (Expo Router). `components/`: the store, the shared look, the banner and the side switch.
- `lib/`: plain JavaScript with no React: the café's facts, pickup times, and one reducer that applies every action
  (sign in, add to cart, place order, each order step, stamps, redeem, promos). Tests for it live in the site repo's
  `scripts/lib/app-demo.test.mjs`.
- On the demo web page each phone is its own iframe; they share state over a `BroadcastChannel` named after a random
  room id, so other tabs never join in. On a phone there is one store in memory. Nothing is saved.

## Rebuild the web copy

`npm run export:web` exports the web build into the site's `demos/app/expo/` and stamps it with a hash of this
source, so the site's tests notice when the copy is stale.

## What a real build adds

- A backend, such as Firebase or our own server, so orders and stamps live on a server instead of in one phone.
- Real sign-in emails and real push notifications to iPhone and Android, sent through Expo's push service.
- App Store and Google Play builds and submission.

The client owns the code.
