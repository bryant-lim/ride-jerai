// The one helper trainer.js needs, without the 3D library that util.js brings along. Pages without 3D map util.js to this file.
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
