// node --test
import assert from 'node:assert/strict';
import test from 'node:test';
import { funnelClip, iconTransform, outlineBoxes, spring, transformTo, waveSizes, YEARS } from './rules.js';

const icon = { x: 900, y: 40, w: 48, h: 48 };
const win = { x: 100, y: 26, w: 720, h: 600 };
const numbers = (s) => s.replace(/^linear\(|\)$/g, '').split(', ').map(Number);

test('every year moves in its own way, and none makes you wait more than six tenths of a second', () => {
  const years = Object.values(YEARS);
  years.forEach((m) => [m.openMs, m.closeMs, m.dockMs].forEach((ms) => assert.ok(ms >= 100 && ms <= 600)));
  assert.equal(new Set(years.map((m) => JSON.stringify(m))).size, 7);
});

test('the spring starts at 0, goes slightly past 1 and ends exactly on 1', () => {
  const v = numbers(spring(0.24));
  assert.equal(v[0], 0);
  assert.equal(v.at(-1), 1);
  assert.ok(Math.max(...v) > 1 && Math.max(...v) < 1.1);
});

test('outlines start on the icon and end on the window', () => {
  const boxes = outlineBoxes(icon, win, 7);
  assert.equal(boxes.length, 7);
  assert.deepEqual([boxes[0], boxes.at(-1)], [icon, win]);
});

test('a window at rest is not transformed; as an icon it stays square', () => {
  assert.equal(transformTo(win, win), 'translate(0.00px, 0.00px) scale(1.0000, 1.0000)');
  assert.equal(iconTransform(win, icon).clip, 'inset(0px 60.0px 0.0px 60.0px round 144.0px)');
});

test('two funnels always have the same number of points', () => {
  const points = (s) => s.split(',').length;
  assert.equal(points(funnelClip(700, 500, 0, 700)), points(funnelClip(700, 500, 300, 360)));
});

test('the icon under the pointer is the biggest, far ones do not move', () => {
  const s = waveSizes([25, 77, 129, 181, 233], 129, 1.7, 110);
  assert.ok(Math.abs(s[2] - 1.7) < 1e-9 && s[1] < s[2] && s[1] > 1);
  assert.deepEqual(waveSizes([25, 77], 1000, 1.7, 110), [1, 1]);
});
