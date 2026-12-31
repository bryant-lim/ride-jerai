// Group rides planned ahead. There is no server for them: the code, the time and the ride travel in the invite link, and each browser
// remembers the plans it made or opened. The room itself is an ordinary one, opened with the planned code by whoever made the plan.
import { ALL, ROUTES } from './routes.js';
import { cleanCode, cleanNick, newCode, CODE_LEN } from './net.js';
const KEY = 'kayuh.plans', MIN = 60000, DAY = 1440 * MIN;
export const EARLY = 60 * MIN, SOON = 5 * MIN, LATE = 180 * MIN, AHEAD = 90 * DAY; // how long before the start the room opens and when to remind, how long after it a plan is over, and how far ahead one may be made
// a ride in a link: the key of a stage, or free.route.start
export const rideKey = (S, stg) => S.mode === 'free' ? `free.${S.route}.${S.start}` : stg;
export const rideOf = k => { const [f, r, i] = String(k || '').split('.'); if (f === 'free') return Object.hasOwn(ROUTES, r) && ROUTES[r].starts[+i] ? { free: true, route: r, start: +i } : null; return Object.hasOwn(ALL, f) && !r ? { stage: f } : null; };
const cleanNote = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 60); // how the host wants to ride it. Only goes into the invite message
const clean = p => { const at = Math.round(+p?.at), code = cleanCode(p?.code); return code.length === CODE_LEN && at > 1.7e12 && at < Date.now() + AHEAD + DAY && rideOf(p.ride) ? { code, at, ride: String(p.ride), by: cleanNick(p.by), note: cleanNote(p.note), mine: p.mine === true, ...(p.done === true && { done: true }) } : null; };
const read = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l.map(clean).filter(p => p && p.at + LATE > Date.now()) : []; } catch { return []; } };
const write = l => { try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, 20))); } catch { } };
export const plans = () => read().filter(p => !p.done).sort((a, b) => a.at - b.at);
export const ridden = code => write(read().map(p => p.code === code ? { ...p, done: true } : p)); // off the list, but remembered, so that opening its link again does not bring it back
export const drop = code => write(read().filter(p => p.code !== code));
export const keep = p => { write([p, ...read().filter(q => q.code !== p.code)]); return p; };
export const make = (at, ride, by, note) => keep(clean({ code: newCode(), at, ride, by, note, mine: true }));
// what an invite link says: a plan, 'over' when its time has passed, 'done' for our own that was ridden, or null for an ordinary room
export function fromLink(q) { const p = q.has('at') && clean({ code: q.get('room'), at: +q.get('at') * 1000, ride: q.get('ride'), by: q.get('by') }); if (!p) return null; if (p.at + LATE < Date.now()) return 'over'; const o = read().find(o => o.code === p.code); return o?.done ? o.mine ? 'done' : null : o?.mine ? o : keep(p); }
export const toLink = (u, p) => { const q = u.searchParams; q.set('room', p.code); q.set('at', Math.round(p.at / 1000)); q.set('ride', p.ride); if (p.by) q.set('by', p.by); return u.href; };
export const door = p => Date.now() >= p.at - EARLY; // is the room open to come in?
export const left = ms => { let s = Math.max(0, Math.ceil(ms / 1000)); const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), z = n => String(n).padStart(2, '0'), m = Math.floor(s % 3600 / 60); s %= 60; return (d ? d + 'd ' : '') + (d || h ? `${h}:${z(m)}:${z(s)}` : `${m}:${z(s)}`); };
