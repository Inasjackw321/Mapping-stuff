import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linesOf, fanAngles } from '../public/routes.js';

const JASK = { name: 'Jask', lat: 25.64, lon: 57.77 };
const QESHM = { name: 'Qeshm', lat: 26.95, lon: 56.27 };
const GOO = { name: 'Gulf of Oman', lat: 25.2, lon: 57.8, kind: 'water' };
const SOH = { name: 'Strait of Hormuz', lat: 26.57, lon: 56.25, kind: 'water' };

let n = 0;
const launch = (time, origin, target, extra = {}) => ({
  id: `e${++n}`,
  type: 'missile',
  time,
  origin: { ...origin },
  target: { ...target },
  ...extra,
});

test('launches from the same site to the same target share a line, oldest first', () => {
  const a = launch('2026-12-07T20:01:00Z', JASK, GOO);
  const b = launch('2026-12-07T20:22:00Z', JASK, GOO, { type: 'uav' });
  const c = launch('2026-12-07T19:40:00Z', JASK, GOO);
  const lines = linesOf([a, b, c]);
  assert.equal(lines.length, 1);
  assert.deepEqual(lines[0].map((e) => e.id), [c.id, a.id, b.id]);
});

test('a different launch site or target is a different line', () => {
  const lines = linesOf([
    launch('2026-12-07T20:00:00Z', JASK, GOO),
    launch('2026-12-07T20:01:00Z', JASK, SOH),
    launch('2026-12-07T20:02:00Z', QESHM, SOH),
  ]);
  assert.equal(lines.length, 3);
});

test('reports without both a launch site and a target have no line', () => {
  const lines = linesOf([
    { id: 'x', type: 'explosion', time: '2026-12-07T20:00:00Z', location: JASK },
    { id: 'y', type: 'missile', time: '2026-12-07T20:00:00Z', origin: JASK, location: JASK },
  ]);
  assert.deepEqual(lines, []);
});

test('a lone arrow is not turned at all', () => {
  assert.deepEqual(fanAngles(1), [0]);
});

test('arrows on the same line fan out evenly around it, 6 degrees apart', () => {
  assert.deepEqual(fanAngles(2), [-3, 3]);
  assert.deepEqual(fanAngles(3), [-6, 0, 6]);
});

test('a big fan is squeezed so it never spreads wider than 66 degrees', () => {
  const a = fanAngles(23);
  assert.equal(a.length, 23);
  assert.equal(a[0], -33);
  assert.equal(a[22], 33);
});
