// Texts are in English only. t fills in the {names} in a text from v.
export const t = (s, v) => { let r = s; if (v) for (const k in v) r = r.replace(`{${k}}`, () => v[k]); return r; };
