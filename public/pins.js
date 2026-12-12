// Reading and writing map positions for highlighted places. Runs in the
// browser and in Node tests.

// Reads one position from text as people paste it:
//   25°40'35.05"N 57°50'16.71"E     (degrees, minutes, seconds)
//   25.707155656856514, 57.92270108324384   (decimal, latitude first)
//   25.7072N 57.9227E, N 25 40 35 E 57 50 16, -33.86, -70.5 …
// Returns { lat, lon } or null if the text isn't exactly one position.
export function parseCoords(text) {
  const s = String(text ?? '').toUpperCase();
  // Numbers, lone hemisphere letters (not the S in "SITE") and separators.
  const tokens = s.match(/-?\d+(?:\.\d+)?|(?<![A-Z])[NSEW](?![A-Z])|[,;]/g) || [];
  const parts = [];
  let cur = null;
  const close = () => {
    if (cur?.nums.length) parts.push(cur);
    cur = null;
  };
  for (const tok of tokens) {
    if (tok === ',' || tok === ';') {
      close();
    } else if (/^[NSEW]$/.test(tok)) {
      if (!cur?.nums.length) {
        cur = { nums: [], hemi: tok }; // letter before the numbers
      } else if (cur.hemi) {
        close();
        cur = { nums: [], hemi: tok };
      } else {
        cur.hemi = tok; // letter after the numbers
        close();
      }
    } else {
      const n = Number(tok);
      // Minutes and seconds follow whole degrees (and whole minutes).
      const more = cur?.nums.length > 0 && cur.nums.length < 3 && cur.nums.every(Number.isInteger) && !tok.startsWith('-') && n < 60;
      if (cur?.nums.length && !more) close();
      cur ||= { nums: [], hemi: null };
      cur.nums.push(n);
    }
  }
  close();
  if (parts.length !== 2) return null;

  const isLon = (p) => p.hemi === 'E' || p.hemi === 'W';
  const isLat = (p) => p.hemi === 'N' || p.hemi === 'S';
  let [a, b] = parts;
  if (isLon(a) || isLat(b)) [a, b] = [b, a];
  if (isLon(a) || isLat(b)) return null; // two latitudes or two longitudes
  const value = (p) => {
    const [d, m = 0, sec = 0] = p.nums;
    if (m >= 60 || sec >= 60) return NaN;
    const negative = d < 0 || Object.is(d, -0) || p.hemi === 'S' || p.hemi === 'W';
    return (negative ? -1 : 1) * (Math.abs(d) + m / 60 + sec / 3600);
  };
  const lat = value(a);
  const lon = value(b);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

// "25.6764° N, 57.8380° E"
export function formatCoords({ lat, lon }) {
  return `${Math.abs(lat).toFixed(4)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(4)}° ${lon < 0 ? 'W' : 'E'}`;
}
