// Put the real screen back inside an image made by an image model.
// The model is asked to paint every screen flat green (#00FF00). This finds the green areas, takes their four corners and
// stretches the real screenshot over each one in perspective, with a light glass sheen. Small text stays exact.
//
//   node green-screen.mjs <photo.png> <out.jpg> <screen1.jpg,screen2.jpg,...> [width, 3200]
//   screens are listed from left to right, in the order the green areas appear
//
//   COVER="x,y,w,h,r,g,b;..."  paints over marks that look like logos (coordinates on the enlarged photo)
//   BLUR="x,y,w,h,sigma;..."   blurs fake lettering the model invents on labels and spines
//   GLOW=0.35                   adds the light of the screen spilling on the bezel (for dark scenes)
//
// Needs ImageMagick 7 (`magick`) and `npm install` in this folder.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import sharp from 'sharp';
const [input, output, screensArg, widthArg] = process.argv.slice(2);
if (!input || !output || !screensArg) {
  console.log('usage: node green-screen.mjs <photo> <out.jpg> <screen1.jpg,screen2.jpg,...> [width]');
  process.exit(1);
}
const SCREENS = screensArg.split(',');
const WIDTH = Number(widthArg ?? 3200);

// 1 · the photo, enlarged to the final width
const base = sharp(input).resize({ width: WIDTH, kernel: 'lanczos3' });
const { data, info } = await base.clone().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H, channels: C } = info;
const isGreen = (i) => {
  const r = data[i];
  const g = data[i + 1];
  const b = data[i + 2];
  return g > 140 && g - r > 60 && g - b > 60;
};

// 2 · connected green areas (4-neighbour); the large ones are the screens
const label = new Int32Array(W * H).fill(-1);
const zones = [];
for (let y = 0; y < H; y += 1) {
  for (let x = 0; x < W; x += 1) {
    const p = y * W + x;
    if (label[p] !== -1 || !isGreen(p * C)) continue;
    const id = zones.length;
    const stack = [p];
    label[p] = id;
    let area = 0;
    let sx = 0;
    const ext = { tl: [x, y, x + y], tr: [x, y, x - y], br: [x, y, x + y], bl: [x, y, y - x] };
    while (stack.length) {
      const q = stack.pop();
      const qx = q % W;
      const qy = (q - qx) / W;
      area += 1;
      sx += qx;
      if (qx + qy < ext.tl[2]) ext.tl = [qx, qy, qx + qy];
      if (qx - qy > ext.tr[2]) ext.tr = [qx, qy, qx - qy];
      if (qx + qy > ext.br[2]) ext.br = [qx, qy, qx + qy];
      if (qy - qx > ext.bl[2]) ext.bl = [qx, qy, qy - qx];
      for (const n of [q - 1, q + 1, q - W, q + W]) {
        if (n < 0 || n >= W * H) continue;
        if ((n === q - 1 && qx === 0) || (n === q + 1 && qx === W - 1)) continue;
        if (label[n] === -1 && isGreen(n * C)) {
          label[n] = id;
          stack.push(n);
        }
      }
    }
    zones.push({ id, area, cx: sx / area, ext });
  }
}
const screens = zones.filter((z) => z.area > W * H * 0.0015).sort((a, b) => a.cx - b.cx);
console.log(`${screens.length} green screens found (expected ${SCREENS.length}):`, screens.map((s) => `${Math.round(s.cx)}px ${s.area}`).join(' · '));
if (screens.length !== SCREENS.length) {
  console.log('the count does not match: check the photo');
  process.exit(2);
}

// 3 · each real screen stretched on the four corners, 1.5 px larger to cover the green edge
const tmp = mkdtempSync(join(tmpdir(), 'green-screen-'));
const layers = [];
try {
  screens.forEach((s, i) => {
    const year = String(i + 1);
    const src = SCREENS[i];
    const cx = (s.ext.tl[0] + s.ext.tr[0] + s.ext.br[0] + s.ext.bl[0]) / 4;
    const cy = (s.ext.tl[1] + s.ext.tr[1] + s.ext.br[1] + s.ext.bl[1]) / 4;
    const grow = ([x, y]) => {
      const dx = x - cx;
      const dy = y - cy;
      const len = Math.hypot(dx, dy) || 1;
      return [x + (dx / len) * 1.5, y + (dy / len) * 1.5];
    };
    const quad = [grow(s.ext.tl), grow(s.ext.tr), grow(s.ext.br), grow(s.ext.bl)];
    const dims = execFileSync('magick', ['identify', '-format', '%w %h', src]).toString().split(' ').map(Number);
    const [sw, sh] = dims;
    const out = join(tmp, `layer-${year}.png`);
    // glass: a diagonal sheen and a touch less contrast, like a real screen in a photo
    execFileSync('magick', [
      src, '-colorspace', 'sRGB', '-level', '2%,100%,0.97',
      '(', '-size', `${sw}x${sh}`, 'gradient:rgba(255,255,255,0.10)-rgba(255,255,255,0)', '-rotate', '0', ')',
      '-compose', 'screen', '-composite',
      '-alpha', 'set', '-virtual-pixel', 'transparent',
      '-define', `distort:viewport=${W}x${H}+0+0`,
      '-distort', 'Perspective',
      [[0, 0], [sw, 0], [sw, sh], [0, sh]].map((p, k) => `${p[0]},${p[1]} ${quad[k][0].toFixed(2)},${quad[k][1].toFixed(2)}`).join('  '),
      out,
    ]);
    const glow = Number(process.env.GLOW ?? 0);
    if (glow > 0) {
      const halo = join(tmp, `halo-${year}.png`);
      execFileSync('magick', [out, '-blur', `0x${Math.round(W / 320)}`, '-channel', 'A', '-evaluate', 'multiply', String(glow), '+channel', halo]);
      layers.push({ input: halo, blend: 'screen' });
    }
    layers.push({ input: out });
    console.log('screen', year, 'corners', quad.map((p) => p.map((v) => Math.round(v)).join(',')).join('  '));
  });

  // 4 · leftover green on the edges (rounded CRT corners) turns dark grey like unlit glass,
  // and around the screens (14 px) the faint green glow the model paints on bezels is removed too
  const fixed = Buffer.from(data);
  const near = new Uint8Array(W * H);
  for (const s of screens) {
    const xs = [s.ext.tl[0], s.ext.tr[0], s.ext.br[0], s.ext.bl[0]];
    const ys = [s.ext.tl[1], s.ext.tr[1], s.ext.br[1], s.ext.bl[1]];
    for (let y = Math.max(0, Math.min(...ys) - 14); y < Math.min(H, Math.max(...ys) + 15); y += 1) {
      for (let x = Math.max(0, Math.min(...xs) - 14); x < Math.min(W, Math.max(...xs) + 15); x += 1) near[y * W + x] = 1;
    }
  }
  for (let p = 0; p < W * H; p += 1) {
    const i = p * C;
    const m = Math.max(fixed[i], fixed[i + 2]);
    if (fixed[i + 1] > m + (near[p] ? 4 : 35)) fixed[i + 1] = m;
  }
  // marks that look like logos, covered with the bezel colour
  for (const spec of (process.env.COVER ?? '').split(';').filter(Boolean)) {
    const [x0, y0, w, h, r, g, b] = spec.split(',').map(Number);
    for (let y = y0; y < y0 + h; y += 1) {
      for (let x = x0; x < x0 + w; x += 1) {
        const i = (y * W + x) * C;
        fixed[i] = r;
        fixed[i + 1] = g;
        fixed[i + 2] = b;
      }
    }
  }
  await sharp(fixed, { raw: { width: W, height: H, channels: C } })
    .composite(layers)
    .jpeg({ quality: 92, chromaSubsampling: '4:4:4' })
    .toFile(output);
  for (const spec of (process.env.BLUR ?? '').split(';').filter(Boolean)) {
    const [x, y, w, h, sigma] = spec.split(',').map(Number);
    execFileSync('magick', [output, '-region', `${w}x${h}+${x}+${y}`, '-blur', `0x${sigma}`, '+region', '-quality', '92', '-sampling-factor', '4:4:4', output]);
  }
  console.log('written', output);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
