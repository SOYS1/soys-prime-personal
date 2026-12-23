import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://personal.soys10.ccwu.cc',
  trailingSlash: 'always',
  markdown: {
    shikiConfig: {
      theme: 'github-dark',
      wrap: true,
    },
  },
  integrations: [
    sitemap({
      customPages: ['https://personal.soys10.ccwu.cc/warframe-news/'],
    }),
  ],
});
