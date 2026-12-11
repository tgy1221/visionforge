# Try a chatbot on your own business — design (2026-12-11)

Size: a project (a new page, a new answer engine, links from three main pages). The owner picked the feature on
2026-12-11 ("Try it yourself": a business owner tries a chatbot on their own text). The writer picked how it is built
(A1 below). Calls marked "(call)" are the writer's; the owner checks them before go-live. Nothing goes live without
his "go live".

## Why
A business owner choosing who builds their chatbot is shown a demo the seller wrote for a business the seller made
up. Buyer guides tell owners to test a chatbot with their own questions, not the vendor's script. Every chat demo on
this site today is scripted for a made-up business.

This page lets an owner paste their own menu, price list, opening hours or FAQ, ask the questions their customers ask,
and watch a chatbot answer from that text, with "Show where" pointing at the line it used. It also shows the other
half of the promise: when the text has no answer, it says so and passes the question on, instead of making one up.

## Decided by the owner (2026-12-11)
- The feature is for business owners comparing us with other agencies.
- The feature: "Try it yourself" (paste your own information, ask, see the answers and where they came from).

## Goals
- On a phone, in under a minute, an owner pastes (or picks an example), asks a question and gets an answer quoted
  from their text, with the line marked.
- When the text has no answer, the page says so plainly and says a real assistant would pass the question on.
- It never states anything that is not in the owner's text: no invented price, time or fact.
- Nothing leaves the browser. No AI runs on the page, and the page says so.
- A clear next step for an owner who likes it: the two chatbot packages, their prices, and an email to us.

## Non-goals
- A real AI model (in the browser or through a service). See Approaches.
- Reading files: PDF, Word, photos of a menu. Text pasted or typed only. A plain `.txt` file is also out (call):
  pasting covers it and keeps the page simple.
- Sharing a link to someone's text, saving it anywhere but this browser.
- A WhatsApp look. The chat uses the site's own demo style (rule: no copied look of a real app).
- Full Chinese support. English and Malay are matched properly; Chinese gets a basic match (below).
- Changing any package, price or package card.

## Anti-goals (a failure even if it works)
- An answer that mixes lines: a price from one line attached to an item from another.
- Looking smarter than it is. The page must not suggest the real product is this word matcher, or that this matcher is
  AI.
- Collecting the owner's text. It is never sent, never put in a link and never put in the email we suggest.
- A page that only works with our own examples: an ordinary café menu pasted from a phone note must work.

## Approaches
- **A1. Word matching in the browser (picked).** The text is split into lines; the question's words, with English and
  Malay synonyms, are scored against each line; the best lines are quoted word for word. Loads at once, works on any
  phone, costs nothing, sends nothing. It matches words, it does not understand: the page says so, and its
  "I can't find that" answer is the real product's promise anyway.
- **A2. A small AI model in the visitor's browser.** Would understand questions, but means a download of a few hundred
  MB to 1 GB, is slow or missing on many phones, and small models invent prices. A wrong price shown to an owner is
  worse than "I can't find that". Possible later as an opt-in; the engine sits behind one function so it can be swapped
  (call).
- **A3. A real AI through a hosted service.** Best answers, but the site is static: it would need an account, a key,
  spending and abuse protection, and the owner's text would leave the browser. Out of scope.

## The page: `demos/try/`
A demo page like the others (its own `<style>`, `noindex`, listed in `site.config.mjs` `unlisted` and `labelled`)
(call). Title "Try a chatbot on your own business". Banner: "Try it with your own text · word matching, no AI on this
page · nothing leaves your browser" and "Back to Vision Forge →".

**An exception to rule 8 (made-up businesses), like `demos/districts/`:** the business on this page is the visitor's
own. The examples are made-up "Contoh" businesses; the next-step email is our real address (as on small-business),
not `hello@example.com`. The repo CLAUDE.md gets a line saying so at go-live.

### Layout
Two panels, side by side from 960 px, stacked below (text first):

```
┌ Your information ────────────────┐  ┌ Chat ───────────────────────────┐
│ Start from an example:           │  │ Assistant: Ask me what your      │
│ [Café] [Clinic] [Workshop]       │  │ customers ask.                   │
│ [Tuition] [Home baker]           │  │                                  │
│ ┌──────────────────────────────┐ │  │ You: how much kopi o?            │
│ │ (textarea: paste your menu,  │ │  │ Assistant: From your text:       │
│ │  price list, hours, FAQ)     │ │  │ "Kopi O — RM 3.50"               │
│ └──────────────────────────────┘ │  │ Show where                       │
│ 1,240 / 20,000 characters        │  │                                  │
│ [Use this text]  [Clear]         │  │ [chips: 4 questions that work]   │
└──────────────────────────────────┘  │ [ Ask about your business… ][Ask]│
                                      └──────────────────────────────────┘
┌ Want this for your business? ───────────────────────────────────────────┐
│ AI Chatbot Widget · RM 2,500 (on your website)                          │
│ WhatsApp AI Assistant · RM 4,000 (on your WhatsApp Business line)        │
│ The real ones use an AI model and answer from your own FAQ, documents    │
│ and product info. [Email us about this]                                  │
└─────────────────────────────────────────────────────────────────────────┘
```

### The text panel has two states
- **Edit:** a labelled textarea, the example buttons, a character count, "Use this text" and "Clear".
- **Read:** after "Use this text" (or picking an example), the text is shown as numbered lines (a textarea cannot
  mark a line). "Show where" marks the cited lines here and scrolls to them (on phones the panel's heading comes to
  the top, as in `demos/office-ai/`). "Edit text" goes back to Edit.
- Asking before any text is in: the chat says "Paste your information first, or pick an example." (call)
- Suggested questions: an example sets its own five; the owner's own text gets four fixed, general ones: "What are
  your opening hours?", "Where are you?", "How do I pay?", "Do you deliver?" (call). Some will honestly get "I can't
  find that"; questions are not built from the pasted text, so the page never looks smarter than it is.
- Limits: 20,000 characters and 400 lines (call); past that, the count turns to a plain warning and only the first
  20,000 characters are used.

### Examples (made-up, reusing the cast where it exists)
Each example fills the textarea with plain text, as an owner would type it, and sets four suggested questions that
work plus one the text cannot answer (to show the hand-over):
- **Café: Kopi Contoh** (cast facts from the café demo: menu with prices, hours, Tuesday closed, location in Taman
  Contoh). Questions: "how much is kopi o", "are you open on tuesday", "got halal?" (answered only if the text says),
  "where to park", plus "can I bring my dog?" (not in the text).
- **Clinic: Klinik Gigi Contoh** (no prices, as on the clinic demo: services, dentists, hours, booking, panels).
  Questions include one medical question ("my tooth hurts, what medicine?") that gets the hand-over answer.
- **Workshop: Bengkel Contoh** (facts copied from the WhatsApp demo's workshop, prices included).
- **Tuition centre: Pusat Tuisyen Contoh** (new, made up: subjects, levels, monthly fees, class times, trial class).
- **Home baker: Kek Contoh** (new, made up: cakes and sizes with prices, order 3 days ahead, pickup or delivery
  areas, deposit).
The examples' facts live in one data file the tests read, so a chat answer can always be checked against them.

## The engine
A pure module (no DOM): `answer(text, question)` returns `{ kind, text, lines }`, where `kind` is `answer`,
`notfound`, `handover`, `prompt` or `empty`, and `lines` are the indexes of the quoted lines. Kept behind this one
function so another engine (A2) could replace it (call).

1. **Lines.** Every non-empty line of the text is an entry. A short line ending in ":" or with no digits followed by
   indented or list lines is a heading; its words count for the lines under it ("Drinks:" helps "what drinks do you
   have"), but the quote shows the line itself (call).
2. **Words.** Lower case; letters and digits; English and Malay stop words dropped; light English endings (-s, -es,
   -ing, -ed) folded (call). Synonym groups, as data, map English, Malay and common Malaysian words to one key:
   price (price, cost, how much, berapa, harga, RM, fee, charge, caj), open/close (open, buka, close, tutup, hours,
   jam, waktu, pukul), days (Monday–Sunday ↔ Isnin–Ahad, today/hari ini, tomorrow/esok, weekend/hujung minggu, public
   holiday/cuti umum), where (where, mana, address, alamat, location, lokasi), parking (park, parking, letak kereta),
   delivery (deliver, delivery, hantar, penghantaran), booking (book, booking, reserve, appointment, tempah,
   temujanji), payment (pay, bayar, card, kad, cash, tunai, e-wallet, DuitNow, transfer), food words (coffee/kopi,
   tea/teh, egg/telur, chicken/ayam, rice/nasi, noodle/mee/mi, cake/kek, halal, vegetarian/sayur).
3. **Score.** Each line scores the question words it holds, rarer words in this text weighing more (an item name beats
   "do", "you", "have"). Bonuses by what the question asks: a price question prefers lines with an amount (RM, $,
   a number with two decimals); an hours question prefers lines with a time or a day; a where question prefers lines
   with address words (Jalan, Taman, Lot, No.). Malay "berapa" with a time word ("pukul berapa buka") is an hours
   question, not a price question (lesson from the café demo).
4. **Answer.** The best line, plus up to two more scoring within 80% of it (call), quoted word for word after "From
   your text:". Never a sentence the text does not contain.
5. **Price without a price.** A price question whose item appears only on lines with no amount gets "Your text
   mentions <the line> but I can't find its price." It never takes an amount from another line.
6. **Hand-over** (word lists paired with a topic word where a word is also a greeting, lesson from the clinic demo).
   Two kinds, checked in this order (call):
   - **Medical and legal questions** ("what medicine", "is it safe", "can I sue") always get the hand-over and quote
     nothing, even when a line matches, checked before the text is searched (as `demos/office-ai/` does):
     "That one is for you: a real assistant passes it to a person."
   - **Refund, complaint and emergency questions** search the text as usual. When a line scores, it is quoted and the
     hand-over sentence is added after it ("Deposit 50%, non-refundable" answers "can I get my deposit back?", then
     "A real assistant would also pass this to you."). When no line scores, the hand-over sentence alone.
7. **Not found.** Nothing scores above the threshold: "I can't find that in your text. A real assistant would pass
   it to you." The threshold is set from tests on the five examples and on three plain menus pasted from phone notes
   (call).
8. **Greetings and empty questions** get the prompt.
9. **Chinese, basic (call).** If the question has Chinese characters, lines are matched by pairs of characters; no
   synonyms. The page says "English and Malay work best."

## Next step
- The "Want this for your business?" box sits under the panels from the start (call). Its two package lines copy the
  names and prices from `small-business.html` (a test keeps them equal) and are plain lines, not package cards. It
  carries the same conditions small-business shows with those prices: "Introductory pricing · first 3 clients only"
  and "After 30 days: care plan RM 300 a month, optional." No package or price changes.
- "Email us about this" opens a mailto to our real address, written in the page's static markup (`.mjs` files are not
  published, so the page cannot read `site.config.mjs`); a test checks it equals the address on small-business.html.
  Subject "Enquiry: chatbot for my business (tried it on
  the site)". The body lists the questions the visitor asked (up to five, each cut to 100 characters) and the line
  "I can send my menu or price list." It never includes the pasted text (call: privacy and mailto length).
- The site's "Book a call" link (Cal.com) sits beside it, as on the main pages (call).

## Storage
The last text is kept in local storage (`vf-try-text`) so an owner can come back; "Clear" removes it (call). Reads
and writes are wrapped so private browsing works. The privacy page already says demos keep what you type in your own
browser and some save it in local storage, so it needs no change.

## Links from the main pages (call)
Links sit outside the `data-tier1` package cards, which must stay identical across pages.
- **Home:** one line under the four doors: "Try a chatbot on your own menu or price list →".
- **small-business.html:** beside the AI Chatbot Widget and WhatsApp AI Assistant cards' section, a short strip with
  the same link.
- **clinics.html:** the same strip near its WhatsApp and chatbot cards.
- The "Why Vision Forge?" section (not live yet) can link to it when it lands; not part of this branch.

## Accessibility and phones
Works at 320 px; real buttons and labels; the chat log is a live region that only appends; no buttons drawn while a
reply is "typing"; focus moves to the marked line on "Show where"; motion only under
`prefers-reduced-motion: no-preference`.

## Tests (the builder plans them)
- Engine: every example's suggested questions get the expected lines; the hand-over and not-found questions get
  those answers; no answer contains a number or price that is not on a quoted line; no answer quotes a line that is
  not in the text; "pukul berapa buka" is an hours question; plain menus from phone notes (with odd spacing, emoji,
  bullets, "RM3.50" and "3.50") work; a medical question hands over even when a line matches; a refund question
  quotes the matching line and adds the hand-over sentence.
- Page: banner phrases, `noindex`, the real email only in the next-step mailto, package lines equal to
  small-business, the pasted text never in a link or the mailto, the links from home, small-business and clinics.

## Builder check (2026-12-11)
A fresh reader planned from this document and asked two questions, both settled as the writer's calls above: the
order of hand-over and text search (rule 6), and the suggested questions for an owner's own text (fixed, general).
It also caught two slips, now fixed: the email address is not in `site.config.mjs`, and the prices need their
"first 3 clients" and care-plan notes.

## Left to the builder
File split (engine, synonyms, examples, UI), exact styling within the demos' look, the scoring weights and threshold
(tuned by the tests above), and the example texts' exact wording.
