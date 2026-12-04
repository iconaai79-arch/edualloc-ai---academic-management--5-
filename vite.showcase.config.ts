import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const tailwindcss = require('tailwindcss');
const autoprefixer = require('autoprefixer');

function copyDirRecursive(srcDir: string, destDir: string) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  const apiKey = env.API_KEY || env.VITE_API_KEY || env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY || '';
  const geminiApiKey = env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY || env.API_KEY || '';
  const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL || '';
  const supabaseAnonKey = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || '';

  return {
    publicDir: false,
    css: {
      postcss: {
        plugins: [
          tailwindcss({
            content: [
              './showcase.html',
              './src/showcaseMain.tsx',
              './src/components/public/**/*.{js,ts,jsx,tsx}',
              './src/components/common/**/*.{js,ts,jsx,tsx}',
              './src/components/icons/**/*.{js,ts,jsx,tsx}',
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
        name: 'prepare-showcase-dist',
        closeBundle() {
          const outDir = path.resolve(process.cwd(), 'dist-showcase');
          const builtHtml = path.join(outDir, 'showcase.html');
          const indexHtml = path.join(outDir, 'index.html');
          if (fs.existsSync(builtHtml)) {
            if (fs.existsSync(indexHtml)) fs.unlinkSync(indexHtml);
            fs.renameSync(builtHtml, indexHtml);
          }

          const publicDir = path.resolve(process.cwd(), 'public');
          const rootFiles = ['eduai_logo_3d.png', 'favicon.png', 'logo.png', 'robots.txt', 'sitemap.xml'];
          for (const file of rootFiles) {
            const src = path.join(publicDir, file);
            if (fs.existsSync(src)) {
              fs.copyFileSync(src, path.join(outDir, file));
            }
          }

          copyDirRecursive(path.join(publicDir, 'marketing'), path.join(outDir, 'marketing'));
          copyDirRecursive(path.join(publicDir, 'videos'), path.join(outDir, 'videos'));

          const htaccessContent = [
            'RewriteEngine On',
            '',
            '# Preserve Let\'s Encrypt / AutoSSL verification paths',
            'RewriteCond %{REQUEST_URI} ^/\\.well-known/ [NC]',
            'RewriteRule ^ - [L]',
            '',
            '# Enforce HTTPS on www.eduai.co.ke',
            'RewriteCond %{HTTPS} !=on',
            'RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]',
            '',
            '# SPA fallback to index.html',
            'RewriteCond %{REQUEST_FILENAME} !-f',
            'RewriteCond %{REQUEST_FILENAME} !-d',
            'RewriteRule ^ /index.html [L]',
            '',
            '# Cache control',
            '<FilesMatch "^(index\\.html)$">',
            '  Header set Cache-Control "no-cache, no-store, must-revalidate"',
            '  Header set Pragma "no-cache"',
            '  Header set Expires "0"',
            '</FilesMatch>',
            '<IfModule mod_expires.c>',
            '  ExpiresActive On',
            '  ExpiresByType application/javascript "access plus 1 year"',
            '  ExpiresByType text/css "access plus 1 year"',
            '  ExpiresByType image/png "access plus 30 days"',
            '  ExpiresByType image/jpeg "access plus 30 days"',
            '</IfModule>',
            '',
          ].join('\n');

          fs.writeFileSync(path.join(outDir, '.htaccess'), htaccessContent, 'utf8');
        },
      },
    ],
    define: {
      'process.env.API_KEY': JSON.stringify(apiKey),
      'process.env.GEMINI_API_KEY': JSON.stringify(geminiApiKey),
      'process.env.SUPABASE_URL': JSON.stringify(supabaseUrl),
      'process.env.SUPABASE_ANON_KEY': JSON.stringify(supabaseAnonKey),
      'process.env.DATABASE_URL': JSON.stringify(''),
    },
    build: {
      outDir: 'dist-showcase',
      emptyOutDir: true,
      sourcemap: false,
      reportCompressedSize: false,
      chunkSizeWarningLimit: 2000,
      rollupOptions: {
        input: path.resolve(process.cwd(), 'showcase.html'),
      },
    },
  };
});
