// Film a web page interaction at a true 60 fps, sharp at any pixel density.
//
// Screen recorders drop frames and soften small text. Instead, the page is slowed down DILATE times (CSS animations
// through Chrome's Animation domain, setTimeout stretched by the same factor), screenshots are taken as fast as Chrome
// can give them, each one tagged with the page's own clock, and ffmpeg puts every frame back on that clock.
//
//   node capture.mjs --url http://localhost:4400/?year=2026 --width 1600 --height 930 --scale 2.4 \
//     --action examples/jump-to-2020.js --until "!document.querySelector('.boot')" --out travel-2020.mp4
//
// Options
//   --url       page to film
//   --width, --height, --scale   viewport in CSS pixels and device pixel ratio (3840 / width gives a 4K-wide frame)
//   --wait      CSS selector to wait for before starting (optional)
//   --action    file with JavaScript run in the page after --before seconds: what starts the animation
//   --until     JavaScript expression; filming stops --tail seconds (page time) after it becomes true
//   --before    seconds of page time filmed before the action (default 0.25)
//   --tail      seconds of page time filmed after --until (default 1.2)
//   --dilate    slow-down factor (default 12)
//   --out       output .mp4 (H.264, CRF 12, 60 fps)
//
// Needs Node 22, ffmpeg and `npm install` in this folder.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';

const { values: o } = parseArgs({
  options: {
    url: { type: 'string' },
    width: { type: 'string', default: '1440' },
    height: { type: 'string', default: '900' },
    scale: { type: 'string', default: '2' },
    wait: { type: 'string' },
    action: { type: 'string' },
    until: { type: 'string', default: 'false' },
    before: { type: 'string', default: '0.25' },
    tail: { type: 'string', default: '1.2' },
    dilate: { type: 'string', default: '12' },
    out: { type: 'string', default: 'capture.mp4' },
  },
});
if (!o.url || !o.action) {
  console.log('usage: node capture.mjs --url <url> --action <file.js> [--until <js>] [--out file.mp4]');
  process.exit(1);
}

const W = Number(o.width);
const H = Number(o.height);
const SCALE = Number(o.scale);
const DILATE = Number(o.dilate);
const BEFORE = Number(o.before);
const TAIL = Number(o.tail);
const FPS = 60;
const action = readFileSync(o.action, 'utf8');

const browser = await chromium.launch({ args: ['--disable-blink-features=AutomationControlled'] });
const tmp = mkdtempSync(join(tmpdir(), 'capture-'));
try {
  // a headless browser says so in its user agent, and some sites (ours included) then skip the animations
  const userAgent = `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version().split('.')[0]}.0.0.0 Safari/537.36`;
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE, userAgent });
  const page = await ctx.newPage();
  await page.goto(o.url, { waitUntil: 'load' });
  if (o.wait) await page.waitForSelector(o.wait);
  await page.waitForTimeout(900);

  // slow the page down: timers and CSS animations by the same factor
  await page.evaluate((d) => {
    const orig = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...rest) => orig(fn, (ms ?? 0) * d, ...rest);
  }, DILATE);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 / DILATE });

  let fired = false;
  const t0 = performance.now();
  setTimeout(() => {
    void page.evaluate(action).then(() => { fired = true; });
  }, BEFORE * 1000 * DILATE);

  // the scale must be passed explicitly: without it Chrome returns one pixel per CSS pixel
  const clip = { x: 0, y: 0, width: W, height: H, scale: SCALE };
  const frames = [];
  let endAt = Infinity;
  for (let i = 0; ; i += 1) {
    const a = performance.now();
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93, optimizeForSpeed: true, clip });
    const b = performance.now();
    const t = ((a + b) / 2 - t0) / 1000 / DILATE;
    const file = join(tmp, `f${String(i).padStart(5, '0')}.jpg`);
    writeFileSync(file, Buffer.from(data, 'base64'));
    frames.push({ file, t });
    if (endAt === Infinity && fired && (await page.evaluate(o.until))) endAt = t + TAIL;
    if (t >= endAt) break;
    if (t > 20) throw new Error('the page never reached --until within 20 seconds of page time');
  }

  // every frame back on the page clock, then a constant 60 fps
  const list = join(tmp, 'list.txt');
  const lines = [];
  frames.forEach((f, i) => {
    const next = frames[i + 1];
    lines.push(`file '${f.file}'`, `duration ${next ? Math.max(0.001, next.t - (i === 0 ? 0 : f.t)).toFixed(5) : (1 / FPS).toFixed(5)}`);
  });
  lines.push(`file '${frames.at(-1).file}'`);
  writeFileSync(list, lines.join('\n'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list,
    '-vf', `fps=${FPS},scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=lanczos`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '12',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', o.out]);
  console.log(`${o.out}: ${frames.length} screenshots, ${frames.at(-1).t.toFixed(2)} s of page time`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
  await browser.close();
}
