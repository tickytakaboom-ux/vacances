/* Décor local à l'accueil : aucun état partagé et aucun contrôle du défilement. */
(() => {
  const hero = document.querySelector('#accueil');
  if (!hero) return;
  const fixed = matchMedia('(max-width: 900px), (pointer: coarse), (prefers-reduced-motion: reduce)');
  let frame = 0;
  let listening = false;
  function paint() {
    frame = 0;
    const rect = hero.getBoundingClientRect();
    const progress = fixed.matches ? 0.55 : Math.max(0, Math.min(1, -rect.top / (rect.height * 0.55)));
    hero.style.setProperty('--sunset-progress', progress.toFixed(4));
  }
  function queue() { if (!frame) frame = requestAnimationFrame(paint); }
  function configure() {
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    if (fixed.matches && listening) { removeEventListener('scroll', queue); listening = false; }
    if (!fixed.matches && !listening) { addEventListener('scroll', queue, {passive: true}); listening = true; }
    paint();
  }
  fixed.addEventListener('change', configure);
  addEventListener('resize', queue, {passive: true});
  addEventListener('pageshow', queue);
  configure();
})();
