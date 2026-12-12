import { parsePost, dedupeEvents } from './parse.js';

const HOUR = 3600000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Keeps the last `hours` of channel posts and turns them into map events.
//
// - refresh() reads the newest pages until it reaches posts it already has.
//   With nothing saved yet it reads back only `firstHours`, so the map has
//   something to show within seconds.
// - backfill() then pages back from the oldest post, a few pages per call,
//   until the whole period is covered or the channel runs out.
// - `cache` ({ load(), save(posts) }) keeps posts across restarts, so the
//   history is only read once.
export function createStore({
  fetchPage,
  hours = 24,
  firstHours = 24,
  maxPages = 200,
  pageDelayMs = 400,
  now = () => Date.now(),
  cache = null,
}) {
  const posts = new Map();
  const parsed = new Map(); // post id -> { text, events }, so posts are parsed once
  let lastRefresh = null;
  let lastError = null;
  let reachedStart = false; // the channel has no older posts
  let readBackTo = Infinity; // oldest post time read so far, even if since dropped
  let queue = Promise.resolve(); // refresh and backfill take turns

  const cutoff = () => now() - hours * HOUR;
  const time = (p) => Date.parse(p.postedAt);

  for (const p of cache?.load() || []) {
    if (p && Number.isFinite(p.id) && time(p) >= cutoff() - 6 * HOUR) posts.set(p.id, p);
  }
  for (const p of posts.values()) readBackTo = Math.min(readBackTo, time(p));

  function oldest() {
    let best = null;
    for (const p of posts.values()) if (!best || p.id < best.id) best = p;
    return best;
  }

  // Posts from before the period are dropped once read, so this goes by how
  // far back reading got, not by the oldest post still kept.
  function covered() {
    return reachedStart || readBackTo < cutoff();
  }

  function add(messages) {
    let changed = false;
    let sawKnown = false;
    for (const m of messages) {
      const had = posts.get(m.id);
      if (had) sawKnown = true;
      if (!had || had.text !== m.text || had.postedAt !== m.postedAt) changed = true;
      posts.set(m.id, m); // overwrite: picks up edited posts
      readBackTo = Math.min(readBackTo, time(m));
    }
    return { changed, sawKnown };
  }

  function prune() {
    const keepFrom = cutoff() - 6 * HOUR;
    let changed = false;
    for (const [id, p] of posts) {
      if (time(p) < keepFrom) {
        posts.delete(id);
        parsed.delete(id);
        changed = true;
      }
    }
    return changed;
  }

  function save() {
    if (!cache) return;
    try {
      cache.save([...posts.values()].sort((a, b) => a.id - b.id));
    } catch {
      // A cache that can't be written only costs a slower next start.
    }
  }

  // Reads the newest pages, back to posts already seen.
  async function crawl() {
    const empty = posts.size === 0;
    const stopAt = empty ? now() - Math.min(firstHours, hours) * HOUR : cutoff();
    let before = null;
    let changed = false;
    for (let page = 0; page < maxPages; page++) {
      if (page > 0 && pageDelayMs) await sleep(pageDelayMs);
      const { messages, before: next } = await fetchPage(before);
      const r = add(messages);
      changed ||= r.changed;
      const old = Math.min(...messages.map(time));
      if (!next || !messages.length) reachedStart = true;
      if (r.sawKnown || !next || !messages.length || old < stopAt) break;
      before = next;
    }
    if (prune() || changed) save();
  }

  // Pages back from the oldest post. Returns true once the period is covered.
  async function fill(pages) {
    let changed = false;
    for (let page = 0; page < pages && !covered(); page++) {
      if (page > 0 && pageDelayMs) await sleep(pageDelayMs);
      const { messages } = await fetchPage(oldest()?.id ?? null);
      const fresh = messages.filter((m) => !posts.has(m.id));
      if (add(messages).changed) changed = true;
      if (!fresh.length) reachedStart = true;
    }
    if (prune() || changed) save();
    return covered();
  }

  function enqueue(job) {
    const run = queue.then(job);
    queue = run.catch(() => {});
    return run;
  }

  function refresh() {
    return enqueue(async () => {
      try {
        await crawl();
        lastError = null;
        lastRefresh = new Date(now()).toISOString();
      } catch (err) {
        lastError = err?.message || String(err);
      }
    });
  }

  // Resolves true when the whole period is loaded, false if there's more to
  // read. A failed page throws, so the caller can wait before trying again.
  function backfill({ pages = 10 } = {}) {
    return enqueue(() => fill(pages));
  }

  function eventsOf(p) {
    const hit = parsed.get(p.id);
    if (hit && hit.text === p.text && hit.postedAt === p.postedAt) return hit.events;
    const events = parsePost(p);
    parsed.set(p.id, { text: p.text, postedAt: p.postedAt, events });
    return events;
  }

  function snapshot() {
    const from = cutoff();
    const list = [...posts.values()].sort((a, b) => a.id - b.id);
    const all = list.flatMap(eventsOf);
    const recent = dedupeEvents(all.filter((e) => Date.parse(e.time) >= from));
    recent.sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
    const o = oldest();
    const complete = covered();
    // How far back the reports go: the whole period once it's all read,
    // otherwise (or if the channel is younger) the oldest post there is.
    const fromMs = readBackTo < from ? from : o ? time(o) : now();
    return {
      events: recent.filter((e) => e.location),
      unmapped: recent.filter((e) => !e.location),
      posts: list.filter((p) => time(p) >= from).length,
      history: { from: new Date(fromMs).toISOString(), complete },
      lastRefresh,
      error: lastError,
    };
  }

  return { refresh, backfill, snapshot };
}
