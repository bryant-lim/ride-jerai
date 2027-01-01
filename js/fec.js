// ANT+ FE-C messages. They come inside Tacx's own Bluetooth service, for trainers without the standard one, such as the NEO, NEO 2 and NEO 2T, and through an ANT+ USB stick (js/ant.js).
// A message is A4 09, 4E from the trainer or 4F to it, 05, a page of 8 bytes, and all bytes before XORed together.
const id = n => `6e40fec${n}-b5a3-f393-e0a9-e50e24dcca9e`;
export const FEC = id(1), FEC_IN = id(2), FEC_OUT = id(3);
const lo = n => n & 255, hi = n => n >> 8 & 255;
function frame(page) { const b = [0xa4, 9, 0x4f, 5, ...page]; b.push(b.reduce((x, y) => x ^ y, 0)); return Uint8Array.from(b); }
export const slopeFrame = (grade, crr) => { const g = Math.round((grade + 200) * 100); return frame([0x33, 255, 255, 255, 255, lo(g), hi(g), Math.round(crr / 5e-5)]); }; // page 51: hundredths of a per cent, counted from -200
export const riderFrame = (kg, bike) => { const r = Math.round(kg * 100), b = Math.round(bike * 20); return frame([0x37, lo(r), hi(r), 255, (b & 15) << 4 | 15, b >> 4 & 255, 255, 0]); }; // page 55: weights. The wheel (255) and gear (0) are marked as not known
export function parseFec(d) { // null: not a message. Otherwise what this page tells
  if (d.byteLength < 13 || d.getUint8(0) !== 0xa4 || d.getUint8(1) !== 9) return null; const p = i => d.getUint8(4 + i), o = {};
  if (p(0) === 0x10) { const v = p(4) | p(5) << 8; if (v !== 0xffff) o.kmh = v * .0036; }
  else if (p(0) === 0x19) { const w = p(5) | (p(6) & 15) << 8; if (w !== 0xfff) o.w = w; if (p(2) <= 180) o.rpm = p(2); } // 255: none. A NEO can report nonsense above 180 while it starts to turn
  else if (p(0) === 0x47) { o.cmd = p(1); o.res = p(3); } // how the last command went. 0: well, 255: none yet
  return o;
}
