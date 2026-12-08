import { parsePost, dedupeEvents } from './parse.js';

const HOUR = 3600000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Keeps the last `hours` of channel posts in memory and turns them into map
// events. The first refresh pages back through the channel; later ones only
// read until they reach posts already seen.
export function createStore({ fetchPage, hours = 24, maxPages = 15, pageDelayMs = 400, now = () => Date.now() }) {
  const posts = new Map();
  let lastRefresh = null;
  let lastError = null;
  let running = null;

  async function crawl() {
    const cutoff = now() - hours * HOUR;
    let before = null;
    for (let page = 0; page < maxPages; page++) {
      if (page > 0 && pageDelayMs) await sleep(pageDelayMs);
      const { messages, before: next } = await fetchPage(before);
      let sawKnown = false;
      let oldest = Infinity;
      for (const m of messages) {
        if (posts.has(m.id)) sawKnown = true;
        posts.set(m.id, m); // overwrite: picks up edited posts
        oldest = Math.min(oldest, Date.parse(m.postedAt));
      }
      if (sawKnown || !next || !messages.length || oldest < cutoff) break;
      before = next;
    }
    // Forget posts well outside the window.
    for (const [id, m] of posts) if (Date.parse(m.postedAt) < cutoff - 6 * HOUR) posts.delete(id);
  }

  async function refresh() {
    if (running) return running;
    running = (async () => {
      try {
        await crawl();
        lastError = null;
        lastRefresh = new Date(now()).toISOString();
      } catch (err) {
        lastError = err?.message || String(err);
      } finally {
        running = null;
      }
    })();
    return running;
  }

  function snapshot() {
    const cutoff = now() - hours * HOUR;
    const all = [...posts.values()].sort((a, b) => a.id - b.id).flatMap((p) => parsePost(p));
    const recent = dedupeEvents(all.filter((e) => Date.parse(e.time) >= cutoff));
    recent.sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
    return {
      events: recent.filter((e) => e.location),
      unmapped: recent.filter((e) => !e.location),
      posts: [...posts.values()].filter((p) => Date.parse(p.postedAt) >= cutoff).length,
      lastRefresh,
      error: lastError,
    };
  }

  return { refresh, snapshot };
}
