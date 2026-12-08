import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SEA_POINTS } from '../src/gazetteer.js';

// Launch arrows "toward the sea" end at these points, so each must be in open
// water, clear of the coast. Checked against the map's Natural Earth outline.
const geo = JSON.parse(readFileSync(new URL('../public/data/region.geojson', import.meta.url), 'utf8'));
const rings = geo.features.flatMap((f) => f.geometry.coordinates.flat());
const iran = geo.features.filter((f) => f.properties.name === 'Iran').flatMap((f) => f.geometry.coordinates.flat());

function onLand(lat, lon) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

function kmToCoast(lat, lon, of = rings) {
  const kx = 111.32 * Math.cos((lat * Math.PI) / 180);
  const ky = 110.57;
  let best = Infinity;
  for (const ring of of) {
    for (let i = 1; i < ring.length; i++) {
      const ax = (ring[i - 1][0] - lon) * kx, ay = (ring[i - 1][1] - lat) * ky;
      const dx = (ring[i][0] - lon) * kx - ax, dy = (ring[i][1] - lat) * ky - ay;
      const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
    }
  }
  return best;
}

test('every offshore point is in open water, clear of any coast or island', () => {
  for (const p of SEA_POINTS) {
    const where = `${p.water} point at ${p.lat}, ${p.lon}`;
    assert.equal(onLand(p.lat, p.lon), false, `${where} is on land`);
    const km = kmToCoast(p.lat, p.lon);
    assert.ok(km >= 12, `${where} is only ${km.toFixed(0)} km from land`);
  }
});

test('offshore points in the open seas sit well out from the Iranian coast, so arrows reach out to sea', () => {
  for (const p of SEA_POINTS) {
    if (p.water === 'Strait of Hormuz') continue; // narrow: arrows aim at the strait itself
    const km = kmToCoast(p.lat, p.lon, iran);
    assert.ok(km >= 45, `${p.water} point at ${p.lat}, ${p.lon} is only ${km.toFixed(0)} km from Iran`);
  }
});
