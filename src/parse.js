import { ACTORS } from './gazetteer.js';
import { findPlaces, regionHints, toPoint, nearestSea, bearingDeg, destination } from './places.js';

const PERSIAN_MARK = 'ترجمه خودکار فارسی';
const TEHRAN_OFFSET_MIN = 3 * 60 + 30; // Iran Standard Time, no daylight saving since 2022
const DAY_MS = 86400000;

// ── English text ────────────────────────────────────────────────────────

// Posts are: "<author> ✓  @handle", the English report, then an automatic
// Persian translation. Keep the English lines only.
export function extractEnglish(text) {
  const english = String(text || '').split(PERSIAN_MARK)[0];
  let lines = english.split('\n').map((l) => l.trim());
  while (lines.length && !lines[0]) lines.shift();

  let author = null;
  const header = lines[0] || '';
  const handle = header.match(/@(\w+)/);
  if (handle) {
    author = handle[1];
    const sameLine = header.slice(header.indexOf(handle[0]) + handle[0].length).trim();
    lines = lines.slice(1);
    if (sameLine) lines.unshift(sameLine);
  }
  // Bilingual posts (Arabic/Hebrew + "English") keep only the English half.
  const englishAt = lines.findIndex((l) => /^english:?$/i.test(l));
  if (englishAt >= 0) lines = lines.slice(englishAt + 1);

  lines = lines.filter(
    (l) =>
      l &&
      /[A-Za-z0-9]/.test(l) &&
      !/^\[(?:delayed|ارسال)/i.test(l) &&
      !/^(?:https?:\/\/\S+\s*)+$/.test(l) &&
      !/^(?:[#@]\w+\s*)+$/.test(l) &&
      l.replace(/@\w+/g, '').replace(/[^A-Za-z0-9]/g, '') !== '' &&
      !/^click here/i.test(l),
  );
  return { author, lines };
}

// ── Times ───────────────────────────────────────────────────────────────

const ZULU_RE = /(?<![\d:])([01]\d|2[0-3]):?([0-5]\d)\s?[Zz]\b/g;
const CLOCK_RE = /(?<![\d:])([01]?\d|2[0-3]):([0-5]\d)(?![\d:]|\s?[Zz]\b)/g;

const SLACK_MS = 15 * 60000;

function onPostDay(minutesUtc, postedMs) {
  const d = new Date(postedMs);
  let ms = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + minutesUtc * 60000;
  // A report can't describe something well after it was posted: roll back a day.
  if (ms > postedMs + SLACK_MS) ms -= DAY_MS;
  return ms;
}

// A "Z" time that lands after the post was published is usually local time
// with the wrong suffix ("@ 2037Z" posted at 17:10Z means 20:37 Tehran). Use
// the local reading when it falls in the few hours before posting.
function zuluToMs(minutes, postedMs) {
  const d = new Date(postedMs);
  const sameDay = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + minutes * 60000;
  if (sameDay <= postedMs + SLACK_MS) return sameDay;
  const asLocal = onPostDay((minutes - TEHRAN_OFFSET_MIN + 1440) % 1440, postedMs);
  if (asLocal >= postedMs - 3 * 3600000) return asLocal;
  return sameDay - DAY_MS;
}

// Times written in a piece of text, as UTC milliseconds. Zulu times ("1849Z")
// win; otherwise bare clock times are Tehran local time.
function timesIn(text, postedMs) {
  const zulu = [...text.matchAll(ZULU_RE)].map((m) => zuluToMs(+m[1] * 60 + +m[2], postedMs));
  if (zulu.length) return zulu;
  return [...text.matchAll(CLOCK_RE)].map((m) => {
    const local = +m[1] * 60 + +m[2];
    return onPostDay((local - TEHRAN_OFFSET_MIN + 1440) % 1440, postedMs);
  });
}

function isTimeOnly(line) {
  const rest = line
    .replace(ZULU_RE, '')
    .replace(CLOCK_RE, '')
    .replace(/\b(?:local|time|tehran|irst|utc|gmt|now|just)\b/gi, '')
    .replace(/[@|/()\-–,:.\s]/g, '');
  return rest === '';
}

// ── Classification ──────────────────────────────────────────────────────

const LAUNCH_RE = /\b(?:launch(?:es|ed|ing)?(?!\s+(?:squads?|units?|sites?|pads?|platforms?|vehicles?|trucks?)\b)|took off|take off|fired)\b/i;
const MISSILE_RE = /\b(?:missiles?|rockets?|ballistic|projectiles?)\b/i;
const DRONE_RE = /\b(?:uavs?|drones?|shaheds?)\b/i;
const TRAJECTORY_RE = /\b(?:towards?|headed|directed|out to sea)\b/i;

const CATEGORIES = [
  ['launch', LAUNCH_RE],
  ['launch', MISSILE_RE],
  ['explosion', /\b(?:explosions?|blasts?|booms?|detonations?|thunderous|impacts?|struck|strikes?|hit|attack(?:ed|s)?|damaged?|shakes?)\b/i],
  ['airdefense', /\b(?:air[\s-]?defen[cs]es?|anti[\s-]aircraft|interceptors?|intercept(?:ed|ion|s)?|gunfire|firing)\b/i],
  ['airdefense', /\bAA\b/],
  ['jets', /\b(?:jets?|fighters?|aircraft|choppers?|helicopters?|f-1[56]s?|f-35s?|mig-\d+s?|usaf|bombers?)\b/i],
  ['drone', DRONE_RE],
  ['smoke', /\b(?:smoke|fires?|burning|flames?|ablaze)\b/i],
  ['maritime', /\b(?:vessels?|tankers?|ships?|boats?|m\/t|frigates?|destroyers?)\b/i],
  ['ground', /\b(?:armou?red vehicles?|trucks?|convoys?|launch (?:squad|unit)s?|bmps?|tanks|karrar|deployment|samand)\b/i],
];

function launchKind(s) {
  return DRONE_RE.test(s) && !MISSILE_RE.test(s) ? 'uav' : 'missile';
}

// What a sentence reports. The earliest event word decides ("Blast heard after
// the missile launch" is a blast), except that a launch with a direction
// ("…launched toward Riyadh") is always about the launch.
export function classify(s) {
  const launchAt = s.search(LAUNCH_RE);
  const towardAt = s.search(TRAJECTORY_RE);
  if (launchAt >= 0 && towardAt > launchAt) return launchKind(s);
  let best = null;
  for (const [type, re] of CATEGORIES) {
    const m = s.match(re);
    if (m && (!best || m.index < best.index)) best = { type, index: m.index };
  }
  if (!best) return null;
  if (best.type === 'launch') return launchKind(s);
  if (best.type === 'drone' && LAUNCH_RE.test(s)) return 'uav';
  if (best.type === 'smoke' && CATEGORIES[8][1].test(s)) return 'maritime';
  return best.type;
}

const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const COUNT_RE = /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:more\s+|additional\s+|other\s+)?(?:ballistic\s+)?(?:missiles?|rockets?|uavs?|drones?|launch(?:es)?|projectiles?)\b/i;

function countIn(s) {
  const m = s.match(COUNT_RE);
  if (!m) return null;
  const n = NUMBER_WORDS[m[1].toLowerCase()] ?? parseInt(m[1], 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

// ── Places in a sentence ────────────────────────────────────────────────

const TARGET_MARK_RE = /\b(?:towards?|headed(?:\s+out)?(?:\s+to(?:ward)?)?|directed(?:\s+out)?(?:\s+to(?:ward)?)?|out\s+to(?:ward)?)\b/i;
const SEA_RE = /\b(?:the\s+)?sea\b/i;
const DIRECTIONS = { north: 0, northeast: 45, east: 90, southeast: 135, south: 180, southwest: 225, west: 270, northwest: 315 };
const DIRECTION_RE = /^\s*(?:the\s+)?(north|south|east|west|northeast|northwest|southeast|southwest)(?:ern)?\b/i;

function mostSpecific(matches) {
  return matches.reduce((best, m) => (!best || m.place.rank < best.place.rank ? m : best), null);
}

// For "X happened in A" reports: the first place named, unless it is a
// province or country and something more specific follows, or it is a
// possessive ("Jask's Hara Forest").
function firstPlace(matches, s) {
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const possessive = /^['’]s\b/.test(s.slice(m.end));
    const broad = m.place.rank >= 4 && matches.slice(i + 1).some((n) => n.place.rank < 4);
    if ((possessive || broad) && i < matches.length - 1) continue;
    return m;
  }
  return null;
}

function launchPlaces(s, hints) {
  const mark = s.match(TARGET_MARK_RE);
  const cut = mark ? mark.index : s.length;
  const before = s.slice(0, cut);
  let after = mark ? s.slice(cut + mark[0].length) : '';

  // The launch site usually comes first ("from Jask toward the sea"), but not
  // always ("toward the sea from Jask").
  let originText = before;
  let fromAt = before.search(/\bfrom\b/i);
  const lateFrom = after.search(/\bfrom\b/i);
  if (fromAt < 0 && lateFrom >= 0) {
    originText = after.slice(lateFrom);
    after = after.slice(0, lateFrom);
    fromAt = 0;
  }
  let originMatches = findPlaces(originText, hints).filter((m) => m.place.kind === 'place');
  if (fromAt >= 0 && originMatches.some((m) => m.start > fromAt)) originMatches = originMatches.filter((m) => m.start > fromAt);
  const origin = mostSpecific(originMatches)?.place || null;

  let target = null;
  if (mark) {
    const uncertain = /\b(?:possibly|probably|likely|maybe)\s*$/i.test(before);
    const first = findPlaces(after, hints)[0];
    const dir = after.match(DIRECTION_RE);
    if (dir) target = { kind: 'direction', bearing: DIRECTIONS[dir[1].toLowerCase()], name: dir[1].toLowerCase() };
    else if (first && after.slice(0, first.start).trim().split(/\s+/).length <= 3) target = { kind: first.place.kind, place: first.place };
    else if (SEA_RE.test(after.slice(0, 20))) target = { kind: 'sea' };
    if (target && uncertain) target.uncertain = true;
  }
  return { origin, target };
}

function resolveTarget(t, origin) {
  if (!t) return null;
  const extra = t.uncertain ? { uncertain: true } : {};
  if (t.kind === 'sea') {
    if (!origin) return null;
    const sea = nearestSea(origin);
    return { ...sea, kind: 'water', bearing: Math.round(bearingDeg(origin, sea)), ...extra };
  }
  if (t.kind === 'direction') {
    if (!origin) return null;
    return { name: t.name, kind: 'direction', bearing: t.bearing, ...destination(origin, t.bearing, 60), ...extra };
  }
  if (t.kind === 'water' && t.place.aimNearest && origin) {
    const sea = nearestSea(origin, t.place.name);
    if (sea) return { ...sea, kind: 'water', bearing: Math.round(bearingDeg(origin, sea)), ...extra };
  }
  const pt = toPoint(t.place, { kind: t.kind, ...extra });
  if (origin) pt.bearing = Math.round(bearingDeg(origin, pt));
  return pt;
}

function actorFor(s) {
  const a = ACTORS.find((x) => x.pattern.test(s));
  return a ? { ...a.place, inferred: true } : null;
}

// ── Sentences ───────────────────────────────────────────────────────────

function sentences(line) {
  return line
    .replace(/\bU\.S\./g, 'US')
    .replace(/\b(Dec|Nov|Oct|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|No|St|Mt|approx)\./g, '$1')
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])|\s+\+\s+|;\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// ── Posts ───────────────────────────────────────────────────────────────

// Turn one channel post into zero or more map events.
export function parsePost(post) {
  const postedMs = Date.parse(post.postedAt);
  const { author, lines } = extractEnglish(post.text);
  const cleaned = lines.map((l) => l.replace(/https?:\/\/\S+/g, '').replace(/#(\w)/g, '$1').trim()).filter(Boolean);
  const full = cleaned.join('\n');
  const hints = regionHints(full);

  const geo = full.match(/geolocation:\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/i);
  const zuluAll = timesIn(full.replace(CLOCK_RE, ' '), postedMs);
  const postTimes = zuluAll.length ? zuluAll : timesIn(full, postedMs);
  const postTime = postTimes[0] ?? postedMs;

  const statements = [];
  for (const line of cleaned) {
    if (isTimeOnly(line) || /^geolocation:/i.test(line.replace(/^\W+/, ''))) continue;
    for (const s of sentences(line)) {
      // "Missile launch activity in Jask:" introduces a list; it isn't an event itself.
      const heading = /:\s*$/.test(s);
      statements.push({ text: s, type: heading ? null : classify(s) });
    }
  }

  // Places named on lines that report nothing ("Jask, Hormozgan Province,
  // Iran" or "Jask Recap so far today:") are the fallback for sentences that
  // name no place.
  let context = null;
  for (const st of statements) {
    if (st.type) continue;
    const m = mostSpecific(findPlaces(st.text, hints).filter((x) => x.place.kind === 'place'));
    if (m && (!context || m.place.rank < context.rank)) context = m.place;
  }

  const events = [];
  let last = null; // place of the previous sentence (may be a sea)
  let lastLand = null; // most recent land place named anywhere in the post
  const remember = (matches, chosen) => {
    if (chosen) last = chosen;
    const land = [...matches].reverse().find((m) => m.place.kind === 'place');
    if (chosen?.kind === 'place') lastLand = chosen;
    else if (land) lastLand = land.place;
  };
  let n = 0;
  for (const st of statements) {
    const s = st.text;
    const matches = findPlaces(s, hints);
    if (!st.type) {
      remember(matches, firstPlace(matches, s)?.place);
      continue;
    }
    const isLaunch = st.type === 'missile' || st.type === 'uav';
    let origin = null;
    let target = null;
    let location = null;

    if (isLaunch) {
      const lp = launchPlaces(s, hints);
      let o = lp.origin ? toPoint(lp.origin) : null;
      if (!o && lp.target) o = actorFor(s);
      // Launch sites are on land: inherit the last land place, never a sea.
      if (!o && (lastLand || context)) o = toPoint(lastLand || context);
      origin = o;
      target = resolveTarget(lp.target, origin);
      location = origin;
      if (lp.origin) remember(matches, lp.origin);
    } else {
      const m = firstPlace(matches, s);
      if (m) {
        location = toPoint(m.place);
        remember(matches, m.place);
      } else if (last || context) {
        location = toPoint(last || context);
      }
      if (geo) location = { name: location?.name || 'Geolocated', lat: +geo[1], lon: +geo[2] };
    }

    const own = timesIn(s, postedMs);
    const times = own.length ? own : [postTime];
    for (const t of times) {
      events.push({
        id: `${post.id}-${n++}`,
        postId: post.id,
        url: post.url,
        author,
        postedAt: new Date(postedMs).toISOString(),
        time: new Date(t).toISOString(),
        type: st.type,
        count: own.length > 1 ? null : countIn(s),
        origin,
        target,
        location,
        text: s,
        postText: cleaned.join('\n'),
      });
    }
  }
  return events;
}

// The channel sometimes reports the same thing twice (a quick post, then a
// recap). Merge events of the same type at the same place within 3 minutes.
export function dedupeEvents(events) {
  const kept = [];
  for (const e of events) {
    const place = (e.origin || e.location)?.name;
    const dup = kept.find(
      (k) =>
        k.type === e.type &&
        (k.origin || k.location)?.name === place &&
        Math.abs(Date.parse(k.time) - Date.parse(e.time)) <= 3 * 60000 &&
        (!k.target || !e.target || k.target.name === e.target.name) &&
        k.postId !== e.postId,
    );
    if (dup) {
      (dup.alsoIn ||= []).push(e.postId);
      if (!dup.target && e.target) dup.target = e.target;
    } else {
      kept.push({ ...e });
    }
  }
  return kept;
}
