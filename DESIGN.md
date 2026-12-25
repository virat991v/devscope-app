# DEVSCOPE — DESIGN.md

Decisions approved by Virat 2026-12-25 (synthesis of his references).
UI FINALISED by Virat 2026-12-25: dark tone, tps.world palette +
anysite.io system, all 13 pages in the clickable prototype
(devscope-design-prototype). This is the reference for the real build
and the later Figma build.

## Design read
- Page kinds: editorial public landing; dark precision-instrument app
  (student/teacher); light typographic reports and resume.
- Audience: students (primary), teachers, colleges.
- Feeling: precise, editorial, trustworthy.
- References: mtxfinance.com, fjouvenot.com, cardendenboy.com,
  cemiar.webflow.io, flyloiter.com, tps.world (palette), anysite.io
  (added by Virat 2026-12-25). Inspiration only, never copy.
- From anysite.io, borrow the system not the colours: `//` mono section
  eyebrows, live-feeling analysis demo in hero (connect → scan → analyze
  → report with progress pills), muted integration strip, bento outcome
  cards with pastel icon tiles (sparingly, never meaning by colour
  alone), KPI cards with delta chips, navy→electric-blue insight/CTA
  panels, oversized cropped footer wordmark, restrained product-led
  motion. Keep tps.world palette; do not adopt anysite orange/navy.

## Dials (1-10)
- Landing: variance 8, motion 7, density 4.
- App: variance 6, motion 5, density 7.
- Reports: variance 5, motion 0, density 6.

## Colour (palette inspiration: tps.world, per Virat 2026-12-25)
- Ink black: #0A0A0A (full-bleed frame, app background).
- Electric blue: #0017FF (primary accent, hero wordmark, score, active
  states, full section blocks). Tonal blue-on-blue for oversized type.
- Cream paper: #F2EDE3 (landing sections, reports, resume); ink #14161A.
- Charcoal surfaces: #2B2B2B–#3A3A3A floating nav/cards on black.
- Text on dark/blue: white #FFFFFF; muted #A8A8A8–#C8C8C8.
- Alternating black → electric blue → black → blue section blocks, inset
  rounded panels on black, floating pill nav. No subtle gradients.
- Border: rgba(255,255,255,0.08) on dark; rgba(20,22,26,0.12) on paper.
- Success #4ADE80, warning #F5B544, error #F26D6D. Platform brand colours
  only as small source markers.

## Typography
- Headings/UI: Space Grotesk.
- Emotional/display italic words: Instrument Serif italic.
- Data/labels/numbers: IBM Plex Mono, uppercase micro-labels, tabular nums.
- Body: Space Grotesk 15-16px, line-height 1.55. (Inter banned as default.)

## Shape and spacing
- Radius: 10px cards, 8px controls, 999px pills. No bubbly 24px everywhere.
- Spacing: 4px base; app padding 20-24px; landing sections 96-140px.
- Container: landing 1240px; app fluid with 260px sidebar.
- Thin 1px grid lines and numbered section labels (01 / ANALYZER).

## Components
- Base layer: shadcn-style clean components, Lucide icons 18px, 1.75 stroke.
- Signature: DEVSCOPE score instrument (ring + tick marks + mono readouts),
  evidence exhibit rows (numbered, source + date), source tabs.
- Buttons: white pill with electric-blue text on blue/dark; solid electric
  blue with white text on cream. Plain verbs.
- Cards: flat surface, 1px border, no glassmorphism, no drop-shadow soup.

## Motion
- Signature moment: landing scroll — profile sources converge into the
  score instrument (GSAP ScrollTrigger, once).
- App: restrained transitions 160-220ms, number count-up on score,
  skeleton loading that keeps layout stable.
- Reduced motion: content fully visible, no scroll-jacking.

## Banned defaults
- No purple gradients, no centred hero over dark mesh, no three identical
  feature cards, no glassmorphism everywhere, no fade-up on every section.
- No fake precision: unavailable data labeled, never zero.
- No playful copy in teacher/college surfaces; sparing wit for students.

## UX rules
- Focus: 2px electric-blue outline offset 2px (white on blue). Touch
  targets min 40px.
- States designed: loading, empty, processing, stale, error, reconnect.
- Error tone: plain, specific, next action named.
