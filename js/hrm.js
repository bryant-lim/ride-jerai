// Heart rate over Web Bluetooth: any strap or watch that speaks the standard Heart Rate Service. Browsers cannot hear ANT+.
const HR = 0x180d, MEASURE = 0x2a37;
export function parseHeart(d) { // bit 0: two-byte value. Bits 1-2: 2 means the strap can feel for skin and finds none
  const f = d.getUint8(0), n = f & 1 ? d.getUint16(1, true) : d.getUint8(1); return (f >> 1 & 3) === 2 || !n ? null : n;
}
export class Hrm {
  constructor(onState) { this.onState = onState; this.st = 'off'; this.err = ''; this.name = ''; this.n = null; this.at = 0; } // st: off, linking, on, lost
  get bpm() { return this.st === 'on' && performance.now() - this.at < 5000 ? this.n : null; }
  state(st, err = '') { this.st = st; this.err = err; this.onState(st); }
  async connect() { // must be called straight from a tap
    if (this.st !== 'off') return;
    let dev; try { dev = await navigator.bluetooth.requestDevice({ filters: [{ services: [HR] }] }); } catch (e) { return this.state('off', e.name === 'NotFoundError' ? '' : 'Bluetooth did not start. Check that it is on and that the browser may use it.'); }
    this.dev = dev; this.name = dev.name || 'Heart rate'; this.quit = false; this.state('linking'); dev.ongattserverdisconnected = () => this.dropped();
    try { await this.open(); } catch (e) { console.warn('heart rate', e); if (this.quit) return; this.disconnect(); this.state('off', 'The heart rate sensor did not answer. Wear it, close other apps that use it and try again.'); }
  }
  async open() {
    const S = await this.dev.gatt.connect(), c = await (await S.getPrimaryService(HR)).getCharacteristic(MEASURE); this.n = null;
    c.oncharacteristicvaluechanged = e => { this.n = parseHeart(e.target.value); this.at = performance.now(); }; await c.startNotifications();
    if (this.quit || !this.dev.gatt.connected) throw new Error('disconnected'); this.state('on');
  }
  async dropped() { // the ride goes on without it
    if (this.quit || this.st !== 'on') return; this.state('lost'); while (!this.quit && this.st === 'lost') { try { await this.open(); } catch { await new Promise(r => setTimeout(r, 2000)); } }
  }
  disconnect() { this.quit = true; try { this.dev?.gatt.disconnect(); } catch { } this.n = null; this.state('off'); }
}
