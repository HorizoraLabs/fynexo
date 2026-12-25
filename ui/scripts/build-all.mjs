import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const viteCli = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');

const ALL_PAGES = [
  'downloads',
  'bookmarks',
  'history',
  'notes',
  'newtab',
  'settings',
  'blocked',
  'hud',
];

let concurrency = Math.max(2, Math.min(4, os.cpus()?.length || 4));
const requestedPages = [];

for (let i = 2; i < process.argv.length; i++) {
  const arg = process.argv[i];
  if (arg.startsWith('--concurrency=')) {
    const n = Number.parseInt(arg.slice('--concurrency='.length), 10);
    if (Number.isFinite(n) && n >= 1) concurrency = Math.min(n, 8);
  } else if ((arg === '-j' || arg === '--concurrency') && process.argv[i + 1]) {
    const n = Number.parseInt(process.argv[++i], 10);
    if (Number.isFinite(n) && n >= 1) concurrency = Math.min(n, 8);
  } else if (arg === '--page' && process.argv[i + 1]) {
    requestedPages.push(...process.argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
  } else if (!arg.startsWith('-')) {
    requestedPages.push(...arg.split(',').map((s) => s.trim()).filter(Boolean));
  }
}

const pages = requestedPages.length > 0 ? [...new Set(requestedPages)] : ALL_PAGES;

for (const page of pages) {
  const entryHtml = path.join(rootDir, 'entries', `${page}.html`);
  if (!fs.existsSync(entryHtml)) {
    console.error(`[fynexo-ui] Unknown page or missing entry HTML: ${entryHtml}`);
    process.exit(1);
  }
}

if (!fs.existsSync(viteCli)) {
  console.error(`[fynexo-ui] Missing Vite CLI at ${viteCli}. Run 'pnpm --dir ui install'.`);
  process.exit(1);
}

fs.mkdirSync(distDir, { recursive: true });

function buildPage(page) {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const tmpRel = path.join('dist', `.tmp-${page}`);
    const tmpAbs = path.join(rootDir, tmpRel);
    try {
      fs.rmSync(tmpAbs, { recursive: true, force: true });
    } catch (_) {}

    const child = spawn(process.execPath, [viteCli, 'build'], {
      cwd: rootDir,
      env: {
        ...process.env,
        VITE_PAGE: page,
        VITE_OUT_DIR: tmpRel,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (err) => {
      try {
        fs.rmSync(tmpAbs, { recursive: true, force: true });
      } catch (_) {}
      reject(new Error(`[fynexo-ui] Failed to spawn Vite for ${page}: ${err.message}`));
    });

    child.on('close', (code) => {
      if (code !== 0) {
        try {
          fs.rmSync(tmpAbs, { recursive: true, force: true });
        } catch (_) {}
        const detail = (stderr || stdout).trim();
        reject(new Error(`[fynexo-ui] Build failed for ${page} (exit ${code}):\n${detail}`));
        return;
      }

      const nestedOut = path.join(tmpAbs, 'entries', `${page}.html`);
      const finalOut = path.join(distDir, `${page}.html`);
      try {
        if (!fs.existsSync(nestedOut)) {
          throw new Error(`Expected built file missing: ${nestedOut}`);
        }
        fs.copyFileSync(nestedOut, finalOut);
        const sz = fs.statSync(finalOut).size;
        const sec = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`[fynexo-ui] Built dist/${page}.html (${(sz / 1024).toFixed(1)} KB, ${sec}s)`);
        resolve();
      } catch (err) {
        reject(err);
      } finally {
        try {
          fs.rmSync(tmpAbs, { recursive: true, force: true });
        } catch (_) {}
      }
    });
  });
}

const totalStart = Date.now();
const workers = Math.min(concurrency, pages.length);
console.log(
  `[fynexo-ui] Building ${pages.length} page(s) [${pages.join(', ')}] (workers=${workers})...`,
);

let nextIdx = 0;
let firstError = null;

async function workerLoop() {
  while (!firstError) {
    const idx = nextIdx++;
    if (idx >= pages.length) return;
    const page = pages[idx];
    try {
      await buildPage(page);
    } catch (err) {
      firstError = err;
      return;
    }
  }
}

await Promise.all(Array.from({ length: workers }, () => workerLoop()));

// Clean up any legacy dist/entries directory
const legacyEntries = path.join(distDir, 'entries');
if (fs.existsSync(legacyEntries)) {
  try {
    fs.rmSync(legacyEntries, { recursive: true, force: true });
  } catch (_) {}
}

if (firstError) {
  console.error(firstError.message || firstError);
  process.exit(1);
}

const totalSec = ((Date.now() - totalStart) / 1000).toFixed(1);
console.log(`[fynexo-ui] All ${pages.length} bundle(s) built in ${totalSec}s.`);
