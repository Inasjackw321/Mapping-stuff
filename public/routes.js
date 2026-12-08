// Groups launch reports that share a route (same kind of launch, same place,
// same target) so the map draws one arrow per route with a count, instead of
// a pile of overlapping arrows. Runs in the browser and in Node tests.

const timeOf = (e) => e.t ?? Date.parse(e.time);

// `sameSpot(a, b)` can say two differently named launch sites are close
// enough to share an arrow (the map uses on-screen distance).
export function groupRoutes(events, { sameSpot = () => false } = {}) {
  const groups = [];
  for (const e of events) {
    if (!e.origin || !e.target) continue;
    let g = groups.find(
      (r) => r.type === e.type && r.targetName === e.target.name &&
        r.events.some((x) => x.origin.name === e.origin.name || sameSpot(x.origin, e.origin)),
    );
    if (!g) {
      g = { key: `${e.type}|${e.origin.name}|${e.target.name}`, type: e.type, targetName: e.target.name, events: [] };
      groups.push(g);
    }
    g.events.push(e);
  }
  const routes = groups.map(({ targetName, ...r }) => {
    r.events.sort((a, b) => timeOf(a) - timeOf(b));
    const newest = r.events[r.events.length - 1];
    return {
      ...r,
      newest,
      origin: newest.origin,
      target: newest.target,
      reports: r.events.length,
      count: r.events.reduce((sum, e) => sum + (e.count > 0 ? e.count : 1), 0),
      uncertain: r.events.every((e) => e.target.uncertain || e.origin.inferred),
    };
  });
  return routes.sort((a, b) => timeOf(a.newest) - timeOf(b.newest));
}
