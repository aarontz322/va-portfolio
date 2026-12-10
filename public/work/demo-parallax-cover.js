/* Shared Demo Lab 2.5D multi-plane scroll and pointer parallax engine */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const covers = [...document.querySelectorAll('[data-dl-cover]')].map(track => {
    const sticky = track.querySelector('.dl-cover-sticky');
    const spacer = track.querySelector('.dl-cover-spacer');
    const scene = track.querySelector('.dl-cover-scene');
    const titleWrap = track.querySelector('.dl-cover-title-wrap');
    const fg = track.querySelector('.dl-cover-fg');
    const btn = track.querySelector('.dl-explore-btn');
    return {
      track,
      sticky,
      spacer,
      scene,
      titleWrap,
      fg,
      btn,
      p: 0,
      targetP: 0,
      px: 0,
      py: 0,
      tpx: 0,
      tpy: 0,
      visible: true
    };
  });
  if (!covers.length) return;

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  let rafId = 0;

  function updateCover(c) {
    if (reduced.matches) {
      if (c.scene) c.scene.style.transform = '';
      if (c.titleWrap) { c.titleWrap.style.transform = ''; c.titleWrap.style.opacity = ''; }
      if (c.fg) c.fg.style.transform = '';
      return false;
    }

    const trackTop = c.track.getBoundingClientRect().top + window.scrollY;
    const dist = Math.max(1, c.spacer ? c.spacer.offsetHeight : (c.track.offsetHeight - (c.sticky ? c.sticky.offsetHeight : 0)));
    c.targetP = clamp((window.scrollY - trackTop) / dist, 0, 1);

    const dp = c.targetP - c.p;
    const dx = c.tpx - c.px;
    const dy = c.tpy - c.py;
    const moving = Math.abs(dp) > 0.001 || Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002;

    c.p = Math.abs(dp) > 0.001 ? c.p + dp * 0.16 : c.targetP;
    c.px = Math.abs(dx) > 0.002 ? c.px + dx * 0.12 : c.tpx;
    c.py = Math.abs(dy) > 0.002 ? c.py + dy * 0.12 : c.tpy;

    if (c.scene) {
      c.scene.style.transform = `translate3d(${(c.px * -10).toFixed(1)}px, ${(c.py * -6 - 16 * c.p).toFixed(1)}px, 0) scale(${(1 + 0.06 * c.p).toFixed(4)})`;
    }
    if (c.titleWrap) {
      c.titleWrap.style.transform = `translate3d(${(c.px * -18).toFixed(1)}px, ${(c.py * -10 - 54 * c.p).toFixed(1)}px, 0)`;
      c.titleWrap.style.opacity = clamp(1 - (c.p - 0.58) / 0.42, 0.28, 1).toFixed(3);
    }
    if (c.fg) {
      c.fg.style.transform = `translate3d(${(c.px * -30).toFixed(1)}px, ${(c.py * -16 + 34 * c.p).toFixed(1)}px, 0) scale(${(1 + 0.12 * c.p).toFixed(4)})`;
    }
    return moving;
  }

  function step() {
    rafId = 0;
    if (document.hidden) return;
    let keepGoing = false;
    for (const c of covers) {
      if (!c.visible && !reduced.matches) continue;
      if (updateCover(c)) keepGoing = true;
    }
    if (keepGoing) rafId = requestAnimationFrame(step);
  }

  function schedule() {
    if (!rafId && !document.hidden) rafId = requestAnimationFrame(step);
  }

  for (const c of covers) {
    if (c.btn) {
      c.btn.addEventListener('click', () => {
        const nextY = c.track.getBoundingClientRect().top + window.scrollY + c.track.offsetHeight - 8;
        window.scrollTo({ top: Math.max(0, Math.round(nextY)), behavior: reduced.matches ? 'auto' : 'smooth' });
      });
    }
    if (finePointer.matches && c.sticky) {
      c.sticky.addEventListener('pointermove', e => {
        if (reduced.matches) return;
        const r = c.sticky.getBoundingClientRect();
        c.tpx = clamp((e.clientX - r.left) / Math.max(1, r.width) * 2 - 1, -1, 1);
        c.tpy = clamp((e.clientY - r.top) / Math.max(1, r.height) * 2 - 1, -1, 1);
        schedule();
      }, { passive: true });
      c.sticky.addEventListener('pointerleave', () => {
        c.tpx = 0;
        c.tpy = 0;
        schedule();
      });
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        c.visible = entries[0].isIntersecting;
        if (c.visible) schedule();
      }, { rootMargin: '200px 0px' }).observe(c.track);
    }
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  reduced.addEventListener('change', schedule);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(); });
  schedule();
})();
