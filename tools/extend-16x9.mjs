// Take a wide panorama to 16:9 without stretching it: the wall continues above, the floor below.
// Each column takes the colour of its own top (or bottom) rows and carries it on, smoothed across neighbours and with
// a light fade, then blends into the photo over a few rows so there is no seam.
//
//   node extend-16x9.mjs <panorama.jpg> <out.jpg> [final height, 1800] [share added on top, 0.6]
import sharp from 'sharp';
const [input, output, hArg, topArg] = process.argv.slice(2);
const { data, info } = await sharp(input).raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H, channels: C } = info;
const OUT_H = Number(hArg ?? 1800);
const top = Math.round((OUT_H - H) * Number(topArg ?? 0.6));
const bottom = OUT_H - H - top;
const out = Buffer.alloc(W * OUT_H * 3);
const avg = (x, y0, n) => {
  const s = [0, 0, 0];
  for (let y = y0; y < y0 + n; y += 1) for (let k = 0; k < 3; k += 1) s[k] += data[(y * W + x) * C + k];
  return s.map((v) => v / n);
};
/** colour of each column over a band of rows, then smoothed across neighbours (radius r) */
const band = (y0, n, r) => {
  const cols = Array.from({ length: W }, (_, x) => avg(x, y0, n));
  return cols.map((_, x) => {
    const s = [0, 0, 0];
    let c = 0;
    for (let d = -r; d <= r; d += 1) {
      const v = cols[Math.min(W - 1, Math.max(0, x + d))];
      for (let k = 0; k < 3; k += 1) s[k] += v[k];
      c += 1;
    }
    return s.map((v) => v / c);
  });
};
const TOP = band(10, 8, 3);
const BOT = band(H - 14, 8, 48);
const FADE = 28; // righe della foto in cui il muro allungato si fonde
for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) for (let k = 0; k < 3; k += 1) out[((top + y) * W + x) * 3 + k] = data[(y * W + x) * C + k];
for (let x = 0; x < W; x += 1) {
  for (let y = 0; y < top; y += 1) {
    const f = 1 - 0.07 * ((top - y) / top) ** 1.6; // a little darker towards the ceiling
    for (let k = 0; k < 3; k += 1) out[(y * W + x) * 3 + k] = Math.round(TOP[x][k] * f);
  }
  for (let y = 0; y < FADE; y += 1) {
    const w = 1 - y / FADE;
    for (let k = 0; k < 3; k += 1) {
      const i = ((top + y) * W + x) * 3 + k;
      out[i] = Math.round(out[i] * (1 - w) + TOP[x][k] * w);
    }
  }
  for (let y = 0; y < bottom; y += 1) {
    const f = 1 - 0.05 * (y / bottom) ** 1.4;
    for (let k = 0; k < 3; k += 1) out[((top + H + y) * W + x) * 3 + k] = Math.round(BOT[x][k] * f);
  }
  for (let y = 0; y < FADE; y += 1) {
    const w = 1 - y / FADE;
    for (let k = 0; k < 3; k += 1) {
      const i = ((top + H - 1 - y) * W + x) * 3 + k;
      out[i] = Math.round(out[i] * (1 - w) + BOT[x][k] * w);
    }
  }
}
await sharp(out, { raw: { width: W, height: OUT_H, channels: 3 } })
  .jpeg({ quality: 92, chromaSubsampling: '4:4:4' })
  .toFile(output);
console.log('written', output, `${W}x${OUT_H}`, `wall +${top}px, floor +${bottom}px`);
