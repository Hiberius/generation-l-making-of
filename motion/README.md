# Seven ways to open a window

![The desktop in seven years: a window opens from its icon and goes away](../images/seven-computers.webp)

How a window opened and went away in 1993, 1998, 2003, 2008, 2014, 2020 and 2026. Web Animations API, two files, no dependencies.

```bash
npm start   # then open http://localhost:4480/demo.html
npm test
```

## Use it

```js
import { windowMotion } from './windows.js';

// the positioned element that holds the windows, and a function that says which year it is
const motion = windowMotion(desktop, () => 2008);
```

| Call | What moves |
| --- | --- |
| `motion.open(win, icon)` | The window comes out of the icon. Without an icon it grows from its own centre |
| `motion.toDock(win, item, done)` | The window goes into the item. `done` runs at the end: hide the window there |
| `motion.fromDock(win, item)` | The same trip, backwards. Show the window first |
| `motion.roll(win, up, apply)` | Rolls up into the title bar, or down again. `apply` hides or shows the body |
| `motion.close(win, icon)` | Plays, then removes the window |
| `motion.settle(win)` | Finishes at once whatever the window is doing |

Change the state of your app first and call these after: they draw the trip and never hold anything up. A second call on the same window finishes the first. With `prefers-reduced-motion`, or in a background tab, every call goes straight to the end.

The outlines of 1993 and 1998 are elements with the class `motion-outline`. This is all the style they need:

```css
.motion-outline { border: 1px solid #fff; mix-blend-mode: difference; }
```

## Change a year, or add one

Every year is a line in [`rules.js`](rules.js): which gesture, how many milliseconds, which curve.

```js
2026: { open: 'morph', dock: 'morph', openMs: 560, closeMs: 240, dockMs: 420, ease: spring(0.2), steps: 0, wave: 1.5 },
```

MIT. Made for [generationl.agency](https://generationl.agency?utm_source=github), a website that is a computer.
