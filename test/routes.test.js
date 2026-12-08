import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupRoutes } from '../public/routes.js';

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

test('repeated launches along the same route become one route, oldest report first', () => {
  const a = launch('2026-12-07T20:01:00Z', JASK, GOO);
  const b = launch('2026-12-07T20:22:00Z', JASK, GOO);
  const c = launch('2026-12-07T19:40:00Z', JASK, GOO);
  const routes = groupRoutes([a, b, c]);
  assert.equal(routes.length, 1);
  assert.deepEqual(routes[0].events.map((e) => e.id), [c.id, a.id, b.id]);
  assert.equal(routes[0].newest, b);
  assert.equal(routes[0].reports, 3);
});

test('different targets, origins or launch types stay separate', () => {
  const routes = groupRoutes([
    launch('2026-12-07T20:00:00Z', JASK, GOO),
    launch('2026-12-07T20:01:00Z', JASK, SOH),
    launch('2026-12-07T20:02:00Z', QESHM, SOH),
    launch('2026-12-07T20:03:00Z', JASK, GOO, { type: 'uav' }),
  ]);
  assert.equal(routes.length, 4);
});

test('reports without both ends are not routes', () => {
  const routes = groupRoutes([
    { id: 'x', type: 'explosion', time: '2026-12-07T20:00:00Z', location: JASK },
    { id: 'y', type: 'missile', time: '2026-12-07T20:00:00Z', origin: JASK, location: JASK },
  ]);
  assert.deepEqual(routes, []);
});

test('the count adds up stated numbers and counts a report with none as one', () => {
  const routes = groupRoutes([
    launch('2026-12-07T20:00:00Z', JASK, GOO, { count: 2 }),
    launch('2026-12-07T20:05:00Z', JASK, GOO),
  ]);
  assert.equal(routes[0].count, 3);
  assert.equal(routes[0].reports, 2);
});

test('a route is only uncertain when every report on it is', () => {
  const unsure = launch('2026-12-07T20:00:00Z', JASK, { ...GOO, uncertain: true });
  const guessed = launch('2026-12-07T20:01:00Z', { ...JASK, inferred: true }, GOO);
  const sure = launch('2026-12-07T20:02:00Z', JASK, GOO);
  assert.equal(groupRoutes([unsure, guessed])[0].uncertain, true);
  assert.equal(groupRoutes([unsure, guessed, sure])[0].uncertain, false);
});

test('routes come back ordered by their newest report, and use its geometry', () => {
  const old = launch('2026-12-07T18:00:00Z', QESHM, SOH);
  const first = launch('2026-12-07T19:00:00Z', JASK, GOO);
  const latest = launch('2026-12-07T21:00:00Z', JASK, { ...GOO, bearing: 170 });
  const routes = groupRoutes([latest, old, first]);
  assert.deepEqual(routes.map((r) => r.newest.id), [old.id, latest.id]);
  assert.equal(routes[1].target.bearing, 170);
});

test('launch sites the caller calls the same spot share one route', () => {
  const HARA = { name: 'Hara Forest', lat: 25.73, lon: 57.86 };
  const near = (a, b) => Math.hypot(a.lat - b.lat, a.lon - b.lon) < 0.2;
  const events = [
    launch('2026-12-07T20:00:00Z', JASK, GOO),
    launch('2026-12-07T20:10:00Z', HARA, GOO),
    launch('2026-12-07T20:20:00Z', QESHM, GOO),
  ];
  const routes = groupRoutes(events, { sameSpot: near });
  assert.equal(routes.length, 2);
  const jask = routes.find((r) => r.reports === 2);
  assert.equal(jask.origin.name, 'Hara Forest');
  assert.equal(groupRoutes(events).length, 3);
});
