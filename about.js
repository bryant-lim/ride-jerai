// The film at the top: plays only when it is on the page and the rider has not asked for less motion. One button stops it
(() => {
  const v = document.getElementById('film'), b = document.getElementById('still'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData; let off = calm;
  const say = () => { b.textContent = v.paused ? 'Play clip' : 'Pause clip'; }, go = () => { if (off) v.pause(); else v.play().catch(() => { }); };
  b.hidden = false; b.onclick = () => { off = !v.paused; go(); }; v.onplay = v.onpause = say; say();
  new IntersectionObserver(([e]) => { if (e.isIntersecting) go(); else v.pause(); }, { threshold: .1 }).observe(v);
})();
