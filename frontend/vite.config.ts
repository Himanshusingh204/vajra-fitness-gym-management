import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { ViteImageOptimizer } from 'vite-plugin-image-optimizer';
import * as viteCompression from 'vite-plugin-compression';
import { PAGE_META } from './src/utils/pageMeta.ts';
import { CONTENT } from './src/pages/docs/content.ts';

const compression = (viteCompression as unknown as {
  default: (options?: {
    algorithm?: 'gzip' | 'brotliCompress' | 'deflate' | 'deflateRaw';
    threshold?: number;
    deleteOriginFile?: boolean;
  }) => Plugin;
}).default;

const DEFAULT_SITE_URL = 'https://vajra-fitness-gym-management.vercel.app';
const HERO_PRELOAD = '<link rel="preload" as="image" type="image/webp" fetchpriority="high" href="/gym/hero.webp" imagesrcset="/gym/hero-960.webp 960w, /gym/hero.webp 1672w" imagesizes="(max-width: 767px) 320px, 100vw" />';

// Writes dist/<page>/index.html for every PAGE_META entry, plus dist/app.html: the fallback for all
// other routes, without a canonical so a gym page never claims to be a copy of the homepage.
const staticPageHtml = (): Plugin => {
  let siteUrl = DEFAULT_SITE_URL;
  let outDir = 'dist';
  return {
    name: 'static-page-html',
    apply: 'build',
    configResolved(config) {
      siteUrl = loadEnv(config.mode, config.root, 'VITE_').VITE_SITE_URL ?? DEFAULT_SITE_URL;
      outDir = config.build.outDir;
    },
    closeBundle() {
      const template = readFileSync(`${outDir}/index.html`, 'utf8').replaceAll(DEFAULT_SITE_URL, siteUrl);
      const swap = (html: string, pattern: RegExp, value: string) => {
        if (!pattern.test(html)) throw new Error(`index.html has no ${pattern}`);
        return html.replace(pattern, (_, before: string, after: string) => before + value + after);
      };
      const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

      // Search and AI tools that don't run JavaScript read this in place of the app.
      const plain = (text: string) => escape(text.replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1').replaceAll('**', ''));
      const readable = (path: string, title: string, description: string) => {
        const article = CONTENT[path.replace('/docs/', '')];
        const parts = (article?.sections ?? []).map((s) =>
          `<h2>${plain(s.title)}</h2>${(s.body ?? []).map((p) => `<p>${plain(p)}</p>`).join('')}${s.list ? `<ul>${s.list.map((l) => `<li>${plain(l)}</li>`).join('')}</ul>` : ''}`);
        const links = Object.entries(PAGE_META).filter(([, p]) => !p.canonical).map(([to, p]) => `<li><a href="${to}">${escape(p.title)}</a></li>`);
        return `<noscript><h1>${escape(title)}</h1><p>${escape(description)}</p>${parts.join('')}<p>Turn on JavaScript to use Kavach Fitness.</p><ul>${links.join('')}</ul></noscript>`;
      };

      const llms = readFileSync(`${outDir}/llms.txt`, 'utf8').replaceAll(DEFAULT_SITE_URL, siteUrl).trimEnd();
      const pages = Object.entries(PAGE_META).filter(([, p]) => !p.canonical).map(([path, p]) => `- [${p.title}](${siteUrl}${path}): ${p.description}`);
      writeFileSync(`${outDir}/llms.txt`, `${llms}\n\n## Pages\n\n${pages.join('\n')}\n`);

      writeFileSync(`${outDir}/app.html`, template.replace(/\s*<link rel="canonical"[^>]*>/, '').replace(/\s*<meta property="og:url"[^>]*>/, ''));
      for (const [path, page] of Object.entries(PAGE_META)) {
        const url = siteUrl + (page.canonical ?? path);
        let html = swap(template, /(<title>)[^<]*(<\/title>)/, escape(page.title));
        html = swap(html, /(<link rel="canonical" href=")[^"]*(")/, url);
        html = swap(html, /(<meta property="og:url" content=")[^"]*(")/, url);
        for (const key of ['name="description"', 'property="og:description"', 'name="twitter:description"'])
          html = swap(html, new RegExp(`(<meta ${key} content=")[^"]*(")`), escape(page.description));
        for (const key of ['property="og:title"', 'name="twitter:title"'])
          html = swap(html, new RegExp(`(<meta ${key} content=")[^"]*(")`), escape(page.title));
        html = html.replace('<div id="root"></div>', (root) => root + readable(path, page.title, page.description));
        if (path === '/') html = html.replace('</title>', `</title>\n    ${HERO_PRELOAD}`);
        const dir = path === '/' ? outDir : outDir + path;
        mkdirSync(dir, { recursive: true });
        writeFileSync(`${dir}/index.html`, html);
      }
    },
  };
};

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    staticPageHtml(),
    tailwindcss(),
    react(),
    ViteImageOptimizer({
      test: /\.(jpe?g|png|gif|tiff|webp|svg|avif)$/i,
      png: { quality: 80 },
      jpeg: { quality: 80 },
      jpg: { quality: 80 },
      // Lossy WebP: re-encoding an already-optimized WebP losslessly inflates it.
      webp: { quality: 80, lossless: false },
    }),
    // Emit .gz alongside every JS/CSS/HTML asset so the host can serve
    // pre-compressed files without on-the-fly re-compression.
    compression({ algorithm: 'gzip', threshold: 1024, deleteOriginFile: false }),
  ],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 4173,
    host: true,
  },
  build: {
    // Modern evergreen browsers: smaller output (native ESM, no legacy polyfills).
    target: 'es2022',
    cssCodeSplit: true,
    // Raise the warning threshold so only genuinely oversized chunks warn.
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react-router')) return 'react-router';
            if (id.includes('@tanstack')) return 'react-query';
            // Only sign-up and login pages use these. A named chunk here also swallows React and lands on every page.
            if (/react-hook-form|@hookform|[\\/]zod[\\/]/.test(id)) return;
            if (id.includes('axios')) return 'http';
            if (id.includes('lucide-react')) return 'icons';
            if (id.includes('zustand')) return 'state';
            if (id.includes('react') || id.includes('react-dom') || id.includes('scheduler')) return 'react-vendor';
          }
        },
      },
    },
  },
});
