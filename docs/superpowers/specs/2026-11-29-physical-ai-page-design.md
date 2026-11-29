# Physical-AI data page — short design

Date: 2026-11-29 · Status: approved by Yuan 2026-11-29 · Size: small change (one page + two links)

## Intent
A new VisionForge page that sells **paid pilot projects** turning ordinary video into data that
robotics, simulation and physical-AI teams can use: 4D reconstructions plus estimated physical
properties (mass, friction, contact). Audience: robotics companies, simulation providers and
research labs in the US and Asia (Yuan now works from Malaysia and Pittsburgh). Success = a team
books a pilot call. Inspired by the immersive feel of a physical-AI startup site Yuan shared; **inspiration only** (Yuan's call).

## Goals / non-goals / anti-goals
- Goals: clear offer, honest maturity labels, immersive atmosphere (telemetry labels, live
  point-cloud hero, pipeline, example data card), one CTA: book a pilot call.
- Non-goals: an API, waitlist, sign-up, or self-serve product; redesigning the homepage.
- Anti-goals (a failure even if it ships):
  - claiming physics estimation is a production service — it is research-grade, offered in pilots;
  - naming or describing unpublished work;
  - copying the reference site's text, visuals, code or branding;
  - a blocking intro/loader, or new third-party JS that slows the page.

## Approaches considered
1. **Single static page on the existing pipeline, canvas-2D hero, CSS ticker** — picked (my call;
   Yuan handed over the how). Same build/check/deploy, no new dependencies, fast, works with
   reduced motion.
2. Full reference-style scroll scenes (three.js + GSAP + smooth scroll) — more spectacle, ~3 new CDN
   scripts, heavier on phones; not worth it for a sales page.
3. A section on the homepage — rejected: Yuan chose a separate page.

## Page outline (copy is original)
1. **Hero** — mono telemetry labels; headline "Video in. Physics out."; one-line offer; animated
   point-cloud object with a scan band and ticking readouts marked *illustrative*; CTAs: "Book a
   pilot call", "See the research".
2. **Ticker** — real published numbers (163 FPS, ~11 MB/scene, SfM-free) + capability labels.
3. **The gap** — robots and simulators need physical parameters; measuring them with sensors and
   labs is slow; video is everywhere but carries none of it.
4. **Pipeline** — Capture → Reconstruct (4D) → Estimate (physics, with uncertainty) → Export.
   Status chips: Reconstruct = "Published · ECCV & AAAI 2026"; Estimate = "Research-grade · pilot".
5. **Example record** — a data card (object, geometry, mass ± σ, μ ± σ, contact events), labelled
   "Illustrative example — values differ per scene".
6. **Ready now vs. in pilot** — honest two-column list.
7. **Pilot offer** — fixed scope (one object/scene set), deliverables (dataset, accuracy report
   against your ground truth where available, uncertainty), timeline, price **quoted after a
   30-minute call** (my call: no public price yet).
8. **Who it's for** — robotics teams · simulation providers · research labs.
9. **Research strip** — MoBa-GS (ECCV 2026), FLAG-4D (AAAI 2026), CMU AirLab; links.
10. **CTA** — Cal.com booking (existing `tgy1221/discovery`) + tguanyuan@gmail.com.

## Build notes (left to the builder unless noted)
- `physical-ai.html` at the site root; same head pattern (canonical, og/twitter, share image
  `assets/og.png` for now — my call), compiled Tailwind, existing palette and fonts.
- Hero canvas: vanilla JS, ~150 lines, pauses when off-screen, static frame under
  `prefers-reduced-motion`.
- Add to `site.config.mjs` sitemap; nav link "Physical AI" on the homepage and a link from the
  "3D & 4D Scene Capture" service card.
- Pilot timeline shown as "typically 4–6 weeks" — my call, easy to change.
- `npm test` must pass; visual check at desktop and phone widths before deploy.
