import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/store.js';

const NOW = Date.parse('2026-12-07T23:00:00Z');
const HOUR = 3600000;

// A fake channel: one post every 2 hours going back 48 hours, 5 posts per page.
function fakeChannel(total = 25) {
  const posts = [];
  for (let i = 0; i < total; i++) {
    const id = 1000 + total - i;
    posts.push({
      id,
      postedAt: new Date(NOW - i * 2 * HOUR).toISOString(),
      text: `Shin ✓  @hey_itsmyturn\n\nMissile launch from Jask toward the sea`,
      url: `https://telegram.dog/shin_persian/${id}`,
    });
  }
  const calls = [];
  const fetchPage = async (before) => {
    calls.push(before);
    const older = before == null ? posts : posts.filter((p) => p.id < before);
    const page = older.slice(0, 5);
    return { messages: page, before: page.length ? page[page.length - 1].id : null };
  };
  return { posts, calls, fetchPage };
}

test('the first refresh pages back until it has a full 24 hours', async () => {
  const ch = fakeChannel();
  const store = createStore({ fetchPage: ch.fetchPage, hours: 24, now: () => NOW, pageDelayMs: 0 });
  await store.refresh();
  // 24h at one post per 2h = 13 posts (0h..24h) → 3 pages of 5.
  assert.equal(ch.calls.length, 3);
  const { events } = store.snapshot();
  assert.ok(events.length >= 12 && events.length <= 13, `got ${events.length}`);
  assert.ok(events.every((e) => Date.parse(e.time) >= NOW - 24 * HOUR));
});

test('later refreshes stop at posts they already have', async () => {
  const ch = fakeChannel();
  const store = createStore({ fetchPage: ch.fetchPage, hours: 24, now: () => NOW, pageDelayMs: 0 });
  await store.refresh();
  ch.calls.length = 0;
  await store.refresh();
  assert.deepEqual(ch.calls, [null]);
});

test('the page crawl is capped', async () => {
  const ch = fakeChannel(200);
  const store = createStore({ fetchPage: ch.fetchPage, hours: 24 * 30, firstHours: 24 * 30, now: () => NOW, maxPages: 4, pageDelayMs: 0 });
  await store.refresh();
  assert.equal(ch.calls.length, 4);
});

// ── Keeping a month ──────────────────────────────────────────────────

const memoryCache = (posts = []) => {
  const cache = { saved: posts, saves: 0, load: () => cache.saved, save: (list) => { cache.saved = list; cache.saves++; } };
  return cache;
};

test('with a month to keep, the first refresh still reads only the last day', async () => {
  const ch = fakeChannel(400);
  const store = createStore({ fetchPage: ch.fetchPage, hours: 24 * 30, now: () => NOW, pageDelayMs: 0 });
  await store.refresh();
  assert.equal(ch.calls.length, 3);
  assert.equal(store.snapshot().history.complete, false);
});

test('backfill pages back from the oldest post until the whole period is covered', async () => {
  const ch = fakeChannel(25); // 48 hours of posts
  const store = createStore({ fetchPage: ch.fetchPage, hours: 36, now: () => NOW, pageDelayMs: 0 });
  await store.refresh();
  ch.calls.length = 0;
  const done = await store.backfill();
  assert.equal(done, true);
  assert.equal(ch.calls[0], 1011); // the oldest post the first refresh got
  const snap = store.snapshot();
  assert.equal(snap.history.complete, true);
  assert.ok(Date.parse(snap.history.from) <= NOW - 36 * HOUR);
  assert.ok(snap.events.length >= 18, `got ${snap.events.length}`);
  assert.ok(snap.events.every((e) => Date.parse(e.time) >= NOW - 36 * HOUR));
});

test('backfill reads a few pages at a time and says when there is more', async () => {
  const ch = fakeChannel(400);
  const store = createStore({ fetchPage: ch.fetchPage, hours: 24 * 30, now: () => NOW, pageDelayMs: 0 });
  await store.refresh();
  ch.calls.length = 0;
  assert.equal(await store.backfill({ pages: 2 }), false);
  assert.equal(ch.calls.length, 2);
  const from = Date.parse(store.snapshot().history.from);
  assert.equal(from, NOW - 48 * HOUR); // 15 posts from the refresh, 10 more, one every 2 hours
});

test('backfill stops at the start of the channel', async () => {
  const ch = fakeChannel(25);
  const store = createStore({ fetchPage: ch.fetchPage, hours: 24 * 30, now: () => NOW, pageDelayMs: 0 });
  await store.refresh();
  while (!(await store.backfill({ pages: 1 })));
  const snap = store.snapshot();
  assert.equal(snap.history.complete, true);
  assert.equal(Date.parse(snap.history.from), NOW - 48 * HOUR);
});

test('posts are saved, and a restart picks them up without reading the history again', async () => {
  const ch = fakeChannel(25);
  const cache = memoryCache();
  const first = createStore({ fetchPage: ch.fetchPage, hours: 36, now: () => NOW, pageDelayMs: 0, cache });
  await first.refresh();
  await first.backfill();
  assert.ok(cache.saves >= 1);
  assert.ok(cache.saved.length >= 18);

  ch.calls.length = 0;
  const again = createStore({ fetchPage: ch.fetchPage, hours: 36, now: () => NOW, pageDelayMs: 0, cache });
  assert.equal(again.snapshot().events.length, first.snapshot().events.length);
  await again.refresh();
  assert.deepEqual(ch.calls, [null]); // the newest page already overlaps what was saved
  assert.equal(await again.backfill(), true);
  assert.equal(ch.calls.length, 1);
});

test('saved posts older than the period are dropped', async () => {
  const old = { id: 1, postedAt: new Date(NOW - 50 * 24 * HOUR).toISOString(), text: 'Missile launch from Jask toward the sea', url: 'u' };
  const cache = memoryCache([old]);
  const ch = fakeChannel(5);
  const store = createStore({ fetchPage: ch.fetchPage, hours: 24, now: () => NOW, pageDelayMs: 0, cache });
  await store.refresh();
  assert.ok(!cache.saved.some((p) => p.id === 1));
});

test('a failed refresh keeps the last good data and reports the error', async () => {
  const ch = fakeChannel();
  let fail = false;
  const fetchPage = async (before) => {
    if (fail) throw new Error('mirror unreachable');
    return ch.fetchPage(before);
  };
  const store = createStore({ fetchPage, hours: 24, now: () => NOW, pageDelayMs: 0 });
  await store.refresh();
  const before = store.snapshot().events.length;
  fail = true;
  await store.refresh();
  const snap = store.snapshot();
  assert.equal(snap.events.length, before);
  assert.match(snap.error, /mirror unreachable/);
});

test('posts that place nothing on the map are listed separately', async () => {
  const fetchPage = async () => ({
    messages: [
      { id: 1, postedAt: new Date(NOW - HOUR).toISOString(), text: 'Shin ✓  @hey_itsmyturn\n\nMissile launch reported, location unclear', url: 'u1' },
      { id: 2, postedAt: new Date(NOW - HOUR).toISOString(), text: 'Shin ✓  @hey_itsmyturn\n\nUAV over Jask', url: 'u2' },
    ],
    before: null,
  });
  const store = createStore({ fetchPage, hours: 24, now: () => NOW, pageDelayMs: 0 });
  await store.refresh();
  const snap = store.snapshot();
  assert.equal(snap.events.length, 1);
  assert.equal(snap.unmapped.length, 1);
  assert.equal(snap.unmapped[0].postId, 1);
});

test('a quiet spell around the start of the period does not keep backfill going forever', async () => {
  // Posts every 2 hours for the last 20 hours, then nothing for days before that.
  const posts = [];
  for (let i = 0; i <= 10; i++) posts.push({ id: 500 - i, postedAt: new Date(NOW - i * 2 * HOUR).toISOString(), text: 'Missile launch from Jask toward the sea', url: 'u' });
  for (let i = 0; i < 10; i++) posts.push({ id: 400 - i, postedAt: new Date(NOW - (100 + i) * HOUR).toISOString(), text: 'Explosion heard in Bushehr', url: 'u' });
  const calls = [];
  const fetchPage = async (before) => {
    calls.push(before);
    const page = (before == null ? posts : posts.filter((p) => p.id < before)).slice(0, 5);
    return { messages: page, before: page.length ? page.at(-1).id : null };
  };
  const store = createStore({ fetchPage, hours: 24, now: () => NOW, pageDelayMs: 0 });
  await store.refresh();
  assert.equal(await store.backfill({ pages: 3 }), true);
  calls.length = 0;
  assert.equal(await store.backfill(), true);
  assert.equal(calls.length, 0);
  assert.equal(store.snapshot().history.complete, true);
});
