import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractEnglish, parsePost, dedupeEvents } from '../src/parse.js';

// Build a post the way the channel formats them: author header, English body,
// then the automatic Persian translation.
function post(body, { id = 1000, postedAt = '2026-12-07T20:00:00+00:00', author = 'Shin ✓  @hey_itsmyturn', province = 'Hormozgan Province, Iran' } = {}) {
  const text = [
    author,
    '',
    body,
    province,
    '',
    '[Delayed Post via FromIran · 120-second delay]',
    'https://fromiran.sh1n.org/incidents/abc',
    '',
    'ترجمه خودکار فارسی',
    '',
    'شلیک موشک از جاسک به سمت دریا',
  ].join('\n');
  return { id, postedAt, text, url: `https://telegram.dog/shin_persian/${id}` };
}

const only = (events) => {
  assert.equal(events.length, 1, `expected 1 event, got ${events.length}: ${JSON.stringify(events.map((e) => e.type))}`);
  return events[0];
};

test('extractEnglish drops the author header, Persian translation, delay notice and links', () => {
  const { author, lines } = extractEnglish(post('Missile launch from Jask toward the sea\n22:19 local | 1849Z').text);
  assert.equal(author, 'hey_itsmyturn');
  assert.deepEqual(lines, ['Missile launch from Jask toward the sea', '22:19 local | 1849Z', 'Hormozgan Province, Iran']);
});

test('extractEnglish keeps only the English half of a bilingual Arabic post', () => {
  const text = 'المتحدث ✓  @CJFCSpox\n\nالتحالف:\nالدفاع الجوي اعترض\n\nEnglish\n\nThe Coalition:\nAir defenses intercepted a missile.\n\nترجمه خودکار فارسی\nائتلاف';
  const { lines } = extractEnglish(text);
  assert.deepEqual(lines, ['The Coalition:', 'Air defenses intercepted a missile.']);
});

test('a launch toward the sea from Jask points into the Gulf of Oman', () => {
  const e = only(parsePost(post('Missile launch from Jask toward the sea\n22:19 local | 1849Z', { postedAt: '2026-12-07T18:51:45+00:00' })));
  assert.equal(e.type, 'missile');
  assert.equal(e.origin.name, 'Jask');
  assert.equal(e.target.kind, 'water');
  assert.equal(e.target.name, 'Gulf of Oman');
  assert.ok(e.target.lat < e.origin.lat, 'sea point should be south of Jask');
  assert.equal(e.time, '2026-12-07T18:49:00.000Z');
});

test('a launch toward the Strait of Hormuz targets the strait', () => {
  const e = only(parsePost(post('02:04 local | 2234Z\nMissile launch from Qeshm toward the Strait of Hormuz.', { postedAt: '2026-12-07T22:39:33+00:00' })));
  assert.equal(e.type, 'missile');
  assert.equal(e.origin.name, 'Qeshm');
  assert.equal(e.target.name, 'Strait of Hormuz');
  assert.equal(e.target.kind, 'water');
  assert.equal(e.time, '2026-12-07T22:34:00.000Z');
});

test('the more specific of two launch-site names wins, and the missile count is read', () => {
  const e = only(parsePost(post('2 missiles launched from Ramkan, Qeshm island @ 2001Z')));
  assert.equal(e.origin.name, 'Ramkan, Qeshm');
  assert.equal(e.count, 2);
});

test('a possessive like "Qeshm Island\'s Nariman" resolves to Nariman', () => {
  const e = only(parsePost(post("15:30 Local time / 1200Z\n2 missiles launched from Qeshm Island's Nariman toward the Strait of Hormuz.")));
  assert.equal(e.origin.name, 'Nariman, Qeshm');
  assert.equal(e.target.name, 'Strait of Hormuz');
});

test('"headed out to sea" counts as a sea target', () => {
  const e = only(parsePost(post("Another missile launch from the direction of Jask's Hara Forest, headed out to sea.\n15:43 Local time / 1213Z")));
  assert.equal(e.origin.name, 'Hara Forest, Jask');
  assert.equal(e.target.kind, 'water');
});

test('written-out counts are read ("Two missiles")', () => {
  const e = only(parsePost(post('Two missiles were just launched from Kuhestak toward the Strait of Hormuz @ 11:26 | 0756Z')));
  assert.equal(e.count, 2);
  assert.equal(e.origin.name, 'Kuhestak');
});

test('a launch plus an explosion in another place become two events', () => {
  const events = parsePost(post('2 missiles launched from Sirik. An explosion was heard from the strait at the same time.\n23:05 local | 1935Z'));
  assert.equal(events.length, 2);
  const [launch, boom] = events;
  assert.equal(launch.type, 'missile');
  assert.equal(launch.origin.name, 'Sirik');
  assert.equal(launch.target, null);
  assert.equal(boom.type, 'explosion');
  assert.equal(boom.location.name, 'Strait of Hormuz');
  assert.equal(boom.time, launch.time);
});

test('a second sentence with no place inherits the first sentence\'s place', () => {
  const events = parsePost(post('23:44 local | 2014Z\nLoud explosion heard toward the Sirik coast. 1 missile launched at the same time.'));
  assert.equal(events.length, 2);
  assert.equal(events[0].type, 'explosion');
  assert.equal(events[0].location.name, 'Sirik');
  assert.equal(events[1].type, 'missile');
  assert.equal(events[1].origin.name, 'Sirik');
});

test('an explosion report is placed at the named town', () => {
  const e = only(parsePost(post('Explosion heard in Hendijan.\n01:57 local | 2227Z', { province: 'Khuzestan Province, Iran' })));
  assert.equal(e.type, 'explosion');
  assert.equal(e.location.name, 'Hendijan');
  assert.equal(e.origin, null);
});

test('AA activity at "Omidiyeh’s 5th Air Base" is air defence at the base', () => {
  const e = only(parsePost(post('Very intense AA activity at Omidiyeh’s 5th Air Base.\n01:17 local | 2147Z', { province: 'Khuzestan Province, Iran' })));
  assert.equal(e.type, 'airdefense');
  assert.equal(e.location.name, 'Omidiyeh 5th Air Base');
});

test('jet activity is classified as jets', () => {
  const e = only(parsePost(post('21:45 local | 1815Z\nIntense jet activity over Kuhestak.')));
  assert.equal(e.type, 'jets');
  assert.equal(e.location.name, 'Kuhestak');
});

test('a UAV launch is a drone launch, not a missile launch', () => {
  const e = only(parsePost(post('Launch of 2 UAVs from the 5th Fighter Base in Omidiyeh.\n22:25 Local time / 1855Z', { province: 'Khuzestan Province, Iran' })));
  assert.equal(e.type, 'uav');
  assert.equal(e.count, 2);
  assert.equal(e.origin.name, 'Omidiyeh 5th Air Base');
});

test('a Houthi launch toward Riyadh draws from Yemen to Riyadh', () => {
  const e = only(parsePost(post('Air defenses intercepted and destroyed a ballistic missile launched by the terrorist Houthi militia toward the Riyadh region.', { province: '' })));
  assert.equal(e.type, 'missile');
  assert.equal(e.origin.name, 'Yemen (Houthis)');
  assert.equal(e.origin.inferred, true);
  assert.equal(e.target.name, 'Riyadh');
  assert.equal(e.target.kind, 'place');
});

test('Sardasht in a Khuzestan post is the one near Behbahan', () => {
  const e = only(parsePost(post('Launch of 2 missiles heard from Sardasht.\n00:12 Local time / 2042Z', { province: 'Khuzestan Province, Iran' })));
  assert.equal(e.origin.name, 'Sardasht (Behbahan)');
});

test('Sardasht in a West Azerbaijan post is the north-western town', () => {
  const e = only(parsePost(post('Jet activity heard in Sardasht.\n00:12 Local time / 2042Z', { province: 'West Azerbaijan Province, Iran' })));
  assert.equal(e.location.name, 'Sardasht (West Azerbaijan)');
});

test('a Zulu time just before midnight on a post just after midnight is the previous day', () => {
  const e = only(parsePost(post('Missile launch from Jask @ 2358Z', { postedAt: '2026-12-08T00:05:00+00:00' })));
  assert.equal(e.time, '2026-12-07T23:58:00.000Z');
});

test('local Tehran time is converted to UTC when no Zulu time is given', () => {
  const e = only(parsePost(post('Missile launch from Jask.\n23:26 Local time', { postedAt: '2026-12-05T20:07:00+00:00' })));
  assert.equal(e.time, '2026-12-05T19:56:00.000Z');
});

test('with no time in the text, the post time is used', () => {
  const e = only(parsePost(post('Missile launch seen in Jask moments ago', { postedAt: '2026-12-04T14:24:00+00:00' })));
  assert.equal(e.time, '2026-12-04T14:24:00.000Z');
});

test('"toward the south of the city" becomes a southward direction arrow', () => {
  const e = only(parsePost(post('17:16 Local time / 1346Z\n2 missiles launched from Tang-e Kenesht, Kermanshah, toward the south of the city.', { province: 'Kermanshah Province, Iran' })));
  assert.equal(e.origin.name, 'Tang-e Kenesht, Kermanshah');
  assert.equal(e.target.kind, 'direction');
  assert.equal(e.target.bearing, 180);
});

test('a post with no event words produces no events', () => {
  assert.deepEqual(parsePost(post('Eisenkot has formally told President Herzog that he has succeeded in forming a government.', { province: '' })), []);
});

test('explicit geolocation coordinates override the gazetteer', () => {
  const e = only(parsePost(post('A Houthi attack damaged Al Faisaliah Tower in Riyadh, Saudi Arabia.\n📍 Geolocation: 24.69025, 46.68508', { province: '' })));
  assert.equal(e.type, 'explosion');
  assert.equal(e.location.lat, 24.69025);
  assert.equal(e.location.lon, 46.68508);
});

test('a recap post becomes one event per timed line, inheriting the header place', () => {
  const events = parsePost(post('Jask Recap so far today:\n14:00 | 1030Z explosion in Jask\n14:07 | 1037Z Missile launch\n14:20 | 1050Z Missile launch', { postedAt: '2026-12-05T13:43:00+00:00' }));
  assert.equal(events.length, 3);
  assert.deepEqual(events.map((e) => e.type), ['explosion', 'missile', 'missile']);
  assert.deepEqual(events.map((e) => e.time), ['2026-12-05T10:30:00.000Z', '2026-12-05T10:37:00.000Z', '2026-12-05T10:50:00.000Z']);
  assert.equal(events[1].origin.name, 'Jask');
});

test('several Zulu times in one sentence become one event each', () => {
  const events = parsePost(post('Air defenses activated 3 times in Qeshm: 21:47, 21:56 and 22:20 (1817Z, 1826Z and 1850Z)', { postedAt: '2026-12-04T18:56:00+00:00' }));
  assert.equal(events.length, 3);
  assert.ok(events.every((e) => e.type === 'airdefense' && e.location.name === 'Qeshm'));
  assert.deepEqual(events.map((e) => e.time.slice(11, 16)), ['18:17', '18:26', '18:50']);
});

test('an explosion heard after a launch is an explosion', () => {
  const e = only(parsePost(post('Blast sound heard after the missile launch from Jask\n20:25 local | 1655Z')));
  assert.equal(e.type, 'explosion');
  assert.equal(e.location.name, 'Jask');
});

test('a report with only a province line is placed at the province, marked approximate', () => {
  const e = only(parsePost(post('Cellular internet throttling + GPS Jamming in the area. Explosion heard.\n21:19 Local time / 1749Z', { province: 'Khuzestan Province, Iran' })));
  assert.equal(e.location.name, 'Khuzestan Province');
  assert.equal(e.location.approx, true);
});

test('dedupeEvents merges the same event reported twice within a few minutes', () => {
  const a = only(parsePost(post('UAV activity over Jask\n22:42 Local time / 1912Z', { id: 1 })));
  const b = only(parsePost(post('UAV heard overhead in Jask.\n22:42 Local time / 1912Z', { id: 2 })));
  const c = only(parsePost(post('UAV activity over Jask\n23:42 Local time / 2012Z', { id: 3 })));
  const out = dedupeEvents([a, b, c]);
  assert.equal(out.length, 2);
  assert.deepEqual(out[0].alsoIn, [2]);
});

test('"toward the sea from Jask" has Jask as the launch site, not the target', () => {
  const e = only(parsePost(post('Missile launch toward the sea from Jask @ 1406Z')));
  assert.equal(e.origin.name, 'Jask');
  assert.equal(e.target.name, 'Gulf of Oman');
});

test('"the Gulf of Oman" is not mistaken for the Persian Gulf', () => {
  const e = only(parsePost(post('14:04 Local time / 1034Z\n2 missiles launched from Kuhestak toward the Gulf of Oman.')));
  assert.equal(e.target.name, 'Gulf of Oman');
});

test('"toward" before the launch word is not a trajectory', () => {
  const e = only(parsePost(post('09:51 (0621Z): Explosion heard and smoke seen toward Hara Forest, followed seconds later by a missile launch.')));
  assert.equal(e.type, 'explosion');
  assert.equal(e.location.name, 'Hara Forest, Jask');
});

test('a "Z" time that is really local time (posted hours earlier) is read as local', () => {
  const e = only(parsePost(post('Jet activity over Jask @ 2037Z', { postedAt: '2026-12-07T17:10:25+00:00' })));
  assert.equal(e.time, '2026-12-07T17:07:00.000Z');
});

test('a line ending in a colon is a heading, not an event', () => {
  const events = parsePost(post('Missile launch activity in Jask:\n2 launches at 12:09 | 0849Z\n1 launch at 12:27 | 0857Z', { postedAt: '2026-12-03T11:10:00+00:00' }));
  assert.equal(events.length, 2);
  assert.deepEqual(events.map((e) => [e.origin.name, e.count, e.time.slice(11, 16)]), [['Jask', 2, '08:49'], ['Jask', 1, '08:57']]);
});

test('a launch never inherits a sea as its launch site', () => {
  const events = parsePost(post('23:59 Local time / 2029Z\n1 explosion in the Strait of Hormuz, heard as far away as Qeshm. 1 missile launched at the same time.'));
  assert.equal(events.length, 2);
  assert.equal(events[0].location.name, 'Strait of Hormuz');
  assert.equal(events[1].origin.name, 'Qeshm');
});

test('extractEnglish drops the trailing "𝕏 · @shin_persian" signature', () => {
  const { lines } = extractEnglish('Shin ✓  @hey_itsmyturn\n\nUAV over Jask\n\n𝕏  ·  @shin_persian');
  assert.deepEqual(lines, ['UAV over Jask']);
});

test('a launch toward a big sea points at the nearest open water, not the middle of the sea', () => {
  const e = only(parsePost(post('2 missiles launched from Kuhestak toward the Gulf of Oman.')));
  assert.equal(e.target.name, 'Gulf of Oman');
  assert.deepEqual([e.target.lat, e.target.lon], [25.95, 57.25]);
  assert.ok(e.target.bearing > 150 && e.target.bearing < 210, `bearing ${e.target.bearing} should be roughly south`);
});

test('a launch toward the Strait of Hormuz still aims at the strait itself', () => {
  const e = only(parsePost(post('Missile launch from Qeshm toward the Strait of Hormuz.')));
  assert.equal(e.target.name, 'Strait of Hormuz');
  assert.deepEqual([e.target.lat, e.target.lon], [26.57, 56.3]);
});
