#!/usr/bin/env node
/**
 * Regenerates every raster brand asset from the minimal monoline "F" geometry:
 *   - assets/fynexo.ico (+ gen/android/app/src/main/assets/fynexo.ico)
 *   - gen/android/app/src/main/res/mipmap-*\/ic_launcher{,_round}.png
 *
 * Geometry/colors mirror `render_app_icon_rgba` (src/app/os_integration.rs) and
 * `ui/src/components/BrandMark.tsx`. Pure Node (zlib only), no extra dependencies.
 *
 *   node scripts/gen_brand_icons.js
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');

const STROKE_R = 5.0;
const STEM = [[39, 30], [39, 78]];
const CROWN = [[39, 30], [69, 30]];
const MID_ARM = [[39, 54], [59, 54]];
const BG = [15, 17, 23];
const FG = [244, 245, 248];
const ACCENT = [129, 140, 248];

function capsuleSdf(px, py, a, b, r) {
  const pax = px - a[0];
  const pay = py - a[1];
  const bax = b[0] - a[0];
  const bay = b[1] - a[1];
  const h = Math.min(1, Math.max(0, (pax * bax + pay * bay) / (bax * bax + bay * bay + 1e-12)));
  const dx = pax - bax * h;
  const dy = pay - bay * h;
  return Math.sqrt(dx * dx + dy * dy) - r;
}

/** @param {'squircle'|'circle'} shape */
function renderIcon(size, shape) {
  const rgba = Buffer.alloc(size * size * 4);
  const scale = 108 / size;
  const edgeAa = Math.max(64 / size, 0.35);
  const SS = 4; // 4x4 supersampling

  const sample = (px, py) => {
    const u = px * scale;
    const v = py * scale;
    let sdf;
    if (shape === 'circle') {
      sdf = Math.hypot(u - 54, v - 54) - 51;
    } else {
      const nx = Math.abs(u - 54);
      const ny = Math.abs(v - 54);
      const r = 21.5;
      const b = 51 - r;
      const qx = Math.max(nx - b, 0);
      const qy = Math.max(ny - b, 0);
      sdf = Math.hypot(qx, qy) - r;
    }
    if (sdf > edgeAa) return [0, 0, 0, 0];
    const alpha = Math.min(1, Math.max(0, (edgeAa - sdf) / (2 * edgeAa)));
    const c = [...BG];
    if (sdf > -1.2) {
      const rim = Math.min(1, Math.max(0, (sdf + 1.2) / 1.2)) * 0.1;
      for (let i = 0; i < 3; i++) c[i] = c[i] * (1 - rim) + 255 * rim;
    }
    const dFg = Math.min(
      capsuleSdf(u, v, STEM[0], STEM[1], STROKE_R),
      capsuleSdf(u, v, CROWN[0], CROWN[1], STROKE_R),
    );
    if (dFg < edgeAa) {
      const a = Math.min(1, Math.max(0, (edgeAa - dFg) / (2 * edgeAa)));
      for (let i = 0; i < 3; i++) c[i] = c[i] * (1 - a) + FG[i] * a;
    }
    const dAc = capsuleSdf(u, v, MID_ARM[0], MID_ARM[1], STROKE_R);
    if (dAc < edgeAa) {
      const a = Math.min(1, Math.max(0, (edgeAa - dAc) / (2 * edgeAa)));
      for (let i = 0; i < 3; i++) c[i] = c[i] * (1 - a) + ACCENT[i] * a;
    }
    return [c[0], c[1], c[2], alpha * 255];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const acc = [0, 0, 0, 0];
      // premultiplied accumulation so transparent corners never bleed dark halos
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const s = sample(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS);
          const wa = s[3] / 255;
          acc[0] += s[0] * wa;
          acc[1] += s[1] * wa;
          acc[2] += s[2] * wa;
          acc[3] += wa;
        }
      }
      const n = SS * SS;
      const a = acc[3] / n;
      const idx = (y * size + x) * 4;
      if (a > 0) {
        rgba[idx] = Math.round(acc[0] / acc[3]);
        rgba[idx + 1] = Math.round(acc[1] / acc[3]);
        rgba[idx + 2] = Math.round(acc[2] / acc[3]);
      }
      rgba[idx + 3] = Math.round(a * 255);
    }
  }
  return rgba;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function encodePng(rgba, size) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function encodeIco(sizes) {
  const images = sizes.map((s) => encodePng(renderIcon(s, 'squircle'), s));
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  const dir = Buffer.alloc(16 * sizes.length);
  let offset = 6 + 16 * sizes.length;
  sizes.forEach((s, i) => {
    const o = i * 16;
    dir[o] = s >= 256 ? 0 : s;
    dir[o + 1] = s >= 256 ? 0 : s;
    dir[o + 2] = 0;
    dir[o + 3] = 0;
    dir.writeUInt16LE(1, o + 4);
    dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(images[i].length, o + 8);
    dir.writeUInt32LE(offset, o + 12);
    offset += images[i].length;
  });
  return Buffer.concat([header, dir, ...images]);
}

function write(rel, buf) {
  const abs = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, buf);
  console.log(`wrote ${rel} (${buf.length} bytes)`);
}

const ico = encodeIco([16, 24, 32, 48, 64, 128, 256]);
write('assets/fynexo.ico', ico);

const DENSITIES = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [density, px] of Object.entries(DENSITIES)) {
  write(
    `gen/android/app/src/main/res/mipmap-${density}/ic_launcher.png`,
    encodePng(renderIcon(px, 'squircle'), px),
  );
  write(
    `gen/android/app/src/main/res/mipmap-${density}/ic_launcher_round.png`,
    encodePng(renderIcon(px, 'circle'), px),
  );
}
