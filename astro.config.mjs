// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://doweather.app',
  trailingSlash: 'ignore',
  i18n: {
    locales: ['it', 'en'],
    defaultLocale: 'it',
    routing: { prefixDefaultLocale: false },
  },
  integrations: [
    sitemap({
      i18n: { defaultLocale: 'it', locales: { it: "it", en: "en" } },
    }),
  ],
  build: { inlineStylesheets: 'always' },
  compressHTML: true,
  // Never inline bundled scripts: the CSP allows only same-origin files plus two hashed inline scripts.
  vite: { build: { assetsInlineLimit: 0 } },
});
