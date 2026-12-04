# DoWeather — sito web

Sito vetrina di DoWeather S.r.l., online su https://doweather.app (GitHub Pages).
Single page statica fatta con [Astro](https://astro.build): italiano su `/`, inglese su `/en/`.

## Comandi

```bash
npm ci            # installa le dipendenze
npm run dev       # sviluppo su http://localhost:4321
npm run build     # build statica in dist/
npm run preview   # serve dist/ in locale
```

## Dove si cambia cosa

- Testi: `src/i18n/it.ts` e `src/i18n/en.ts` (stesse chiavi nelle due lingue).
- Sezioni: `src/components/`. Stili globali e temi del cielo: `src/styles/global.css`.
- SEO (title, meta, hreflang, JSON-LD): `src/layouts/Base.astro`.
- Immagini social e icona: `public/og-*.png`, `public/apple-touch-icon.png`, rigenerabili con `node scripts/og-render.mjs` (apri http://localhost:4500/ in un browser).
- Design: `PRODUCT.md`, `DESIGN.md`.

## Pubblicazione

Ogni push su `main` lancia `.github/workflows/deploy.yml`, che builda e pubblica su GitHub Pages.
Nelle impostazioni del repository, **Pages → Source** deve essere **GitHub Actions**.
Il dominio è in `public/CNAME`.

## Quando arrivano gli store

I badge iOS/Android nell'hero (`src/components/Hero.astro`) oggi non sono link: sostituiscili con i badge ufficiali e i link agli store, e aggiorna la FAQ "Quando esce DoWeather?".
