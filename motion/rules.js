// How a window moves in each year, and the maths behind it. Pure functions, no DOM: the drawing is in windows.js.
//
// The computers of 1993 and 1998 could not animate a window. They drew outlines that jumped from the icon to the right place,
// and windows rolled up into their title bar. From 2003 on, a window grows out of its icon and goes back into the Dock.

/** @typedef {{ x: number, y: number, w: number, h: number }} Box  A rectangle, in pixels of the desktop. */

const SMOOTH = 'cubic-bezier(0.2, 0.75, 0.25, 1)';
const SNAP = 'cubic-bezier(0.25, 0.1, 0.25, 1)';
const SOFT = 'cubic-bezier(0.22, 1, 0.36, 1)';

/**
 * A real spring (a damped oscillator) written as a CSS linear() easing: starts at 0, goes slightly past 1, settles on 1.
 * @param {number} bounce 0 = no overshoot, 0.5 = a lot
 */
export function spring(bounce, points = 28) {
  const zeta = Math.min(0.99, Math.max(0.3, 1 - bounce));
  const omega = 6.2 / zeta;
  const damped = omega * Math.sqrt(1 - zeta * zeta);
  const values = Array.from({ length: points + 1 }, (_, i) => {
    const t = i / points;
    if (i === 0 || i === points) return t;
    return 1 - Math.exp(-zeta * omega * t) * (Math.cos(damped * t) + ((zeta * omega) / damped) * Math.sin(damped * t));
  });
  return `linear(${values.map((v) => Number(v.toFixed(4))).join(', ')})`;
}

/**
 * open: outline | grow | pop | bloom | morph        how a window appears
 * dock: roll | pour | tilt | slide | melt | morph   how it is put away
 * steps: frames of the outlines and of the roll (0 = continuous)
 * wave: how much a Dock icon grows under the pointer (1 = not at all)
 */
export const YEARS = {
  1993: { open: 'outline', dock: 'roll', openMs: 220, closeMs: 160, dockMs: 170, ease: 'linear', steps: 7, wave: 1 },
  1998: { open: 'outline', dock: 'roll', openMs: 260, closeMs: 180, dockMs: 200, ease: 'linear', steps: 12, wave: 1 },
  2003: { open: 'grow', dock: 'pour', openMs: 280, closeMs: 170, dockMs: 460, ease: SMOOTH, steps: 0, wave: 1.7 },
  2008: { open: 'grow', dock: 'tilt', openMs: 320, closeMs: 180, dockMs: 420, ease: SOFT, steps: 0, wave: 1.6 },
  2014: { open: 'pop', dock: 'slide', openMs: 160, closeMs: 110, dockMs: 240, ease: SNAP, steps: 0, wave: 1.3 },
  2020: { open: 'bloom', dock: 'melt', openMs: 340, closeMs: 180, dockMs: 340, ease: SOFT, steps: 0, wave: 1.35 },
  2026: { open: 'morph', dock: 'morph', openMs: 560, closeMs: 240, dockMs: 420, ease: spring(0.2), steps: 0, wave: 1.5 },
};

/** The rectangle part of the way (t from 0 to 1) between two rectangles. */
export function between(a, b, t) {
  const mix = (p, q) => p + (q - p) * t;
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), w: mix(a.w, b.w), h: mix(a.h, b.h) };
}

/** The outlines that lead from one rectangle to the other, ends included. */
export function outlineBoxes(from, to, steps) {
  const n = Math.max(2, Math.round(steps));
  return Array.from({ length: n }, (_, i) => between(from, to, i / (n - 1)));
}

/** The transform that makes an element sitting in `real` look as if it were in `shown` (origin: top left). */
export function transformTo(real, shown) {
  const sx = shown.w / Math.max(1, real.w);
  const sy = shown.h / Math.max(1, real.h);
  return `translate(${(shown.x - real.x).toFixed(2)}px, ${(shown.y - real.y).toFixed(2)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
}

/** Like transformTo, without squashing: the square at the top of the window becomes the icon, the rest is clipped away. */
export function iconTransform(real, icon) {
  const side = Math.min(real.w, real.h);
  const s = icon.w / Math.max(1, side);
  const left = Math.max(0, real.w - side) / 2;
  const bottom = Math.max(0, real.h - side);
  return {
    transform: `translate(${(icon.x - real.x - left * s).toFixed(2)}px, ${(icon.y - real.y).toFixed(2)}px) scale(${s.toFixed(4)})`,
    clip: `inset(0px ${left.toFixed(1)}px ${bottom.toFixed(1)}px ${left.toFixed(1)}px round ${(side * 0.24).toFixed(1)}px)`,
  };
}

const FUNNEL_POINTS = 12;

/** A funnel, as wide as the window at the top and from `left` to `right` at the bottom, with curved sides. The number of points
 *  never changes, so the browser can animate between any two of these. */
export function funnelClip(width, height, left, right) {
  const side = Array.from({ length: FUNNEL_POINTS + 1 }, (_, i) => {
    const t = i / FUNNEL_POINTS;
    return { y: height * t, k: t * t * (3 - 2 * t) };
  });
  const point = (x, y) => `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  const down = side.map(({ y, k }) => point(width + (right - width) * k, y));
  const up = side.map(({ y, k }) => point(left * k, y)).reverse();
  return `polygon(${[...down, ...up].join(', ')})`;
}

/** The size of every Dock icon with the pointer at `cursor`: the nearest is big, its neighbours less, the far ones stay put. */
export function waveSizes(centers, cursor, max, reach) {
  return centers.map((c) => {
    const d = Math.abs(cursor - c) / Math.max(1, reach);
    return d >= 1 ? 1 : 1 + (max - 1) * Math.cos((d * Math.PI) / 2) ** 2;
  });
}
