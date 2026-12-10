# "Why Vision Forge?" on the home page — design

Date: 2026-12-10 · Branch: `why-us`, cut from `front-door` (goes live after it) · Size: small change

## Intent

A visitor comparing us with other companies should see, in one place, why to pick Vision Forge: reasons they can
check today, plus the questions worth asking anyone they hire. The aim is more enquiries. Yuan asked for reasons
"compared to other company", to "gain more sales more visibility", and added two: we make ads and interactive media
that help a business stand out, and we help with Google reviews and Xiaohongshu (小红书), where more and more
customers look.

## Goals, non-goals, anti-goals

- Goal: one section on the home page with six reasons and six questions; a link to it from each door page.
- Goal: every claim is already true on the site today (a demo, a package line, the FAQ, the About page).
- Non-goal: new packages or prices, BM or 中文 pages, a new nav item, structured data for the new questions.
- Anti-goal: naming or describing any other company; promising sales, reach or rankings; "best", "No. 1",
  "guaranteed"; anything that reads like bought or written reviews.

## Approaches

1. **Chosen: widen the home's "Do it yourself, or us?" section into "Why Vision Forge?"** It already holds the DIY
   note and "How we work"; the reasons and questions are where the visitor decides. The home stays under its
   800-word limit.
2. A separate "Why us" page: fewer people reach it, and it repeats the home.
3. Build on `main` now: the front-door branch replaces the home page, so this would be lost or conflict.

## The section (home, replaces "Do it yourself, or us?" + "How we work")

- `<section id="why">`, same ink surface and layout as today; index label `02 / Why us`.
- h2 **Why Vision Forge?**
- Intro (keeps the DIY note the tests pin): "A lot of this you can now do yourself with AI tools, and each page says
  which parts. Here is what you get with us, and you can check every point today."
- Six reasons, in this order (h3, one line, one link where there is proof):
  1. **Try it before you pay** — Working demos you can click, not screenshots: a café, a clinic, a shop, ads and more.
     → "See the demos" `small-business.html#demos`
  2. **Get found on Google and Xiaohongshu** — Your Google Maps listing filled in, a review QR card for real
     customers, and ads in 中文 sized for Xiaohongshu (小红书). → "See the Google Listing Starter"
     `small-business.html#packages`
  3. **Stand out with ads and 3D** — AI video ads with a character made for you, and menus and products people can
     turn in 3D. → "See the AI ads" `ai-ads.html`
  4. **Built to turn visitors into customers** — Ad, page, WhatsApp, ordering and booking, built by one team to work together.
     → "See a café's week" `demos/growth/`
  5. **Fixed price, and it's yours** — Agreed in writing, half to start and half when it goes live. You get the
     code and 30 days of support.
  6. **Real AI skills behind it** — Led by a PhD candidate at Monash and Carnegie Mellon's AirLab. → "About us"
     `about.html`
- h3 **Questions to ask anyone you hire, including us**, as a definition list, in this order:
  - Can I try a working version first? — For most packages, yes: look for the demo links on each page.
  - Is the whole price in writing before you start? — Yes. Half to start, half when it goes live.
  - Will I own what you make? — Yes. Once it's paid, we assign you the rights we hold, in writing.
  - Does it bring customers in, or only look nice? — The café's week demo follows one customer from an ad to her
    review.
  - Who looks after it afterwards? — We do: 30 days of support, then a care plan you can cancel any month.
  - Do you buy or write reviews? — Never. We help your real customers leave one, with no reward attached.

Changed after the final review: reason 1 and the first answer no longer say every package has a demo (factory
packages have none); reason 4's heading no longer reads as a promised outcome; the fourth answer points at the one
demo that follows a customer in.

## Elsewhere

- Each door page's "Do it yourself, or us?" box (`small-business`, `clinics`, `sellers`, `factories`) ends with a
  link "Why Vision Forge? →" to `index.html#why`. Its three headings stay as they are.
- `ai-ads.html`: the line "cuts for phones and mall screens" names where phone cuts go: "cuts for phones (TikTok,
  Instagram and Xiaohongshu) and mall screens". This backs reason 2.
- `site.config.mjs` overclaims gain an `index.html` entry: guaranteed, best in malaysia, number one, no. 1, cheapest,
  top-rated, 5-star.

## Tests (TDD)

- Home: `#why` exists with that h2, the six reason h3s in order, the six questions in order, the reviews answer
  starting "Never.", and every link in `#why` pointing at a page in the build (and anchors that exist).
- Home: existing "short" (≤ 800 visible words) and "DIY note" tests still pass.
- Door pages: each `[data-diy]` box has one link to `index.html#why`; the three-heading test still passes.
- `ai-ads.html` names Xiaohongshu in the phone-cuts line.
- `npm test` green (unit tests, build, check with the new overclaims).

## Left to the builder

Card grid breakpoints and spacing (reuse `hairline-grid` as "How we work" does), the definition-list styling within
the design system, link styling (the site's existing underlined links).

## My calls (Yuan can change any)

- Merged Yuan's two additions into reasons 2 and 3, so there are still six.
- No new Xiaohongshu package or price: the claim rests on the ads line's 中文 phone cuts. A dedicated Xiaohongshu
  starter would be a new priced package, Yuan's decision.
- No nav item (the home bar is tight at 1024 px).
