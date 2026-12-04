---
name: DoWeather
description: "Cosa fare, quando, dove. A weather bulletin printed under the open sky: one flat sky colour that follows the visitor's hour, over a paper-and-ink bulletin that answers with decisions."
colors:
  sky-day: "#4f97e8"
  sky-day-ink: "#0b1f4d"
  sky-dawn: "#f3a46f"
  sky-sunset: "#e5704a"
  sky-sunset-ink: "#2a0b12"
  sky-night: "#0c1838"
  paper: "#f4f1ea"
  paper-2: "#ebe6da"
  ink: "#1b1a17"
  ink-2: "#4d4a43"
  hair: "#cdcac4"
  radar-light: "#9fd0ee"
  radar-moderate: "#3f86d9"
  radar-heavy: "#f2c94c"
  radar-severe: "#d9472b"
  map-park: "#d6dcc0"
typography:
  display:
    fontFamily: "Instrument Serif, Serif Fallback, Georgia, serif"
    fontSize: "clamp(3.6rem, 10vw, 6rem)"
    fontWeight: 400
    lineHeight: 0.88
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Instrument Serif, Serif Fallback, Georgia, serif"
    fontSize: "clamp(2.75rem, 6.2vw, 5rem)"
    fontWeight: 400
    lineHeight: 0.92
    letterSpacing: "-0.015em"
  decision:
    fontFamily: "Instrument Serif, Serif Fallback, Georgia, serif"
    fontSize: "clamp(1.6rem, 2.3vw, 2.1rem)"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Instrument Serif, Serif Fallback, Georgia, serif"
    fontSize: "clamp(1.6rem, 2.4vw, 2rem)"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "-0.01em"
  lead:
    fontFamily: "Inter Tight, Sans Fallback, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "clamp(1.125rem, 1.5vw, 1.25rem)"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Inter Tight, Sans Fallback, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "tnum"
  label:
    fontFamily: "IBM Plex Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "0.06em"
  note:
    fontFamily: "IBM Plex Mono, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "0.04em"
rounded:
  hair: "2px"
  circle: "50%"
spacing:
  gutter: "clamp(20px, 4.5vw, 56px)"
  section: "clamp(72px, 9vw, 128px)"
  section-head: "clamp(40px, 5.5vw, 72px)"
  stack: "22px"
  row: "clamp(22px, 2.6vw, 32px)"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.body}"
    rounded: "{rounded.hair}"
    padding: "0 24px"
    height: "52px"
  button-primary-hover:
    backgroundColor: "{colors.sky-day}"
    textColor: "{colors.sky-day-ink}"
  nav-bar:
    backgroundColor: "{colors.sky-day}"
    textColor: "{colors.sky-day-ink}"
    height: "64px"
  action-link:
    textColor: "{colors.sky-day-ink}"
    typography: "{typography.decision}"
    padding: "0 0 6px"
  sky-dial-option:
    textColor: "{colors.sky-day-ink}"
    typography: "{typography.label}"
    height: "40px"
  lit-window:
    backgroundColor: "{colors.sky-day}"
    textColor: "{colors.sky-day-ink}"
  ledger-row:
    textColor: "{colors.ink}"
    typography: "{typography.decision}"
    padding: "clamp(22px, 2.6vw, 32px) 0"
  map-pin:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    size: "30px"
  map-scrubber:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    padding: "7px 12px"
---

# Design System: DoWeather

## Overview

**Creative North Star: "The Bulletin Under the Open Sky"**

The page opens on the sky itself: one flat field of colour chosen by the visitor's local hour (dawn, day, sunset, night), with a rendered sun or moon on its hour arc and two rendered cumulus clouds. A 1px horizon rule closes the first viewport. Below it the page turns into a printed weather bulletin: warm paper, near-black ink, 1px ink rules, and answers set as serif headlines ("Esci ora.") instead of numbers in boxes. The current sky colour comes back below the horizon only where it means "now" or "a good window", and the footer is the sky again, so the page closes the way it opened.

Density is editorial, not dashboard. Sections are long, ruled, and typographic; structure comes from rules, columns, and type scale, never from filled containers. Imagery is realistic and rendered (Blender Cycles clouds and moon, CSS light for the sun) and lives only in the sky; the paper half carries only drawn diagrams (calendar windows, reliability plot, map sketches) and a small HTML phone. Motion has one authored load moment, then follows the scroll; the static end state is the design. The hero is the one exception: a labelled demo weather (clear, cloudy, rain, snow, storm) changes every 10 s in a WebGL layer and answers the pointer, at the user's request.

Confirmed rejections: the weather-app category default (blue gradients, glass cards, a phone as the hero, rows of icon cards) and its opposite (a grey dashboard of numbers). Clay or matte cartoon renders were rejected by the user in favour of realistic volumetric clouds.

**Key Characteristics:**
- One solid sky field per hour, four skies, each with its paired ink.
- Paper and ink bulletin below a 1px horizon; 1px rules and hairlines instead of cards.
- Instrument Serif at a single weight (400) for every heading and decision; italic is the "later" voice.
- IBM Plex Mono only for measurement: dates, times, units, data labels, sample captions.
- Realistic rendered sky objects; drawn diagrams on paper.
- One load moment, then scroll-linked motion only below the horizon; the static state is complete without it.
- Live demo weather in the hero only: WebGL, pointer-reactive, pausable, off under reduced motion.

## Colors

Four flat skies over warm paper and near-black ink; colour is atmosphere above the horizon and signal below it.

### Primary
- **Open Day Blue** (sky-day): the default sky field, nav strip, footer field, lit calendar windows, button hover, phone screen, and text selection. Paired with **Deep Zenith Navy** (sky-day-ink) for all text and icons on it.
- **Dawn Apricot** (sky-dawn): the sky field from 5:30 to 8:00 local time; also takes Deep Zenith Navy as ink.
- **Sunset Ember** (sky-sunset): the sky field from 17:30 to 20:30; ink is **Burnt Wine** (sky-sunset-ink).
- **Night Ink Blue** (sky-night): the sky field after 20:30; ink is **Paper** itself, and the moon replaces the sun.

The live sky is exposed as two animatable custom properties, `--sky` and `--sky-ink` (registered with `@property` as `<color>`), set by `html[data-sky]`. Components never name a specific sky; they use `var(--sky)` / `var(--sky-ink)` so every surface follows the hour and the sky dial. Changing sky cross-fades the field over 1.2s and the ink over 0.8s.

### Neutral
- **Bulletin Paper** (paper): page background below the horizon, button text, map roads, and the night sky's ink.
- **Proof Paper** (paper-2): the one secondary surface, used only as map ground.
- **Press Ink** (ink): all text below the horizon, every rule (`--rule` is ink), button fill, map pins, plot strokes, the phone bezel.
- **Faded Ink** (ink-2): lead paragraphs, body copy under headings, column labels, sample captions, the `/` separators.
- **Hairline** (hair): ink at 18% (`color-mix(in oklab, ink 18%, transparent)`), used for inner row dividers and the calendar's quarter-day grid. The hex is its value on paper.

### Data (map only)
- **Radar reflectivity ramp:** a continuous professional scale, cyan through green, yellow, orange, red to magenta (0.1 → 50 mm/h), with soft blurred edges, used only inside the Pulse Map canvas and its mono legend ramp. The four `radar-*` tokens remain as the ramp's anchor stops. The legend ramp is the one sanctioned gradient below the horizon.
- **Park Sage** (map-park): park fill on map sketches.

### Named Rules
**The Solid Sky Rule.** A sky field is one flat colour. The single sanctioned radiance is the sun's photographic bloom; no gradient ever fills a field, a button, or a section.

**The Paired Ink Rule.** Every sky ships with its own ink and the pair is used together, never mixed across skies. Each pairing clears 4.5:1.

**The Sky Means Now Rule.** Below the horizon the sky colour appears only where it signals "now" or "a good window": the sticky nav strip, lit calendar windows, the reliability spread band (35%), the hover of the primary button, the phone screen, text selection, a 55% tint on map rivers, and the footer. Never as decoration.

## Typography

**Display Font:** Instrument Serif (with a metric-matched Times/Georgia fallback at 88% size-adjust)
**Body Font:** Inter Tight (with a metric-matched Arial/Helvetica fallback at 96%)
**Label/Mono Font:** IBM Plex Mono

**Character:** A condensed, newsprint-sharp serif that speaks in headlines and decisions, set against a tight, neutral grotesque for explanation and a plain mono for the numbers a forecast is made of. All fonts are self-hosted subsets with `font-display: swap`.

### Hierarchy
- **Display** (400, clamp(3.6rem, 10vw, 6rem), 0.88): the hero H1 only, three lines with a progressive indent (0, 0.6em, 1.2em on desktop), the middle line italic.
- **Headline** (400, clamp(2.75rem, 6.2vw, 5rem), 0.92): section H2s; the closing CTA headline scales to clamp(3.2rem, 8vw, 6rem) at max 13ch. Balanced wrap.
- **Decision** (400, clamp(1.6rem, 2.3vw, 2.1rem), 1.04): the answers in the advice ledger, FAQ questions (clamp(1.5rem, 2.2vw, 1.9rem)), the "Scrivici" action, interest group names. Serif sentences that read as verdicts.
- **Title** (400, clamp(1.6rem, 2.4vw, 2rem), 1.05): H3s for indicator families, map names, ledger titles.
- **Lead** (400, clamp(1.125rem, 1.5vw, 1.25rem), 1.5): one paragraph under each H2, Faded Ink, max 36rem, pretty wrap.
- **Body** (400, 1.0625rem, 1.55): explanatory copy, Faded Ink when it sits under a heading; tabular numerals globally.
- **Label** (500, 0.8125rem, 0.06em, uppercase): dates and times, day names, hour scales, column keys ("Adesso" / "Più tardi"), sky names in the dial, legends.
- **Note** (400, 0.8125rem, 0.04em, uppercase, Faded Ink): the short sample/preview caption under a demo, led by a 12px ink dash.

### Named Rules
**The Later Voice Rule.** Italic Instrument Serif is the voice of "later" and of the open question: "quando," in the H1, the whole "Più tardi" column, the map questions. Upright serif is "now". Never use italic for emphasis alone.

**The Measurement Rule.** Plex Mono sets only what is measured or labelled as data: dates, times, units, day names and hour scales, column keys, legends, short sample captions. Never a sentence, never a section or prose heading, never body copy.

**The One Weight Rule.** Every serif setting is weight 400. Hierarchy comes from size and italic, never bold. Inter Tight uses only 400 and 500.

## Layout

A single centred column, `min(100% - 2 × gutter, 1240px)`, with a fluid gutter (clamp(20px, 4.5vw, 56px)). Sections pad clamp(72px, 9vw, 128px) top and bottom and are separated by a full 1px ink rule; the section head (H2 + lead, 22px gap, max 52rem) sits clamp(40px, 5.5vw, 72px) above its content.

The first viewport is the hero: full-bleed sky, `min-height: calc(100svh - 64px)` under a 64px sticky nav. The H1 sits vertically centred; the horizon row at the bottom is a three-column grid (subline 1.3fr, store availability 1fr, action auto) under a drawn 1px rule, with the sky dial beneath.

Below the horizon, content uses asymmetric two-column splits (0.8fr / 1.2fr for advice and FAQ, with the left head sticky at 104px in the advice section), ruled column sets (five indicator families, four interest groups), and a seven-day calendar board with a 6:00 to 22:00 hour scale. Rows are ledger-like: title left, content right, a 1px rule under each.

Responsive: columns collapse at 1000px (two-column splits to one, five families to two), 860px (horizon row to one column; hero clouds and sun reposition), 760px (nav anchors hide, language link remains), 720px (calendar rotates from vertical day columns to horizontal day rows), 640px and 520px (ledger and family grids to one column).

## Elevation & Depth

Flat. Depth exists only in the sky, where it is optical: rendered volumetric clouds and a rendered moon over the solid field, with scroll parallax. The paper half has no shadows, no blur, no layered surfaces; separation is done by 1px ink rules and 18% hairlines.

### Shadow Vocabulary
- **Device bezel** (`box-shadow: 0 0 0 8px var(--ink), 0 30px 50px -28px color-mix(in oklab, var(--ink) 70%, transparent)`): the HTML phone only. The ink ring is the bezel; the soft drop seats the device on paper.
- **Moonlight** (a filter, not a box-shadow: `drop-shadow(0 0 28px rgb(255 250 230 / 0.35)) drop-shadow(0 0 80px rgb(200 215 255 / 0.18))`): the rendered moon on the night sky.

### Named Rules
**The Flat Paper Rule.** Nothing on paper casts a shadow except the device mock. If a surface needs separating, draw a rule.

**The Light Not Object Rule.** The sun is light, not a ball: a white core in a white photographic bloom (warm-tinted core at dawn and sunset). Its core and two halo layers are the only radial gradients in the system.

## Shapes

Rectangular and ruled. Corners are square except a 2px softening on the primary button and focus rings; circles are reserved for things that are round in the world (sun, sky-dial swatches, plot points, map location dot, scrubber knob, carousel dots in the phone). Lines carry meaning: a 1px solid ink rule structures, an 18% hairline subdivides, a diagonal 135° hatch (1px ink lines every 5 to 7px) means rain, a dashed stroke means uncertainty. The phone's own large radius and dynamic-island pill are device chrome, not system shapes.

### Named Rules
**The Stroke Means Rule.** Solid stroke: models agree. Dashed stroke (2 12): uncertain. Diagonal hatch: rain. No dashed or hatched line is ever decorative.

## Components

### Buttons
Ink slab that turns into sky on hover: the one filled control in the system.
- **Shape:** near-square (2px).
- **Primary:** Press Ink fill, Paper text, Inter Tight 500 at 1rem, 52px tall, 24px side padding, trailing arrow icon with 12px gap.
- **Hover / Focus:** fill and text cross to the current sky and sky ink over 0.35s (ease-out); the arrow slides 4px right. Focus is a 2px currentColor outline at 3px offset.
- **Action link:** the hero's "Scrivici" is not a button: Instrument Serif at Decision size (clamp(1.6rem, 2.4vw, 2rem)) with a 1px underline rule (6px below) and a trailing arrow that slides 5px on hover.

### Navigation
- **Bar:** a floating glass capsule, fixed 12px from the top, max 1080px wide, 56px tall, 18px radius.
  - Over the hero it is 16% white over `blur(20px) saturate(180%)`, with a 38% white edge and an inner top highlight; the text is sky ink.
  - Past the hero (`html.past-hero`) it becomes 82% paper with a 10% ink edge, narrows to 980px and drops to 52px tall.
  - This is the one sanctioned blur: the bar is chrome, not paper.
- **Wordmark:** "DoWeather" in Instrument Serif at its natural width, held at 22% ink. Water rises inside the letters with a moving wave, on load and again on hover or focus. With reduced motion it is shown already full.
- **Anchors:** 12px-radius links. A soft glass pill slides under the hovered link, or under the current section (scroll-spy, `aria-current="location"`).
- **Language:** a quiet mono IT / EN segmented switch. The current language sits on a raised light thumb (`aria-current="page"`).
- **Action:** a "Scrivici" button, sky ink on sky (ink on paper past the hero), hidden under 900px.
- **Under 760px:** a two-line menu button morphs into an X (`aria-expanded`, Escape closes). It opens a near-solid sky sheet with display-serif links at 2rem.

### Sky Dial
- A row of four text buttons in Label mono (40px tall), each led by a 10px circular swatch of its sky with a 1px ink ring. Pressed state is a 1px underline in currentColor; hover is a 45% underline. The sky matching the visitor's hour is suffixed "· ora". Choosing one re-sets `data-sky`, which cross-fades the whole page and the theme-color meta.

### Advice Ledger
- A ruled ordered list: each row is a who-column (Inter Tight 500 with an 18px outline icon), then "Adesso" and "Più tardi" cells, each a mono key over a Decision-size serif answer, the later one italic. 1px ink rule above the list and under every row. Two columns under 640px with the who-label spanning.

### Calendar Board (VU-meter)
- Seven identical day columns, each a 1px-ruled track with hairlines at every quarter of the 6:00 to 22:00 span. Good windows are solid sky blocks with sky ink (icon plus label; label hides under 92px container width); rain is the diagonal ink hatch with a paper label patch. Mono day names above, mono hour scale left. Legend swatches repeat the two fills. Under 720px days become horizontal rows.

- **Planner robot** (`src/scripts/calendar-bot.ts`): a small ink cursor-arrow robot (paper outline, blinking antenna, sky thruster). It flies curved paths over the board and re-plans the week in a scripted sequence tied to each `data-wx` change. A mono caption says why (rain moves the run to a dry window, a storm cancels plans under it, snow drops the bike, cloudy adds a photo slot, sun brings plans back). Plans stay plausible: 6–22h, 0.5h gaps, never under rain, at most 3 a day. Pauses off-screen and in hidden tabs; absent under reduced motion; `.sr-only` times follow every edit.
### Reliability Plot and Ledger
- An inline SVG between two 1px rules: solid 3px ink line where models agree, dotted-dashed (2 12) line where they diverge, open paper-filled points for uncertain days, a 35% sky band for the spread, a 1px ink separator, serif labels for the two zones and mono day numbers. Under it, a two-row ledger (title left, Faded Ink text right, ruled).

### Indicator Columns
- Five ruled columns under a 1px rule, separated by 1px vertical rules; each a Title-size serif heading over a list split by hairlines.

### Map Sketches
- 1px ink frame at 400:260.
- **Pulse Map** (`src/scripts/maps-radar.ts`): an SVG basemap (land tone, fields, roads, river in 55% sky, mono town labels with paper halo) under a procedural rain field on a small canvas, upscaled with a 2.5px blur. The field advects with the wind over the last two hours. The native range scrubber (-2h to "ora") loops while in view and stops for good on the first touch. Reduced motion shows "now" only.
- **Smart Map** (`src/scripts/maps-smart.ts`): an isometric city block built at build time, with extruded flat-shaded buildings in ink hairlines, a tower, a river and bridge, a park and trees. Six pins are real buttons that stand on their spots and lift with a label card on hover or focus. Category chips are `aria-pressed` buttons that filter pins: pins outside the filter shrink and fade. A small pointer tilt runs on fine pointers only.
- The Pulse Map loop and the Smart Map traffic run below the horizon only while in view; both pause off-screen and in hidden tabs.

#### Smart Map traffic
- **What:** about 6 cars, 2 trucks, 1 bus and 14 people live in the Smart Map city (`src/scripts/maps-traffic*.ts`, geometry shared with the build through `src/scripts/maps-city.ts`). Everything is decorative SVG inside the map's `aria-hidden` drawing; no strings.
- **Drawing:** vehicles are real iso boxes in the city's projection, not sprites: flat-shaded faces chosen by normal for any heading (cached per 1/64 turn), with the buildings' tones (+v faces ×0.91, +u faces ×0.77), 0.3 ink hairlines, a contact shadow and wheel hints. Car = body + glass cabin; truck = cab + cargo box with a cab-colour stripe; bus = long body with a window strip; snowplough = amber cab, hopper and blade. Muted body colours only (paper, sage, brick, slate, graphite, ochre, teal). People are ~3.5 px figures (legs, shirt, head) with a walk cycle and bob; umbrellas open with a stagger in rain and storm. The ground gains zebras and stop lines at the four signalised crossings, dashed centre lines on the main roads, traffic-light poles with live three-lamp heads, and two bus shelters.
- **Depth:** agents are inserted among the depth-sorted buildings, trees, poles and the front bridge parapet using footprint comparisons, so buildings in front hide them. Dust and shards draw above the scene; skids and tap rings stay on the ground.
- **Behaviour:** right-hand lanes, signal cycles, car-following with weather-dependent gaps, reservations at every intersection (first come, first served, never blocking the box), turning arcs with indicators, and spawn and despawn just off-screen. Trucks pull over to unload with hazards on while a porter carries a parcel to a door. The bus pulls in at its stop, where people wait and board. Pedestrians walk the sidewalks, cross on zebras with the parallel green, stroll the park path, cross the bridge and turn back at the river.
- **Weather and time:** `html[data-wx]` and `html[data-sky]` drive it; the map carries `data-wx-follow` so the demo cycle keeps turning while it is in view. Rain: slower traffic, longer gaps, umbrellas and wet road tone. Snow: less traffic, a snowplough, white roofs and pale trees. Storm: nearly empty streets, people hurry home through doors and umbrellas wobble. Night: about half the people, fewer cars, headlights with beams and halos, glowing tail lights; lights are on at dawn, at sunset and in bad weather. Changes resolve as agents leave by the map edge or a door, never by popping.
- **Pointer:** a brisk sweep shoves vehicles, which become rigid bodies with tyre grip, spin, impulse collisions, chain bumps, skids, dust and shards, and hazards. Press on a vehicle to drag and fling it. A tap or click on open ground sends a small shockwave. A slow cursor on a road acts as a pedestrian, and cars stop for it. People always hop aside; nobody is hit. After a few seconds wrecks straighten and rejoin a free lane, and a tow fades out any that cannot. Pins and the tilt are untouched. On touch the map is `touch-action: pan-y pinch-zoom`, so vertical swipes still scroll.
- **Budget:** the traffic is a second sanctioned loop below the horizon, alongside the Pulse Map: fixed 60 Hz step, only while the map is on screen in a visible tab, loaded when it nears the viewport. JS costs about 0.1 ms per frame, ~18 KB gzipped. Reduced motion shows the agents placed and still.

### FAQ
- Native `details` rows between 1px rules. Summary in Decision serif with a plus icon that rotates 45° over 0.45s when open; answer in Faded Ink body, max 40rem.

### Phone Mock
- An HTML phone (clamp(250px, 22vw, 290px) wide) whose screen is the current sky with sky ink: serif place and temperature, mono hi/lo, three ruled indicator cells, a six-hour mono strip with rain hours hatched, and a Now / Later advice block. Always shown small, on paper, beside the ledger, with a Note caption marking it as a preview.

- Follows the demo weather (`src/scripts/phone-wx.ts`). The screen takes the same weather skies as the hero. The temperature counts to the new value, and the condition, hi/lo, indicators, hourly strip and Adesso/Più tardi cards roll over with a stagger. Swaps are instant when off-screen or under reduced motion. The weather cycle keeps running while the phone or the calendar is in view (`[data-phone]`, `[data-wx-follow]`).
### Icons
- Tabler outline SVGs, inlined at build time, stroke 1.75 (2 for pins and calendar windows, 1.5 for the FAQ plus), `currentColor`, aria-hidden unless labelled.

### Sky Objects
- Clouds and moon are Blender Cycles renders (`scripts/blender/sky-assets.py`, provenance in each `public/sky/*.webp.json`), WebP with alpha. On the day sky they render as-is; at dawn and sunset they take the sky's hue by luminosity blend; at night they become pale screen-blended wisps at 30%. Social cards and the touch icon are drawn by `scripts/og-render.mjs` from the same fonts, sky field, sun, and cloud render.

### Motion
- **Load moment (once):** the sun or moon rises to its hour position (2.6s, ease-out), the H1 lines unmask upward (1.2s, staggered 0.11s from 0.15s), the horizon rule draws left to right (1.4s, 0.45s delay).
- **Scroll-linked (inside `@supports (animation-timeline)` and `prefers-reduced-motion: no-preference`):** sky art lifts 14svh and clouds drift at their own rates across the first 100svh; calendar windows grow in day by day; the reliability plot is revealed left to right by clip; radar rain sweeps in from two hours ago while the scrubber runs to "ora".
- **Section entrances (GSAP + ScrollTrigger, `src/scripts/reveal.ts`, loaded at idle):** section heads rise 36px and fade in, staggered 0.09s; list rows, cards, maps and FAQ items rise 28px in batches, staggered 0.07s, power3.out. Only elements still below the fold get a starting state. Nothing runs under reduced motion.
- **State transitions:** button and action hover 0.35s, FAQ icon 0.45s, sky change 1.2s field / 0.8s ink.

**The Static End State Rule.** Every scroll animation runs from a hidden or earlier state to the resting design; without timeline support or with reduced motion, the page shows the end state directly. Below the horizon the only motion that repeats is the Pulse Map radar, the Smart Map traffic, the weather-following phone and the planner robot, and only while in view; the hero's pause button stops the weather they follow.

### Live Weather (hero only)
- **Headline:** the H1 "Cosa fare, quando, dove." holds for clear skies. Under other weather a short three-line line for that sky takes its place ("Piove? / Esci / alle 17."), the lines rising out of their clip masks with a stagger. The H1 stays in the accessibility tree, and the weather lines are `aria-hidden`.
- **Birds** (`src/scripts/birds.ts`, a 2D canvas behind the WebGL weather layer, so clouds pass in front): only on a clear demo sky at dawn, day or sunset, never at night. A flock every 4.5–9 s, at most two on screen, in the upper half of the hero. Three kinds fly differently: swifts (quick shallow beats, short glides, restless), doves (steady beats in bursts, loose cluster), gulls (slow deep beats, long glides on bowed wings, alone or in pairs, higher). Each bird is a small 3D model seen from slightly below and at an angle: jointed wings with a lagging hand, folded on the upstroke, body bobbing against the beat, flap/glide bursts. Far birds are smaller, slower and hazed into the sky colour; flock mates keep a wingspan of air. A pointer within ~130px makes them veer and beat harder. When the weather turns they stop coming and the ones in the air hurry off and climb out; nothing pops. Off under reduced motion, frozen with the demo weather pause, no frame runs when the sky is empty or the hero is off screen.
- **Headline hover** (`src/scripts/headline-fx.ts`, ~3.5 KB gzipped, started at idle once the fonts are in): the letters near the pointer answer in the current weather. Clear: they lift 0.055em and a pool of warm light crosses them (white moonlight at night). Cloudy: a soft mist follows the pointer and the letters under it blur slightly and sway. Rain: they sag, pale water gathers in the foot of each stroke, and drops run down the real strokes, hang, and fall. Snow: a white cap builds on every surface that faces the sky, then melts over ~9 s. Storm: they dim and tremble, and a thin bolt strikes them with a double white flash, on click (with the sky's own strike) or every 4–7 s under a resting pointer. Letters are split into spans after `document.fonts.ready`; each gets its kerning back (`--k`, within 0.05px of the unsplit line), the H1 keeps its sentence in `aria-label`, and letters at rest carry no effect. Fine pointers only, off under reduced motion, no frame runs when no letter is active. Hover is feedback, so it still answers while the demo weather is paused.
- **Engine:** `src/scripts/weather.ts`, raw WebGL 1, no library, ~6 KB gzipped, started at idle after first paint. One canvas inside `.sky-art`, under the text, `pointer-events: none`, DPR capped at 1.5. The `<img>` clouds stay as the fallback and fade out only after the first GL frame (`html.wx-gl`).
- **Cycle:** `html[data-wx]` is the state (`sunny`, `cloudy`, `rain`, `snow`, `storm`); a random different condition every 10 s, crossfaded over ~1.8 s. Labelled "Meteo dimostrativo / Demo weather" next to the sky dial, with a pause button. Pausing freezes motion time and the cycle; the frame still follows the sky dial and finishes crossfades.
- **Advice slip:** a paper card with a 1px ink frame, pinned top right on desktop and in the flow above the H1 on mobile. It shows one sample tip per condition: a mono kicker and a display line. Storm turns the kicker into a yellow alert band (#f2c94c, ink text). Pure CSS keyed on `html[data-wx]`; it crossfades 0.35s after the sky starts changing. Stops off-screen and in hidden tabs. Never starts under reduced motion.
- **Sky tint:** weather overrides `--sky` / `--sky-ink` on `.top` and `.hero` only. Day: cloudy #9aaec4, rain #8496ab, snow #c7d0da with #0b1f4d ink (≥5.2:1); storm #323a4a with paper ink (10:1). Night: #1a2236, #141b2a, #2a3349, #0b0e16 with paper ink (≥11:1). Sun and moon fade under cloud and hide in rain, snow and storm.
- **Clouds:** the two Blender renders as textures, up to seven placed per condition, drifting with the wind and wrapping around the sky (faster in storm), tinted toward grey by condition (storm darkest), slow noise billow, parallax with pointer and scroll. The pointer pushes the vapour aside with a noise-modulated warp and drags it with its velocity: no lens, no ring.
- **Precipitation and light (one full-screen pass):** rain in three layers slanted by wind (pointer x adds wind), stopped by a liquid sphere that rides the pointer (it wobbles, stretches with pointer speed, dents where drops strike, throws splash droplets off its upper edge and leaves a dry wake beneath it; clear water with a darker refracted underside, fresnel rim and one hard highlight); snow in three layers that flakes part around the pointer; sun rays from the sun aimed toward the pointer (day clear and cloudy); twinkling stars with pointer parallax (clear night); lightning as a soft double pulse every 4–9 s in storm, or on click, never more than one strike in a few seconds. Precipitation thins to 30% over the text under the horizon rule.

### Legal Pages

`/privacy/`, `/termini/`, `/en/privacy/`, `/en/terms/` are Markdown pages on `src/layouts/Legal.astro`: a plain paper bulletin with no sky hero and no motion. A ruled top bar (wordmark, the sister page, the other language), a mono kicker, a display H1 and the update date, then a sticky numbered contents rail beside a 42rem column whose H2s are numbered with mono counters and ruled above. Tables use mono headers and hairline rows. They close with the shared sky footer (`Footer.astro`), whose Legal column links both pages; each page's hreflang pairs point at its own translation.

## Do's and Don'ts

### Do:
- **Do** fill every sky surface with `var(--sky)` and set its text in `var(--sky-ink)`, so it follows the hour and the dial.
- **Do** separate content with 1px ink rules (`--rule`) and 18% hairlines (`--hair`).
- **Do** set every heading and every answer in Instrument Serif at 400; use italic only for the "later" voice and open questions.
- **Do** keep IBM Plex Mono for dates, times, units, scales, legends, and sample captions.
- **Do** label demos with a Note caption stating they are sample data, as the phone, advice ledger, calendar and reliability plot do.
- **Do** draw rain as the 135° ink hatch and uncertainty as the 2 12 dashed stroke.
- **Do** make scroll motion reveal toward the static end state, gated by `@supports (animation-timeline)` and `prefers-reduced-motion: no-preference`.
- **Do** source new sky imagery from Blender renders with a provenance sidecar next to the file.

### Don't:
- **Don't** fill a field, section, or button with a gradient; the sun bloom is the only radial light, and repeating hatch or hairline patterns are the only other gradient syntax.
- **Don't** use cards, glass, backdrop blur, or filled boxes to group content on paper.
- **Don't** round rectangles beyond 2px or use pill shapes outside the phone's device chrome.
- **Don't** cast shadows on paper; only the phone mock and the moon carry one.
- **Don't** add a fifth sky or pair a sky with another sky's ink.
- **Don't** set sentences or section headings in mono, and don't place mono labels above H1 or H2 headings as eyebrows.
- **Don't** bold the serif or use Inter Tight above 500.
- **Don't** use dashed or hatched lines as decoration.
- **Don't** animate on timers or loops below the horizon, or make content depend on an animation to be visible. The sanctioned loops are the hero's demo weather (label + pause) and, while in view, the Pulse Map radar, the Smart Map traffic, the phone and the planner robot.
- **Don't** use clay, matte, or cartoon renders for sky objects.
