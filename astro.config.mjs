// @ts-check
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

/** @type {import('satteri').HastPluginDefinition} */
const wrapTablesPlugin = {
  name: 'wrap-tables',
  element: {
    filter: ['table'],
    visit(node, ctx) {
      ctx.wrapNode(node, {
        type: 'element',
        tagName: 'div',
        properties: { className: ['table-wrap'] },
        children: [],
      });
    },
  },
};

export default defineConfig({
  site: 'https://www.pingchengtech.com',
  output: 'static',
  integrations: [
    react(),
    sitemap({
      filter: function excludeUnlistedPortfolioArchive(page) {
        return !new URL(page).pathname.startsWith('/portfolio');
      },
    }),
  ],
  markdown: {
    processor: satteri({
      hastPlugins: [wrapTablesPlugin],
    }),
    shikiConfig: {
      themes: {
        light: 'vitesse-light',
        dark: 'vitesse-dark',
      },
      defaultColor: false,
    },
  },
  build: {
    inlineStylesheets: 'always',
  },
  redirects: {
    '/sitemap.xml': '/sitemap-index.xml',
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
