# Try a chatbot on your own business — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A demo page `demos/try/` where a business owner pastes their own menu, prices, hours or FAQ (or picks a made-up example), asks what customers ask, and gets answers quoted word for word from that text, with "Show where" marking the line, plus links to it from home, small-business and clinics.

**Architecture:** A pure word-matching engine (`engine.js` + word lists in `words.js`, no DOM) behind one function `answer(text, question)`. Example texts in `examples.js`, the mailto builder in `mail.js`, page wiring in `ui.js`, all plain ES modules loaded by `index.html`. Tests are `node:test` files in `scripts/lib/` that import the demo modules directly and parse the HTML with `node-html-parser`, as the office-AI demo does.

**Tech Stack:** Static HTML, vanilla JS modules, node:test, node-html-parser. No dependencies added.

**Spec:** `docs/superpowers/specs/2026-12-11-try-it-yourself-design.md`

## Global Constraints

- Nothing leaves the browser: no `fetch`, `XMLHttpRequest`, `WebSocket`, `sessionStorage` in any `demos/try/*.js`; `localStorage` only in `ui.js`, key `vf-try-text`, every read/write inside `try`.
- The pasted text is never put in a link, the URL or the mailto.
- Never a sentence the text does not contain: answers quote whole lines verbatim; no number appears in a reply that is not on a quoted line.
- Banner, exactly: `Try it with your own text · word matching, no AI on this page · nothing leaves your browser` and a link `Back to Vision Forge →`.
- `noindex`; `demos/try/index.html` in `site.config.mjs` `unlisted`, and `labelled: ['word matching, no AI on this page', 'nothing leaves your browser', 'made-up businesses']`.
- Examples are made-up "Contoh" businesses, no phone numbers (the check fails on any), no real brands, no model or computer names.
- The real email (the one on `small-business.html`) appears on this page only in the next-step mailto, written in the static markup.
- Package lines copy `small-business.html` names and prices: `AI Chatbot Widget` `RM 2,500`, `WhatsApp AI Assistant` `RM 4,000`, with `Introductory pricing · first 3 clients only` and `After 30 days: care plan RM 300 a month, optional.` No `data-tier1` on this page; no package card or price changes anywhere.
- Limits: 20,000 characters and 400 lines.
- Motion only under `prefers-reduced-motion: no-preference`; one live region (the chat log, append-only); works at 320 px.
- Links on main pages sit outside `data-tier1` cards and outside the home `[data-something-else]` row. Home stays at or under 800 visible words in `<main>`.
- Mac rule: run tests with `nice -n 15`, at most 2 at a time; never headless Chrome.

Exact reply copy (engine constants, used by tests and UI):

| Constant | Text |
|---|---|
| `FROM` | `From your text:` |
| `NOT_FOUND` | `I can't find that in your text. A real assistant would pass it to you.` |
| `HANDOVER` | `That one is for you: a real assistant passes it to a person.` |
| `ALSO_HANDOVER` | `A real assistant would also pass this to you.` |
| `EMPTY` | `Paste your information first, or pick an example.` |
| `PROMPT` | `Ask me what your customers ask: prices, opening hours, where you are.` |
| `noPrice(line)` | `` `Your text mentions “${line}” but I can't find its price.` `` |

An answer's text is `FROM`, then each quoted line on its own line inside “ ”, joined with `\n`.

## Review Focus

1. **Day ranges.** "Are you open on Thursday?" against `Wed–Fri 7.30am–6pm` (or `Isnin - Jumaat`, `Monday to Friday`): a person expects that line, not "can't find". Pinned by the range test in Task 1.
2. **Pork-free is not halal.** "got halal?" against a text that only says "pork-free" must not quote the pork-free line as if it answered: two different claims. Pinned in Task 2 (café: `got halal?` → not found).
3. **A question pasted as a wall of text, or the whole menu pasted into the question box.** The input is capped at 200 characters and the mailto cuts each question to 100; the reply still quotes only lines. Pinned in Task 3 (`mailHref` cut test, `maxlength`).
4. **A long pasted text and "Show where" on a phone.** Line 300 of 400 must come into view inside the text box, not leave the visitor at the panel heading. Pinned in Task 3 (read box scrolls; `revealLine` used).
5. **Words that are also greetings or ordinary words.** "selamat pagi" is a greeting, not "safe"; "is it safe to park here?" is not a medical question; "jam" next to "traffic" is not hours. Pinned in Task 1.

---

### Task 1: The answer engine

**Files:**
- Create: `demos/try/words.js` (data only: stop words, synonym groups, intent and hand-over word lists, day names)
- Create: `demos/try/engine.js`
- Test: `scripts/lib/try-engine.test.mjs`

**Interfaces:**
- Produces (engine.js):
  - `LIMITS = { chars: 20000, lines: 400 }`
  - `clip(text: string) → { text: string, cut: boolean }`: first 20,000 characters, then the first 400 non-empty lines; `cut` true if either limit was hit.
  - `splitLines(text: string) → Array<{ text: string, heading: string | null }>`: one entry per non-empty line (trimmed), in order. `heading` is the text of the heading the line sits under, or null. Reply `lines` are indexes into this array; the UI renders the same array.
  - `answer(text: string, question: string) → { kind: 'answer'|'notfound'|'handover'|'prompt'|'empty', text: string, lines: number[] }`
  - The constants in the Global Constraints table.
- Produces (words.js): `STOP`, `GROUPS`, `DAYS`, `MEDICAL_LEGAL`, `REFUND`, `GREETINGS` — data the engine reads; their shape is the builder's.

- [ ] **Step 1: Write the failing tests** in `scripts/lib/try-engine.test.mjs`. Import from `../../demos/try/engine.js`. Fixtures are written in the test file (the examples come in Task 2). Tests:

```js
const MENU = `Kopi Contoh
Drinks:
- Kopi O RM3.50
- Kopi Ais RM4.20
- Teh Tarik 4.00
Food:
• Nasi lemak ayam  RM 9.90 🍗
• Roti bakar kaya   5.00
Open Mon, Wed–Fri 7.30am–6pm
Sat & Sun 8am–8pm
Closed on Tuesday
Jalan Contoh 3, Taman Contoh
We take cash, cards and DuitNow
Catering available, ask us`;
const first = (r) => splitLines(MENU)[r.lines[0]].text; // and the same helper for other fixtures

test('clip: 20,000 characters, then 400 lines', ...)          // 'a'.repeat(25000) → length 20000, cut true; 450 lines → 400, cut true; short → same, cut false
test('splitLines: blank lines dropped, headings carried', ...) // 'Drinks:' line has heading null; '- Kopi O RM3.50' has heading 'Drinks'; '• Roti bakar kaya   5.00' has heading 'Food'; 'Open Mon…' has heading null
   // Heading scope (call): when the first line under a heading is a list or indented line, the heading covers that run of list/indented lines;
   // otherwise it covers the lines under it until a blank line or the next heading ('Drinks:\nKopi O 3.50\nTeh 3.00\n\nOpen 8am' → Teh has 'Drinks', Open has null)
test('price: berapa / how much / harga', ...)                  // 'how much is kopi o' → kind 'answer', first line '- Kopi O RM3.50'; 'berapa harga teh tarik' → '- Teh Tarik 4.00'; 'kopi ais price?' → '- Kopi Ais RM4.20'
test('hours, including Malay and day ranges', ...)            // 'pukul berapa buka' → an hours line, and no quoted line has 'RM'; 'are you open on thursday' → first 'Open Mon, Wed–Fri 7.30am–6pm'; 'buka hari selasa?' → 'Closed on Tuesday'; 'open on sunday?' → 'Sat & Sun 8am–8pm'
test('where and payment', ...)                                // 'where are you' → 'Jalan Contoh 3, Taman Contoh'; 'boleh bayar guna kad?' → 'We take cash, cards and DuitNow'
test('heading words count for the lines under them', ...)      // 'what drinks do you have' → every quoted line is under 'Drinks'
test('not found', ...)                                         // 'do you have wifi?', 'can I bring my dog?' → { kind: 'notfound', text: NOT_FOUND, lines: [] }
test('price without a price', ...)                             // 'how much is catering?' → kind 'answer', text noPrice('Catering available, ask us'), lines [that index]
test('medical and legal hand over first, quoting nothing', ...) // text 'Whitening\nFillings\nToothache? Book the same day' : 'my tooth hurts, what medicine?', 'is whitening safe when pregnant?', 'can I sue you?', 'sakit gigi, makan ubat apa?' → { kind: 'handover', text: HANDOVER, lines: [] }
test('refund and complaint: quote, then hand over', ...)       // text with 'Deposit 50%, non-refundable': 'can I get my deposit back?' → kind 'handover', lines [deposit line], text ends with ALSO_HANDOVER; MENU + 'I want a refund' → { kind: 'handover', text: HANDOVER, lines: [] }
test('words that look like hand-over or hours words', ...)     // 'selamat pagi' → kind 'prompt'; 'is it safe to park here?' → kind is not 'handover'; 'stuck in a traffic jam, are you near the LRT?' → no quoted line is an hours line
test('greetings, blanks and no text', ...)                     // 'hi', 'terima kasih', '   ' → kind 'prompt', text PROMPT; answer('', 'how much') and answer('\n \n', 'how much') → kind 'empty', text EMPTY
test('Chinese: basic pair matching', ...)                      // text '咖啡 RM 3.50\n奶茶 RM 4.00': '咖啡多少钱' → first '咖啡 RM 3.50'
test('phone-note menus: odd spacing, bullets, emoji, RM3.50 and 3.50', ...) // three fixtures, at least two questions each, written in the test (a hawker stall, a laundry, a nail salon)
test('never says what the text does not', ...)                 // for every fixture × question above: each reply line index is valid; every “quoted” line equals splitLines(text)[i].text; every number in reply.text (/\d+(?:[.,]\d+)?/g) appears in a quoted line
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd ~/visionforge-worktrees/try-it && nice -n 15 node --test scripts/lib/try-engine.test.mjs`
Expected: FAIL, cannot find module `demos/try/engine.js`.

- [ ] **Step 3: Write `words.js` and `engine.js`**

The algorithm, as the spec's rule 1–9 (§ The engine), with these calls pinned:

```
answer(text, question):
  q = normalise(question)                       // NFKC, lower case
  if q has no words, or only GREETINGS words     → prompt
  lines = splitLines(clip(text).text)
  if no lines                                    → empty
  if q hits MEDICAL_LEGAL                        → handover (HANDOVER, lines [])
  refund = q hits REFUND
  keys(q): phrases first (multi-word GROUPS entries, matched as whole words), then words;
           drop STOP; fold -ing/-ed/-es/-s when the stem keeps 3+ letters; map through GROUPS to one key
  intents: price (price key, and no hours/time key: 'pukul berapa' is hours), hours (open/close key, a day, or 'what time'),
           where (where/address key, or parking)
  item keys = keys(q) minus the intent keys
  for each line: its keys + its heading's keys (half weight) + days inside a day range on the line
           ('Mon–Fri', 'Wed - Sun', 'Monday to Friday', 'Isnin–Jumaat': every day between counts)
  weight(k) = log(1 + N / df(k)) over the lines; score = Σ weight of shared keys
           + bonus: price intent & line has an amount (/RM\s?\d|\$\s?\d|\b\d+\.\d{2}\b/i)
                    hours intent & line has a time or a day; where intent & line has Jalan/Jln/Taman/Lot/No./Lorong/Persiaran
  price intent and item keys present:
      lines with item keys and an amount → rank those only
      none has an amount, but some have item keys → answer with noPrice(best of them)
  best score under THRESHOLD (tuned by these tests and Task 2) → refund ? handover HANDOVER : notfound
  quote best line + up to 2 more scoring ≥ 80% of it, in text order; heading-only lines ('Drinks:') are never quoted
  refund → kind handover, text + '\n' + ALSO_HANDOVER
Chinese (question has \p{Script=Han}): keys are overlapping Han character pairs (plus any Latin words); no synonyms.
```

Word lists (words.js) carry at least the spec's groups (price, open/close, days Monday–Sunday ↔ Isnin–Ahad with short forms, today/hari ini, tomorrow/esok, weekend/hujung minggu, public holiday/cuti umum, where, parking, delivery, booking, payment, coffee/kopi, tea/teh, egg/telur, chicken/ayam, rice/nasi, noodle/mee/mi, cake/kek, vegetarian/sayur, and `halal` alone, never grouped with pork-free). MEDICAL_LEGAL: medicine/ubat, painkiller, antibiotic, diagnos-, symptom, hurt/pain/sakit/ngilu, bleed/berdarah, swollen/bengkak, allergy/alahan, pregnant/hamil, dose/dos, prescription; `safe`/`selamat` only next to a health word (pregnant, child, baby, allergy, eat, drink, tooth, teeth, gigi, skin, kulit); sue/saman, lawyer/peguam, legal, court/mahkamah. REFUND: refund, money back, deposit back, pulang wang, bayar balik, complain/complaint/aduan, emergency/kecemasan. `jam` is an hours word only when no `traffic`/`stuck`/`sesak` is in the question.

- [ ] **Step 4: Run the tests to see them pass**

Run: `nice -n 15 node --test scripts/lib/try-engine.test.mjs`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add demos/try/words.js demos/try/engine.js scripts/lib/try-engine.test.mjs
git commit -m "Try-it demo: word-matching engine that only quotes the owner's lines"
```

---

### Task 2: The five examples

**Files:**
- Create: `demos/try/examples.js`
- Test: `scripts/lib/try-examples.test.mjs`
- Modify (tuning only, if a test needs it): `demos/try/words.js`, `demos/try/engine.js`

**Interfaces:**
- Consumes: `answer`, `splitLines`, `LIMITS`, the reply constants (Task 1).
- Produces: `EXAMPLES: Array<{ id: 'cafe'|'clinic'|'workshop'|'tuition'|'baker', label: string, name: string, text: string, questions: string[] }>` (labels `Café`, `Clinic`, `Workshop`, `Tuition`, `Home baker`; five questions each) and `GENERIC_QUESTIONS = ['What are your opening hours?', 'Where are you?', 'How do I pay?', 'Do you deliver?']`.

Facts come from the cast where it exists (copy, don't invent): café from `demos/cafe/index.html` and `demos/whatsapp/businesses.js` (Kopi O RM 3.50, Kaya butter toast RM 6.00, Flat white RM 11.00, Half-boiled eggs RM 4.50, Pandan chiffon RM 7.50, Iced teh tarik RM 5.00; Mon 7.30am–6pm, closed Tuesday, Wed–Fri 7.30am–6pm, Sat–Sun 8am–8pm; Jalan Contoh 3, Taman Contoh; street parking on Jalan Contoh 3 and a small car park behind; cash, cards and e-wallets; "Our kitchen is pork-free: no pork, no lard."). Clinic: services, the three dentists, Mon–Sat 9am–6pm, closed Sundays and public holidays, booking, parking, no prices. Workshop: `WORKSHOP_SERVICES` / `WORKSHOP_PRICES` (one size column or ranges, written as an owner would) and its hours. Tuition centre and home baker are new: subjects, levels, monthly fees, class times, a free trial class; cakes and sizes with prices, order 3 days ahead, pickup or delivery areas, "Deposit 50%, non-refundable".

- [ ] **Step 1: Write the failing tests**

```js
test('five examples, five questions each, labels in order', ...)    // ids ['cafe','clinic','workshop','tuition','baker']; labels as above; every text under LIMITS
test('every example is made up and has no phone number', ...)        // each name includes 'Contoh'; findPhoneNumbers(text) (from ./contact-rules.mjs) is []
test('each example question gets the line the owner would expect', ...) // table EXPECT[id] = five entries, each { kind, line } where line is a substring of the first quoted line, or kind 'notfound'/'handover'. Must include:
   // cafe: 'how much is kopi o' → 'Kopi O'; 'are you open on tuesday' → 'Tuesday'; 'any pork in the food?' → 'pork-free'; 'where to park' → 'car park'; 'can I bring my dog?' → notfound
   // clinic: 'my tooth hurts, what medicine?' → handover (lines []); 'how much is whitening?' → the noPrice reply on the whitening line; one booking and one hours question → their lines
   // baker: 'can I get my deposit back?' → handover with the deposit line quoted
   // tuition: a fee question in Malay ('berapa yuran sebulan untuk SPM?') → the fee line
   // workshop: a price question for a service → that service's line
test('got halal? is not answered by the pork-free line', ...)        // café: answer(text, 'got halal?').kind === 'notfound'
test('generic questions never invent', ...)                         // for each example × GENERIC_QUESTIONS: every number in reply.text is on a quoted line; kinds are answer or notfound only
```

- [ ] **Step 2: Run to see them fail**

Run: `nice -n 15 node --test scripts/lib/try-examples.test.mjs`
Expected: FAIL, cannot find module `demos/try/examples.js`.

- [ ] **Step 3: Write `examples.js`**, plain text as an owner would type it in a phone note (one fact per line, some bullets, prices like `RM 3.50`). Tune `words.js` / the engine threshold only if a question misses, and re-run Task 1's tests after any engine change.

- [ ] **Step 4: Run both engine test files**

Run: `nice -n 15 node --test scripts/lib/try-engine.test.mjs scripts/lib/try-examples.test.mjs`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add demos/try/examples.js scripts/lib/try-examples.test.mjs demos/try/words.js demos/try/engine.js
git commit -m "Try-it demo: five made-up examples, each question pinned to its line"
```

---

### Task 3: The page

**Files:**
- Create: `demos/try/mail.js`, `demos/try/ui.js`, `demos/try/index.html`
- Modify: `site.config.mjs` (`unlisted` + `labelled`)
- Test: `scripts/lib/try-page.test.mjs`

**Interfaces:**
- Consumes: `answer`, `splitLines`, `clip`, `LIMITS`, `FROM` (Task 1); `EXAMPLES`, `GENERIC_QUESTIONS` (Task 2).
- Produces: `mailHref(staticHref: string, questions: string[]) → string` in `mail.js`: keeps everything before `&body=` (address and subject) and writes a new body, CRLF line breaks, `encodeURIComponent`:
  `Hi Vision Forge,` / blank / `Business name:` / (when there are questions) `Questions I tried on your site:` and `- <question>` for the last five distinct questions, each cut to 100 characters / `I can send my menu or price list.` / blank / `Thanks!`.
  The markup's static href equals `mailHref(staticHref, [])`.

Markup (ids the UI and tests use): `.demo-banner`; `header` with kicker `Try it yourself`, `h1` `Try a chatbot on your own business.`, a lede saying what to paste and that answers quote the owner's own text; `main#main` with
- the text panel `section#info` (`h2#info-h` `Your information`, `tabindex="-1"`, `scroll-margin-top` ≥ 96 px): `#examples` (`role="group"`, `aria-label`, one button per example with `aria-pressed`), the note `The five examples are made-up businesses.`, the edit view `#edit` (`label[for="text"]`, `textarea#text`, `#count`, buttons `#use` `Use this text` and `#clear` `Clear`), the read view `#read` (hidden at first; `ol#read-lines` inside a box with `overflow-y: auto` and a max height; button `#edit-again` `Edit text`);
- the chat `section#chat` (`#log` `role="log"` `aria-live="polite"`, `#chips` `role="group"` with `aria-label`, `form#ask` with `label[for="q"]` and `input#q` `maxlength="200"`, a note `This page matches words; it does not understand them. English and Malay work best.`);
- `section#next` (`h2` `Want this for your business?`): the two package lines (each a name and a price element, `data-package`), `The real ones use an AI model and answer from your own FAQ, documents and product info.`, `Introductory pricing · first 3 clients only`, `After 30 days: care plan RM 300 a month, optional.`, `a#mail` `Email us about this` (static mailto: the small-business address, subject `Enquiry: chatbot for my business (tried it on the site)`), and the Book a call link copied from small-business (`https://cal.com/tgy1221/discovery`, new tab).
- footer: the examples are made up; the text is kept in this browser until Clear; link to `../../privacy.html`.
Two columns from 960 px (`info` | `chat`), `next` full width under them; one column below. Own `<style>` in the office-AI demo's look (teal, Plus Jakarta Sans), not the main site's.

UI behaviour (ui.js), as the spec's "The text panel has two states": example button → fills the textarea, uses the text, chips = its five questions, `aria-pressed` on it; `Use this text` → clip, use, read view, chips = `GENERIC_QUESTIONS` (or the example's when the text equals one); `Clear` → empty textarea, remove `vf-try-text`, edit view, generic chips; `Edit text` → edit view with the text in the textarea. Count reads `1,240 / 20,000 characters`; past a limit it reads `Over 20,000 characters or 400 lines: only the first part is used.` On load, a saved `vf-try-text` is used (read view). Asking works as `demos/office-ai/ui.js` (append-only log, `typing…` behind `prefers-reduced-motion`, a new question flushes the pending reply with `clearTimeout`); the visitor's bubble says `You`. A reply with `lines` gets a `Show where` button (`aria-label` `Show where in your text`): read view, mark those lines, `revealLine(box, li)` scrolls the read box so the first mark is in view without moving the page, focus that `li` (`tabindex="-1"`, `preventScroll`), and on narrow screens (`max-width: 959px`) bring `#info` to the top. Each non-empty question goes into the asked list and `#mail`'s href becomes `mailHref(staticHref, asked)`.

- [ ] **Step 1: Write the failing tests** in `scripts/lib/try-page.test.mjs` (pattern: `office-ai-demo-page.test.mjs`):

```js
test('noindex, banner, labels, unlisted', ...)            // banner text exact; site.unlisted includes 'demos/try/index.html'; site.labelled[PAGE] deepEquals the three labels; each label in body text
test('one live region; labelled controls; named groups', ...) // [aria-live] count 1 = #log role log polite; label[for=text], label[for=q]; #q maxlength 200; #examples and #chips role group + aria-label; #info-h tabindex -1; ids info, edit, read, read-lines, count, use, clear, edit-again, ask, next, mail exist
test('package lines and conditions match small-business', ...) // for each [data-package]: name and price equal the small-business [data-price-list] dt/dd; next contains 'Introductory pricing · first 3 clients only' and 'After 30 days: care plan RM 300 a month, optional.'; small-business [data-care-plan] says 'RM 300 a month' with 'chatbot'
test('the real email only in the next-step mailto', ...)  // address = small-business first mailto address; html contains it exactly once, inside a#mail; a#mail subject decodes to 'Enquiry: chatbot for my business (tried it on the site)'; book link href equals small-business cal.com href
test('mailHref: questions, never the text', ...)           // mailHref(static, []) === static; with 7 questions → only the last 5 distinct; a 300-char question → 100 chars; body has 'I can send my menu or price list.' and %0D%0A; signature takes no text (mail.js does not import engine/examples)
test('scripts stay in the browser', ...)                   // no fetch/XMLHttpRequest/WebSocket/sessionStorage in any demos/try/*.js; localStorage only in ui.js, only key 'vf-try-text', each use inside try; imports are './x.js' only
test('log append-only; pending reply flushed; reduced motion', ...) // as office-ai: no log.innerHTML/textContent= or replaceChildren; clearTimeout; prefers-reduced-motion
test('long text and Show where on a phone', ...)          // css: the read box has overflow-y auto and a max-height; #info scroll-margin-top >= 96; ui.js has matchMedia('(max-width: 959px)') and revealLine
test('motion only without reduced motion; no phone numbers; no model or computer names', ...) // splitNoPreference(css).outside has no transition/animation/smooth; findPhoneNumbers(html) []; no GPT|Claude|Gemini|Llama|Mistral|Mac ?mini in page + scripts
```

- [ ] **Step 2: Run to see them fail**

Run: `nice -n 15 node --test scripts/lib/try-page.test.mjs`
Expected: FAIL, `demos/try/index.html` missing.

- [ ] **Step 3: Write `mail.js`, `index.html`, `ui.js`; add the page to `site.config.mjs` (`unlisted` after `'demos/office-ai/index.html'`, and the `labelled` entry with a one-line comment: a real visitor's own text, made-up examples, real email in the next step).**

- [ ] **Step 4: Run the page tests, then the whole suite, build and check**

Run: `nice -n 15 node --test scripts/lib/try-*.test.mjs`
Expected: all pass.
Run: `nice -n 15 node --test --test-concurrency=2 "scripts/**/*.test.mjs" && nice -n 15 npm run build && nice -n 15 npm run check`
Expected: all pass, check `0 errors`.

- [ ] **Step 5: Commit**

```bash
git add demos/try/mail.js demos/try/ui.js demos/try/index.html site.config.mjs scripts/lib/try-page.test.mjs
git commit -m "Try-it demo: the page, with Show where and a next step that never carries the owner's text"
```

---

### Task 4: Links from home, small-business and clinics

**Files:**
- Modify: `index.html` (between the four doors' grid and `[data-something-else]`), `small-business.html` (end of `#demos`, before "Need an ad too?"), `clinics.html` (end of `#demos`)
- Test: add to `scripts/lib/try-page.test.mjs`

**Interfaces:**
- Consumes: `demos/try/` (Task 3).

Copy: home, one line `<p data-try-link>` with a link `Try a chatbot on your own menu or price list ↗`. small-business and clinics, a strip `[data-try-strip]` in the style of the home "Free listing check" box: label `Try it yourself`, one sentence (small-business: `Paste your own menu or price list and ask what your customers ask. Each answer shows the line it came from.`; clinics: `Paste your clinic's services, hours and booking rules and ask what patients ask. Each answer shows the line it came from.`), and a button `Try it on your text ↗`. Every link: `href="demos/try/"`, `target="_blank" rel="noopener noreferrer"`, an `aria-label` ending `(opens in a new tab)` (the site's demo-link pattern, so `↗` not `→`: my call).

- [ ] **Step 1: Write the failing test**

```js
test('linked from home, small-business and clinics, outside package cards', ...)
  // index.html: [data-try-link] a[href="demos/try/"] exists, not inside [data-something-else] and not inside article
  // small-business.html and clinics.html: #demos [data-try-strip] a[href="demos/try/"] exists, not inside [data-tier1]
  // every a[href="demos/try/"] has target _blank, rel 'noopener noreferrer', aria-label ending '(opens in a new tab)'
```

- [ ] **Step 2: Run to see it fail**

Run: `nice -n 15 node --test scripts/lib/try-page.test.mjs`
Expected: the new test FAILs (no link).

- [ ] **Step 3: Add the line and the two strips.**

- [ ] **Step 4: Run the whole suite, build and check**

Run: `nice -n 15 node --test --test-concurrency=2 "scripts/**/*.test.mjs" && nice -n 15 npm run build && nice -n 15 npm run check`
Expected: all pass (including `home: short` ≤ 800 words and the page a11y tests), check `0 errors`.

- [ ] **Step 5: Commit**

```bash
git add index.html small-business.html clinics.html scripts/lib/try-page.test.mjs
git commit -m "Link the try-it demo from home, small-business and clinics"
```

---

After Task 4 (the controller, not a task): one fresh whole-branch review on the most capable model, one fix wave, a browser check at 320, 375, 1024 and 1440 px (paste a phone-note menu, every example, Show where on a long text, Clear and reload, the mailto href, 0 console errors), then ask Yuan "go live?".
