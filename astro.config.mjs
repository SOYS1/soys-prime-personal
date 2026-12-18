import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://soys1.github.io',
  base: '/soys-prime-personal',
  trailingSlash: 'always',
  markdown: {
    shikiConfig: {
      theme: 'github-dark',
      wrap: true,
    },
  },
  integrations: [
    sitemap({
      customPages: ['https://soys1.github.io/soys-prime-personal/warframe-news/'],
    }),
  ],
});
