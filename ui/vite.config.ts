import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { createFynexoDevPreviewPlugin } from './scripts/dev-preview';

const PAGE = (process.env.VITE_PAGE || 'hud').trim();
const OUT_DIR = (process.env.VITE_OUT_DIR || 'dist').trim();
const REPO_ROOT = path.resolve(__dirname, '..');

const RUNTIME_FONTS_STYLE = `<style>
@import url("/user-fonts.css");
@font-face{font-family:"Inter Variable";src:url("/fonts/inter-latin.woff2") format("woff2");font-weight:100 900;font-style:normal;font-display:swap;}
@font-face{font-family:"JetBrains Mono";src:url("/fonts/jetbrains-mono-latin.woff2") format("woff2");font-weight:100 800;font-style:normal;font-display:swap;}
</style>`;

function fynexoRuntimeFontsPostPlugin(): Plugin {
  return {
    name: 'fynexo-runtime-fonts-post',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (ctx.server) return html;
        return html.replace('</head>', `${RUNTIME_FONTS_STYLE}\n</head>`);
      },
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    createFynexoDevPreviewPlugin(PAGE, REPO_ROOT),
    viteSingleFile({ removeViteModuleLoader: true }),
    fynexoRuntimeFontsPostPlugin(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    outDir: OUT_DIR,
    emptyOutDir: false,
    target: 'es2022',
    minify: 'esbuild',
    cssCodeSplit: false,
    assetsInlineLimit: 100000000,
    rollupOptions: {
      input: path.resolve(__dirname, `entries/${PAGE}.html`),
    },
  },
});
