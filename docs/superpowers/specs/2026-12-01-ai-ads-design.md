# AI video ads page and demo — design

Date: 2026-12-01 · Status: approved 2026-12-01, live 2026-12-03 · New service line

## Intent

Yuan is adding a third service line: **ads made with AI image and video models**, for any business. The
buyers he named are Malaysian small businesses that want short TikTok and social ads, shopping malls,
manufacturing companies, and any brand that wants ads, small or big. The pitch, in his words: no need to
hire actors, find a place to shoot or book a photographer, and "lots of variants". On top of single ads,
Vision Forge builds the brand's own character (its "IP"), which the brand owns and keeps using across a
series of ads, plus 3D models and interactive ads, with different storylines to choose from and a cinematic
option.

Yuan also wants every product to have a demo a visitor can open. This design covers the ads line and its
demo. Demos for the other products that have none yet (WhatsApp assistant, e-commerce, mobile app, the
industry services) are separate designs that come after this one.

## Decided by Yuan

- Buyers: SMEs on TikTok and social media, shopping malls, factories, any brand; small and big.
- Selling points: no actors, location or photographer; many versions of each ad; different storylines;
  interactive ads; 3D models; a cinematic look; building the brand's own character.
- "Yes to all" of: festive ads (Chinese New Year, Raya), three-language versions, silent cuts for mall
  screens, product videos for factories, bundling with the website packages, an honest-limits section.
- Prices: as in the table below.
- **Build approach A:** build the page and demo now, with real AI clips; **go live only once the real clips
  are in.**
- Standing rules still bind: email first and no phone numbers; demos are made-up "Contoh" businesses;
  no profile photos; nothing is sent on Yuan's behalf.

## Goals

- A page an owner or a marketing manager understands in 10 seconds: what they get, the price, how fast,
  how to start.
- A demo that proves it with real AI footage: one made-up brand, its character, three storylines, one
  episode in several versions, a festive ad, a choose-the-ending ad, and a 3D product to spin.
- The home page lists three service lines; the small-business page points to the ads line.
- Every call to action is a prefilled email, as on the small-business page.

## Non-goals (this version)

- No live AI generation on the site (a static site can't hold API keys).
- No factory or industrial demo clip yet, and no full 60–90 s cinematic film yet. The episode uses the
  cinematic look; a longer film and a factory clip are later additions.
- No ad buying or account management: we make the ads; the client posts or runs them.
- The page itself is English only. The demo shows ads in three languages.
- No outside video host: compressed files live in the repo, within a size budget.

## Anti-goals

- A demo that imitates a real brand, a real person or a celebrity, or parodies a real ad.
- Promising views, sales or "going viral"; implying the footage was filmed.
- Hiding that the ads are AI-made: every demo clip is labelled AI-generated.
- Heavy pages: video that makes the page slow on a phone.
- Breaking any existing check (copy, legacy, a11y, labels, forbidden words, no phones).

## Approaches considered (how the demo footage gets made)

1. **Real clips first — chosen by Yuan.** Build the page and demo now. Stills, clips and voice-overs are
   made with AI models outside this repo; Yuan picks the takes. Go live only once the real clips are in.
2. Page now, clips later: live sooner, but an ads page with no ad on it is the weakest pitch.
3. Clips made by hand in consumer apps from written prompts: slow per clip and harder to keep the character
   the same across many versions.

## Packages and prices

Introductory pricing, first 3 clients only (same wording as the Tier 1 website packages).

| Package | What they get | Price |
|---|---|---|
| Single ad | 15–30 s ad, pick from 3 storylines, 3 openings to test, one language | RM 1,500 |
| Festive ad | Chinese New Year or Raya ad, 3 openings, all 3 languages, delivered in 2 weeks | RM 2,500 |
| Brand character | the brand's own character (look, voice, personality, 3D model) and its first 2 episodes; the brand owns it | RM 4,500 |
| Monthly series | 4 new episodes a month with the brand's character, 3 openings and up to 3 languages each | RM 3,000 / month |
| Cinematic ad | 60–90 s story ad with a film look, one language | RM 6,000 |
| 3D & interactive | a 3D model of one product, a spin-and-AR viewer for their site, one choose-the-ending ad | RM 3,500 |
| Factory product film | 60 s film of one product or process, made from photos or CAD files | RM 8,000 |

Every price is a fixed number: the home page promises "No 'starting from' prices", so no package says
"from". Bigger campaigns get one line under the cards: "Bigger campaign? We quote after a free call."

Every package includes both screen cuts (phone with sound; silent mall screen with large captions).
"Openings" are different first 2–3 seconds of the same ad, for testing which one stops the scroll.
Languages are Bahasa Melayu, 中文 and English.

No bundle price in this version: one line on the page says "Pair it with a website package — ask us", and
the demo's end card links to the café's demo site.

## The page: `ai-ads.html`

URL `/visionforge/ai-ads.html`, in the sitemap (monthly, 0.9). Built on the Viewfinder system (tokens,
components, `site.js`, bar, footer), plain friendly copy, no scene canvas.

1. **Hero (ink):** kicker "AI video ads · Malaysia"; a headline along the lines of "Ads without a film
   crew."; one line: no actors, no location, no photographer, many versions. Primary **Email us about an
   ad →**, secondary **Watch the demo**. Readout: `Fixed prices RM 1,500–8,000`, `Up to 3 languages`,
   `You own the character`.
2. **What's different (paper):** short points, led by the ones a clip-maker can't match: your own
   character, which stays the same in every ad; many versions from one production (openings, languages,
   screens); your real product in every shot (built from your photos or CAD, logo added for real, never drawn
   by the AI); Bahasa Melayu, 中文 and English; each ad points viewers to your page — or your chatbot, if you
   have one. Then: no crew,
   storylines to choose from, 3D and interactive, a cinematic look.
3. **Demo (ink):** a poster image and a short silent loop of the episode (loop plays only under
   `prefers-reduced-motion: no-preference`, otherwise the poster), tagged `Demo · made-up business ·
   AI-generated`, with **Open the full demo →** (new tab).
4. **Packages (paper):** the seven packages above as cards, each ending **Email about this →**, plus the
   "Introductory pricing · First 3 clients only" note.
5. **How it works (ink):** Talk (free, same week) → Storylines (we send three, you pick one; 2–3 days) →
   Make (first cut in 5–10 days; festive ads in 2 weeks) → Versions and delivery (files sized for each
   platform; two rounds of changes).
6. **Honest limits (paper):** AI can get hands, small text and logos wrong, so we put your real product
   and logo into the frame; TikTok and Meta ask for realistic AI content to be labelled, so we label it and
   show you how; we never copy real people, celebrities or other brands; music is licensed or made for you,
   never someone's song; you approve every version before anything is posted.
7. **Questions (ink):** who owns the ads and the character (you, once paid); what we need from you (logo,
   product photos, what you sell, who buys); how many changes; whether we run the ads (no: you post them, we
   deliver files sized for each platform); which languages; how long it takes.
8. **Start (paper):** big **Email us** button, a short "what to include" list, the address written out,
   and "or book a 30-minute call" to the existing cal.com link.

Bar links on this page: Packages, Demo, How it works, Questions, and an **Email us** button.

## The demo: `demos/ads/`

A standalone page that looks like the client's campaign site, not Vision Forge (its own style and fonts),
`noindex`, unlisted, with the fixed banner "Demo by Vision Forge — a made-up business, not a real one.
Every clip is AI-generated · Back to Vision Forge".

**Brand:** Kopi Contoh, the made-up café that already has a demo site, so this demo also shows the bundle:
the ad's end card links to the café's site. **Character:** an original mascot, a stylised animal (my pick: a
Malayan tapir barista), so the brand's own character is clearly something it can own. **People:** made-up
café staff and customers appear in the shots, to prove the "no actors" point, but nobody speaks on camera:
the mascot's reactions and a voice-over carry the story. Faces are generic and checked by eye for any
resemblance to a known person. The storylines are original, not a parody of any existing ad.

Sections:

1. **Meet the character:** the character sheet (front, side, back, three expressions), its name, its
   personality in three lines, and "Kopi Contoh owns this character".
2. **Three storylines:** three one-paragraph pitches, each with one key frame. The one picked is marked.
3. **Episode 1** (the picked storyline): about 23 s, vertical, with sound. A version switch for opening
   (three different first 2–3 seconds), language (Bahasa Melayu / 中文 / English) and screen (phone with
   sound / mall screen, silent, large captions).
4. **Festive:** an 8 s Chinese New Year episode with the same character.
5. **Choose the ending:** a short setup clip, then two buttons; each plays its own ending.
6. **3D:** the Kopi Contoh cup as a 3D model the visitor can spin, with "View in your room" on phones that
   support AR.
7. Links: the café's demo site, and back to Vision Forge.

**How versions are made:** the story uses voice-over and reactions, not lip-synced dialogue, so each
language version swaps the voice-over and captions over the same picture instead of making new video. The
mall cut is the same vertical picture (mall screens are often portrait), silent, with large burned-in
captions.

**Media budget:** H.264 MP4 at 720×1280, at most 4 MB per file and 40 MB for all of `demos/ads/`; poster
images WebP, at most 150 KB each; the 3D model GLB, at most 3 MB. Every video has a captions track. No
video autoplays with sound; videos load lazily (`preload="none"` or `metadata`).

## Production (outside this repo)

Clips, stills and voice-overs are made with AI models outside this repo; only final, compressed media are
committed under `demos/ads/media/`, after Yuan approves the character, storylines and takes. The 3D cup is
built by a script from a simple shape and a label image; no AI tool needed.

## Links in from the rest of the site

- **Home:** "Two service lines" becomes "Three service lines"; a third block "AI video ads" with a one-line
  pitch, three of the packages with their real prices (Single ad, Brand character, Monthly series) and
  **See the demo and all prices →** to `ai-ads.html`. No "from" price, to keep the home page's promise.
- **Bar:** an "AI ads" link on every page (home, physical AI, small business, blog, the new page with
  `aria-current`). The home bar had only 8 px to spare at 1024 px, so Process and FAQ leave the bar below
  1280 px and it never overflows: below 1024 px they are in the menu as before; at 1024–1279 px the menu is
  hidden too, so they are reached by scrolling the page.
- **Small-business page:** one line in the demos section: "Need an ad too? See AI video ads →".

## Checks to add

- `site.config.mjs`: `ai-ads.html` in `publish` and the sitemap; `demos/ads/index.html` in `unlisted`;
  `labelled` gets `demos/ads/index.html` → `made-up business`, `AI-generated`, and `ai-ads.html` →
  `AI-generated`.
- `overclaims` for `ai-ads.html`: phrases such as "guaranteed", "go viral", "goes viral",
  "indistinguishable", "real footage" (builder finalises the list).
- New in `check.mjs`: a media budget for `demos/ads/` (per file and in total, by type).
- New in `check.mjs`: every `<video>` has a captions `<track>`, and none has `autoplay` without `muted`.
- New in `check.mjs`: the packages shown on the home page match the same packages on `ai-ads.html` by
  name and price (a `data-ads` attribute on each card, as with `data-tier1`), and no ads package price on
  either page starts with "from".
- Existing checks apply as they are: `noindex` on demos, no phone numbers, forbidden words, links and
  anchors, a11y on sitemap pages.

## My calls (marked so Yuan can check them)

1. Page name `ai-ads.html`; bar label "AI ads"; product line name "AI video ads".
2. The prices above, all fixed numbers; bigger campaigns quoted after a call.
3. Kopi Contoh as the demo brand, with a stylised animal mascot; made-up people appear but don't speak.
4. Language versions by swapping voice-over and captions, not by remaking video.
5. Mall cut is portrait and silent with large captions.
6. Files in the repo within the media budget, instead of a video host.
7. Process and FAQ leave the home bar below 1280 px to make room for "AI ads" (in the menu below 1024 px,
   reached by scrolling at 1024–1279 px).
8. What each package includes (openings, languages, screen cuts) as in the table; the demo shows all three
   switches.
9. No bundle price yet; one "pair it with a website package" line.
10. The festive episode is a Chinese New Year clip; it may become a Raya clip later.

## Settled after the builder check

- **3D in the demo:** the demo shows a 3D cup; a 3D model of the mascot may come later.

## Left to the builder

Exact copy wording, the character's details within the approved sheet, storyline wording, exact clip
lengths, the 3D viewer library and how the cup model is built, section spacing, mailto body wording.

## Order of work

1. Write the character, the three storylines and the shot scripts; Yuan approves.
2. Build the page and demo on this branch with placeholder media, test-first for the new checks.
3. Make stills, Yuan approves the look; make the clips, Yuan picks takes; compress and swap in the real
   media.
4. One fresh whole-branch review, fixes, then ask Yuan "go live?".
