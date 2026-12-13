/* The archive still reserves the layout. Two SVG surfaces and a glass reflection
 * share its focal plane. Keep the still until both local layers can be painted. */
(() => {
  const clock = document.querySelector('.an-clock');
  if (!clock || !('IntersectionObserver' in window) ||
      !CSS.supports('transform-style', 'preserve-3d')) return;
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  let visible = false, loading = false, ready = false, frame = 0;
  let point = null;
  const limit = value => Math.max(-1, Math.min(1, value));

  function pose() {
    frame = 0;
    if (!visible || !motion.matches || !ready || document.hidden) return;
    const box = clock.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const passage = limit((box.top * 2 + box.height - innerHeight) / (innerHeight + box.height));
    const x = point ? limit((point.x - box.left) * 2 / box.width - 1) : 0;
    const y = point ? limit((point.y - box.top) * 2 / box.height - 1) : 0;
    clock.style.setProperty('--an-pitch', (passage * 12 - y * 6).toFixed(2) + 'deg');
    clock.style.setProperty('--an-yaw', (x * 11 - passage * 7).toFixed(2) + 'deg');
    clock.style.setProperty('--an-light', (passage * 86 - x * 52).toFixed(1) + '%');
    clock.classList.add('is-wound');
  }

  function draw() {
    if (visible && ready && motion.matches && !document.hidden && !frame) {
      frame = requestAnimationFrame(pose);
    }
  }
  async function prepare() {
    if (!motion.matches || !visible) {
      point = null;
      if (!motion.matches) clock.classList.remove('is-wound');
      return;
    }
    if (ready) return draw();
    if (loading) return;
    loading = true;
    try {
      const layers = document.importNode(clock.querySelector('template').content, true);
      await Promise.all(Array.from(layers.querySelectorAll('img'), img => img.decode()));
      clock.append(layers);
      ready = true;
      draw();
    } catch {
      // The original illustration remains visible if a layer is unavailable.
    }
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    prepare();
  }, {rootMargin:'160px 0px'}).observe(clock);
  motion.addEventListener('change', prepare);
  clock.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !motion.matches) return;
    point = {x:event.clientX, y:event.clientY};
    draw();
  });
  clock.addEventListener('pointerleave', () => { point = null; draw(); });
  window.addEventListener('scroll', draw, {passive:true});
  window.addEventListener('resize', draw);
  document.addEventListener('visibilitychange', draw);
})();
