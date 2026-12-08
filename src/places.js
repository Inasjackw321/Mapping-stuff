import { PLACES, WATERS, SEA_POINTS } from './gazetteer.js';

// Lowercase ASCII and fold apostrophes/dashes so "Omidiyeh’s" and
// "Tang-e Kenesht" match their aliases. Every replacement is one character
// for one character, so match offsets line up with the original text.
export function fold(s) {
  return s
    .replace(/[A-Z]/g, (c) => c.toLowerCase())
    .replace(/[’‘`´]/g, "'")
    .replace(/[-‐‑‒–—]/g, ' ');
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildIndex() {
  const byKey = new Map();
  const add = (alias, entry) => {
    const key = fold(alias).replace(/\s+/g, ' ').trim();
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(entry);
  };
  for (const p of PLACES) for (const a of p.aliases) add(a, { ...p, kind: 'place' });
  for (const w of WATERS) for (const a of w.aliases) add(a, { ...w, kind: 'water', rank: 3 });
  // Longest alias first, so "Hormuz Island" wins over "Hormuz" at the same spot.
  const keys = [...byKey.keys()].sort((a, b) => b.length - a.length);
  const pattern = keys.map((k) => escapeRe(k).replace(/ /g, '\\s+')).join('|');
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${pattern})(?![\\p{L}\\p{N}])`, 'gu');
  return { byKey, re };
}

const INDEX = buildIndex();
const REGION_NAMES = [...new Set(PLACES.map((p) => p.region))];

// Regions a post talks about: named outright ("Khuzestan Province") or implied
// by a place that only exists in one region ("Behbahan").
export function regionHints(text) {
  const folded = fold(text);
  const hints = new Set();
  for (const r of REGION_NAMES) if (folded.includes(fold(r))) hints.add(r);
  for (const m of matchRaw(text)) if (m.candidates.length === 1 && m.candidates[0].region) hints.add(m.candidates[0].region);
  return hints;
}

function matchRaw(text) {
  const folded = fold(text);
  const out = [];
  INDEX.re.lastIndex = 0;
  let m;
  while ((m = INDEX.re.exec(folded))) {
    const key = m[0].replace(/\s+/g, ' ');
    out.push({ start: m.index, end: m.index + m[0].length, candidates: INDEX.byKey.get(key) || [] });
  }
  return out;
}

// All place mentions in `text`, left to right, without overlaps. Where a name
// is shared by several places, the one in a region the post mentions wins.
export function findPlaces(text, hints = new Set()) {
  return matchRaw(text)
    .filter((m) => m.candidates.length)
    .map((m) => {
      const pick = m.candidates.find((c) => hints.has(c.region)) || m.candidates[0];
      return { start: m.start, end: m.end, place: pick };
    });
}

export function toPoint(entry, extra = {}) {
  const pt = { name: entry.name, lat: entry.lat, lon: entry.lon };
  if (entry.approx) pt.approx = true;
  return { ...pt, ...extra };
}

const R = 6371;
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

export function distanceKm(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function bearingDeg(a, b) {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

export function destination(a, bearing, km) {
  const d = km / R;
  const b = rad(bearing);
  const lat1 = rad(a.lat);
  const lon1 = rad(a.lon);
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b));
  const lon2 = lon1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));
  return { lat: +deg(lat2).toFixed(4), lon: +deg(lon2).toFixed(4) };
}

// "Toward the sea" from a coastal launch site: the nearest offshore point.
// Nearest offshore point to `origin`, optionally only points in one sea.
export function nearestSea(origin, water = null) {
  let best = null;
  for (const p of SEA_POINTS) {
    if (water && p.water !== water) continue;
    const d = distanceKm(origin, p);
    if (!best || d < best.d) best = { d, p };
  }
  return best && { name: best.p.water, lat: best.p.lat, lon: best.p.lon };
}
