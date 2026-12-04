---
version: 1
slug: "src-pages-index-astro"
primary_target: "src/pages/index.astro"
related_targets: ["src/pages/en/index.astro"]
---

# Surface: home (doweather.app, IT `/` + EN `/en/`)

Mode: Persuade. Audience: general public (Italy first), outdoor people, press/partners. Action: remember DoWeather for the store launch (badges "Presto disponibile") and contact. Proof: the app's own mechanism, demonstrated in HTML phone mockups (synthetic demo data, labelled as preview). No invented claims, numbers, prices, AI.

## Direction contract

THESIS: A weather bulletin printed under the open sky. The first viewport is the sky itself, one flat colour that follows the visitor's hour; below the horizon the page turns into a printed bulletin that answers with decisions ("Esci ora.") set like headlines. Refuses the category default (blue gradient, glass cards, phone hero, icon-card rows) and its opposite (grey dashboard of numbers).

OWN-WORLD: Sky fields are solid, never gradients: day #4F97E8, dawn #F3A46F, sunset #E5704A with dark ink (#0B1F4D, #2A0B12), night #0C1838 with paper ink. Below the horizon: paper #F4F1EA, ink #1B1A17, 1px ink rules, no cards, no glass, no pills. The current sky colour returns as the strip under the nav, the lit calendar windows and the footer field. Realism adaptation (the user rejected the matte clay renders: "perché così sono orribili e poco realistiche", after asking "ma ci saranno delle texture vero?"): clouds are volumetric Cycles renders (Blender, WebP alpha) on the flat field, taking the sky's hue by luminosity blend at dawn and sunset and a pale screen blend at night; the sun is light, not an object: a white core with a white photographic bloom whose wide halo is the one sanctioned exception to the solid field; the moon is a rendered sphere. Type: Instrument Serif display with italics for the "later" voice, Inter Tight text, IBM Plex Mono only for data, times and labels of measurement.

STORY: Visitor reads the promise, sees the advice ledger (Adesso / Più tardi) with the app shown small on paper, the 7-day windows, the indicators, the honesty about uncertainty, the maps; believes it plans the day; leaves knowing the name, that it is coming to iOS and Android, and how to write.

FIRST VIEWPORT: Full-bleed sky colour. Rendered sun (or moon) on its hour arc, two rendered clouds drifting. Ink nav: wordmark, anchors, IT/EN. Mono line with the visitor's real local day and time. H1 "Cosa fare, quando, dove." in Instrument Serif up to 6rem, "quando," italic. A horizon rule at the bottom: subline left, "Presto su App Store · Google Play" centre, "Scrivici" action right, sky switcher under it. No phone.

FORM: User-pinned hybrid of two presented directions, A "Bollettino" and B "Fuori", from the previews shown in chat: "Facciamo un'incrocio tra A e B", then approved with "Bingo" and the ask for premium animation and Blender assets. seed: none (pinned). Raises kept: VU-meter calendar of identical day columns with lit windows; jackfield reliability by stroke (solid = models agree, dashed = poco affidabile, dashes used for nothing else). Motion grammar: one authored load moment (sun rises to the hour, H1 lines unmask, horizon draws), then scroll-linked only: clouds parallax, sky strip follows, calendar windows light, reliability line draws. Static end state is the default; reduced motion gets it directly. Live-weather amendment, pinned by the user: "vorrei avere delle condizioni meteo differenti che cambiano random ogni 10 secondi (soleggiato, nuvoloso, pioggia media, neve, tempesta). mettiamo anche delle interazioni con il mouse (raggi di sole, nuvole che si muovono, morphing con webgl ed altro)". So the hero alone carries ambient motion: a labelled demo condition ("Meteo dimostrativo") changes at random every 10 s, drawn in a WebGL layer over the flat field (Blender cloud textures warped by the pointer, rain striking a morphing liquid sphere on the pointer (user: "facciamo una sfera morphing che impatta con le gocce"), snow pushed aside, sun rays aimed at the pointer, stars, soft lightning). Weather tints only the nav and hero sky, with measured inks; the rest of the page keeps the hour's sky. A pause control is mandatory; reduced motion gets the static clear sky; the layer stops off-screen and in hidden tabs. Below the horizon the scroll-linked grammar is unchanged.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
