(() => {
  const params = new URLSearchParams(window.location.search);
  const screenshotMode = params.get("screenshot") === "1";
  const reducedParam = params.get("reducedMotion") === "1";
  const pQuery = params.has("p") ? parseFloat(params.get("p")) : null;
  const mediaReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const prefersReduced = () => reducedParam || mediaReduced.matches;

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const seg = (p, a, b) => clamp01((p - a) / Math.max(1e-6, b - a));
  const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(t));

  const loader = document.getElementById("stage-loader");
  const nav = document.querySelector(".corner-nav");

  const els = {
    s1: document.getElementById("scene-1"),
    s2: document.getElementById("scene-2"),
    s3: document.getElementById("scene-3"),
    s4: document.getElementById("scene-4"),
    s1DoorL: document.getElementById("s1-door-left"),
    s1DoorR: document.getElementById("s1-door-right"),
    s1Portal: document.getElementById("s1-portal"),
    s1Ambient: document.getElementById("s1-ambient"),
    s1Roof: document.getElementById("s1-roof"),
    coverWrap: document.getElementById("cover-wrap"),
    s2Portal: document.getElementById("s2-portal"),
    s2Scrim: document.getElementById("s2-scrim"),
    s3Slider: document.getElementById("s3-slider"),
    s3Portal: document.getElementById("s3-portal"),
    s3Scrim: document.getElementById("s3-scrim"),
    s4Scene: document.getElementById("s4-scene"),
    s4Veil: document.getElementById("s4-veil"),
    c1: document.getElementById("copy-1"),
    c2: document.getElementById("copy-2"),
    c3: document.getElementById("copy-3"),
    c4: document.getElementById("copy-4"),
  };

  let pointerX = 0;
  let pointerY = 0;
  let targetPointerX = 0;
  let targetPointerY = 0;
  const finePointer = window.matchMedia("(pointer: fine)");
  if (!screenshotMode && finePointer.matches) {
    window.addEventListener("pointermove", (e) => {
      targetPointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      targetPointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    }, { passive: true });
  }

  function showNode(el, visible) {
    if (!el) return;
    const next = visible ? "visible" : "hidden";
    if (el.style.visibility !== next) el.style.visibility = next;
  }

  function setCopyState(el, alpha) {
    if (!el) return;
    const active = alpha > 0.04;
    el.classList.toggle("is-active", active);
    el.style.opacity = active ? String(Number(alpha.toFixed(4))) : "0";
    el.inert = !active;
    el.setAttribute("aria-hidden", String(!active));
  }

  function setLayerTransform(el, txPct, tyPct, scale = 1) {
    if (!el) return;
    el.style.transform = `translate3d(${txPct.toFixed(3)}%, ${tyPct.toFixed(3)}%, 0) scale(${scale.toFixed(4)})`;
  }

  function computeApertureTransform(ox, oy, u, sStart, sMax, restTx, restTy) {
    const S = sStart * Math.pow(sMax / sStart, u);
    const centerPull = Math.min(1, u * 1.45);
    const targetX = ox + (50 - ox) * centerPull;
    const targetY = oy + (50 - oy) * centerPull;
    const maxShift = Math.max(0, 50 * (S - 1));
    const txTarget = targetX - 50 - S * (ox - 50);
    const tyTarget = targetY - 50 - S * (oy - 50);
    const blend = Math.min(1, u * 3.5);
    const tx = Math.max(-maxShift, Math.min(maxShift, restTx + (txTarget - restTx) * blend));
    const ty = Math.max(-maxShift, Math.min(maxShift, restTy + (tyTarget - restTy) * blend));
    return { tx, ty, S };
  }

  function render(pRaw) {
    const p = clamp01(pRaw);
    const reduced = prefersReduced();
    const px = reduced || screenshotMode ? 0 : pointerX;
    const py = reduced || screenshotMode ? 0 : pointerY;

    // Corner nav visibility
    if (nav) {
      const showNav = p > 0.04;
      nav.classList.toggle("is-visible", showNav);
      nav.inert = !showNav;
      nav.setAttribute("aria-hidden", String(!showNav));
    }

    // Timeline:
    // Scene 1: 0.00..0.31 (door leaves slide open 0.06..0.18, fly straight through open doors 0.14..0.31)
    // Scene 2: 0.05..0.57 (holds 0.31..0.42 with REAL Kitchen visible inside left archway, flies through archway 0.42..0.57)
    // Scene 3: 0.25..0.84 (holds 0.57..0.69 with REAL Balcony behind subtle terrace slider, slider opens 0.65..0.74, steps onto balcony 0.69..0.84)
    // Scene 4: 0.52..1.00 (holds twilight balcony 0.84..1.00)
    const s1On = p < 0.31;
    const s2On = p >= 0.05 && p < 0.57;
    const s3On = p >= 0.25 && p < 0.84;
    const s4On = p >= 0.52;

    showNode(els.s1, s1On);
    showNode(els.s2, s2On);
    showNode(els.s3, s3On);
    showNode(els.s4, s4On);

    if (reduced) {
      // Calm opacity crossfade under reduced motion
      els.s1.style.opacity = s1On ? String(1 - ease(seg(p, 0.18, 0.30))) : "0";
      els.s2.style.opacity = s2On ? (p < 0.42 ? "1" : String(1 - ease(seg(p, 0.42, 0.56)))) : "0";
      els.s3.style.opacity = s3On ? (p < 0.69 ? "1" : String(1 - ease(seg(p, 0.69, 0.83)))) : "0";
      els.s4.style.opacity = "1";
      els.s1.style.filter = "none";
      els.s2.style.filter = "none";
      els.s3.style.filter = "none";
      [els.s1DoorL, els.s1DoorR, els.s1Portal, els.s1Roof, els.s2Portal, els.s3Slider, els.s3Portal, els.s4Scene].forEach((el) => {
        setLayerTransform(el, 0, 0, 1.02);
      });
      els.coverWrap.style.opacity = p < 0.03 ? "1" : String(1 - ease(seg(p, 0.03, 0.08)));
      setCopyState(els.c1, p < 0.15 ? 1 : 0);
      setCopyState(els.c2, p >= 0.27 && p < 0.43 ? 1 : 0);
      setCopyState(els.c3, p >= 0.54 && p < 0.70 ? 1 : 0);
      setCopyState(els.c4, p >= 0.80 ? 1 : 0);
      window.__KIRO_STATE__ = { p, reduced };
      return;
    }

    // --- SCENE 1: REAL POCKET-SLIDING DOORS + FLY-THROUGH ---
    if (s1On) {
      const doorOpen = ease(seg(p, 0.06, 0.18));
      const fly1 = ease(seg(p, 0.14, 0.31));
      const restScale1 = 1.02 + 0.03 * seg(p, 0, 0.14);
      const ap1 = fly1 > 0
        ? computeApertureTransform(50.0, 72.9, fly1, restScale1, 12.2, -px * 0.25, -py * 0.2)
        : { tx: -px * 0.25, ty: -py * 0.2, S: restScale1 };

      setLayerTransform(els.s1Portal, ap1.tx, ap1.ty, ap1.S);
      setLayerTransform(els.s1Ambient, ap1.tx, ap1.ty, ap1.S);
      if (els.s1Ambient) {
        els.s1Ambient.style.opacity = String(Number((1 - ease(seg(p, 0.14, 0.26))).toFixed(4)));
      }

      // Door leaves slide left & right by 5.35% inside .world (scaled proportionally with ap1.S) and tuck cleanly behind s1Portal jambs
      const slideOffset = 5.35 * doorOpen * ap1.S;
      setLayerTransform(els.s1DoorL, ap1.tx - slideOffset, ap1.ty, ap1.S);
      setLayerTransform(els.s1DoorR, ap1.tx + slideOffset, ap1.ty, ap1.S);

      // Roof Z-depth overhang tracks slightly faster & fades before doorway rush
      const roofScale = ap1.S * (1 + 0.06 * fly1);
      setLayerTransform(els.s1Roof, ap1.tx + px * 0.4, ap1.ty + py * 0.3, roofScale);
      els.s1Roof.style.opacity = String(Number((1 - ease(seg(p, 0.12, 0.21))).toFixed(4)));

      // Title Z-sandwiched behind roof fades out as you walk forward
      const titleAlpha = p < 0.025 ? 1 : 1 - ease(seg(p, 0.025, 0.08));
      els.coverWrap.style.opacity = String(Number(titleAlpha.toFixed(4)));
      els.coverWrap.style.transform = `translate3d(${(-px * 0.3).toFixed(3)}%, ${(-4 * seg(p, 0, 0.10)).toFixed(3)}%, 0)`;

      const blur1 = seg(fly1, 0.45, 0.92) * 5.5;
      els.s1.style.filter = blur1 > 0.1 ? `blur(${blur1.toFixed(2)}px)` : "";
      els.s1.style.opacity = String(Number((1 - ease(seg(fly1, 0.72, 0.98))).toFixed(4)));
    } else {
      els.s1.style.filter = "";
      els.s1.style.opacity = "";
    }

    if (els.s1Ambient) {
      const shouldPlay = s1On && p < 0.28 && !prefersReduced() && !document.hidden;
      if (shouldPlay && els.s1Ambient.paused) els.s1Ambient.play().catch(() => {});
      else if (!shouldPlay && !els.s1Ambient.paused) els.s1Ambient.pause();
    }

    // --- SCENE 2: LIVING ROOM + ALWAYS-OPEN ARCHWAY INTO REAL KITCHEN ---
    if (s2On) {
      const enter1 = ease(seg(p, 0.14, 0.31));
      const hold2 = seg(p, 0.31, 0.42);
      const fly2 = ease(seg(p, 0.42, 0.57));

      const restTx2 = -px * 0.35 - 0.6 * hold2;
      const restTy2 = p < 0.31 ? -2.0 * (1 - enter1) - py * 0.25 : -py * 0.25;
      const restScale2 = p < 0.31 ? 0.86 + (1.02 - 0.86) * Math.pow(enter1, 0.72) : 1.02 + 0.04 * hold2;

      const ap2 = fly2 > 0
        ? computeApertureTransform(13.5, 53.5, fly2, restScale2, 8.6, restTx2, restTy2)
        : { tx: restTx2, ty: restTy2, S: restScale2 };

      setLayerTransform(els.s2Portal, ap2.tx, ap2.ty, ap2.S);
      els.s2Scrim.style.opacity = String(Number((1 - ease(seg(p, 0.40, 0.45))).toFixed(4)));

      const blur2 = seg(fly2, 0.48, 0.92) * 5.0;
      els.s2.style.filter = blur2 > 0.1 ? `blur(${blur2.toFixed(2)}px)` : "";
      els.s2.style.opacity = String(Number((1 - ease(seg(fly2, 0.72, 0.98))).toFixed(4)));
    } else {
      els.s2.style.filter = "";
      els.s2.style.opacity = "";
    }

    // --- SCENE 3: KITCHEN (PRE-ALIGNED BEHIND SCENE 2 ARCHWAY — ZERO MORPH!) + TERRACE SLIDER ---
    if (s3On) {
      const fly2 = ease(seg(p, 0.42, 0.57));
      const hold3 = seg(p, 0.57, 0.69);
      const sliderOpen = ease(seg(p, 0.65, 0.74));
      const fly3 = ease(seg(p, 0.69, 0.84));

      // Before fly2 finishes, keep Kitchen island framed inside left archway and zoom IN cleanly (0.90 -> 1.02)
      let tx3 = -24.0 * Math.pow(1 - fly2, 1.35) + (-px * 0.35 - 0.5 * hold3) * fly2;
      let ty3 = -py * 0.25 * fly2;
      let s3 = 0.90 + (1.02 - 0.90) * Math.pow(fly2, 0.68) + 0.04 * hold3;

      if (fly3 > 0) {
        const ap3 = computeApertureTransform(87.8, 46.5, fly3, s3, 5.2, tx3, ty3);
        tx3 = ap3.tx;
        ty3 = ap3.ty;
        s3 = ap3.S;
      }

      setLayerTransform(els.s3Portal, tx3, ty3, s3);
      // Terrace glass door slider shifts left cleanly into oak wall pocket before fly3
      const sliderShift = -25.5 * sliderOpen * s3;
      setLayerTransform(els.s3Slider, tx3 + sliderShift, ty3, s3);
      els.s3Scrim.style.opacity = String(Number((1 - ease(seg(p, 0.67, 0.72))).toFixed(4)));

      const blur3 = seg(fly3, 0.48, 0.92) * 5.0;
      els.s3.style.filter = blur3 > 0.1 ? `blur(${blur3.toFixed(2)}px)` : "";
      els.s3.style.opacity = String(Number((1 - ease(seg(fly3, 0.72, 0.98))).toFixed(4)));
    } else {
      els.s3.style.filter = "";
      els.s3.style.opacity = "";
    }

    // --- SCENE 4: DUSK BALCONY (PRE-ALIGNED BEHIND TERRACE GLASS) ---
    if (s4On) {
      const fly3 = ease(seg(p, 0.69, 0.84));
      const hold4 = seg(p, 0.84, 1.0);
      const tx4 = 12.0 * Math.pow(1 - fly3, 1.35) + (-px * 0.28) * fly3;
      const ty4 = (-py * 0.2 - 0.5 * hold4) * fly3;
      const s4 = 0.90 + (1.02 - 0.90) * Math.pow(fly3, 0.68) + 0.035 * hold4;
      setLayerTransform(els.s4Scene, tx4, ty4, s4);
      els.s4Veil.style.opacity = String(Number((0.35 + 0.55 * fly3 + 0.1 * hold4).toFixed(3)));
    }

    // Copy card timings strictly outside transitions
    const c1Alpha = p < 0.08 ? 1 : p < 0.13 ? 1 - ease(seg(p, 0.08, 0.13)) : 0;
    const c2Alpha = p >= 0.29 && p < 0.43 ? (p < 0.33 ? ease(seg(p, 0.29, 0.33)) : p > 0.39 ? 1 - ease(seg(p, 0.39, 0.43)) : 1) : 0;
    const c3Alpha = p >= 0.55 && p < 0.69 ? (p < 0.59 ? ease(seg(p, 0.55, 0.59)) : p > 0.65 ? 1 - ease(seg(p, 0.65, 0.69)) : 1) : 0;
    const c4Alpha = p >= 0.81 ? ease(seg(p, 0.81, 0.86)) : 0;

    setCopyState(els.c1, c1Alpha);
    setCopyState(els.c2, c2Alpha);
    setCopyState(els.c3, c3Alpha);
    setCopyState(els.c4, c4Alpha);

    window.__KIRO_STATE__ = { p, reduced };
  }

  let currentP = pQuery !== null && Number.isFinite(pQuery) ? clamp01(pQuery) : 0;
  let targetP = currentP;
  let rafId = 0;

  function readScrollProgress() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return clamp01(window.scrollY / maxScroll);
  }

  function scrollToProgress(nextP) {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: clamp01(nextP) * maxScroll, behavior: prefersReduced() ? "instant" : "smooth" });
  }

  function tick() {
    rafId = 0;
    const reduced = prefersReduced() || screenshotMode;
    if (reduced) {
      currentP = targetP;
    } else {
      currentP += (targetP - currentP) * 0.16;
      pointerX += (targetPointerX - pointerX) * 0.12;
      pointerY += (targetPointerY - pointerY) * 0.12;
    }
    render(currentP);
    if (!reduced && !document.hidden) rafId = requestAnimationFrame(tick);
  }

  function scheduleTick() {
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  if (pQuery === null) {
    window.addEventListener("scroll", () => {
      targetP = readScrollProgress();
      scheduleTick();
    }, { passive: true });
  }

  window.addEventListener("pointermove", () => {
    if (!prefersReduced() && !screenshotMode && finePointer.matches) scheduleTick();
  }, { passive: true });

  // Dialog & scroll triggers
  document.getElementById("nav-top-btn")?.addEventListener("click", () => scrollToProgress(0));
  document.querySelectorAll("[data-scroll-to]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = parseFloat(btn.getAttribute("data-scroll-to"));
      if (Number.isFinite(val)) scrollToProgress(val);
    });
  });
  document.querySelectorAll("[data-open-dialog]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const dlg = document.getElementById(btn.getAttribute("data-open-dialog"));
      if (dlg && !dlg.open) dlg.showModal();
      dlg?.querySelectorAll("video[data-autoplay-in-dialog]").forEach((v) => v.play().catch(() => {}));
    });
  });
  document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
    btn.addEventListener("click", () => document.getElementById(btn.getAttribute("data-close-dialog"))?.close());
  });
  document.querySelectorAll("dialog.modal").forEach((dlg) => {
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("close", () => dlg.querySelectorAll("video").forEach((v) => { if (!v.paused) v.pause(); }));
  });

  // Boot ready on initial visible layers
  const bootImgs = [els.s1DoorL, els.s1DoorR, els.s1Portal, els.s1Roof, els.s2Portal, els.s3Portal, els.s4Scene];
  Promise.all([
    ...bootImgs.map((img) => {
      if (!img || (img.complete && img.naturalWidth > 0)) return Promise.resolve();
      return new Promise((res) => {
        img.addEventListener("load", res, { once: true });
        img.addEventListener("error", res, { once: true });
        setTimeout(res, 6000);
      });
    }),
    document.fonts?.ready || Promise.resolve(),
  ]).then(() => {
    if (pQuery !== null && Number.isFinite(pQuery)) {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: clamp01(pQuery) * maxScroll, behavior: "instant" });
      currentP = targetP = clamp01(pQuery);
    } else {
      currentP = targetP = readScrollProgress();
    }
    render(currentP);
    if (loader) {
      if (screenshotMode) loader.style.display = "none";
      else loader.classList.add("is-ready");
    }
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document.body.id = "screenshot-ready";
        document.body.dataset.kiroReady = "true";
        if (!prefersReduced() && !screenshotMode && !document.hidden) scheduleTick();
      });
    });
  });
})();
