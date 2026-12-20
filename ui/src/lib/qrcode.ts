// Pure-TypeScript zero-network ISO/IEC 18004 QR Code encoder (Byte mode, ECC-L, v1-v10).
// Renders offline SVG paths so local dev URLs never leave the user's machine.

interface QrSpec {
   v: number;
   dc: number;
   ec: number;
   blks: Array<[number, number]>;
   align: number[];
}

const QR_SPECS: Array<QrSpec | null> = [
   null,
   { v: 1, dc: 19, ec: 7, blks: [[1, 19]], align: [] },
   { v: 2, dc: 34, ec: 10, blks: [[1, 34]], align: [6, 18] },
   { v: 3, dc: 55, ec: 15, blks: [[1, 55]], align: [6, 22] },
   { v: 4, dc: 80, ec: 20, blks: [[1, 80]], align: [6, 26] },
   { v: 5, dc: 108, ec: 26, blks: [[1, 108]], align: [6, 30] },
   { v: 6, dc: 136, ec: 18, blks: [[2, 68]], align: [6, 34] },
   { v: 7, dc: 156, ec: 20, blks: [[2, 78]], align: [6, 22, 38] },
   { v: 8, dc: 194, ec: 24, blks: [[2, 97]], align: [6, 24, 42] },
   { v: 9, dc: 232, ec: 30, blks: [[2, 116]], align: [6, 26, 46] },
   { v: 10, dc: 274, ec: 18, blks: [[2, 68], [2, 69]], align: [6, 28, 50] },
];

export function buildLocalQrMatrix(text: string): Uint8Array[] | null {
   const bytes = Array.from(new TextEncoder().encode(String(text || '')));
   if (bytes.length === 0) return null;

   let spec: QrSpec | null = null;
   for (let v = 1; v <= 10; v++) {
      const candidate = QR_SPECS[v];
      if (!candidate) continue;
      const ccBits = v < 10 ? 8 : 16;
      if (4 + ccBits + bytes.length * 8 <= candidate.dc * 8) {
         spec = candidate;
         break;
      }
   }
   if (!spec) return null;

   // GF(256) tables & Reed-Solomon
   const EXP = new Uint8Array(512);
   const LOG = new Uint8Array(256);
   let x = 1;
   for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
   }
   for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
   const gfMul = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

   function rsCompute(data: number[], ecLen: number): Uint8Array {
      let gen = [1];
      for (let i = 0; i < ecLen; i++) {
         const nxt = new Array<number>(gen.length + 1).fill(0);
         for (let j = 0; j < gen.length; j++) {
            nxt[j] ^= gen[j];
            nxt[j + 1] ^= gfMul(gen[j], EXP[i]);
         }
         gen = nxt;
      }
      const rem = new Uint8Array(ecLen);
      for (let i = 0; i < data.length; i++) {
         const factor = data[i] ^ rem[0];
         for (let j = 0; j < ecLen - 1; j++) {
            rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
         }
         rem[ecLen - 1] = gfMul(gen[ecLen], factor);
      }
      return rem;
   }

   // Bitstream: Mode 0100 + count + bytes + terminator + pad
   const bits: number[] = [];
   const pushBits = (val: number, len: number) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
   };
   pushBits(4, 4);
   pushBits(bytes.length, spec.v < 10 ? 8 : 16);
   for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
   const maxBits = spec.dc * 8;
   for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
   while (bits.length % 8 !== 0) bits.push(0);

   const dcBytes: number[] = [];
   for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dcBytes.push(b);
   }
   let padToggle = 0;
   while (dcBytes.length < spec.dc) {
      dcBytes.push(padToggle ? 0x11 : 0xec);
      padToggle ^= 1;
   }

   // Split blocks & compute RS EC
   const dataBlocks: number[][] = [];
   const ecBlocks: Uint8Array[] = [];
   let off = 0;
   for (const [cnt, sz] of spec.blks) {
      for (let k = 0; k < cnt; k++) {
         const blk = dcBytes.slice(off, off + sz);
         off += sz;
         dataBlocks.push(blk);
         ecBlocks.push(rsCompute(blk, spec.ec));
      }
   }
   const codewords: number[] = [];
   const maxBlkLen = Math.max(...dataBlocks.map((b) => b.length));
   for (let i = 0; i < maxBlkLen; i++) {
      for (const blk of dataBlocks) {
         if (i < blk.length) codewords.push(blk[i]);
      }
   }
   for (let i = 0; i < spec.ec; i++) {
      for (const ec of ecBlocks) codewords.push(ec[i]);
   }

   const n = 17 + 4 * spec.v;
   const mat = Array.from({ length: n }, () => new Uint8Array(n));
   const fn = Array.from({ length: n }, () => new Uint8Array(n));
   const setFn = (r: number, c: number, v: number) => {
      if (r >= 0 && r < n && c >= 0 && c < n) {
         mat[r][c] = v ? 1 : 0;
         fn[r][c] = 1;
      }
   };

   // Finder patterns + separators
   const drawFinder = (tr: number, tc: number) => {
      for (let dr = -1; dr <= 7; dr++) {
         for (let dc = -1; dc <= 7; dc++) {
            const dark =
               dr >= 0 &&
               dr <= 6 &&
               dc >= 0 &&
               dc <= 6 &&
               (dr === 0 ||
                  dr === 6 ||
                  dc === 0 ||
                  dc === 6 ||
                  (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
            setFn(tr + dr, tc + dc, dark ? 1 : 0);
         }
      }
   };
   drawFinder(0, 0);
   drawFinder(0, n - 7);
   drawFinder(n - 7, 0);

   // Timing patterns
   for (let i = 8; i < n - 8; i++) {
      setFn(6, i, i % 2 === 0 ? 1 : 0);
      setFn(i, 6, i % 2 === 0 ? 1 : 0);
   }

   // Alignment patterns
   const ap = spec.align;
   for (let i = 0; i < ap.length; i++) {
      for (let j = 0; j < ap.length; j++) {
         const r = ap[i];
         const c = ap[j];
         if (fn[r][c]) continue;
         for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
               const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
               setFn(r + dr, c + dc, dark ? 1 : 0);
            }
         }
      }
   }

   // Reserve format areas + dark module
   for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
         if (!fn[8][i]) setFn(8, i, 0);
         if (!fn[i][8]) setFn(i, 8, 0);
      }
   }
   for (let i = 0; i < 8; i++) {
      setFn(8, n - 1 - i, 0);
      setFn(n - 1 - i, 8, 0);
   }
   setFn(n - 8, 8, 1);

   // Version info (v7..v10)
   if (spec.v >= 7) {
      let vr = spec.v << 12;
      for (let i = 5; i >= 0; i--) {
         if ((vr >> (i + 12)) & 1) vr ^= 0x1f25 << i;
      }
      const vbits = (spec.v << 12) | vr;
      for (let i = 0; i < 18; i++) {
         const bit = (vbits >> i) & 1;
         const a = Math.floor(i / 3);
         const b = n - 11 + (i % 3);
         setFn(a, b, bit);
         setFn(b, a, bit);
      }
   }

   // Place data bits (zigzag) + Mask 0: (r + c) % 2 === 0
   let bitIdx = 0;
   const totalDataBits = codewords.length * 8;
   for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      const upward = (((n - 1 - right) >> 1) & 1) === 0;
      for (let vert = 0; vert < n; vert++) {
         const r = upward ? n - 1 - vert : vert;
         for (let dx = 0; dx < 2; dx++) {
            const c = right - dx;
            if (fn[r][c]) continue;
            let bit = 0;
            if (bitIdx < totalDataBits) {
               bit = (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
               bitIdx++;
            }
            if ((r + c) % 2 === 0) bit ^= 1;
            mat[r][c] = bit;
         }
      }
   }

   // Format Info for ECC-L (01), Mask 0 (000) -> 0x77C4
   const fmt = 0x77c4;
   const fmtCoords1: Array<[number, number]> = [
      [8, 0],
      [8, 1],
      [8, 2],
      [8, 3],
      [8, 4],
      [8, 5],
      [8, 7],
      [8, 8],
      [7, 8],
      [5, 8],
      [4, 8],
      [3, 8],
      [2, 8],
      [1, 8],
      [0, 8],
   ];
   for (let i = 0; i < 15; i++) {
      const bit = (fmt >> (14 - i)) & 1;
      mat[fmtCoords1[i][0]][fmtCoords1[i][1]] = bit;
      if (i < 7) mat[n - 1 - i][8] = bit;
      else mat[8][n - 15 + i] = bit;
   }
   return mat;
}

export function buildQrSvgPath(text: string): { size: number; path: string } | null {
   const mat = buildLocalQrMatrix(text);
   if (!mat) return null;
   const n = mat.length;
   const quiet = 2;
   const parts: string[] = [];
   for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
         if (mat[r][c]) {
            const start = c;
            while (c < n && mat[r][c]) c++;
            const run = c - start;
            parts.push(`M${start + quiet} ${r + quiet}h${run}v1h-${run}z`);
         } else {
            c++;
         }
      }
   }
   return { size: n + quiet * 2, path: parts.join('') };
}
