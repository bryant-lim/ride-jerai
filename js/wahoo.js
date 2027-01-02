// Wahoo's own Bluetooth control, for KICKRs without the standard trainer service: the older ones, and newer ones whose firmware predates 2021.
// It is one more characteristic inside the power meter's service. Wahoo does not publish it; these are the facts that several open projects agree on.
// It has to be unlocked first. Then it takes the weight with the rolling and air resistance, and after that the slope alone. It answers on the same
// characteristic: 01 when it is done, then the command it means.
export const WAHOO = 'a026e005-0a7d-4ab3-97fa-f1500f9feb8b';
export const UNLOCK = 0x20, SIM = 0x43, GRADE = 0x46;
const u16 = (op, ...v) => { const b = new DataView(new ArrayBuffer(1 + 2 * v.length)); b.setUint8(0, op); v.forEach((x, i) => b.setUint16(1 + 2 * i, Math.min(65535, Math.max(0, Math.round(x))), true)); return b.buffer; };
export const unlockBytes = () => Uint8Array.from([UNLOCK, 0xee, 0xfc]);
export const loadBytes = (kg, crr, cw) => u16(SIM, kg * 100, crr * 1e4, cw * 1e3);
export const gradeBytes = g => u16(GRADE, (1 + g / 100) * 32768); // -100% to +100% over the whole range: 32768 is flat
export const parseWahoo = d => d.byteLength > 1 ? { op: d.getUint8(1), ok: d.getUint8(0) === 1 } : null;
