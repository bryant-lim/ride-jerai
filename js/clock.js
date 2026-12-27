// Timers that keep time in a hidden tab. Browsers slow a hidden page's own timers to one a second, and after five minutes
// to as little as one a minute. A worker's timers are left alone, so the beat comes from there.
const SRC = 'const T={};onmessage=e=>{const[i,ms]=e.data;clearInterval(T[i]);delete T[i];if(ms)T[i]=setInterval(()=>postMessage(i),ms)}';
const jobs = new Map(); let w, n = 0;
const run = id => jobs.get(id)?.f();
const own = (id, j) => { j.t = setInterval(() => run(id), j.ms); }; // no worker here: the page's own timers must do
const worker = () => {
  if (w === undefined) try { w = new Worker(URL.createObjectURL(new Blob([SRC], { type: 'text/javascript' }))); w.onmessage = e => run(e.data); w.onerror = () => { w = null; for (const [id, j] of jobs) own(id, j); }; } catch { w = null; }
  return w;
};
export function every(ms, f) { const id = ++n, j = { ms, f }; jobs.set(id, j); if (worker()) w.postMessage([id, ms]); else own(id, j); return id; }
export function stop(id) { const j = jobs.get(id); if (!j) return; jobs.delete(id); clearInterval(j.t); w?.postMessage([id, 0]); }
export const sleep = ms => new Promise(ok => { const id = every(ms, () => { stop(id); ok(); }); });
