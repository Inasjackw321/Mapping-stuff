import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPalette, makeMapper, createGif } from '../public/gif.js';

// ── A small GIF decoder, to check what the encoder writes ────────────

function lzwDecode(data, minCodeSize) {
  const clear = 1 << minCodeSize;
  const eoi = clear + 1;
  let size;
  let dict;
  let prev;
  const reset = () => {
    dict = [];
    for (let i = 0; i < clear; i++) dict[i] = [i];
    dict[clear] = [];
    dict[eoi] = null;
    size = minCodeSize + 1;
    prev = null;
  };
  reset();
  const out = [];
  let bit = 0;
  for (;;) {
    if (bit + size > data.length * 8) throw new Error('ran out of data before the end code');
    let code = 0;
    for (let i = 0; i < size; i++, bit++) code |= ((data[bit >> 3] >> (bit & 7)) & 1) << i;
    if (code === clear) { reset(); continue; }
    if (code === eoi) break;
    let entry;
    if (dict[code]) entry = dict[code];
    else if (code === dict.length && prev) entry = [...prev, prev[0]];
    else throw new Error(`bad code ${code}`);
    for (const v of entry) out.push(v);
    if (prev) dict.push([...prev, entry[0]]);
    prev = entry;
    if (dict.length === 1 << size && size < 12) size++;
  }
  return out;
}

function decodeGif(bytes) {
  let p = 0;
  const u8 = () => bytes[p++];
  const u16 = () => { const v = bytes[p] | (bytes[p + 1] << 8); p += 2; return v; };
  const blocks = () => { const out = []; for (let n = u8(); n; n = u8()) { for (let i = 0; i < n; i++) out.push(bytes[p++]); } return out; };
  const sig = String.fromCharCode(...bytes.slice(0, 6));
  p = 6;
  const width = u16();
  const height = u16();
  const packed = u8();
  p += 2;
  const tableSize = packed & 0x80 ? 2 << (packed & 7) : 0;
  const palette = bytes.slice(p, p + tableSize * 3);
  p += tableSize * 3;
  const screen = new Uint8Array(width * height);
  const frames = [];
  let loop = null;
  let gce = { delay: 0, transparent: null, disposal: 0 };
  for (;;) {
    const kind = u8();
    if (kind === 0x3b) break;
    if (kind === 0x21) {
      const label = u8();
      if (label === 0xf9) {
        u8();
        const f = u8();
        const delay = u16();
        const t = u8();
        u8();
        gce = { delay, transparent: f & 1 ? t : null, disposal: (f >> 2) & 7 };
      } else if (label === 0xff) {
        const n = u8();
        const app = String.fromCharCode(...bytes.slice(p, p + n));
        p += n;
        const data = blocks();
        if (app === 'NETSCAPE2.0') loop = data[1] | (data[2] << 8);
      } else {
        blocks();
      }
      continue;
    }
    if (kind !== 0x2c) throw new Error(`unexpected block 0x${kind.toString(16)} at ${p - 1}`);
    const rect = { x: u16(), y: u16(), w: u16(), h: u16() };
    if (u8() & 0x80) throw new Error('local colour tables are not expected');
    const min = u8();
    const px = lzwDecode(blocks(), min);
    assert.equal(px.length, rect.w * rect.h, 'pixel count matches the frame size');
    for (let y = 0; y < rect.h; y++) {
      for (let x = 0; x < rect.w; x++) {
        const v = px[y * rect.w + x];
        if (v !== gce.transparent) screen[(rect.y + y) * width + rect.x + x] = v;
      }
    }
    frames.push({ rect, ...gce, pixels: screen.slice() });
    gce = { delay: 0, transparent: null, disposal: 0 };
  }
  return { sig, width, height, palette, loop, frames, end: p };
}

// ── Helpers ───────────────────────────────────────────────────────────

const greys = () => {
  const pal = new Uint8Array(255 * 3);
  for (let i = 0; i < 255; i++) pal.set([i, i, i], i * 3);
  return pal;
};
function noise(n, seed = 1) {
  const out = new Uint8Array(n);
  let s = seed;
  for (let i = 0; i < n; i++) {
    s = (s * 1103515245 + 12345) >>> 0;
    out[i] = (s >>> 16) % 255;
  }
  return out;
}
const rgba = (colours) => {
  const out = new Uint8ClampedArray(colours.length * 4);
  colours.forEach(([r, g, b], i) => out.set([r, g, b, 255], i * 4));
  return out;
};

// ── Encoder ───────────────────────────────────────────────────────────

test('writes a GIF89a of the right size that loops forever', () => {
  const gif = createGif({ width: 7, height: 5, palette: greys() });
  gif.addFrame(noise(35), 10);
  const bytes = gif.finish();
  const d = decodeGif(bytes);
  assert.equal(d.sig, 'GIF89a');
  assert.equal(d.width, 7);
  assert.equal(d.height, 5);
  assert.equal(d.palette.length, 256 * 3);
  assert.equal(d.loop, 0);
  assert.equal(d.end, bytes.length);
});

test('pixels and timing survive the round trip', () => {
  const px = noise(37 * 23, 7);
  const gif = createGif({ width: 37, height: 23, palette: greys() });
  gif.addFrame(px, 25);
  const d = decodeGif(gif.finish());
  assert.equal(d.frames.length, 1);
  assert.equal(d.frames[0].delay, 25);
  assert.deepEqual(d.frames[0].pixels, px);
});

test('a big frame fills the code table, starts it again and still decodes', () => {
  const px = noise(300 * 300, 3);
  const gif = createGif({ width: 300, height: 300, palette: greys() });
  gif.addFrame(px, 10);
  assert.deepEqual(decodeGif(gif.finish()).frames[0].pixels, px);
});

test('later frames carry only the patch that changed', () => {
  const a = noise(40 * 30, 5);
  const b = a.slice();
  for (const [x, y] of [[10, 12], [12, 13], [11, 12]]) b[y * 40 + x] = (b[y * 40 + x] + 1) % 255;
  const gif = createGif({ width: 40, height: 30, palette: greys() });
  gif.addFrame(a, 10);
  gif.addFrame(b, 10);
  const d = decodeGif(gif.finish());
  assert.equal(d.frames.length, 2);
  assert.deepEqual(d.frames[1].rect, { x: 10, y: 12, w: 3, h: 2 });
  assert.equal(d.frames[1].transparent, 255);
  assert.equal(d.frames[1].disposal, 1);
  assert.deepEqual(d.frames[1].pixels, b);
});

test('a frame the same as the last one just makes the last one longer', () => {
  const a = noise(20 * 20, 9);
  const b = noise(20 * 20, 10);
  const gif = createGif({ width: 20, height: 20, palette: greys() });
  gif.addFrame(a, 10);
  gif.addFrame(a.slice(), 10);
  gif.addFrame(a.slice(), 30);
  gif.addFrame(b, 10);
  const d = decodeGif(gif.finish());
  assert.deepEqual(d.frames.map((f) => f.delay), [50, 10]);
  assert.deepEqual(d.frames[1].pixels, b);
});

// ── Colours ───────────────────────────────────────────────────────────

test('a picture with a few colours keeps every one of them exactly', () => {
  const colours = [[14, 24, 33], [255, 79, 139], [233, 125, 36], [40, 172, 200], [255, 255, 255]];
  const img = rgba([...colours, ...colours, colours[0], colours[0]]);
  const pal = buildPalette([img]);
  assert.equal(pal.length, colours.length * 3);
  const out = new Uint8Array(img.length / 4);
  makeMapper(pal)(img, out);
  for (let i = 0; i < out.length; i++) {
    assert.deepEqual([...pal.slice(out[i] * 3, out[i] * 3 + 3)], [...img.slice(i * 4, i * 4 + 3)]);
  }
});

test('a picture with thousands of colours is cut down to 255, and stays close', () => {
  const colours = [];
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) colours.push([x * 4, y * 4, 128]);
  const img = rgba(colours);
  const pal = buildPalette([img]);
  assert.ok(pal.length / 3 <= 255);
  const out = new Uint8Array(colours.length);
  makeMapper(pal)(img, out);
  let err = 0;
  for (let i = 0; i < out.length; i++) {
    assert.ok(out[i] < 255, 'index 255 is kept free for transparency');
    for (let c = 0; c < 3; c++) err += Math.abs(pal[out[i] * 3 + c] - img[i * 4 + c]);
  }
  assert.ok(err / (out.length * 3) < 6, `mean error ${err / (out.length * 3)}`);
});
