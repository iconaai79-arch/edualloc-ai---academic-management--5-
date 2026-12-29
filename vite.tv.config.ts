import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const tailwindcss = require('tailwindcss');
const autoprefixer = require('autoprefixer');

export default defineConfig({
  base: './',
  publicDir: false,
  css: {
    postcss: {
      plugins: [
        tailwindcss({
          content: [
            './tv.html',
            './src/tvMain.tsx',
            './src/components/tv/**/*.{js,ts,jsx,tsx}',
          ],
          darkMode: 'class',
          theme: {
            extend: {
              colors: {
                primary: '#4f46e5',
              },
            },
          },
          plugins: [],
        }),
        autoprefixer(),
      ],
    },
  },
  plugins: [
    react(),
    {
      name: 'prepare-tv-dist',
      closeBundle() {
        const outDir = path.resolve(process.cwd(), 'dist-tv');
        const builtHtml = path.join(outDir, 'tv.html');
        const indexHtml = path.join(outDir, 'index.html');
        if (fs.existsSync(builtHtml)) {
          if (fs.existsSync(indexHtml)) fs.unlinkSync(indexHtml);
          fs.renameSync(builtHtml, indexHtml);
        }

        const publicDir = path.resolve(process.cwd(), 'public');
        for (const file of ['eduai_logo_3d.png', 'favicon.png', 'logo.png']) {
          const src = path.join(publicDir, file);
          if (fs.existsSync(src)) fs.copyFileSync(src, path.join(outDir, file));
        }

        // Copy webOS manifest into dist-tv so ares-package can package it directly
        const appInfoSrc = path.resolve(process.cwd(), 'webos', 'appinfo.json');
        if (fs.existsSync(appInfoSrc)) {
          fs.copyFileSync(appInfoSrc, path.join(outDir, 'appinfo.json'));
        }
      },
    },
  ],
  build: {
    outDir: 'dist-tv',
    emptyOutDir: true,
    target: 'es2018', // Safe compatibility with older LG webOS Chromium engines
    rollupOptions: {
      input: path.resolve(process.cwd(), 'tv.html'),
    },
  },
});
