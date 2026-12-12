/* global L */
import { linesOf, fanAngles } from './routes.js';
import { stripTicks, planFrames, spanText, dayText } from './timeline.js';
import { buildPalette, makeMapper, createGif } from './gif.js';
import { parseCoords, formatCoords } from './pins.js';
// Iran reports map: draws /api/events on a Leaflet map with a timeline of up
// to 30 days, and can play any stretch of it as a GIF.

const HOUR = 3600000;
const MIN = 60000;
const TEHRAN_OFFSET = 210 * MIN;
const DAY = 24 * HOUR;
// How long the play button takes to run through each timeline range.
const PLAY_SECONDS = { 24: 40, 72: 60, 168: 75, 720: 120 };
const RANGE_TEXT = { 24: 'the last 24 hours', 72: 'the last 3 days', 168: 'the last 7 days', 720: 'the last 30 days' };

const css = getComputedStyle(document.documentElement);
const COLORS = {
  launch: css.getPropertyValue('--c-launch').trim() || '#ff4f8b',
  impact: css.getPropertyValue('--c-impact').trim() || '#e97d24',
  air: css.getPropertyValue('--c-air').trim() || '#28acc8',
  other: css.getPropertyValue('--c-other').trim() || '#9aa7b0',
};
const HALO = css.getPropertyValue('--halo').trim() || '#071017';
const INK = css.getPropertyValue('--ink').trim() || '#0e1b26';
const PIN = css.getPropertyValue('--pin').trim() || '#ffd166';
const UI_FONT = '"Barlow Semi Condensed", "Arial Narrow", sans-serif';

// Colour says what kind of thing happened; shape says exactly what.
const TYPES = {
  missile: { label: 'Missile launch', group: 'launch', shape: 'triangle', fill: true },
  uav: { label: 'Drone launch', group: 'launch', shape: 'triangle', fill: false },
  explosion: { label: 'Explosion', group: 'impact', shape: 'burst', fill: true },
  smoke: { label: 'Smoke or fire', group: 'impact', shape: 'cloud', fill: false },
  airdefense: { label: 'Air defence', group: 'air', shape: 'ring', fill: false },
  jets: { label: 'Jets', group: 'air', shape: 'chevron', fill: true },
  drone: { label: 'Drone seen', group: 'air', shape: 'diamond', fill: false },
  maritime: { label: 'Ships', group: 'other', shape: 'hull', fill: true },
  ground: { label: 'Ground movement', group: 'other', shape: 'square', fill: true },
  other: { label: 'Other', group: 'other', shape: 'dot', fill: true },
};
const TICK_HEIGHT = { launch: 30, impact: 20, air: 14, other: 10 };

function starPath(cx, cy, outer, inner, points) {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = (Math.PI * i) / points - Math.PI / 2;
    d += `${i ? 'L' : 'M'}${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}
const circle = (r) => `M${9 - r} 9a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
// Each symbol as SVG path data on an 18×18 grid, so the same shapes draw on
// the map (SVG) and into GIFs (canvas).
const SHAPES = {
  triangle: 'M9 2.2 15.9 14.8H2.1Z',
  burst: starPath(9, 9, 8, 3.6, 8),
  cloud: 'M5.4 14.2a3.4 3.4 0 0 1-.5-6.8 4.4 4.4 0 0 1 8.5 1.3 2.8 2.8 0 0 1-.3 5.5Z',
  ring: circle(6),
  chevron: 'M9 2 15.6 15.2 9 11.8 2.4 15.2Z',
  diamond: 'M9 2.2 15.8 9 9 15.8 2.2 9Z',
  hull: 'M2 9.6h14l-3 5.4H5Z',
  square: 'M4 4h10v10H4Z',
  dot: circle(4.2),
};

function glyphSvg(type) {
  const t = TYPES[type] || TYPES.other;
  const c = COLORS[t.group];
  const shape = `<path d="${SHAPES[t.shape]}"/>`;
  const body = t.fill
    ? `<g fill="${c}">${shape}</g>`
    : `<g fill="none" stroke="${c}" stroke-width="2.3" stroke-linejoin="round">${shape}</g>`;
  const centre = t.shape === 'ring' ? `<circle cx="9" cy="9" r="2" fill="${c}"/>` : '';
  return `<svg viewBox="0 0 18 18" aria-hidden="true"><g fill="none" stroke="${HALO}" stroke-width="${t.fill ? 3.5 : 5}" stroke-linejoin="round">${shape}</g>${body}${centre}</svg>`;
}

// ── Formatting ────────────────────────────────────────────────────────
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeUrl = (u) => (/^https:\/\/(?:telegram\.dog|t\.me)\/[\w/]+$/.test(u || '') ? u : null);
const pad = (n) => String(n).padStart(2, '0');
const fmtZ = (ms) => { const d = new Date(ms); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}Z`; };
const fmtTehran = (ms) => { const d = new Date(ms + TEHRAN_OFFSET); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
function ago(ms) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m ago`;
}
const COMPASS = ['north', 'north-north-east', 'north-east', 'east-north-east', 'east', 'east-south-east', 'south-east', 'south-south-east', 'south', 'south-south-west', 'south-west', 'west-south-west', 'west', 'west-north-west', 'north-west', 'north-north-west'];
const compass = (b) => COMPASS[Math.round(((b % 360) + 360) % 360 / 22.5) % 16];
const placeOf = (e) => e.origin || e.location;
const routeText = (e) => (e.target ? `${placeOf(e).name} to ${e.target.name}` : placeOf(e).name);
const titleOf = (e) => `${TYPES[e.type]?.label || 'Report'}${e.count > 1 ? ` ×${e.count}` : ''}`;

// ── State ─────────────────────────────────────────────────────────────
const state = {
  data: null,
  events: [],
  unmapped: [],
  start: Date.now() - 24 * HOUR,
  end: Date.now(),
  cursor: Date.now(),
  rangeH: 24, // how far back the timeline goes
  windowH: 6, // how much of it the map shows at once
  live: true,
  playing: false,
  filters: new Set(Object.keys(TYPES).filter((k) => k !== 'other')),
  openId: null,
  choice: null, // the "N reports here" list a report was opened from
  fitted: false,
};
const windowMs = () => state.windowH * HOUR;
const visibleEvents = () => state.events.filter((e) => state.filters.has(e.type) && e.t <= state.cursor && e.t > state.cursor - windowMs());

// ── Map ───────────────────────────────────────────────────────────────
const map = L.map('map', { zoomControl: false, minZoom: 3, maxZoom: 12, worldCopyJump: true }).setView([27.6, 54.5], 6);
L.control.zoom({ position: 'topright' }).addTo(map);
map.createPane('outline').style.zIndex = 150; // built-in coastline, under the tiles
map.createPane('placeNames').style.zIndex = 250; // basemap labels: above tiles, below reports
map.createPane('pins').style.zIndex = 420; // highlighted places: below every report
map.createPane('tracks').style.zIndex = 450; // arrows
map.createPane('arrowLabels').style.zIndex = 650; // arrow labels: above the report symbols
map.getPane('placeNames').style.pointerEvents = 'none';
map.getPane('arrowLabels').style.pointerEvents = 'none';

// Built-in coastline and borders: the "Plain" map, and what shows if tiles can't load.
const OUTLINE = { color: '#36536a', fillColor: '#1b2c38' };
let outlineGeo = null;
fetch('data/region.geojson')
  .then((r) => (r.ok ? r.json() : null))
  .then((g) => {
    if (!g) return;
    outlineGeo = g;
    L.geoJSON(g, { pane: 'outline', interactive: false, attribution: 'Natural Earth', style: { color: OUTLINE.color, weight: 1, fillColor: OUTLINE.fillColor, fillOpacity: 1 } }).addTo(map);
  })
  .catch(() => {});

// Esri's public basemaps work without an API key. They allow cross-origin
// use, which lets a GIF copy the tiles.
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';
const esri = (path, opts = {}) => L.tileLayer(`${ESRI}/${path}/MapServer/tile/{z}/{y}/{x}`, { maxNativeZoom: 16, maxZoom: 19, crossOrigin: 'anonymous', ...opts });
const BASES = {
  dark: [
    esri('Canvas/World_Dark_Gray_Base', { attribution: 'Map &copy; Esri, HERE, Garmin, OpenStreetMap contributors' }),
    esri('Canvas/World_Dark_Gray_Reference', { pane: 'placeNames' }),
  ],
  satellite: [
    esri('World_Imagery', { maxNativeZoom: 18, attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics' }),
    esri('Reference/World_Boundaries_and_Places', { pane: 'placeNames' }),
  ],
  plain: [],
};
let base = null;
let tilesFailed = false;
function setBase(next) {
  if (next === base) return;
  if (base) BASES[base].forEach((l) => map.removeLayer(l));
  base = next;
  BASES[base].forEach((l) => l.addTo(map));
  document.querySelectorAll('.map-btn[data-base]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.base === base)));
}
// If a tile service won't load at all (offline, blocked), fall back to the plain map.
for (const name of ['dark', 'satellite']) {
  let loaded = 0;
  let failed = 0;
  BASES[name][0].on('tileload', () => { loaded++; });
  BASES[name][0].on('tileerror', () => {
    if (++failed >= 4 && !loaded && base === name) {
      tilesFailed = true;
      setBase('plain');
      renderStatus();
    }
  });
}

const MapButtons = L.Control.extend({
  options: { position: 'topright' },
  onAdd() {
    const div = L.DomUtil.create('div', 'map-switch');
    div.innerHTML = `
      <button type="button" class="map-btn" data-base="dark" aria-pressed="false">Map</button>
      <button type="button" class="map-btn" data-base="satellite" aria-pressed="false">Satellite</button>
      <button type="button" class="map-btn" data-base="plain" aria-pressed="false">Plain</button>
      <button type="button" class="map-btn" data-fit>Fit reports</button>
      <button type="button" class="map-btn" data-gif aria-haspopup="dialog">Make GIF</button>`;
    L.DomEvent.disableClickPropagation(div);
    div.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button');
      if (!btn) return;
      if (btn.dataset.fit !== undefined) return fitToReports(true);
      if (btn.dataset.gif !== undefined) return openGifDialog();
      setBase(btn.dataset.base);
    });
    return div;
  },
});
new MapButtons().addTo(map);
setBase('dark');

const overlay = L.layerGroup().addTo(map);
// What's drawn where, in pixels at the current zoom, for working out what a
// click landed on.
let hitShapes = [];

// Every arrow runs from the launch site to a real point on the map: the named
// place, the strait, or a spot out at sea. It's part of the map, so it grows
// and shrinks with zoom like everything else. Long place-to-place arrows curve.
// Launches on the same line are turned a few degrees each (`angle`) so they
// fan out and every one of them shows.
const MIN_VISIBLE = 26; // px: below this, an arrow would hide under its launch symbol

function arrowPoints(e, angle = 0) {
  const z = map.getZoom();
  const p0 = map.project([e.origin.lat, e.origin.lon], z);
  let v = map.project([e.target.lat, e.target.lon], z).subtract(p0);
  if (Math.hypot(v.x, v.y) < 1) {
    const b = ((e.target.bearing ?? 180) * Math.PI) / 180;
    v = L.point(Math.sin(b), -Math.cos(b));
  }
  if (angle) {
    const a = (angle * Math.PI) / 180;
    v = L.point(v.x * Math.cos(a) - v.y * Math.sin(a), v.x * Math.sin(a) + v.y * Math.cos(a));
  }
  const len = Math.hypot(v.x, v.y);
  const ux = v.x / len;
  const uy = v.y / len;
  const pt = p0.add(v);
  // Zoomed far out, a short arrow would vanish under the launch symbol; keep
  // just enough of it showing to point the right way.
  if (len < MIN_VISIBLE) return [p0, L.point(p0.x + ux * MIN_VISIBLE, p0.y + uy * MIN_VISIBLE)];
  if (e.target.kind !== 'place' || len < 260) return [p0, pt];
  const mid = p0.add(pt).divideBy(2);
  const ctrl = L.point(mid.x - uy * len * 0.18, mid.y + ux * len * 0.18);
  const pts = [];
  for (let i = 0; i <= 32; i++) {
    const s = i / 32;
    pts.push(L.point((1 - s) ** 2 * p0.x + 2 * (1 - s) * s * ctrl.x + s * s * pt.x, (1 - s) ** 2 * p0.y + 2 * (1 - s) * s * ctrl.y + s * s * pt.y));
  }
  return pts;
}

const overlaps = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

// Finds a spot for an arrow's label near its head: ahead of it first, then
// either side, above or below. Prefers spots clear of other labels and of
// report symbols; settles for clear of other labels.
function placeLabel(tip, ux, uy, w, labels) {
  const h = 16;
  const gap = 7;
  const ax = tip.x + ux * gap;
  const ay = tip.y + uy * gap;
  const at = (x0, y0, align) => ({ x0, y0, x1: x0 + w, y1: y0 + h, align });
  const ahead = Math.abs(uy) > 0.85
    ? at(ax - w / 2, uy > 0 ? ay : ay - h, 'center')
    : ux >= 0 ? at(ax, ay - h / 2, 'left') : at(ax - w, ay - h / 2, 'right');
  const spots = [
    ahead,
    at(tip.x + 11, tip.y - h / 2, 'left'),
    at(tip.x - 11 - w, tip.y - h / 2, 'right'),
    at(tip.x - w / 2, tip.y - 11 - h, 'center'),
    at(tip.x - w / 2, tip.y + 11, 'center'),
  ];
  return (
    spots.find((s) => !labels.boxes.some((b) => overlaps(s, b)) && !labels.glyphs.some((b) => overlaps(s, b))) ||
    spots.find((s) => !labels.boxes.some((b) => overlaps(s, b))) ||
    null
  );
}

// An arrow's geometry in pixels at the current zoom: the line it follows (for
// hit testing), the shaft and the head as drawn, and its colour and dashes.
function arrowShape(e, angle) {
  const pts = arrowPoints(e, angle);
  const line = pts.slice();
  // Start just outside the launch symbol.
  const d0 = pts[1].subtract(pts[0]);
  const l0 = Math.hypot(d0.x, d0.y) || 1;
  pts[0] = pts[0].add(L.point((d0.x / l0) * 9, (d0.y / l0) * 9));
  const tip = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const dl = Math.hypot(tip.x - prev.x, tip.y - prev.y) || 1;
  const ux = (tip.x - prev.x) / dl;
  const uy = (tip.y - prev.y) / dl;
  const total = pts.reduce((sum, p, i) => (i ? sum + p.distanceTo(pts[i - 1]) : 0), 0);
  // The head never takes up more than about half a short arrow.
  const headLen = Math.min(12, Math.max(7, total * 0.5));
  const headHalf = headLen * 0.5;
  const back = L.point(tip.x - ux * headLen, tip.y - uy * headLen);
  return {
    line,
    shaft: [...pts.slice(0, -1), back],
    head: [tip, L.point(back.x - uy * headHalf, back.y + ux * headHalf), L.point(back.x + uy * headHalf, back.y - ux * headHalf)],
    tip,
    ux,
    uy,
    color: COLORS[TYPES[e.type].group],
    dash: e.type === 'uav' ? [7, 5] : e.target.uncertain || e.origin.inferred ? [2, 6] : null,
  };
}

// Where to name the sea, strait or direction an arrow heads for, unless the
// same name is already labelled nearby (newest arrows label first). Named
// places already have a label on the map. Zoomed far out there's no room.
function labelSpot(e, shape, labels, z) {
  if (e.target.kind === 'place' || z < 6) return null;
  const seen = labels.names.get(e.target.name) || [];
  if (seen.some((p) => p.distanceTo(shape.tip) < 120)) return null;
  const spot = placeLabel(shape.tip, shape.ux, shape.uy, e.target.name.length * 6.9 + 6, labels);
  if (!spot) return null;
  labels.names.set(e.target.name, [...seen, shape.tip]);
  labels.boxes.push(spot);
  return spot;
}

function drawArrow(e, opacity, labels, angle) {
  const z = map.getZoom();
  const s = arrowShape(e, angle);
  hitShapes.push({ e, pts: s.line });
  const ll = (arr) => arr.map((p) => map.unproject(p, z));
  const dashArray = s.dash ? s.dash.join(' ') : null;

  const group = L.featureGroup([
    L.polyline(ll(s.shaft), { pane: 'tracks', color: HALO, weight: 5, opacity: opacity * 0.85, lineCap: 'round', interactive: false }),
    L.polyline(ll(s.shaft), { pane: 'tracks', color: s.color, weight: 2.2, opacity, dashArray, lineCap: 'round', interactive: false }),
    L.polygon(ll(s.head), { pane: 'tracks', color: HALO, weight: 1.5, fillColor: s.color, fillOpacity: opacity, opacity: opacity * 0.85, interactive: false }),
    // Wide invisible line so the arrow is easy to hover and tap.
    L.polyline(ll(s.line), { pane: 'tracks', color: '#000', weight: 16, opacity: 0, lineCap: 'round' }),
  ]);
  group.bindTooltip(tipText(e), { className: 'trk-tip', sticky: true });
  group.on('click', pick);
  const out = { group, label: null };

  const spot = labelSpot(e, s, labels, z);
  if (!spot) return out;
  out.label = L.marker(map.unproject(L.point(spot.x0, spot.y0), z), {
    pane: 'arrowLabels',
    interactive: false,
    keyboard: false,
    opacity: Math.max(opacity, 0.75),
    icon: L.divIcon({ className: 'arrow-label', html: `<span style="text-align:${spot.align}">${esc(e.target.name)}</span>`, iconSize: [spot.x1 - spot.x0, spot.y1 - spot.y0], iconAnchor: [0, 0] }),
  });
  return out;
}

function tipText(e) {
  return `${fmtZ(e.t)} ${titleOf(e)}, ${routeText(e)}`;
}

function popupHtml(e) {
  const loc = placeOf(e);
  const route = e.target
    ? `${esc(e.origin.name)} to ${esc(e.target.name)}${e.target.bearing != null ? `, heading ${compass(e.target.bearing)}` : ''}`
    : esc(loc.name);
  const notes = [];
  if (e.origin?.inferred) notes.push('Launch site guessed from who fired it.');
  else if (loc.approx) notes.push('Position is approximate.');
  if (e.target?.uncertain) notes.push('The report says "possibly" about the direction.');
  const url = safeUrl(e.url);
  return `<div class="pop">
    <div class="pop-head">${glyphSvg(e.type)}<span>${esc(titleOf(e))}</span></div>
    <div class="pop-route">${route}</div>
    <div class="pop-time">${fmtZ(e.t)}, ${fmtTehran(e.t)} Tehran, ${esc(ago(e.t))}</div>
    <p class="pop-text">${esc(e.text)}</p>
    ${notes.length ? `<p class="pop-approx">${esc(notes.join(' '))}</p>` : ''}
    ${url ? `<a class="pop-link" href="${esc(url)}" target="_blank" rel="noopener">Open the post on Telegram</a>` : ''}
  </div>`;
}

// ── Clicking: one popup, shared by every report ──────────────────────
// A click picks up everything under it: symbols and arrows. One report opens
// straight away; several give a list to choose from.
const popup = L.popup({ maxWidth: 320, autoPanPaddingTopLeft: L.point(20, 170) });
popup.on('remove', () => {
  state.openId = null;
  state.choice = null;
  highlightFeed();
});

function distToLine(p, pts) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const d = pts[i].subtract(a);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / (d.x * d.x + d.y * d.y || 1)));
    best = Math.min(best, p.distanceTo(L.point(a.x + t * d.x, a.y + t * d.y)));
  }
  return best;
}

function reportsAt(latlng) {
  const p = map.project(latlng, map.getZoom());
  const ids = new Set();
  for (const h of hitShapes) {
    if (h.p ? h.p.distanceTo(p) <= 12 : distToLine(p, h.pts) <= 8) ids.add(h.e.id);
  }
  return state.events.filter((e) => ids.has(e.id)).sort((a, b) => b.t - a.t);
}

function pick(ev) {
  L.DomEvent.stop(ev);
  const found = reportsAt(ev.latlng);
  if (found.length === 1) openEvent(found[0].id, false);
  else if (found.length > 1) showChoice(ev.latlng, found.map((e) => e.id));
}

// Buttons inside the popup swap its content, which takes the clicked button off
// the page mid-click. Leaflet would then read the click as one on the map and
// close the popup, so it must not get past the button.
function onTap(button, fn) {
  button.addEventListener('click', (ev) => {
    L.DomEvent.stopPropagation(ev);
    fn();
  });
}

function showChoice(latlng, ids) {
  const list = ids.map((id) => state.events.find((e) => e.id === id)).filter(Boolean);
  state.choice = { latlng, ids };
  state.openId = null;
  highlightFeed();
  const box = document.createElement('div');
  box.className = 'pick';
  const head = document.createElement('div');
  head.className = 'pick-head';
  head.textContent = `${list.length} reports here`;
  const ol = document.createElement('ol');
  ol.className = 'pick-list';
  for (const e of list) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pick-item';
    b.innerHTML = glyphSvg(e.type);
    const title = document.createElement('span');
    title.className = 'pick-title';
    title.textContent = `${titleOf(e)}, ${routeText(e)}`;
    const time = document.createElement('span');
    time.className = 'pick-time';
    time.textContent = `${fmtZ(e.t)}  ${fmtTehran(e.t)} Tehran`;
    b.append(title, time);
    onTap(b, () => openEvent(e.id, false, { fromChoice: true }));
    li.append(b);
    ol.append(li);
  }
  box.append(head, ol);
  popup.setLatLng(latlng).setContent(box).openOn(map);
}

function reportContent(e) {
  const box = document.createElement('div');
  if (state.choice) {
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'pick-back';
    back.textContent = `Back to the ${state.choice.ids.length} reports here`;
    const { latlng, ids } = state.choice;
    onTap(back, () => showChoice(latlng, ids));
    box.append(back);
  }
  box.insertAdjacentHTML('beforeend', popupHtml(e));
  return box;
}

function openEvent(id, fly, { fromChoice = false } = {}) {
  const e = state.events.find((x) => x.id === id);
  if (!e) return;
  if (!fromChoice) state.choice = null;
  state.openId = id;
  highlightFeed();
  const loc = placeOf(e);
  const show = () => popup.setLatLng([loc.lat, loc.lon]).setContent(reportContent(e)).openOn(map);
  if (fly) {
    map.flyTo([loc.lat, loc.lon], Math.max(map.getZoom(), 8), { duration: 0.6 });
    map.once('moveend', show);
  } else {
    show();
  }
}

function renderMap() {
  overlay.clearLayers();
  hitShapes = [];
  const vis = visibleEvents();
  const W = windowMs();
  const z = map.getZoom();
  const pulse = state.live || state.playing;
  const fade = (t) => 1 - 0.55 * Math.min(1, (state.cursor - t) / W);

  // One arrow per report. Launches on the same line fan out around it.
  const angleOf = new Map();
  for (const line of linesOf(vis)) fanAngles(line.length).forEach((a, i) => angleOf.set(line[i].id, a));

  // Newest arrows pick label spots first; arrows are added oldest first so
  // newer ones sit on top.
  const glyphs = vis.map((e) => {
    const p = map.project([placeOf(e).lat, placeOf(e).lon], z);
    return { x0: p.x - 10, x1: p.x + 10, y0: p.y - 10, y1: p.y + 10 };
  });
  const labels = { names: new Map(), boxes: [], glyphs };
  const drawn = vis
    .filter((e) => e.origin && e.target)
    .reverse()
    .map((e) => drawArrow(e, fade(e.t), labels, angleOf.get(e.id) || 0));
  drawn.reverse().forEach((d) => overlay.addLayer(d.group));
  drawn.forEach((d) => d.label && overlay.addLayer(d.label));

  vis.forEach((e, i) => {
    const age = state.cursor - e.t;
    const loc = placeOf(e);
    const fresh = pulse && age <= 10 * MIN;
    hitShapes.push({ e, p: map.project([loc.lat, loc.lon], z) });
    const marker = L.marker([loc.lat, loc.lon], {
      icon: L.divIcon({ className: `glyph${fresh ? ' is-fresh' : ''}`, html: glyphSvg(e.type), iconSize: [18, 18], iconAnchor: [9, 9] }),
      opacity: fade(e.t),
      // Launch symbols sit on top, so an arrow never seems to start from something else.
      zIndexOffset: (TYPES[e.type].group === 'launch' ? 1000 : 0) + i,
      keyboard: false,
    });
    if (fresh) marker.on('add', () => marker.getElement()?.style.setProperty('--pulse', COLORS[TYPES[e.type].group]));
    marker.bindTooltip(tipText(e), { className: 'trk-tip', direction: 'top', offset: [0, -10] });
    marker.on('click', pick);
    overlay.addLayer(marker);
  });

  // A report that has left the time window takes its popup with it.
  const shown = new Set(vis.map((e) => e.id));
  if (state.openId && !shown.has(state.openId)) map.closePopup(popup);
  else if (state.choice && !state.choice.ids.some((id) => shown.has(id))) map.closePopup(popup);
}

function fitToReports(force) {
  const pts = visibleEvents().flatMap((e) => [placeOf(e), e.target]).filter(Boolean);
  const all = pts.length ? pts : state.events.map(placeOf);
  if (!all.length) return;
  const bounds = L.latLngBounds(all.map((p) => [p.lat, p.lon]));
  const narrow = window.innerWidth <= 760;
  map.fitBounds(bounds.pad(0.15), { maxZoom: force ? 9 : 8, paddingTopLeft: [20, narrow ? 120 : 150], paddingBottomRight: [20, 20] });
}

// ── Filters ───────────────────────────────────────────────────────────
const filtersEl = document.getElementById('filters');
function renderFilters() {
  const counts = {};
  const inWindow = state.events.filter((e) => e.t <= state.cursor && e.t > state.cursor - windowMs());
  for (const e of inWindow) counts[e.type] = (counts[e.type] || 0) + 1;
  const present = Object.keys(TYPES).filter((k) => counts[k] || state.events.some((e) => e.type === k));
  filtersEl.replaceChildren(
    ...present.map((k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.dataset.type = k;
      b.setAttribute('aria-pressed', String(state.filters.has(k)));
      b.innerHTML = `${glyphSvg(k)}<span>${esc(TYPES[k].label)}</span><span class="n">${counts[k] || 0}</span>`;
      return b;
    }),
  );
}
filtersEl.addEventListener('click', (ev) => {
  const b = ev.target.closest('.chip');
  if (!b) return;
  const k = b.dataset.type;
  if (state.filters.has(k)) state.filters.delete(k);
  else state.filters.add(k);
  render();
});

// ── Feed ──────────────────────────────────────────────────────────────
const feedEl = document.getElementById('feed');
function renderFeed() {
  const vis = visibleEvents().slice().reverse();
  const title = document.getElementById('panelTitle');
  const span = `${state.windowH} hour${state.windowH > 1 ? 's' : ''}`;
  title.textContent = `${vis.length} report${vis.length === 1 ? '' : 's'} in ${state.live ? 'the last' : 'the'} ${span}${state.live ? '' : ` to ${fmtZ(state.cursor)}`}`;
  document.getElementById('panelToggleCount').textContent = String(vis.length);
  if (!vis.length) {
    const li = document.createElement('li');
    li.className = 'feed-empty';
    li.textContent = state.events.length
      ? `Nothing reported in this ${span}. Pick a longer window or drag the timeline back.`
      : `No reports in ${RANGE_TEXT[state.rangeH]} yet.`;
    feedEl.replaceChildren(li);
    return;
  }
  feedEl.replaceChildren(
    ...vis.map((e) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'feed-item';
      b.dataset.id = e.id;
      b.innerHTML = glyphSvg(e.type);
      const t = document.createElement('span');
      t.className = 'feed-title';
      t.textContent = `${titleOf(e)}, ${routeText(e)}`;
      const time = document.createElement('span');
      time.className = 'feed-time';
      time.textContent = `${fmtZ(e.t)}  ${fmtTehran(e.t)} Tehran`;
      const text = document.createElement('span');
      text.className = 'feed-text';
      text.textContent = e.text;
      b.append(t, time, text);
      li.append(b);
      return li;
    }),
  );
  highlightFeed();
}
function highlightFeed() {
  feedEl.querySelectorAll('.feed-item').forEach((b) => b.classList.toggle('is-active', b.dataset.id === state.openId));
}
feedEl.addEventListener('click', (ev) => {
  const b = ev.target.closest('.feed-item');
  if (!b) return;
  if (window.innerWidth <= 760) setPanel(false);
  openEvent(b.dataset.id, true);
});

function renderUnmapped() {
  const box = document.getElementById('unmapped');
  const list = state.unmapped;
  box.hidden = !list.length;
  if (!list.length) return;
  document.getElementById('unmappedSummary').textContent = `${list.length} report${list.length === 1 ? '' : 's'} with no place we could map`;
  document.getElementById('unmappedList').replaceChildren(
    ...list.slice().reverse().map((e) => {
      const li = document.createElement('li');
      li.textContent = `${fmtZ(Date.parse(e.time))} ${e.text}`;
      return li;
    }),
  );
}

// ── Timeline strip ────────────────────────────────────────────────────
const track = document.getElementById('track');
const strip = document.getElementById('strip');
const scrub = document.getElementById('scrub');
const tip = document.getElementById('tip');

function renderStrip() {
  const w = track.clientWidth;
  const h = track.clientHeight;
  if (!w || !h) return;
  const span = state.end - state.start;
  const x = (t) => ((t - state.start) / span) * w;
  const base = h - 1;
  const top = 15;
  let svg = '<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#132430"/><line x1="0" y1="0" x2="0" y2="6" stroke="#27404f" stroke-width="2"/></pattern></defs>';
  const { ticks } = stripTicks(state.start, state.end, w);
  for (const tk of ticks) {
    const xi = x(tk.t).toFixed(1);
    svg += `<line class="hour" x1="${xi}" x2="${xi}" y1="${tk.major ? top - 2 : base - 6}" y2="${base}"/>`;
    if (tk.text) svg += `<text class="hour-label" x="${xi}" y="10" text-anchor="middle">${esc(tk.text)}</text>`;
  }
  // Older reports still being read from the channel.
  const loadedFrom = historyFrom();
  if (loadedFrom > state.start + MIN) {
    const xl = Math.min(w, x(loadedFrom));
    svg += `<rect class="not-loaded" x="0" y="${top}" width="${xl.toFixed(1)}" height="${base - top}"><title>Still loading these reports</title></rect>`;
    if (xl > 90) svg += `<text class="not-loaded-label" x="${(xl / 2).toFixed(1)}" y="${(top + base) / 2 + 4}" text-anchor="middle">Loading…</text>`;
  }
  const x0 = Math.max(0, x(state.cursor - windowMs()));
  const x1 = x(state.cursor);
  svg += `<rect class="window" x="${x0.toFixed(1)}" y="${top}" width="${Math.max(0, x1 - x0).toFixed(1)}" height="${base - top}"/>`;
  svg += `<line class="baseline" x1="0" x2="${w}" y1="${base}" y2="${base}"/>`;
  for (const e of state.events) {
    if (!state.filters.has(e.type)) continue;
    const g = TYPES[e.type]?.group || 'other';
    const th = Math.min(TICK_HEIGHT[g], base - top);
    const inside = e.t <= state.cursor && e.t > state.cursor - windowMs();
    svg += `<rect x="${(x(e.t) - 1).toFixed(1)}" y="${(base - th).toFixed(1)}" width="2" height="${th}" rx="1" fill="${COLORS[g]}" fill-opacity="${inside ? 1 : 0.4}"/>`;
  }
  svg += `<line class="cursor" x1="${x1.toFixed(1)}" x2="${x1.toFixed(1)}" y1="${top - 4}" y2="${base}"/><circle class="knob" cx="${x1.toFixed(1)}" cy="${top - 4}" r="4"/>`;
  strip.setAttribute('viewBox', `0 0 ${w} ${h}`);
  strip.innerHTML = svg;

  scrub.max = String(Math.round(span / MIN));
  scrub.value = String(Math.round((state.cursor - state.start) / MIN));
  scrub.setAttribute('aria-valuetext', `${fmtZ(state.cursor)}, ${fmtTehran(state.cursor)} Tehran time`);
}

scrub.addEventListener('input', () => {
  stopPlay();
  state.cursor = Math.min(state.end, state.start + Number(scrub.value) * MIN);
  state.live = state.cursor >= state.end - MIN;
  render();
});
scrub.addEventListener('pointermove', (ev) => {
  const r = track.getBoundingClientRect();
  const px = ev.clientX - r.left;
  const t = state.start + (px / r.width) * (state.end - state.start);
  const near = state.events
    .filter((e) => state.filters.has(e.type))
    .map((e) => ({ e, d: Math.abs(((e.t - t) / (state.end - state.start)) * r.width) }))
    .filter((o) => o.d <= 6)
    .sort((a, b) => a.d - b.d);
  if (!near.length) { tip.hidden = true; return; }
  const e = near[0].e;
  const more = near.length > 1 ? ` (+${near.length - 1} more)` : '';
  tip.textContent = `${fmtZ(e.t)} ${titleOf(e)}, ${routeText(e)}${more}`;
  tip.style.left = `${Math.min(Math.max(px, 120), r.width - 120)}px`;
  tip.hidden = false;
});
scrub.addEventListener('pointerleave', () => { tip.hidden = true; });

// ── Range, window, live, play ─────────────────────────────────────────
const rangeSel = document.getElementById('range');
rangeSel.addEventListener('change', () => {
  state.rangeH = Number(rangeSel.value);
  if (!state.playing) playBtn.setAttribute('aria-label', `Play ${RANGE_TEXT[state.rangeH]}`);
  updateRange();
  render();
});
const windowBtns = document.querySelectorAll('.tl-window button');
windowBtns.forEach((b) => b.addEventListener('click', () => { state.windowH = Number(b.dataset.hours); render(); }));
const liveBtn = document.getElementById('live');
liveBtn.addEventListener('click', () => {
  stopPlay();
  state.live = !state.live || state.cursor < state.end - MIN;
  if (state.live) state.cursor = state.end;
  render();
});

const playBtn = document.getElementById('play');
let rafId = null;
let lastFrame = 0;
function frame(now) {
  const dt = now - lastFrame;
  lastFrame = now;
  state.cursor += (dt / 1000) * ((state.end - state.start) / PLAY_SECONDS[state.rangeH]);
  if (state.cursor >= state.end) {
    state.cursor = state.end;
    state.live = true;
    stopPlay();
    render();
    return;
  }
  render();
  rafId = requestAnimationFrame(frame);
}
function startPlay() {
  state.playing = true;
  state.live = false;
  if (state.cursor >= state.end - MIN) state.cursor = state.start;
  playBtn.classList.add('is-playing');
  playBtn.setAttribute('aria-label', 'Pause');
  lastFrame = performance.now();
  rafId = requestAnimationFrame(frame);
}
function stopPlay() {
  if (!state.playing) return;
  state.playing = false;
  cancelAnimationFrame(rafId);
  playBtn.classList.remove('is-playing');
  playBtn.setAttribute('aria-label', `Play ${RANGE_TEXT[state.rangeH]}`);
}
playBtn.addEventListener('click', () => (state.playing ? stopPlay() : startPlay()));

// ── GIF ───────────────────────────────────────────────────────────────
// Plays any stretch of up to 30 days as an animated GIF: the map as it is on
// screen (view, style, report types) is copied into a canvas once, then the
// reports are drawn over it frame by frame and the frames encoded.
const FPS = 10;
const MAX_GIF = 30 * DAY;
const gifDialog = document.getElementById('gif');
const gifForm = document.getElementById('gifForm');
const gifEls = Object.fromEntries(
  ['Dates', 'From', 'To', 'Note', 'Make', 'Progress', 'Bar', 'Status', 'Result', 'Img', 'Caption', 'Save'].map((k) => [k.toLowerCase(), document.getElementById(`gif${k}`)]),
);
let gifJob = null;
let gifUrl = null;

const toInput = (ms) => new Date(ms).toISOString().slice(0, 16);
const fromInput = (v) => (v ? Date.parse(`${v}:00Z`) : NaN);
const stamp = (ms) => `${new Date(ms).toISOString().slice(0, 16).replace('T', '-').replace(':', '')}Z`;

function gifSize(long) {
  const size = map.getSize();
  const scale = long / Math.max(size.x, size.y);
  return { W: Math.round(size.x * scale), H: Math.round(size.y * scale), scale };
}

function gifChoice() {
  const f = gifForm.elements;
  const period = f.period.value;
  const end = period === 'custom' ? fromInput(gifEls.to.value) : state.end;
  const start = period === 'custom' ? fromInput(gifEls.from.value) : end - Number(period) * HOUR;
  let error = null;
  if (!Number.isFinite(start) || !Number.isFinite(end)) error = 'Pick a start and an end.';
  else if (end <= start) error = 'The end has to come after the start.';
  else if (end - start > MAX_GIF) error = 'Pick 30 days or less.';
  else if (end - start < HOUR) error = 'Pick at least an hour.';
  return { start, end, seconds: Number(f.seconds.value), long: Number(f.size.value), error };
}

const gifEvents = (start, end) => state.events.filter((e) => state.filters.has(e.type) && e.t >= start && e.t <= end);

function renderGifNote() {
  gifEls.dates.hidden = gifForm.elements.period.value !== 'custom';
  const c = gifChoice();
  gifEls.make.disabled = !!gifJob || !!c.error;
  if (c.error) {
    gifEls.note.innerHTML = `<span class="warn">${esc(c.error)}</span>`;
    return;
  }
  const n = gifEvents(c.start, c.end).length;
  const plan = planFrames({ start: c.start, end: c.end, seconds: c.seconds, fps: FPS, windowMs: windowMs() });
  const { W, H } = gifSize(c.long);
  const text = `${n.toLocaleString('en-GB')} report${n === 1 ? '' : 's'}, ${dayText(c.start)} ${fmtZ(c.start)} to ${dayText(c.end)} ${fmtZ(c.end)}. ` +
    `Each one stays on screen for ${spanText(plan.trailMs)}. ${W} × ${H} pixels.`;
  const from = historyFrom();
  const warn = from > c.start ? ` Reports before ${dayText(from)} are still loading, so the start will look emptier than it should.` : '';
  gifEls.note.innerHTML = `${esc(text)}${warn ? `<span class="warn">${esc(warn)}</span>` : ''}`;
}

function openGifDialog() {
  stopPlay();
  const f = gifForm.elements;
  const match = [...f.period].find((r) => r.value === String(state.rangeH) && !r.disabled);
  if (match) match.checked = true;
  if (!gifEls.from.value) {
    gifEls.from.value = toInput(state.end - 7 * DAY);
    gifEls.to.value = toInput(state.end);
  }
  gifEls.from.max = gifEls.to.max = toInput(state.end);
  if (!gifJob) gifEls.progress.hidden = true;
  renderGifNote();
  gifDialog.showModal();
}

gifForm.addEventListener('input', renderGifNote);
gifForm.addEventListener('change', renderGifNote);
// Nothing here is sent anywhere: Enter in a date box shouldn't do anything.
gifForm.addEventListener('submit', (ev) => ev.preventDefault());
document.getElementById('gifClose').addEventListener('click', () => gifDialog.close());
gifDialog.addEventListener('close', () => {
  if (gifJob) gifJob.cancelled = true;
});
gifEls.make.addEventListener('click', makeGif);

async function makeGif() {
  const c = gifChoice();
  if (c.error || gifJob) return;
  const job = { cancelled: false };
  gifJob = job;
  gifEls.make.disabled = true;
  gifEls.result.hidden = true;
  gifEls.progress.hidden = false;
  gifEls.bar.value = 0;
  gifEls.status.textContent = 'Getting the map ready…';
  try {
    const out = await renderGif(c, job, (done, total) => {
      gifEls.bar.value = done / total;
      gifEls.status.textContent = `Drawing frame ${done} of ${total}`;
    });
    if (!out) return;
    if (gifUrl) URL.revokeObjectURL(gifUrl);
    gifUrl = URL.createObjectURL(out.blob);
    gifEls.img.src = gifUrl;
    gifEls.img.alt = `Animated map of reports from ${dayText(c.start)} to ${dayText(c.end)}`;
    gifEls.save.href = gifUrl;
    gifEls.save.download = `iran-reports-${stamp(c.start)}-to-${stamp(c.end)}.gif`;
    const kb = out.blob.size / 1024;
    const weight = kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(kb))} KB`;
    gifEls.caption.textContent = `${out.W} × ${out.H} pixels, ${c.seconds} seconds, ${weight}.${out.note ? ` ${out.note}` : ''}`;
    gifEls.progress.hidden = true;
    gifEls.result.hidden = false;
  } catch (err) {
    gifEls.status.textContent = `Couldn't make the GIF (${err?.message || err}).`;
  } finally {
    if (gifJob === job) gifJob = null;
    renderGifNote();
  }
}

async function renderGif({ start, end, seconds, long }, job, progress) {
  await document.fonts?.ready;
  const { W, H, scale } = gifSize(long);
  const backdrop = await paintBase(W, H);
  const plan = planFrames({ start, end, seconds, fps: FPS, windowMs: windowMs() });
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const frame = {
    backdrop: backdrop.canvas, W, H, scale, start, end,
    z: map.getZoom(),
    origin: map.getPixelBounds().min,
    events: gifEvents(start, end),
    trail: plan.trailMs,
    credit: backdrop.credit,
  };
  const pixelsAt = (t) => {
    paintFrame(ctx, { ...frame, t });
    return ctx.getImageData(0, 0, W, H).data;
  };
  // Colours: from the bare map and a few frames spread across the period.
  const n = plan.times.length;
  const samples = [backdrop.pixels];
  for (let i = 0; i < 6; i++) samples.push(pixelsAt(plan.times[Math.round((i * (n - 1)) / 5)]));
  const palette = buildPalette(samples);
  const toIndex = makeMapper(palette);
  const gif = createGif({ width: W, height: H, palette });
  const indices = new Uint8Array(W * H);
  for (let i = 0; i < n; i++) {
    if (job.cancelled) return null;
    gif.addFrame(toIndex(pixelsAt(plan.times[i]), indices), plan.delays[i]);
    progress(i + 1, n);
    await new Promise((r) => setTimeout(r)); // let the progress bar move
  }
  return { blob: new Blob([gif.finish()], { type: 'image/gif' }), W, H, note: backdrop.note };
}

// The map without any reports, at GIF size. Copies the tiles on screen; if
// they can't be copied (or the plain map is showing), draws the coastline.
async function paintBase(W, H) {
  const size = map.getSize();
  const blank = () => {
    const c = document.createElement('canvas');
    c.width = size.x;
    c.height = size.y;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, size.x, size.y);
    return { c, ctx };
  };
  let full = null;
  let note = null;
  let credit = base === 'satellite' ? 'Imagery: Esri, Maxar, Earthstar Geographics' : 'Map: Esri, HERE, Garmin, OpenStreetMap contributors';
  if (base !== 'plain') {
    await tilesReady();
    const { c, ctx } = blank();
    drawTiles(ctx);
    try {
      ctx.getImageData(0, 0, 1, 1);
      full = c;
    } catch {
      note = "The map tiles couldn't be copied, so the GIF uses the plain map.";
    }
  }
  if (!full) {
    const { c, ctx } = blank();
    paintOutline(ctx);
    full = c;
    credit = 'Map: Natural Earth';
  }
  paintPins(full.getContext('2d'));
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const octx = out.getContext('2d', { willReadFrequently: true });
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(full, 0, 0, W, H);
  return { canvas: out, pixels: octx.getImageData(0, 0, W, H).data, note, credit };
}

function tilesReady() {
  const busy = BASES[base].filter((l) => l.isLoading?.());
  if (!busy.length) return Promise.resolve();
  const loaded = Promise.all(busy.map((l) => new Promise((r) => l.once('load', r))));
  return Promise.race([loaded, new Promise((r) => setTimeout(r, 8000))]);
}

function drawTiles(ctx) {
  const box = map.getContainer().getBoundingClientRect();
  for (const layer of BASES[base]) {
    const root = layer.getContainer?.();
    if (!root) continue;
    // Older zoom levels first, as on screen.
    const levels = [...root.querySelectorAll('.leaflet-tile-container')].sort((a, b) => (Number(a.style.zIndex) || 0) - (Number(b.style.zIndex) || 0));
    for (const level of levels) {
      for (const img of level.querySelectorAll('img.leaflet-tile-loaded')) {
        const r = img.getBoundingClientRect();
        if (r.right < box.left || r.left > box.right || r.bottom < box.top || r.top > box.bottom) continue;
        ctx.drawImage(img, r.left - box.left, r.top - box.top, r.width, r.height);
      }
    }
  }
}

function paintOutline(ctx) {
  if (!outlineGeo) return;
  ctx.fillStyle = OUTLINE.fillColor;
  ctx.strokeStyle = OUTLINE.color;
  ctx.lineWidth = 1;
  ctx.lineJoin = 'round';
  for (const f of outlineGeo.features) {
    const g = f.geometry;
    const polys = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [];
    ctx.beginPath();
    for (const poly of polys) {
      for (const ring of poly) {
        ring.forEach(([lon, lat], i) => {
          const p = map.latLngToContainerPoint([lat, lon]);
          if (i) ctx.lineTo(p.x, p.y);
          else ctx.moveTo(p.x, p.y);
        });
        ctx.closePath();
      }
    }
    ctx.fill('evenodd');
    ctx.stroke();
  }
}

// One frame: the map, then the arrows, symbols and labels of reports on
// screen at time t, faded by age as on the live map, then the clock and a
// strip of the whole period.
function paintFrame(ctx, f) {
  const { t, trail, z, origin, scale } = f;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.drawImage(f.backdrop, 0, 0);
  const vis = f.events.filter((e) => e.t <= t && e.t > t - trail);
  const fade = (e) => 1 - 0.55 * Math.min(1, (t - e.t) / trail);
  const at = (p) => p.subtract(origin); // map pixels -> screen pixels
  const project = (loc) => map.project([loc.lat, loc.lon], z);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  const angleOf = new Map();
  for (const line of linesOf(vis)) fanAngles(line.length).forEach((a, i) => angleOf.set(line[i].id, a));
  const glyphs = vis.map((e) => {
    const p = project(placeOf(e));
    return { x0: p.x - 10, x1: p.x + 10, y0: p.y - 10, y1: p.y + 10 };
  });
  const labels = { names: new Map(), boxes: [], glyphs };
  const arrows = vis
    .filter((e) => e.origin && e.target)
    .reverse() // newest pick label spots first
    .map((e) => {
      const shape = arrowShape(e, angleOf.get(e.id) || 0);
      return { e, shape, spot: labelSpot(e, shape, labels, z) };
    })
    .reverse(); // newest drawn last, on top
  for (const a of arrows) strokeArrow(ctx, a.shape, fade(a.e), at);
  const isLaunch = (e) => (TYPES[e.type].group === 'launch' ? 1 : 0);
  for (const e of vis.slice().sort((a, b) => isLaunch(a) - isLaunch(b) || a.t - b.t)) {
    const p = at(project(placeOf(e)));
    drawGlyph(ctx, e.type, p.x, p.y, fade(e));
  }
  for (const a of arrows) if (a.spot) drawLabel(ctx, a.e.target.name, a.spot, at, Math.max(fade(a.e), 0.75));

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  paintHud(ctx, f);
}

function strokeArrow(ctx, s, opacity, at) {
  const trace = (pts) => {
    ctx.beginPath();
    pts.map(at).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([]);
  ctx.globalAlpha = opacity * 0.85;
  ctx.strokeStyle = HALO;
  ctx.lineWidth = 5;
  trace(s.shaft);
  ctx.stroke();
  ctx.globalAlpha = opacity;
  ctx.strokeStyle = s.color;
  ctx.lineWidth = 2.2;
  ctx.setLineDash(s.dash || []);
  trace(s.shaft);
  ctx.stroke();
  ctx.setLineDash([]);
  trace(s.head);
  ctx.closePath();
  ctx.fillStyle = s.color;
  ctx.fill();
  ctx.globalAlpha = opacity * 0.85;
  ctx.strokeStyle = HALO;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

const PATHS = {};
function drawGlyph(ctx, type, x, y, alpha) {
  const t = TYPES[type] || TYPES.other;
  const c = COLORS[t.group];
  const path = (PATHS[t.shape] ||= new Path2D(SHAPES[t.shape]));
  ctx.save();
  ctx.translate(x - 9, y - 9);
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = HALO;
  ctx.lineWidth = t.fill ? 3.5 : 5;
  ctx.stroke(path);
  if (t.fill) {
    ctx.fillStyle = c;
    ctx.fill(path);
  } else {
    ctx.strokeStyle = c;
    ctx.lineWidth = 2.3;
    ctx.stroke(path);
  }
  if (t.shape === 'ring') {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(9, 9, 2, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.restore();
}

function haloText(ctx, text, x, y, colour, width = 3.5) {
  ctx.lineJoin = 'round';
  ctx.strokeStyle = HALO;
  ctx.lineWidth = width;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}

function drawLabel(ctx, text, spot, at, alpha) {
  const p = at(L.point(spot.x0, spot.y0));
  const w = spot.x1 - spot.x0;
  ctx.globalAlpha = alpha;
  ctx.font = `600 12.5px ${UI_FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = spot.align;
  const x = spot.align === 'left' ? p.x : spot.align === 'right' ? p.x + w : p.x + w / 2;
  haloText(ctx, text, x, p.y + 8, '#e3ebef');
  ctx.globalAlpha = 1;
}

function card(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
  ctx.fillStyle = 'rgba(14, 27, 38, 0.9)';
  ctx.fill();
  ctx.strokeStyle = '#27404f';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function paintHud(ctx, { W, H, t, start, end, events, credit }) {
  const u = Math.min(1.3, Math.max(0.8, Math.min(W, H * 1.4) / 720));
  const m = Math.round(10 * u);
  const pad = Math.round(10 * u);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Title and time, top left.
  const title = 'Iran reports map';
  const when = `${dayText(t)}, ${fmtZ(t)}`;
  const local = `${fmtTehran(t)} Tehran`;
  const f1 = `600 ${Math.round(13 * u)}px ${UI_FONT}`;
  const f2 = `700 ${Math.round(21 * u)}px ${UI_FONT}`;
  ctx.font = f1;
  const w1 = ctx.measureText(title).width;
  const w3 = ctx.measureText(local).width;
  ctx.font = f2;
  const w2 = ctx.measureText(when).width;
  const gap = 8 * u;
  const bw = Math.max(w1, w2 + gap + w3) + 2 * pad;
  const bh = Math.round(52 * u);
  card(ctx, m, m, bw, bh, 8 * u);
  ctx.font = f1;
  ctx.fillStyle = '#8fa5b1';
  ctx.fillText(title, m + pad, m + pad + 11 * u);
  ctx.font = f2;
  ctx.fillStyle = '#e3ebef';
  ctx.fillText(when, m + pad, m + bh - pad);
  ctx.font = f1;
  ctx.fillStyle = '#8fa5b1';
  ctx.fillText(local, m + pad + w2 + gap, m + bh - pad);

  // The whole period along the bottom: a tick per report, lit once it has
  // happened, and a line for now.
  const sh = Math.round(30 * u);
  const y0 = H - sh;
  ctx.fillStyle = 'rgba(14, 27, 38, 0.92)';
  ctx.fillRect(0, y0, W, sh);
  ctx.fillStyle = '#27404f';
  ctx.fillRect(0, y0, W, 1);
  const x = (ms) => m + ((ms - start) / (end - start)) * (W - 2 * m);
  const baseY = H - Math.round(5 * u);
  for (const e of events) {
    const g = TYPES[e.type]?.group || 'other';
    const th = Math.round(TICK_HEIGHT[g] * 0.45 * u);
    ctx.globalAlpha = e.t <= t ? 1 : 0.28;
    ctx.fillStyle = COLORS[g];
    ctx.fillRect(Math.round(x(e.t)), baseY - th, Math.max(1, Math.round(1.5 * u)), th);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#e3ebef';
  ctx.fillRect(Math.round(x(t) - u), y0 + Math.round(3 * u), Math.max(2, Math.round(2 * u)), sh - Math.round(6 * u));
  ctx.font = `500 ${Math.round(11 * u)}px ${UI_FONT}`;
  ctx.fillStyle = '#8fa5b1';
  ctx.fillText(dayText(start), m, y0 + Math.round(12 * u));
  ctx.textAlign = 'right';
  ctx.fillText(dayText(end), W - m, y0 + Math.round(12 * u));

  // Where it all comes from, bottom right above the strip.
  ctx.font = `500 ${Math.round(10.5 * u)}px ${UI_FONT}`;
  haloText(ctx, 'Unverified reports from shin_persian on Telegram', W - m, y0 - Math.round(19 * u), '#b5c6cf', 3);
  haloText(ctx, credit, W - m, y0 - Math.round(6 * u), '#b5c6cf', 3);
  ctx.textAlign = 'left';
}

// ── Highlighted places ────────────────────────────────────────────────
// Places the user pins by pasting coordinates. Kept in this browser, drawn in
// yellow under the reports, and copied into GIFs.
const PIN_KEY = 'iran-reports-map.pins';
const PIN_LABEL_ZOOM = 10; // closer in than this, names would run into each other
// The first places asked for; they show until removed.
const FIRST_PINS = [`25°40'35.05"N 57°50'16.71"E`, '25.707155656856514, 57.92270108324384'];
const PIN_RING = 'M5 12a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z';
const PIN_TICKS = 'M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4';

function loadPins() {
  try {
    const raw = localStorage.getItem(PIN_KEY);
    if (raw) return JSON.parse(raw).filter((p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lon));
  } catch {
    // Storage blocked or garbled: start from the first places.
  }
  return FIRST_PINS.map(parseCoords).map((p, i) => ({ id: `first-${i}`, ...p, name: '' }));
}
let pins = loadPins();
function savePins() {
  try {
    localStorage.setItem(PIN_KEY, JSON.stringify(pins));
  } catch {
    // Can't save in this browser (private mode); pins last until the page closes.
  }
}
const pinText = (p) => p.name || formatCoords(p);

const pinSvg = () =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="${HALO}" stroke-width="4.5" stroke-linecap="round"><path d="${PIN_RING}"/><path d="${PIN_TICKS}"/></g>` +
  `<g fill="none" stroke="${PIN}" stroke-width="2" stroke-linecap="round"><path d="${PIN_RING}"/><path d="${PIN_TICKS}"/></g>` +
  `<circle cx="12" cy="12" r="2.2" fill="${PIN}" stroke="${HALO}" stroke-width="1.2"/></svg>`;

const pinLayer = L.layerGroup().addTo(map);
const pinListEl = document.getElementById('pinList');
const pinMsg = document.getElementById('pinMsg');

function renderPins() {
  pinLayer.clearLayers();
  const named = map.getZoom() >= PIN_LABEL_ZOOM;
  for (const p of pins) {
    const tag = named ? `<span class="pin-tag">${esc(pinText(p))}</span>` : '';
    const m = L.marker([p.lat, p.lon], {
      pane: 'pins',
      keyboard: false,
      icon: L.divIcon({ className: 'pin-mark', html: pinSvg() + tag, iconSize: [24, 24], iconAnchor: [12, 12] }),
    });
    m.bindTooltip(esc(p.name ? `${p.name}, ${formatCoords(p)}` : `Highlighted place, ${formatCoords(p)}`), { className: 'trk-tip', direction: 'top', offset: [0, -12] });
    pinLayer.addLayer(m);
  }
  document.getElementById('pinsSummary').textContent = `Highlighted places${pins.length ? ` (${pins.length})` : ''}`;
  pinListEl.replaceChildren(
    ...pins.map((p) => {
      const li = document.createElement('li');
      const go = document.createElement('button');
      go.type = 'button';
      go.className = 'pin-go';
      go.innerHTML = pinSvg();
      const name = document.createElement('span');
      name.className = 'pin-name';
      name.textContent = pinText(p);
      go.append(name);
      if (p.name) {
        const where = document.createElement('span');
        where.className = 'pin-coords';
        where.textContent = formatCoords(p);
        go.append(where);
      }
      go.addEventListener('click', () => showPin(p));
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'pin-remove';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove ${pinText(p)}`);
      remove.addEventListener('click', () => {
        pins = pins.filter((x) => x !== p);
        savePins();
        renderPins();
        pinMsg.classList.remove('is-error');
        pinMsg.textContent = `Removed ${pinText(p)}.`;
      });
      li.append(go, remove);
      return li;
    }),
  );
}

function showPin(p) {
  if (window.innerWidth <= 760) setPanel(false);
  map.flyTo([p.lat, p.lon], Math.max(map.getZoom(), PIN_LABEL_ZOOM), { duration: 0.6 });
}

document.getElementById('pinForm').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const input = document.getElementById('pinInput');
  const nameInput = document.getElementById('pinName');
  const pos = parseCoords(input.value);
  pinMsg.classList.toggle('is-error', !pos);
  if (!pos) {
    pinMsg.textContent = input.value.trim()
      ? `Couldn't read that as a position. Try 25°40'35"N 57°50'16"E or 25.7072, 57.9227.`
      : 'Paste or type the coordinates first.';
    return;
  }
  // About 10 m apart or less counts as the same place.
  if (pins.some((p) => Math.abs(p.lat - pos.lat) < 1e-4 && Math.abs(p.lon - pos.lon) < 1e-4)) {
    pinMsg.classList.add('is-error');
    pinMsg.textContent = 'That place is already highlighted.';
    return;
  }
  const pin = { id: `p${Date.now().toString(36)}`, ...pos, name: nameInput.value.trim().slice(0, 60) };
  pins = [...pins, pin];
  savePins();
  renderPins();
  input.value = '';
  nameInput.value = '';
  pinMsg.textContent = `Highlighted ${pinText(pin)}.`;
  showPin(pin);
});
map.on('zoomend', renderPins);

// For GIFs: the pins as on screen, in screen pixels.
const PIN_PATHS = {};
function paintPins(ctx) {
  const named = map.getZoom() >= PIN_LABEL_ZOOM;
  PIN_PATHS.ring ||= new Path2D(PIN_RING);
  PIN_PATHS.ticks ||= new Path2D(PIN_TICKS);
  for (const p of pins) {
    const c = map.latLngToContainerPoint([p.lat, p.lon]);
    ctx.save();
    ctx.translate(c.x - 12, c.y - 12);
    ctx.lineCap = 'round';
    for (const [colour, width] of [[HALO, 4.5], [PIN, 2]]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.stroke(PIN_PATHS.ring);
      ctx.stroke(PIN_PATHS.ticks);
    }
    ctx.beginPath();
    ctx.arc(12, 12, 2.2, 0, 2 * Math.PI);
    ctx.fillStyle = PIN;
    ctx.fill();
    ctx.strokeStyle = HALO;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    if (named) {
      ctx.font = `600 12.5px ${UI_FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      haloText(ctx, pinText(p), c.x + 15, c.y, PIN);
    }
  }
}

// ── Panel (small screens) ─────────────────────────────────────────────
const panel = document.getElementById('panel');
const panelToggle = document.getElementById('panelToggle');
function setPanel(open) {
  panel.classList.toggle('is-open', open);
  panelToggle.setAttribute('aria-expanded', String(open));
}
panelToggle.addEventListener('click', () => setPanel(!panel.classList.contains('is-open')));
document.getElementById('panelClose').addEventListener('click', () => setPanel(false));

// ── Status, banner, render loop ───────────────────────────────────────
const statusEl = document.getElementById('status');
// How far back the server has read so far (it fills in older posts after
// starting up).
function historyFrom() {
  const h = state.data?.history;
  return h && !h.complete ? Date.parse(h.from) : -Infinity;
}

function renderStatus() {
  if (!state.data) return;
  const n = state.events.filter((e) => e.t >= state.start).length;
  const updated = state.data.lastRefresh ? `Updated ${ago(Date.parse(state.data.lastRefresh))}.` : 'Waiting for the first update.';
  const from = historyFrom();
  const loading = from > state.start ? ` Older reports are still loading (back to ${dayText(from)} so far).` : '';
  const tiles = tilesFailed && base === 'plain' ? " Map tiles didn't load, so this is the plain map." : '';
  statusEl.innerHTML = `<strong>${n.toLocaleString('en-GB')}</strong> mapped report${n === 1 ? '' : 's'} in ${RANGE_TEXT[state.rangeH]}. ${esc(updated)}${esc(loading)}${esc(tiles)}`;
}
function setBanner(text) {
  const b = document.getElementById('banner');
  b.hidden = !text;
  b.textContent = text || '';
}

let pending = false;
function render() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    windowBtns.forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.hours) === state.windowH)));
    liveBtn.setAttribute('aria-pressed', String(state.live));
    document.getElementById('clock').textContent = fmtZ(state.cursor);
    document.getElementById('clockLocal').textContent = `${fmtTehran(state.cursor)} Tehran`;
    renderFilters();
    renderMap();
    renderFeed();
    renderStrip();
    renderStatus();
  });
}

function updateRange() {
  const now = Math.floor(Date.now() / MIN) * MIN;
  state.end = now;
  state.start = now - state.rangeH * HOUR;
  if (state.live) state.cursor = state.end;
  state.cursor = Math.min(Math.max(state.cursor, state.start), state.end);
}

async function load() {
  try {
    const res = await fetch('api/events', { cache: 'no-store' });
    if (!res.ok) throw new Error(`server answered ${res.status}`);
    const data = await res.json();
    state.data = data;
    state.events = (data.events || []).map((e) => ({ ...e, t: Date.parse(e.time) })).sort((a, b) => a.t - b.t);
    state.unmapped = data.unmapped || [];
    const link = document.getElementById('sourceLink');
    if (safeUrl(data.channelUrl)) link.href = data.channelUrl;
    // Only offer ranges the server keeps.
    const keep = data.windowHours || 24;
    for (const o of rangeSel.options) o.disabled = Number(o.value) > keep;
    for (const r of gifForm.elements.period) if (r.value !== 'custom') r.disabled = Number(r.value) > keep;
    if (!state.playing) updateRange();
    setBanner(
      data.error
        ? `Couldn't reach Telegram on the last try (${data.error}).${data.lastRefresh ? ` Showing what was loaded ${ago(Date.parse(data.lastRefresh))}.` : ''}`
        : null,
    );
    renderUnmapped();
    render();
    if (!state.fitted && state.events.length) {
      state.fitted = true;
      requestAnimationFrame(() => fitToReports(false));
    }
  } catch (err) {
    setBanner("Can't reach the map server. Check that it's still running (npm start), then this page will catch up on its own.");
  }
  setTimeout(load, (state.data?.refreshSeconds || 60) * 1000);
}

map.on('zoomend', render);
window.addEventListener('resize', render);
setInterval(() => {
  if (!state.playing) updateRange();
  render();
}, 30000);
renderPins();
render();
load();
