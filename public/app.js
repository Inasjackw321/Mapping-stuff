/* global L */
// Iran reports map: draws /api/events on a Leaflet map with a 24-hour scrubber.

const HOUR = 3600000;
const MIN = 60000;
const TEHRAN_OFFSET = 210 * MIN;
const PLAY_SECONDS = 40; // a full 24h plays in this long

const css = getComputedStyle(document.documentElement);
const COLORS = {
  launch: css.getPropertyValue('--c-launch').trim() || '#ff4f8b',
  impact: css.getPropertyValue('--c-impact').trim() || '#e97d24',
  air: css.getPropertyValue('--c-air').trim() || '#28acc8',
  other: css.getPropertyValue('--c-other').trim() || '#9aa7b0',
};
const HALO = css.getPropertyValue('--halo').trim() || '#071017';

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
const SHAPES = {
  triangle: '<path d="M9 2.2 15.9 14.8H2.1Z"/>',
  burst: `<path d="${starPath(9, 9, 8, 3.6, 8)}"/>`,
  cloud: '<path d="M5.4 14.2a3.4 3.4 0 0 1-.5-6.8 4.4 4.4 0 0 1 8.5 1.3 2.8 2.8 0 0 1-.3 5.5Z"/>',
  ring: '<circle cx="9" cy="9" r="6"/>',
  chevron: '<path d="M9 2 15.6 15.2 9 11.8 2.4 15.2Z"/>',
  diamond: '<path d="M9 2.2 15.8 9 9 15.8 2.2 9Z"/>',
  hull: '<path d="M2 9.6h14l-3 5.4H5Z"/>',
  square: '<path d="M4 4h10v10H4Z"/>',
  dot: '<circle cx="9" cy="9" r="4.2"/>',
};

function glyphSvg(type) {
  const t = TYPES[type] || TYPES.other;
  const c = COLORS[t.group];
  const shape = SHAPES[t.shape];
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
const fmtDay = (ms) => new Date(ms).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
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
  windowH: 6,
  live: true,
  playing: false,
  filters: new Set(Object.keys(TYPES).filter((k) => k !== 'other')),
  openId: null,
  fitted: false,
};
const windowMs = () => state.windowH * HOUR;
const visibleEvents = () => state.events.filter((e) => state.filters.has(e.type) && e.t <= state.cursor && e.t > state.cursor - windowMs());

// ── Map ───────────────────────────────────────────────────────────────
const map = L.map('map', { zoomControl: false, minZoom: 3, maxZoom: 12, worldCopyJump: true }).setView([27.6, 54.5], 6);
L.control.zoom({ position: 'topright' }).addTo(map);
map.createPane('outline').style.zIndex = 150;
map.createPane('tracks').style.zIndex = 450;

// Offline coastline/border layer under the tiles: visible if tiles fail to load.
fetch('data/region.geojson')
  .then((r) => (r.ok ? r.json() : null))
  .then((g) => g && L.geoJSON(g, { pane: 'outline', interactive: false, attribution: 'Natural Earth', style: { color: '#36536a', weight: 1, fillColor: '#1b2c38', fillOpacity: 1 } }).addTo(map))
  .catch(() => {});

const BASES = {
  dark: L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { subdomains: 'abcd', maxZoom: 19, attribution: '&copy; OpenStreetMap contributors &copy; CARTO' }),
  satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics' }),
};
let base = 'dark';
BASES.dark.addTo(map);

const MapButtons = L.Control.extend({
  options: { position: 'topright' },
  onAdd() {
    const div = L.DomUtil.create('div', 'map-switch');
    div.innerHTML = `
      <button type="button" class="map-btn" data-base="dark" aria-pressed="true">Map</button>
      <button type="button" class="map-btn" data-base="satellite" aria-pressed="false">Satellite</button>
      <button type="button" class="map-btn" data-fit>Fit reports</button>`;
    L.DomEvent.disableClickPropagation(div);
    div.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button');
      if (!btn) return;
      if (btn.dataset.fit !== undefined) return fitToReports(true);
      const next = btn.dataset.base;
      if (next === base) return;
      map.removeLayer(BASES[base]);
      BASES[next].addTo(map);
      base = next;
      div.querySelectorAll('[data-base]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.base === base)));
    });
    return div;
  },
});
new MapButtons().addTo(map);

const overlay = L.layerGroup().addTo(map);
const markersById = new Map();

// Arrows to a sea or a compass direction have a fixed on-screen length, so
// they read as "pointing that way" at any zoom. Arrows to a named place run
// all the way there (curved when long).
function arrowPoints(e, fanDeg, stack = 1) {
  const z = map.getZoom();
  const p0 = map.project([e.origin.lat, e.origin.lon], z);
  const pt = map.project([e.target.lat, e.target.lon], z);
  let v = pt.subtract(p0);
  let len = Math.hypot(v.x, v.y);
  if (len < 1) {
    const b = ((e.target.bearing ?? 180) * Math.PI) / 180;
    v = L.point(Math.sin(b), -Math.cos(b));
    len = 1;
  }
  const ux = v.x / len;
  const uy = v.y / len;
  if (e.target.kind === 'place') {
    if (len < 260) return [p0, pt];
    const mid = p0.add(pt).divideBy(2);
    const ctrl = L.point(mid.x - uy * len * 0.18, mid.y + ux * len * 0.18);
    const pts = [];
    for (let i = 0; i <= 32; i++) {
      const s = i / 32;
      pts.push(L.point((1 - s) ** 2 * p0.x + 2 * (1 - s) * s * ctrl.x + s * s * pt.x, (1 - s) ** 2 * p0.y + 2 * (1 - s) * s * ctrl.y + s * s * pt.y));
    }
    return pts;
  }
  const a = (fanDeg * Math.PI) / 180;
  const rx = ux * Math.cos(a) - uy * Math.sin(a);
  const ry = ux * Math.sin(a) + uy * Math.cos(a);
  // Stacked arrows get a little longer so their heads fan apart.
  const length = Math.min(Math.max(len, 52 + 5 * Math.min(stack - 1, 12)), 150);
  return [p0, L.point(p0.x + rx * length, p0.y + ry * length)];
}

function drawArrow(e, opacity, fan, labels) {
  const z = map.getZoom();
  const pts = arrowPoints(e, fan.deg, fan.n);
  // Start just outside the launch glyph.
  const d0 = pts[1].subtract(pts[0]);
  const l0 = Math.hypot(d0.x, d0.y) || 1;
  pts[0] = pts[0].add(L.point((d0.x / l0) * 9, (d0.y / l0) * 9));
  const tip = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const dx = tip.x - prev.x;
  const dy = tip.y - prev.y;
  const dl = Math.hypot(dx, dy) || 1;
  const ux = dx / dl;
  const uy = dy / dl;
  const back = L.point(tip.x - ux * 12, tip.y - uy * 12);
  const head = [tip, L.point(back.x - uy * 6.5, back.y + ux * 6.5), L.point(back.x + uy * 6.5, back.y - ux * 6.5)];
  const shaft = [...pts.slice(0, -1), back];
  const ll = (arr) => arr.map((p) => map.unproject(p, z));
  const color = COLORS[TYPES[e.type].group];
  const dashed = e.type === 'uav' ? '7 5' : e.target.uncertain || e.origin.inferred ? '2 6' : null;

  const group = L.featureGroup([
    L.polyline(ll(shaft), { pane: 'tracks', color: HALO, weight: 5.5, opacity: opacity * 0.85, lineCap: 'round', interactive: false }),
    L.polyline(ll(shaft), { pane: 'tracks', color, weight: 2.4, opacity, dashArray: dashed, lineCap: 'round', className: 'track' }),
    L.polygon(ll(head), { pane: 'tracks', color: HALO, weight: 1.5, fillColor: color, fillOpacity: opacity, opacity: opacity * 0.85 }),
  ]);
  group.bindTooltip(tipText(e), { className: 'trk-tip', sticky: true });
  group.on('click', () => openEvent(e.id, false));
  const out = { group, label: null };

  // One label per sea or direction (on its newest arrow), skipped if it
  // would sit on top of a label already drawn.
  if (labels && e.target.kind !== 'place' && !labels.names.has(e.target.name)) {
    const flip = ux < -0.2;
    const ax = tip.x + ux * 8;
    const ay = tip.y + uy * 8;
    const w = e.target.name.length * 6.6 + 8;
    const box = { x0: flip ? ax - w : ax, x1: flip ? ax : ax + w, y0: ay - 8, y1: ay + 8 };
    const clash = labels.boxes.some((b) => box.x0 < b.x1 && box.x1 > b.x0 && box.y0 < b.y1 && box.y1 > b.y0);
    if (clash) return out;
    labels.names.add(e.target.name);
    labels.boxes.push(box);
    const at = map.unproject(L.point(ax, ay), z);
    const label = L.marker(at, {
      pane: 'tracks',
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: `arrow-label${flip ? ' flip' : ''}`, html: `<span style="${flip ? 'position:absolute;right:0;' : ''}">${esc(e.target.name)}</span>`, iconSize: [0, 0], iconAnchor: [0, 7] }),
      opacity,
    });
    out.label = label;
  }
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

let rebuilding = false;
function renderMap() {
  rebuilding = true; // removing a marker closes its popup; keep openId while we rebuild
  overlay.clearLayers();
  rebuilding = false;
  markersById.clear();
  const vis = visibleEvents();
  const W = windowMs();
  const pulse = state.live || state.playing;

  // Repeated launches along the same line fan out a little so each one shows.
  const fans = new Map();
  for (const e of vis) {
    if (!e.target || !e.origin || e.target.kind === 'place') continue;
    const key = `${e.origin.name}|${e.target.name}`;
    if (!fans.has(key)) fans.set(key, []);
    fans.get(key).push(e);
  }
  const fanOf = new Map();
  for (const list of fans.values()) {
    const n = list.length;
    const step = Math.min(6, 40 / Math.max(1, n - 1));
    list.forEach((e, i) => fanOf.set(e.id, { deg: (i - (n - 1) / 2) * step, n }));
  }

  // Arrows are drawn newest first so the newest one claims each label.
  // They're added oldest first so newer arrows sit on top.
  const labels = { names: new Set(), boxes: [] };
  const drawn = [];
  for (let i = vis.length - 1; i >= 0; i--) {
    const e = vis[i];
    if (!e.target || !e.origin) continue;
    const age = state.cursor - e.t;
    drawn.push(drawArrow(e, 1 - 0.55 * Math.min(1, age / W), fanOf.get(e.id) || { deg: 0, n: 1 }, labels));
  }
  drawn.reverse().forEach((d) => overlay.addLayer(d.group));
  drawn.forEach((d) => d.label && overlay.addLayer(d.label));

  vis.forEach((e, i) => {
    const age = state.cursor - e.t;
    const opacity = 1 - 0.55 * Math.min(1, age / W);
    const loc = placeOf(e);
    const fresh = pulse && age <= 10 * MIN;
    const marker = L.marker([loc.lat, loc.lon], {
      icon: L.divIcon({ className: `glyph${fresh ? ' is-fresh' : ''}`, html: glyphSvg(e.type), iconSize: [18, 18], iconAnchor: [9, 9] }),
      opacity,
      zIndexOffset: i,
      keyboard: false,
      title: tipText(e),
    });
    if (fresh) marker.on('add', () => marker.getElement()?.style.setProperty('--pulse', COLORS[TYPES[e.type].group]));
    marker.bindPopup(() => popupHtml(e), { maxWidth: 320 });
    marker.bindTooltip(tipText(e), { className: 'trk-tip', direction: 'top', offset: [0, -10] });
    marker.on('popupopen', () => { state.openId = e.id; highlightFeed(); });
    marker.on('popupclose', () => { if (!rebuilding && state.openId === e.id) state.openId = null; highlightFeed(); });
    overlay.addLayer(marker);
    markersById.set(e.id, marker);
  });

  if (state.openId && markersById.has(state.openId)) {
    // Reopen without panning, so a background refresh doesn't move the map.
    const popup = markersById.get(state.openId).getPopup();
    popup.options.autoPan = false;
    markersById.get(state.openId).openPopup();
    popup.options.autoPan = true;
  }
}

function openEvent(id, fly) {
  const e = state.events.find((x) => x.id === id);
  if (!e) return;
  state.openId = id;
  const loc = placeOf(e);
  if (fly) {
    map.flyTo([loc.lat, loc.lon], Math.max(map.getZoom(), 8), { duration: 0.6 });
    map.once('moveend', () => markersById.get(id)?.openPopup());
  } else {
    markersById.get(id)?.openPopup();
  }
}

function fitToReports(force) {
  const pts = visibleEvents().flatMap((e) => [placeOf(e), e.target && e.target.kind === 'place' ? e.target : null]).filter(Boolean);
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
      : 'No reports in the last 24 hours yet.';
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
  let svg = '';
  const every = w < 420 ? 6 : 3;
  const firstHour = Math.ceil(state.start / HOUR) * HOUR;
  for (let t = firstHour; t <= state.end; t += HOUR) {
    const hr = new Date(t).getUTCHours();
    const xi = x(t).toFixed(1);
    svg += `<line class="hour" x1="${xi}" x2="${xi}" y1="${hr % every === 0 ? top - 2 : base - 6}" y2="${base}"/>`;
    if (hr % every === 0 && x(t) > 14 && x(t) < w - 14) {
      const label = hr === 0 ? fmtDay(t) : `${pad(hr)}Z`;
      svg += `<text class="hour-label" x="${xi}" y="10" text-anchor="middle">${esc(label)}</text>`;
    }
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

// ── Window, live, play ────────────────────────────────────────────────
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
  state.cursor += (dt / 1000) * ((24 * HOUR) / PLAY_SECONDS);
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
  playBtn.setAttribute('aria-label', 'Play the last 24 hours');
}
playBtn.addEventListener('click', () => (state.playing ? stopPlay() : startPlay()));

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
function renderStatus() {
  if (!state.data) return;
  const n = state.events.length;
  const updated = state.data.lastRefresh ? `Updated ${ago(Date.parse(state.data.lastRefresh))}.` : 'Waiting for the first update.';
  statusEl.innerHTML = `<strong>${n}</strong> mapped report${n === 1 ? '' : 's'} in the last ${state.data.windowHours} hours. ${esc(updated)}`;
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
  const hours = state.data?.windowHours || 24;
  state.end = now;
  state.start = now - hours * HOUR;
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
render();
load();
