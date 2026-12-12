import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stripTicks, planFrames, spanText } from '../public/timeline.js';

const HOUR = 3600000;
const DAY = 24 * HOUR;
const END = Date.parse('2026-12-12T05:00:00Z');

const labels = (r) => r.ticks.filter((t) => t.text);

test('a day on a wide strip: a tick every hour, a label every 3 hours', () => {
  const r = stripTicks(END - DAY, END, 1080);
  assert.equal(r.minor, HOUR);
  assert.equal(r.label, 3 * HOUR);
  assert.equal(r.ticks.length, 25); // both ends included
  assert.ok(labels(r).every((t) => new Date(t.t).getUTCHours() % 3 === 0));
  assert.equal(labels(r).find((t) => t.text.endsWith('Z')).text, '06Z');
});

test('midnight is labelled with the day', () => {
  const r = stripTicks(END - DAY, END, 1080);
  const midnight = r.ticks.find((t) => t.t === Date.parse('2026-12-12T00:00:00Z'));
  assert.equal(midnight.text, 'Sat 12 Dec');
});

test('a day on a narrow strip labels every 6 hours', () => {
  assert.equal(stripTicks(END - DAY, END, 390).label, 6 * HOUR);
});

test('a week is labelled by day', () => {
  const r = stripTicks(END - 7 * DAY, END, 900);
  assert.equal(r.label, DAY);
  assert.ok(labels(r).length >= 6);
  assert.ok(labels(r).every((t) => /^\w{3} \d{1,2} \w{3}$/.test(t.text)));
});

test('a month is ticked by day and labelled on Mondays', () => {
  const r = stripTicks(END - 30 * DAY, END, 900);
  assert.equal(r.minor, DAY);
  assert.equal(r.label, 7 * DAY);
  assert.ok(labels(r).length >= 3);
  assert.ok(labels(r).every((t) => new Date(t.t).getUTCDay() === 1 && t.text.startsWith('Mon ')));
});

test('labels too close to either end are left off', () => {
  const r = stripTicks(Date.parse('2026-12-11T05:59:00Z'), Date.parse('2026-12-12T05:59:00Z'), 1080);
  assert.ok(!r.ticks.find((t) => t.t === Date.parse('2026-12-11T06:00:00Z')).text);
});

test('frames run evenly from the start of the period to the end', () => {
  const p = planFrames({ start: END - DAY, end: END, seconds: 10, fps: 10, windowMs: 6 * HOUR });
  assert.equal(p.times.length, 100);
  assert.equal(p.times[0], END - DAY);
  assert.equal(p.times.at(-1), END);
  assert.ok(Math.abs(p.times[1] - p.times[0] - p.stepMs) < 1);
});

test('each frame lasts a tenth of a second and the last one holds for two', () => {
  const p = planFrames({ start: END - DAY, end: END, seconds: 10, fps: 10, windowMs: 6 * HOUR });
  assert.equal(p.delays.length, 100);
  assert.equal(p.delays[0], 10);
  assert.equal(p.delays.at(-1), 200);
});

test("reports stay on screen for the timeline's window", () => {
  const p = planFrames({ start: END - DAY, end: END, seconds: 10, fps: 10, windowMs: 6 * HOUR });
  assert.equal(p.trailMs, 6 * HOUR);
});

test('in a fast month, reports stay long enough that none flash past between frames', () => {
  const p = planFrames({ start: END - 30 * DAY, end: END, seconds: 20, fps: 10, windowMs: 6 * HOUR });
  assert.equal(p.times.length, 200);
  assert.ok(p.trailMs >= 3 * p.stepMs);
  assert.ok(p.trailMs > 6 * HOUR);
});

test('spans read naturally', () => {
  assert.equal(spanText(HOUR), '1 hour');
  assert.equal(spanText(6 * HOUR), '6 hours');
  assert.equal(spanText(10.85 * HOUR), 'about 11 hours');
  assert.equal(spanText(45 * 60000), '45 minutes');
  assert.equal(spanText(3 * DAY), '3 days');
  assert.equal(spanText(2.6 * DAY), 'about 3 days');
});
