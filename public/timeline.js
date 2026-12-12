// Time helpers for the timeline strip and for GIFs. Runs in the browser and
// in Node tests.

const MIN = 60000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const pad = (n) => String(n).padStart(2, '0');

export const dayText = (ms) => new Date(ms).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

const STEPS = [HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR, DAY, 2 * DAY, 7 * DAY];
// Weeks start on Monday; 1 Jan 1970 was a Thursday.
const offsetOf = (step) => (step === 7 * DAY ? 4 * DAY : 0);
const firstAfter = (t, step) => Math.ceil((t - offsetOf(step)) / step) * step + offsetOf(step);

// Ticks for a strip `width` px wide running from `start` to `end`: a light
// tick at least every 20px, and a major, labelled one at least every 80–90px
// (left unlabelled when too close to either end). Labels are
// hours ("06Z", with the day at midnight) or days ("Mon 7 Dec").
export function stripTicks(start, end, width) {
  const px = width / (end - start);
  const minor = STEPS.find((s) => s * px >= 20) ?? STEPS.at(-1);
  const label = STEPS.find((s) => s >= minor && s * px >= (s < DAY ? 90 : 80)) ?? STEPS.at(-1);
  const times = new Set();
  for (const step of [minor, label]) {
    for (let t = firstAfter(start, step); t <= end; t += step) times.add(t);
  }
  const ticks = [...times].sort((a, b) => a - b).map((t) => {
    const x = (t - start) * px;
    const onLabel = (t - offsetOf(label)) % label === 0;
    let text = null;
    if (onLabel && x >= 14 && x <= width - 14) {
      const hr = new Date(t).getUTCHours();
      text = label < DAY && hr !== 0 ? `${pad(hr)}Z` : dayText(t);
    }
    return { t, text, major: onLabel };
  });
  return { minor, label, ticks };
}

// When each frame of a GIF of `start`..`end` happens. `seconds` long at
// `fps`, with the last frame held. Each report stays on screen for the
// timeline's window, or longer if frames are so far apart a report would
// flash past between two of them.
export function planFrames({ start, end, seconds, fps = 10, windowMs, holdMs = 2000 }) {
  const n = Math.max(2, Math.round(seconds * fps));
  const stepMs = (end - start) / (n - 1);
  const times = Array.from({ length: n }, (_, i) => (i === n - 1 ? end : Math.round(start + stepMs * i)));
  const delay = Math.round(100 / fps);
  const delays = times.map((_, i) => (i === n - 1 ? Math.round(holdMs / 10) : delay));
  return { times, delays, stepMs, trailMs: Math.max(windowMs, 3 * stepMs) };
}

function about(value, unit) {
  const r = Math.max(1, Math.round(value));
  return `${Math.abs(value - r) > 0.05 ? 'about ' : ''}${r} ${unit}${r === 1 ? '' : 's'}`;
}

// "6 hours", "about 11 hours", "3 days".
export function spanText(ms) {
  if (ms < HOUR) return about(ms / MIN, 'minute');
  if (ms < 48 * HOUR) return about(ms / HOUR, 'hour');
  return about(ms / DAY, 'day');
}
