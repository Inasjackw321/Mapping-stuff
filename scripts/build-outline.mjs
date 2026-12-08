// Builds public/data/region.geojson: country shapes for the Middle East,
// clipped to the map's area, used as an offline fallback under the tiles.
//
// Data: Natural Earth 1:10m countries (public domain) via the world-atlas package.
// Run:  npm i --no-save world-atlas@2 topojson-client@3 && node scripts/build-outline.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const topojson = require(process.env.TOPOJSON_CLIENT || 'topojson-client');
const atlasPath = process.env.WORLD_ATLAS || require.resolve('world-atlas/countries-10m.json');
const out = new URL('../public/data/region.geojson', import.meta.url);

const BOX = { w: 30, e: 68, s: 10, n: 43 };
const round = (n) => Math.round(n * 100) / 100;

// Sutherland–Hodgman clip of one ring against the box.
function clipRing(ring) {
  const edges = [
    [(p) => p[0] >= BOX.w, (a, b) => [BOX.w, a[1] + ((b[1] - a[1]) * (BOX.w - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= BOX.e, (a, b) => [BOX.e, a[1] + ((b[1] - a[1]) * (BOX.e - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= BOX.s, (a, b) => [a[0] + ((b[0] - a[0]) * (BOX.s - a[1])) / (b[1] - a[1]), BOX.s]],
    [(p) => p[1] <= BOX.n, (a, b) => [a[0] + ((b[0] - a[0]) * (BOX.n - a[1])) / (b[1] - a[1]), BOX.n]],
  ];
  let pts = ring;
  for (const [inside, cross] of edges) {
    const next = [];
    for (let i = 0; i < pts.length; i++) {
      const cur = pts[i];
      const prev = pts[(i + pts.length - 1) % pts.length];
      if (inside(cur)) {
        if (!inside(prev)) next.push(cross(prev, cur));
        next.push(cur);
      } else if (inside(prev)) {
        next.push(cross(prev, cur));
      }
    }
    pts = next;
    if (!pts.length) return null;
  }
  const simplified = [];
  for (const p of pts) {
    const q = [round(p[0]), round(p[1])];
    const last = simplified[simplified.length - 1];
    if (!last || last[0] !== q[0] || last[1] !== q[1]) simplified.push(q);
  }
  if (simplified.length < 3) return null;
  simplified.push(simplified[0]);
  return simplified;
}

const topo = JSON.parse(readFileSync(atlasPath, 'utf8'));
const countries = topojson.feature(topo, topo.objects.countries);
const features = [];
for (const f of countries.features) {
  const polys = f.geometry?.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry?.coordinates || [];
  const kept = [];
  for (const poly of polys) {
    const outer = clipRing(poly[0].slice(0, -1));
    if (!outer) continue;
    kept.push([outer, ...poly.slice(1).map((r) => clipRing(r.slice(0, -1))).filter(Boolean)]);
  }
  if (kept.length) features.push({ type: 'Feature', properties: { name: f.properties.name }, geometry: { type: 'MultiPolygon', coordinates: kept } });
}
writeFileSync(out, JSON.stringify({ type: 'FeatureCollection', features }));
console.log(`wrote ${features.length} countries to ${out.pathname}`);
