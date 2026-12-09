import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const pages = process.argv.slice(2).length > 0
  ? process.argv.slice(2)
  : ['downloads', 'bookmarks', 'history', 'newtab', 'settings', 'blocked', 'hud'];

fs.mkdirSync(distDir, { recursive: true });

for (const page of pages) {
  const entryHtml = path.join(rootDir, 'entries', `${page}.html`);
  if (!fs.existsSync(entryHtml)) {
    console.error(`Missing entry HTML: ${entryHtml}`);
    process.exit(1);
  }
  console.log(`[fynexo-ui] Building ${page}...`);
  const viteBin = path.join(
    rootDir,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'vite.cmd' : 'vite',
  );
  execFileSync(viteBin, ['build'], {
    cwd: rootDir,
    env: { ...process.env, VITE_PAGE: page },
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  // vite-plugin-singlefile outputs to dist/entries/<page>.html; hoist to dist/<page>.html
  const nestedOut = path.join(distDir, 'entries', `${page}.html`);
  const finalOut = path.join(distDir, `${page}.html`);
  if (fs.existsSync(nestedOut)) {
    fs.copyFileSync(nestedOut, finalOut);
    fs.unlinkSync(nestedOut);
  }
  if (!fs.existsSync(finalOut)) {
    console.error(`Expected built file missing: ${finalOut}`);
    process.exit(1);
  }
  const sz = fs.statSync(finalOut).size;
  console.log(`[fynexo-ui] Built dist/${page}.html (${(sz / 1024).toFixed(1)} KB)`);
}

const nestedDir = path.join(distDir, 'entries');
if (fs.existsSync(nestedDir)) {
  try {
    fs.rmSync(nestedDir, { recursive: true, force: true });
  } catch (_) {}
}
