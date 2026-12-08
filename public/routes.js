// Helpers for drawing launch arrows. Runs in the browser and in Node tests.

const timeOf = (e) => e.t ?? Date.parse(e.time);

// Groups launch reports that run along the same line (same launch site, same
// target, any kind of launch), oldest first, so the map can fan them out.
export function linesOf(events) {
  const lines = new Map();
  for (const e of events) {
    if (!e.origin || !e.target) continue;
    const key = `${e.origin.name}|${e.target.name}`;
    if (!lines.has(key)) lines.set(key, []);
    lines.get(key).push(e);
  }
  return [...lines.values()].map((list) => list.sort((a, b) => timeOf(a) - timeOf(b)));
}

// Angles (degrees) to turn each of `n` arrows that share a line, so they fan
// out evenly around it and every launch shows as its own arrow. Spacing is
// `step` degrees until the fan would be wider than `maxSpread`.
export function fanAngles(n, { step = 6, maxSpread = 66 } = {}) {
  if (n <= 1) return [0];
  const gap = Math.min(step, maxSpread / (n - 1));
  return Array.from({ length: n }, (_, i) => +((i - (n - 1) / 2) * gap).toFixed(3));
}
