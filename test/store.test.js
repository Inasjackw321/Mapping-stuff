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
  const store = createStore({ fetchPage: ch.fetchPage, hours: 24 * 30, now: () => NOW, maxPages: 4, pageDelayMs: 0 });
  await store.refresh();
  assert.equal(ch.calls.length, 4);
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
