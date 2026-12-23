// Seven ways to open a window and put it away, with the Web Animations API and nothing else.
//
//   const motion = windowMotion(desktop, () => 2026);
//   motion.open(win, icon);
//   motion.toDock(win, dockItem, () => { win.hidden = true; });
//   motion.fromDock(win, dockItem);
//   motion.close(win, icon);          // plays, then removes the window
//
// The state of your app changes at once; these functions only draw the trip. If the visitor prefers reduced motion, or the tab is
// in the background, every function goes straight to the end.
import { between, funnelClip, iconTransform, outlineBoxes, transformTo, YEARS } from './rules.js';

const OUT = 'cubic-bezier(0.4, 0, 0.15, 1)';
const OUT_REVERSED = 'cubic-bezier(0.85, 0, 0.6, 1)';
const FALL = 'cubic-bezier(0.5, 0, 0.8, 0.4)';
const TRAIL = 3; // outlines visible at the same time
const HALO = 110; // room left around the final clip, so the shadow of the window fits
const STILL = 'translate(0px, 0px) scale(1, 1)';
const OPEN_CLIP = `inset(-${HALO}px -${HALO}px -${HALO}px -${HALO}px round ${HALO}px)`;

const px = (n) => `${n.toFixed(1)}px`;
const at = (transform, rest = {}) => ({ transform, transformOrigin: '0 0', ...rest });
const play = (node, frames, duration, easing) => node.animate(frames, { duration, easing, fill: 'both' });
const scaled = (b, k) => ({ x: b.x + (b.w * (1 - k)) / 2, y: b.y + (b.h * (1 - k)) / 2, w: b.w * k, h: b.h * k });
const windowBox = (win) => ({ x: win.offsetLeft, y: win.offsetTop, w: win.offsetWidth, h: win.offsetHeight });

export function canMove() {
  return document.visibilityState === 'visible' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** @param {HTMLElement} desktop the positioned element that holds the windows  @param {() => number} year */
export function windowMotion(desktop, year) {
  const rules = () => YEARS[year()];
  const running = new WeakMap();

  const boxOf = (node) => {
    const d = desktop.getBoundingClientRect();
    const r = node.getBoundingClientRect();
    return { x: r.left - d.left, y: r.top - d.top, w: r.width, h: r.height };
  };

  /** One movement per window: a new one finishes the one in progress. */
  const settle = (win) => running.get(win)?.();
  const run = (win, ms, parts, done) => {
    let over = false;
    const finish = () => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      running.delete(win);
      done?.(); // the final state first, then the animations go: no wrong frame in between
      parts.forEach((a) => a.cancel());
    };
    const timer = setTimeout(finish, ms + 400); // also if the tab goes to the background halfway
    running.set(win, finish);
    parts[0].finished.then(finish, () => {});
  };

  /** A wake of outlines jumping from one rectangle to the other. Style them with .motion-outline. */
  const trail = (from, to, ms, steps) => {
    const beat = ms / steps;
    const wake = document.createElement('div');
    wake.setAttribute('aria-hidden', 'true');
    outlineBoxes(from, to, steps).forEach((b, i) => {
      const line = document.createElement('div');
      line.className = 'motion-outline';
      line.style.cssText = `position:absolute;opacity:0;pointer-events:none;left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`;
      wake.append(line);
      line.animate([{ opacity: 1 }, { opacity: 1 }], { duration: beat * TRAIL, delay: beat * i });
    });
    desktop.append(wake);
    setTimeout(() => wake.remove(), ms + beat * TRAIL + 50);
  };

  const dockFrames = (m, box, to) => {
    const end = transformTo(box, to);
    if (m.dock === 'pour') {
      // a funnel: the bottom narrows above the Dock, then everything pours in
      const mid = Math.min(box.w, Math.max(0, to.x + to.w / 2 - box.x));
      const mouth = Math.max(to.w, 60);
      const full = funnelClip(box.w, box.h, 0, box.w);
      const drop = Math.max(0, to.y - box.y - box.h);
      return [
        at(STILL, { clipPath: full, easing: 'cubic-bezier(0.45, 0, 0.7, 1)' }),
        at(`translate(${px(mid * 0.18)}, ${px(drop)}) scale(0.82, 1)`, {
          clipPath: funnelClip(box.w, box.h, Math.max(0, mid - mouth), Math.min(box.w, mid + mouth)),
          offset: 0.45,
          easing: FALL,
        }),
        at(end, { clipPath: full }),
      ];
    }
    if (m.dock === 'tilt') {
      // the window lies down on the glass shelf
      const lay = (x, y, deg, s) => `perspective(900px) translate(${px(x)}, ${px(y)}) rotateX(${deg}deg) scale(${s.toFixed(4)})`;
      const mid = between(box, to, 0.45);
      return [
        at(lay(0, 0, 0, 1), { easing: 'ease-in' }),
        at(lay(mid.x - box.x, mid.y - box.y, 42, mid.w / box.w), { offset: 0.5, easing: 'ease-out' }),
        at(lay(to.x - box.x, to.y - box.y, 0, to.w / box.w)),
      ];
    }
    if (m.dock === 'morph' || m.dock === 'melt') {
      const round = m.dock === 'morph' ? 120 : 60;
      return [at(STILL, { clipPath: OPEN_CLIP }), at(end, { clipPath: `inset(0px 0px 0px 0px round ${round}px)` })];
    }
    return [at(STILL), at(end)];
  };
  const isLinear = (m) => m.dock === 'pour' || m.dock === 'tilt';

  /** Rolls the window up into its title bar, and back down: the 1993 and 1998 way of putting a window away. */
  const roll = (win, up, apply) => {
    settle(win);
    if (!canMove()) return apply();
    const m = rules();
    const bar = win.firstElementChild?.offsetHeight ?? 22;
    if (!up) apply();
    const shut = { clipPath: `inset(0px -6px ${px(Math.max(0, win.offsetHeight - bar - 2))} 0px)` };
    const open = { clipPath: 'inset(0px -6px -6px 0px)' };
    const easing = `steps(${m.steps || 8}, ${up ? 'end' : 'start'})`;
    return run(win, m.dockMs, [play(win, up ? [open, shut] : [shut, open], m.dockMs, easing)], up ? apply : undefined);
  };

  return {
    settle,
    roll,

    open(win, icon) {
      settle(win);
      if (!canMove()) return;
      const m = rules();
      const box = windowBox(win);
      const from = icon ? boxOf(icon) : scaled(box, 0.7);
      const fade = (part) => play(win, [{ opacity: 0 }, { opacity: 1 }], m.openMs * part, 'ease-out');
      if (m.open === 'outline') {
        trail(from, box, m.openMs, m.steps);
        run(win, m.openMs, [play(win, [{ opacity: 0 }, { opacity: 0 }], m.openMs, 'linear')]);
      } else if (m.open === 'pop') {
        run(win, m.openMs, [play(win, [{ transform: 'scale(0.93)' }, { transform: 'scale(1)' }], m.openMs, m.ease), fade(0.8)]);
      } else if (m.open === 'bloom') {
        // a small growth, from the direction of the icon
        const transformOrigin = `${from.x + from.w / 2 - box.x}px ${from.y + from.h / 2 - box.y}px`;
        const frames = [{ transform: 'scale(0.86)', transformOrigin }, { transform: 'scale(1)', transformOrigin }];
        run(win, m.openMs, [play(win, frames, m.openMs, m.ease), fade(0.55)]);
      } else if (m.open === 'morph') {
        const start = iconTransform(box, from);
        const frames = [at(start.transform, { clipPath: start.clip }), at('translate(0px, 0px) scale(1)', { clipPath: OPEN_CLIP })];
        run(win, m.openMs, [play(win, frames, m.openMs, m.ease), fade(0.14)]);
      } else {
        const frames = [
          at(transformTo(box, from), { easing: m.ease }),
          at(transformTo(box, scaled(box, 1.014)), { offset: 0.74, easing: 'ease-out' }),
          at(STILL),
        ];
        run(win, m.openMs, [play(win, frames, m.openMs, 'linear'), fade(0.24)]);
      }
    },

    close(win, icon) {
      settle(win);
      if (!canMove()) return win.remove();
      const m = rules();
      const box = windowBox(win);
      win.inert = true;
      if (m.open === 'outline') {
        trail(box, icon ? boxOf(icon) : scaled(box, 0.4), m.closeMs, m.steps);
        return win.remove();
      }
      const fade = play(win, [{ opacity: 1 }, { opacity: 0 }], m.closeMs, m.open === 'morph' ? 'ease-in' : 'ease-out');
      let path;
      if (m.open === 'morph' && icon) {
        const end = iconTransform(box, boxOf(icon));
        path = play(win, [at('translate(0px, 0px) scale(1)', { clipPath: OPEN_CLIP }), at(end.transform, { clipPath: end.clip })], m.closeMs, OUT);
      } else {
        path = play(win, [{ transform: 'scale(1)' }, { transform: 'scale(0.95)' }], m.closeMs, 'ease-out');
      }
      return run(win, m.closeMs, [path, fade], () => win.remove());
    },

    toDock(win, item, done) {
      settle(win);
      if (!canMove()) return done();
      const m = rules();
      return run(win, m.dockMs, [play(win, dockFrames(m, windowBox(win), boxOf(item)), m.dockMs, isLinear(m) ? 'linear' : OUT)], done);
    },

    fromDock(win, item) {
      settle(win);
      if (!canMove()) return;
      const m = rules();
      const path = play(win, dockFrames(m, windowBox(win), boxOf(item)), m.dockMs, isLinear(m) ? 'linear' : OUT_REVERSED);
      path.reverse();
      run(win, m.dockMs, [path]);
    },
  };
}
