// A small animated-GIF encoder. Runs in the browser and in Node tests.
//
// Colours: buildPalette() picks up to 255 colours from sample frames (median
// cut), makeMapper() turns RGBA pixels into palette indices. Index 255 is kept
// free and means "transparent".
//
// Frames: createGif() writes each frame as only the patch that changed since
// the last one, with unchanged pixels inside the patch left transparent, and
// folds a frame that didn't change at all into the one before. A map that
// mostly stands still then costs very little per frame.

const TRANSPARENT = 255;
const key15 = (r, g, b) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);

// Up to `maxColors` colours that best cover the pixels in `samples` (RGBA
// arrays). Returns a flat [r, g, b, r, g, b, …] array.
export function buildPalette(samples, maxColors = 255) {
  const count = new Float64Array(32768);
  const sum = new Float64Array(32768 * 3);
  for (const px of samples) {
    for (let i = 0; i < px.length; i += 4) {
      const k = key15(px[i], px[i + 1], px[i + 2]);
      count[k]++;
      sum[k * 3] += px[i];
      sum[k * 3 + 1] += px[i + 1];
      sum[k * 3 + 2] += px[i + 2];
    }
  }
  const entries = [];
  for (let k = 0; k < 32768; k++) {
    if (count[k]) entries.push({ c: [sum[k * 3] / count[k], sum[k * 3 + 1] / count[k], sum[k * 3 + 2] / count[k]], n: count[k] });
  }
  const describe = (list) => {
    const lo = [255, 255, 255];
    const hi = [0, 0, 0];
    let n = 0;
    for (const e of list) {
      n += e.n;
      for (let c = 0; c < 3; c++) {
        lo[c] = Math.min(lo[c], e.c[c]);
        hi[c] = Math.max(hi[c], e.c[c]);
      }
    }
    const ranges = hi.map((h, c) => h - lo[c]);
    const axis = ranges.indexOf(Math.max(...ranges));
    return { list, n, axis, score: list.length > 1 ? ranges[axis] * Math.sqrt(n) : -1 };
  };
  const boxes = entries.length ? [describe(entries)] : [];
  while (boxes.length < maxColors) {
    let best = 0;
    for (let i = 1; i < boxes.length; i++) if (boxes[i].score > boxes[best].score) best = i;
    const box = boxes[best];
    if (!box || box.score < 0) break;
    const sorted = box.list.slice().sort((a, b) => a.c[box.axis] - b.c[box.axis]);
    let acc = 0;
    let cut = 1;
    for (let i = 0; i < sorted.length - 1; i++) {
      acc += sorted[i].n;
      cut = i + 1;
      if (acc >= box.n / 2) break;
    }
    boxes.splice(best, 1, describe(sorted.slice(0, cut)), describe(sorted.slice(cut)));
  }
  const out = new Uint8Array(boxes.length * 3);
  boxes.forEach((b, i) => {
    const s = [0, 0, 0];
    for (const e of b.list) for (let c = 0; c < 3; c++) s[c] += e.c[c] * e.n;
    for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.round(s[c] / b.n);
  });
  return out;
}

// Returns map(rgba, out): writes the nearest palette index for each pixel.
export function makeMapper(palette) {
  const size = palette.length / 3;
  const cache = new Int16Array(32768).fill(-1);
  const nearest = (r, g, b) => {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < size; i++) {
      const dr = palette[i * 3] - r;
      const dg = palette[i * 3 + 1] - g;
      const db = palette[i * 3 + 2] - b;
      const d = dr * dr + dg * dg + db * db;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };
  return function map(rgba, out) {
    for (let i = 0, j = 0; i < rgba.length; i += 4, j++) {
      const r = rgba[i];
      const g = rgba[i + 1];
      const b = rgba[i + 2];
      const k = key15(r, g, b);
      let v = cache[k];
      if (v < 0) v = cache[k] = nearest(r, g, b);
      out[j] = v;
    }
    return out;
  };
}

// LZW-compresses palette indices into GIF image data (8-bit code size),
// already split into sub-blocks.
function lzw(indices) {
  const minCode = 8;
  const clear = 1 << minCode;
  const eoi = clear + 1;
  const out = [];
  let acc = 0;
  let bits = 0;
  let size = minCode + 1;
  let next = eoi + 1;
  // Code table: key (prefix << 8 | index) -> code, valid while its stamp
  // matches the current generation, so a reset doesn't need clearing.
  const codes = new Int16Array(4096 << 8);
  const stamps = new Uint16Array(4096 << 8);
  let gen = 1;
  const emit = (code) => {
    acc |= code << bits;
    bits += size;
    while (bits >= 8) {
      out.push(acc & 0xff);
      acc >>>= 8;
      bits -= 8;
    }
  };
  emit(clear);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    if (stamps[key] === gen) {
      prefix = codes[key];
      continue;
    }
    emit(prefix);
    if (next === 4096) {
      emit(clear);
      size = minCode + 1;
      next = eoi + 1;
      gen++;
    } else {
      if (next >= 1 << size) size++;
      codes[key] = next++;
      stamps[key] = gen;
    }
    prefix = k;
  }
  emit(prefix);
  emit(eoi);
  if (bits > 0) out.push(acc & 0xff);
  const blocks = new Uint8Array(1 + out.length + Math.ceil(out.length / 255) + 1);
  let p = 0;
  blocks[p++] = minCode;
  for (let i = 0; i < out.length; i += 255) {
    const n = Math.min(255, out.length - i);
    blocks[p++] = n;
    for (let j = 0; j < n; j++) blocks[p++] = out[i + j];
  }
  blocks[p++] = 0;
  return blocks.subarray(0, p);
}

// A GIF being written. addFrame(indices, delay) takes one palette index per
// pixel and a delay in hundredths of a second; finish() returns the bytes.
export function createGif({ width, height, palette, loop = true }) {
  const chunks = [];
  const bytes = (...list) => chunks.push(Uint8Array.from(list));
  const u16 = (v) => [v & 0xff, (v >> 8) & 0xff];

  bytes(...[...'GIF89a'].map((c) => c.charCodeAt(0)), ...u16(width), ...u16(height), 0xf7, 0, 0);
  const table = new Uint8Array(256 * 3);
  table.set(palette.subarray ? palette.subarray(0, 255 * 3) : palette.slice(0, 255 * 3));
  chunks.push(table);
  if (loop) bytes(0x21, 0xff, 11, ...[...'NETSCAPE2.0'].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0);

  let prev = null; // the whole picture as it stands after the last frame
  let pending = null; // the last frame, held back in case the next one matches it

  function write(f) {
    bytes(0x21, 0xf9, 4, (1 << 2) | (f.transparent ? 1 : 0), ...u16(Math.min(65535, f.delay)), TRANSPARENT, 0);
    bytes(0x2c, ...u16(f.x), ...u16(f.y), ...u16(f.w), ...u16(f.h), 0);
    chunks.push(lzw(f.data));
  }

  function addFrame(indices, delay) {
    if (!prev) {
      prev = Uint8Array.from(indices);
      pending = { x: 0, y: 0, w: width, h: height, data: prev.slice(), transparent: false, delay };
      return;
    }
    let x0 = width;
    let y0 = height;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0, i = 0; y < height; y++) {
      for (let x = 0; x < width; x++, i++) {
        if (indices[i] !== prev[i]) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          y1 = y;
        }
      }
    }
    if (x1 < 0) {
      pending.delay += delay;
      return;
    }
    write(pending);
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    const data = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y0 + y) * width + x0 + x;
        data[y * w + x] = indices[i] === prev[i] ? TRANSPARENT : indices[i];
      }
    }
    prev.set(indices);
    pending = { x: x0, y: y0, w, h, data, transparent: true, delay };
  }

  function finish() {
    if (pending) write(pending);
    pending = null;
    bytes(0x3b);
    const total = chunks.reduce((n, c) => n + c.length, 0);
    const out = new Uint8Array(total);
    let p = 0;
    for (const c of chunks) {
      out.set(c, p);
      p += c.length;
    }
    return out;
  }

  return { addFrame, finish };
}
