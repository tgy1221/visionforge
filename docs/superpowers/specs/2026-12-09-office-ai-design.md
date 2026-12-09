# Private Office AI: package card and "try it yourself" demo — design (2026-12-09)

Size: a project (a new Tier 1 package, a new demo, wiring on two pages). The owner picked the approach on
2026-12-09 ("Try it yourself"). Calls marked "(call)" are the writer's; the owner checks them before go-live.
Nothing goes live without his "go live".

## Why
Vision Forge will set up an AI assistant that runs on a computer in the customer's own office, answers staff from the
office's own files, and is looked after by us each month. Clinics and small offices (accountants, law firms, tuition
centres, property agents) hold files they cannot paste into a public chatbot: patient notes, client records, price
lists, procedures. An assistant on their own computer keeps those files in the building.

Every package on the site has a demo a visitor can try on a phone. This one needs one too.

## Decided by the owner (2026-12-09)
- Aimed at clinics and small offices.
- The customer buys the computer, and it stays theirs.
- Setup RM 2,500 as a Tier 1 package named "Private Office AI". After the 30-day support, the existing care plan at
  RM 300 a month (optional, cancel any month).
- A package card plus a demo. The demo is "try it yourself" (below).
- Looking after it: a screen share the office starts, or a visit; no standing remote access (below).

## Goals
- On a phone, in under a minute, a clinic owner sees staff ask a question and get an answer from the clinic's own
  files, sees which file and which lines it came from, and sees it say so when the files do not have the answer.
- The card states every cost plainly: the setup, the computer they buy, the optional care plan.
- Honest throughout: a made-up business, a scripted demo, no AI running on the page, nothing leaving the browser.

## Non-goals
- No real AI model in the browser.
- No patient records in the demo, not even made-up ones (call): a public page showing medical records looks like a
  leak. The files are the clinic's business files.
- No page of its own (like ai-ads.html) for now.
- No change to privacy.html: the demo sends nothing, and a real install comes with a written agreement, as the clinic
  page's "Your data" section already says.
- The new card and the demo name no AI model and no brand of computer, because the choice may change after the model
  test (call). Existing mentions elsewhere, such as the AI Chatbot Widget's "Claude or Gemini backend", stay.
- No home-page change: on the front-door branch the home page carries no package cards.

## Anti-goals
- A demo answer that is not backed by a line the visitor can see in one of the clinic's files.
- Wording that suggests the demo page itself is the private AI or works offline.
- Any claim from "Claims that wait for the model test" going live before that test reports.
- "Your files stay in your office" while we keep standing remote access to the computer.

## Approaches
- **A. Try it yourself (picked).** A screen like an app on the clinic's office computer: the clinic's files on one side,
  a chat on the other. Staff tap a suggestion or type. Every answer names its file, and "Show where" opens that file
  with the lines it used highlighted. A question the files cannot answer gets "I can't find that in the clinic's
  files." Built like the clinic chatbot (`demos/clinic/chat.js`) and the WhatsApp engine: scripted keyword answers.
- B. Guided tour: five fixed steps with a "Next" button. Cannot go wrong, but feels like a video, and the visitor
  cannot test the "not in the files" moment.
- C. A real model running in the browser: out. A multi-gigabyte download that needs a strong graphics chip; most
  phones cannot run it.

## Base branch and order
This work branches from `front-door` (finished and reviewed, waiting for the owner's "go live"). Only that branch has
`clinics.html`, the page a clinic owner lands on. Order: front-door goes live first (rebased on main, which has gained
the districts demo since), then this branch is rebased on main and goes live.

## The package card
- Name "Private Office AI"; headline price "RM 2,500".
- Owner page `small-business.html`: in the Tier 1 grid right after "WhatsApp AI Assistant"; "Growth Kit" stays last.
  A copy on `clinics.html` among its Tier 1 cards (front-door's rule: a copy must match the owning card's name and
  price). Add a row to the small-business price list and an offer wherever the other Tier 1 packages appear in
  structured data.
- One line: "An AI assistant on a computer in your office. It answers your staff from your own files."
- Bullets (call: wording):
  - Answers from your price list, policies and handbooks, and shows which file it used
  - Drafts replies, letters and summaries for your staff to check
  - Your files stay on the computer in your office; it works without internet
  - You buy the computer and it stays yours (which computer and its rough price: see the next section)
- Small print on the card: "After 30 days: care plan RM 300 a month, optional." and "It can be wrong: staff check
  before sending."
- Delivery line "7–10 days delivery" (call), so the "Live in 3 days–6 weeks" readout stays true.
- Enquiry mailto like the other cards: subject "Enquiry: Private Office AI".
- The care plan covers office AI with its own line (see "How we look after it").
- Tier 1 now holds 9 packages; the price range stays RM 600–8,800. Tests that count 8 move to 9.

## Claims that wait for the model test
Some claims wait for an internal check (details in the private notes). Until it reports, these are left out of the
card and the demo, or kept in a form the result cannot make untrue:
1. Which computer the customer buys and its rough price.
2. "In English and Bahasa Malaysia", and the demo's Bahasa Malaysia draft (below).
3. Reading invoices and scanned forms (the model's image input), and the demo's invoice task (below).
The demo is built with all three; each one has a single switch in its data so it can be turned off or reworded when
the result is in. Go-live waits for the result.

## How we look after it (owner's decision, 2026-12-09: "Screen share + visits")
Each month we check it in a screen share that the office starts, or on a visit when needed. Between those we have no
access to the computer. Updates are installed with the office's OK. The 30-day support works the same way. This is
what lets the card say the files stay in the office.

On the site:
- The care plan gets its own line for office AI, e.g. "Office AI: RM 300 a month. Checked each month in a screen share
  you start, or on a visit. We keep no access to your computer in between." (call: wording)
- For office AI, no care-plan or card wording may promise a weekly check, remote fixes, or fixes "when WhatsApp, Meta
  or browsers change"; the shared "Included" list says which lines do not apply to it (tested).
- The clinics page's care-plan sentence (pinned in the front-door tests) changes only if it would otherwise promise
  one of those for office AI.

## The demo: `demos/office-ai/`
**Business.** Klinik Gigi Contoh, the same made-up clinic as `demos/clinic/`, with the same facts: Dr. Aina, Dr. Wei
Ling and Dr. Ravi; open Monday to Saturday, 9am to 6pm, closed on Sundays and public holidays. The person asking is a
made-up front-desk staff member, "Nurul Contoh" (call).

**Prices (call).** The clinic's public pages and patient chats deliberately show no treatment prices. The staff-only
Price list in this demo does: check-up and cleaning from RM 120, fillings from RM 150, whitening from RM 600, read from
the clinic data in `demos/whatsapp/businesses.js` (the single source; a test checks they match). The file is headed
"For staff only. Not for advertising." The clinic demo page stays price-free, and no draft meant for a patient
contains an RM figure (tested), in line with the clinic page's promise that the assistant never quotes treatment
prices to patients.

**Screen.** Desktop (960 px and up):
```
┌ Made-up business · scripted demo ─────────────────────────────────────────────┐
│ Klinik Gigi Contoh · Office assistant     In the real setup: runs on the clinic's computer │
├────────────────┬──────────────────────────────────────────────────────────────┤
│ Clinic files   │ Nurul: What do we charge for whitening?                      │
│ ▸ Price list   │ Assistant: Whitening is from RM 600. The dentist confirms   │
│ ▸ Policies     │   the price before any treatment.                            │
│ ▸ Handbook     │   From: Price list · Show where                              │
│ ▸ Invoice      │                                                              │
│ ┌ open file ┐  │ [chip] [chip] [chip] [chip]                                  │
│ │ lines…    │  │ [ Ask about the clinic's files…            ] [Ask]           │
└────────────────┴──────────────────────────────────────────────────────────────┘
```
Phones (under 960 px, down to 320 px): the chat comes first; the files become a "Clinic files (4)" row of tabs above
it; "Show where" opens the file under the chat and scrolls to the highlighted lines (call).

**The four files** (made up, shown in full on the page; the engine reads the same data):
1. *Price list*: the three services and "from" prices above, plus "The dentist confirms the price before any
   treatment."
2. *Clinic policies*: the opening hours; more than 15 minutes late may mean a new appointment; please give 24 hours'
   notice to cancel; payment by cash, card or online transfer.
3. *Staff handbook*: 14 days of annual leave a year; apply at least 2 weeks ahead on the leave form, the manager
   approves; on medical leave, send the MC to the manager the same day; fill in the steriliser log every morning
   before 9am.
4. *Supplier invoice*: an image drawn in code from a made-up supplier "Bekalan Contoh Sdn Bhd" (invoice number,
   date, three lines such as gloves, face masks and filling material, a total, due in 30 days), labelled "made-up
   invoice". Exact numbers: the builder's, fixed in the data and the tests.

**Suggestions** (four buttons):
- "What do we charge for whitening?" → an answer from the Price list.
- "Reply in BM: a patient asks if we open on Sunday" → a WhatsApp-style draft in Bahasa Malaysia from the Policies,
  marked "Draft: check before sending" (waits for the model test, claim 2).
- "Summarise the leave rules" → three short points from the Handbook.
- "Read the supplier invoice" → a small table (supplier, invoice number, date, total, due date) from the Invoice
  (waits for the model test, claim 3).

**Typing.** Free questions are matched by keywords, as in `demos/clinic/chat.js` (a keyword must start a word; checked
in order; Malay "berapa" asks about hours before prices). Kinds of answer:
- answer from a file: text, "From: <file>", "Show where";
- draft: as above, plus "Draft: check before sending";
- table: the invoice fields;
- clinical ("is my tooth infected?", "which antibiotic?"): "That's a question for the dentists. The assistant
  doesn't give medical advice.";
- not in the files (salaries, a patient, anything else): "I can't find that in the clinic's files. Ask the clinic
  manager." Never a guess.

**Honesty on the page.** Banner: "Made-up business · scripted demo. No AI runs on this page, and nothing you type
leaves your browser." Under the chat: "In the real setup the assistant runs on a computer in the clinic. It can be
wrong: staff check before sending." The status line says "In the real setup: runs on the clinic's computer", never
"offline" on its own.

**Code.** Pure engine `demos/office-ai/engine.js` (no DOM, no clock needed): `answer(question)` returns
`{ kind, text or rows, source, lines }`, where `source` is a file id or null and `lines` are the ids of the file lines
used. File data in `demos/office-ai/files.js`; page wiring in `ui.js`; markup and styles in `index.html` (demos may
use their own `<style>`). Unit tests in `scripts/lib/office-ai-demo.test.mjs`, page tests beside the other demo page
tests. A guard test: every number and named fact in every answer appears in the cited file's lines.

**Rules every demo keeps.** `noindex`; listed in `site.config.mjs` under `unlisted` and `labelled` (with "made-up
business" and "scripted demo"); contact goes to hello@example.com; no phone numbers or `tel:` / `sms:` / WhatsApp
links; no real brands; works at 320 px; motion only under `prefers-reduced-motion: no-preference`; the chat is a
`role="log"` region that only appends; no buttons are drawn while a reply is "typing", and that timer is cleared on a
new question.

## Wiring
- `small-business.html`: the card, the price-list row, the care-plan line, and a demo card in its demos section
  (iframe preview like the others, "Matches: Private Office AI"). The demo count there goes from 6 to 7.
- `clinics.html`: the card copy and a demo card in "See it for a made-up clinic".
- `demos/clinic/`: one link to the new demo, e.g. "For the clinic's staff: the office assistant" (call).
- On `small-business.html` the clinic demo card says "Services with clear prices", but on the front-door branch the
  clinic demo shows no prices. If front-door goes live with that line, this branch fixes it (call).

## Constraints
- Public repo: this document and the site describe site behaviour only. No pricing strategy, customer names or model
  names. Every commit passes the forbidden-word hooks.
- The owner's Mac is short on memory: no headless Chrome; visual checks in the built-in browser pane.

## Left to the builder
Wording within the facts above, the visual details, the invoice's exact numbers, the keyword lists, and how the
switches for the waiting claims are shaped.
