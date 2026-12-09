(() => {
  const params = new URLSearchParams(window.location.search);
  const screenshotMode = params.get("screenshot") === "1";
  const reducedParam = params.get("reducedMotion") === "1";
  const pQuery = params.has("p") ? parseFloat(params.get("p")) : null;
  const mediaReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const prefersReduced = () => reducedParam || mediaReduced.matches;

  const worldEl = document.getElementById("world");
  const loader = document.getElementById("stage-loader");
  const nav = document.querySelector(".corner-nav");
  const navTopBtn = document.getElementById("nav-top-btn");
  const navReserveBtn = document.getElementById("nav-reserve-btn");
  const finaleReserveBtn = document.getElementById("finale-reserve-btn");
  const finaleGuideBtn = document.getElementById("finale-guide-btn");
  const reserveDialog = document.getElementById("reserve-dialog");
  const guideDialog = document.getElementById("guide-dialog");
  const reserveForm = document.getElementById("reserve-form");
  const reserveStatus = document.getElementById("reserve-status");

  const scenes = {
    1: document.getElementById("scene-1"),
    2: document.getElementById("scene-2"),
    3: document.getElementById("scene-3"),
    4: document.getElementById("scene-4"),
    5: document.getElementById("scene-5"),
  };

  const videos = {
    1: document.getElementById("s1-video"),
    2: document.getElementById("s2-video"),
    3: document.getElementById("s3-video"),
    4: document.getElementById("s4-video"),
    5: document.getElementById("s5-video"),
  };

  const els = {
    coverWrap: document.getElementById("cover-wrap"),
    s1Scene: document.getElementById("s1-scene"),
    s1Mid: document.getElementById("s1-mid"),
    s1Near: document.getElementById("s1-near"),
    s2Scene: document.getElementById("s2-scene"),
    s2Mid: document.getElementById("s2-mid"),
    s2Near: document.getElementById("s2-near"),
    s3Scene: document.getElementById("s3-scene"),
    s3Mid: document.getElementById("s3-mid"),
    s3Near: document.getElementById("s3-near"),
    s4Scene: document.getElementById("s4-scene"),
    s4Mid: document.getElementById("s4-mid"),
    s4Near: document.getElementById("s4-near"),
    s5Scene: document.getElementById("s5-scene"),
    s5Mid: document.getElementById("s5-mid"),
    s5Near: document.getElementById("s5-near"),
    w1Column: document.getElementById("w1-column"),
    w2Left: document.getElementById("w2-doors-left"),
    w2Right: document.getElementById("w2-doors-right"),
    w3Ledge: document.getElementById("w3-ledge"),
    copy2: document.getElementById("copy-2"),
    copy3: document.getElementById("copy-3"),
    copy4: document.getElementById("copy-4"),
    copy5: document.getElementById("copy-5"),
  };

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const seg = (p, a, b) => clamp01((p - a) / (b - a));
  const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(t));

  let pointerX = 0;
  let pointerY = 0;
  let targetPointerX = 0;
  let targetPointerY = 0;
  const finePointer = window.matchMedia("(pointer: fine)");

  if (!screenshotMode && finePointer.matches) {
    window.addEventListener("pointermove", (e) => {
      targetPointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetPointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  function showNode(el, visible) {
    const next = visible ? "visible" : "hidden";
    if (el.style.visibility !== next) el.style.visibility = next;
    if (!visible && el.style.willChange) el.style.willChange = "auto";
  }

  function setCopyState(el, alpha) {
    const active = alpha > 0.04;
    el.classList.toggle("is-active", active);
    el.style.opacity = String(Number(alpha.toFixed(4)));
    el.inert = !active;
    el.setAttribute("aria-hidden", String(!active));
  }

  function setLayerTransform(el, txPct, tyPct, scale = 1, mirrorX = false, rotateDeg = 0) {
    const sx = mirrorX ? -scale : scale;
    const rot = Math.abs(rotateDeg) > 0.001 ? ` rotate(${rotateDeg.toFixed(3)}deg)` : "";
    el.style.transform = `translate3d(${txPct.toFixed(3)}%, ${tyPct.toFixed(3)}%, 0) scale(${sx.toFixed(4)}, ${scale.toFixed(4)})${rot}`;
  }

  function setBlur(el, px) {
    el.style.filter = px <= 0.15 ? "none" : `blur(${px.toFixed(2)}px)`;
  }

  function initVideoListeners() {
    Object.entries(videos).forEach(([numStr, vid]) => {
      if (!vid) return;
      const num = Number(numStr);
      vid.addEventListener("playing", () => {
        if (prefersReduced() || screenshotMode) return;
        vid.classList.add("is-playing");
        if (num === 2 && els.s2Mid) {
          els.s2Mid.classList.add("is-hidden-for-video");
        }
      });
    });
  }

  function syncSceneVideo(sceneNum, isVisible, tx, ty, scale, reduced) {
    const vid = videos[sceneNum];
    if (!vid) return;
    if (reduced || screenshotMode) {
      if (!vid.paused) vid.pause();
      vid.classList.remove("is-playing");
      if (sceneNum === 2 && els.s2Mid) els.s2Mid.classList.remove("is-hidden-for-video");
      return;
    }
    if (isVisible) {
      setLayerTransform(vid, tx, ty, scale);
      if (!vid.getAttribute("src") && vid.dataset.src) {
        vid.preload = "auto";
        vid.src = vid.dataset.src;
      }
      if (!document.hidden && vid.paused) {
        vid.play().catch(() => {});
      }
    } else if (!vid.paused) {
      vid.pause();
    }
  }

  function warmDecodeOffscreen() {
    const restImgs = [
      els.s2Scene, els.s2Mid, els.s2Near,
      els.s3Scene, els.s3Mid, els.s3Near,
      els.s4Scene, els.s4Mid, els.s4Near,
      els.s5Scene, els.s5Mid, els.s5Near,
      els.w1Column, els.w2Left, els.w2Right, els.w3Ledge,
    ];
    for (const img of restImgs) {
      if (img && typeof img.decode === "function") {
        img.decode().catch(() => {});
      }
    }
    if (!prefersReduced() && !screenshotMode) {
      [1, 2, 3, 4, 5].forEach((n) => {
        const vid = videos[n];
        if (!vid || !vid.dataset.src) return;
        vid.preload = "auto";
        if (!vid.getAttribute("src")) {
          vid.src = vid.dataset.src;
          vid.load();
        }
      });
    }
  }

  initVideoListeners();

  function render(pRaw) {
    const p = clamp01(pRaw);
    const reduced = prefersReduced();
    const pxShift = reduced || screenshotMode ? 0 : pointerX;
    const pyShift = reduced || screenshotMode ? 0 : pointerY;

    // Corner nav hidden at p = 0, revealed once scrolling starts
    const showNav = p > 0.045;
    nav.classList.toggle("is-visible", showNav);
    nav.inert = !showNav;
    nav.setAttribute("aria-hidden", String(!showNav));

    // Tone for top-left brand over bright vs dark upper-left backgrounds
    // S1 (p < 0.20) has bright mist sky; S2, S3 (dark cedar eaves top-left), S4, S5 use dark tone with light ink
    nav.dataset.tone = p < 0.20 ? "light" : "dark";

    // Transition windows (strictly 100% occluded seams, zero pre-activation flash)
    const t1 = seg(p, 0.14, 0.21);
    const t2 = seg(p, 0.36, 0.43);
    const t3 = seg(p, 0.58, 0.65);
    const t4 = seg(p, 0.79, 0.86);

    // Calm rigid-body breeze sway for isolated foreground cutouts (zero jelly wiggle)
    const windActive = !reduced && !screenshotMode;
    const wt = windActive ? ambientTime : 0;
    const windGust = windActive ? (0.65 + 0.35 * Math.sin(wt * 0.42) * Math.cos(wt * 0.19)) : 0;
    const leafSwayX = windActive ? (Math.sin(wt * 0.55) * 0.24 + Math.sin(wt * 1.15 + 1.0) * 0.08) * windGust : 0;
    const leafSwayY = windActive ? (Math.cos(wt * 0.48 + 0.5) * 0.12) * windGust : 0;
    const leafRot = windActive ? (Math.sin(wt * 0.52 + 0.4) * 0.28 + Math.sin(wt * 1.08) * 0.09) * windGust : 0;
    const chainRot = windActive ? (Math.sin(wt * 0.62) * 0.22) * windGust : 0;
    const lanternRot = windActive ? (Math.sin(wt * 0.50 + 0.3) * 0.35) : 0;

    const layerTransforms = {
      s1Scene: { tx: 0, ty: 0, s: 1.02 },
      s2Scene: { tx: 0, ty: 0, s: 1.02 },
      s2Mid: { tx: 0.015, ty: 0.015, s: 1.02 },
      s3Scene: { tx: 0, ty: 0, s: 1.02 },
      s4Scene: { tx: 0, ty: 0, s: 1.02 },
      s5Scene: { tx: 0, ty: 0, s: 1.02 },
    };

    const worldH = worldEl ? worldEl.clientHeight : window.innerHeight;
    const bottomCropPct = Math.max(0, (worldH - window.innerHeight) / (2 * Math.max(1, worldH))) * 100;
    const s5Lift = Math.min(13.0, Math.max(0, bottomCropPct - 0.8));
    let s4RevealV = 0;
    // Determine visible scenes (keep <= 6 active textures at any p)
    const s1On = p < 0.21;
    const s2On = p >= 0.14 && p < 0.395;
    const s3On = p >= 0.395 && p < 0.65;
    const s4On = p >= 0.58 && p < 0.86;
    const s5On = p >= 0.79;

    showNode(scenes[1], s1On);
    showNode(scenes[2], s2On);
    showNode(scenes[3], s3On);
    showNode(scenes[4], s4On);
    showNode(scenes[5], s5On);

    // Scene 1: Cover (0.00 -> 0.21)
    if (s1On) {
      const u1 = reduced ? 0 : seg(p, 0, 0.14);
      const titleFade = p < 0.02 ? 1 : 1 - ease(seg(p, 0.02, 0.055));
      const titleY = -12 * u1;
      els.coverWrap.style.opacity = String(titleFade.toFixed(4));
      els.coverWrap.style.transform = `translate3d(${(-pxShift * 0.6).toFixed(3)}%, ${titleY.toFixed(3)}%, 0)`;

      const s1Tx = -pxShift * 0.35 - 1.2 * u1;
      const s1Ty = -pyShift * 0.25;
      const s1Scale = 1.02 + 0.05 * u1;
      layerTransforms.s1Scene = { tx: s1Tx / 100, ty: s1Ty / 100, s: s1Scale };
      // z-scene slow zoom + pan
      setLayerTransform(els.s1Scene, s1Tx, s1Ty, s1Scale);
      syncSceneVideo(1, true, s1Tx, s1Ty, s1Scale, reduced);
      // z-mid anchored bottom + left: tuck outward leftward/downward so cut edges never show
      setLayerTransform(els.s1Mid, -1.8 - 2.6 * u1 + pxShift * 0.85, 2.2 - 1.2 * u1 + pyShift * 0.55, 1.03);
      // z-near cedar boughs along outer left & upper-right: push outward, subtle bokeh + breeze sway
      setLayerTransform(els.s1Near, pxShift * 1.4 + leafSwayX, -1.0 * u1 + pyShift * 0.9 + leafSwayY, 1.055 + 0.09 * u1, false, leafRot);
      setBlur(els.s1Near, u1 > 0.1 ? u1 * 2.5 : 0);
    } else {
      syncSceneVideo(1, false, 0, 0, 1.02, reduced);
    }

    // Scene 2: Cedar Courtyard (0.14 -> 0.395)
    if (s2On) {
      const u2 = reduced ? 0 : seg(p, 0.21, 0.36);
      const w1Center = 50 + (66 - 132 * t1);
      const clipL = Math.max(0, Math.min(100, w1Center));
      scenes[2].style.clipPath = clipL > 0 ? `inset(0 0 0 ${clipL.toFixed(3)}%)` : "none";

      const s2Tx = -pxShift * 0.35 - 1.0 * u2;
      const s2Ty = -pyShift * 0.25;
      const s2Scale = 1.02 + 0.045 * u2;
      layerTransforms.s2Scene = { tx: s2Tx / 100, ty: s2Ty / 100, s: s2Scale };
      setLayerTransform(els.s2Scene, s2Tx, s2Ty, s2Scale);
      syncSceneVideo(2, true, s2Tx, s2Ty, s2Scale, reduced);
      // z-mid anchored bottom + right: keep positive outward clamp on right/bottom
      const s2MidTx = 1.5 + 2.5 * u2 + pxShift * 0.85;
      const s2MidTy = 1.5 + 1.2 * u2 + pyShift * 0.5;
      layerTransforms.s2Mid = { tx: s2MidTx / 100, ty: s2MidTy / 100, s: 1.02 };
      setLayerTransform(els.s2Mid, s2MidTx, s2MidTy, 1.02);
      // z-near anchored top + right (charred eave + bronze rain chain sway)
      setLayerTransform(els.s2Near, 1.8 + 3.2 * u2 + pxShift * 1.3 + leafSwayX * 0.22, -1.5 - 1.0 * u2 + pyShift * 0.8, 1.045, false, chainRot);
    } else {
      scenes[2].style.clipPath = "none";
      syncSceneVideo(2, false, 0, 0, 1.02, reduced);
    }
    const c2In = p >= 0.19 && p < 0.365 ? (p < 0.22 ? seg(p, 0.19, 0.22) : 1 - seg(p, 0.335, 0.365)) : 0;
    setCopyState(els.copy2, c2In);

    // Scene 3: Thermal Basin (0.395 -> 0.65)
    if (s3On) {
      const u3 = reduced ? 0 : seg(p, 0.43, 0.58);
      const s3Tx = -pxShift * 0.35 - 0.8 * u3;
      const s3Ty = -pyShift * 0.25;
      const s3Scale = 1.02 + 0.045 * u3;
      layerTransforms.s3Scene = { tx: s3Tx / 100, ty: s3Ty / 100, s: s3Scale };
      setLayerTransform(els.s3Scene, s3Tx, s3Ty, s3Scale);
      syncSceneVideo(3, true, s3Tx, s3Ty, s3Scale, reduced);
      // z-mid anchored bottom + left
      setLayerTransform(els.s3Mid, -1.5 - 2.4 * u3 + pxShift * 0.85, 1.5 + 1.1 * u3 + pyShift * 0.5, 1.02);
      // z-near anchored left + top + bottom
      setLayerTransform(els.s3Near, -1.2 - 2.0 * u3 + pxShift * 1.2, pyShift * 0.6, 1.02);
    } else {
      syncSceneVideo(3, false, 0, 0, 1.02, reduced);
    }
    const c3In = p >= 0.42 && p < 0.585 ? (p < 0.45 ? seg(p, 0.42, 0.45) : 1 - seg(p, 0.555, 0.585)) : 0;
    setCopyState(els.copy3, c3In);

    // Scene 4: Tea Room at Dusk (0.58 -> 0.86)
    if (s4On) {
      const u4 = reduced ? 0 : seg(p, 0.65, 0.79);
      const w3Center = 50 + (66 - 132 * t3);
      const clipT = Math.max(0, Math.min(100, w3Center));
      s4RevealV = clipT > 0 ? Math.max(0, 1 - clipT / 100) : 1;
      scenes[4].style.clipPath = clipT > 0 ? `inset(${clipT.toFixed(3)}% 0 0 0)` : "none";

      const s4Tx = -pxShift * 0.35 + 0.8 * u4;
      const s4Ty = -pyShift * 0.25;
      const s4Scale = 1.02 + 0.045 * u4;
      layerTransforms.s4Scene = { tx: s4Tx / 100, ty: s4Ty / 100, s: s4Scale };
      setLayerTransform(els.s4Scene, s4Tx, s4Ty, s4Scale);
      syncSceneVideo(4, true, s4Tx, s4Ty, s4Scale, reduced);
      // z-mid anchored bottom + right
      setLayerTransform(els.s4Mid, 1.2 + 2.0 * u4 + pxShift * 0.85, 1.4 + 1.2 * u4 + pyShift * 0.5, 1.02);
      // z-near anchored right (hanging shoji lantern gently sways on ceiling rod)
      setLayerTransform(els.s4Near, 1.2 + 2.2 * u4 + pxShift * 1.3, pyShift * 0.8, 1.04, false, lanternRot);
    } else {
      scenes[4].style.clipPath = "none";
      syncSceneVideo(4, false, 0, 0, 1.02, reduced);
    }
    const c4In = p >= 0.635 && p < 0.795 ? (p < 0.66 ? seg(p, 0.635, 0.66) : 1 - seg(p, 0.77, 0.795)) : 0;
    setCopyState(els.copy4, c4In);

    // Scene 5: Nocturnal Finale (0.79 -> 1.00)
    if (s5On) {
      const u5 = reduced ? 0 : seg(p, 0.86, 1.0);
      const w4Center = 50 + (-66 + 132 * t4);
      const clipR = Math.max(0, Math.min(100, 100 - w4Center));
      scenes[5].style.clipPath = clipR > 0 ? `inset(0 ${clipR.toFixed(3)}% 0 0)` : "none";

      const s5Tx = -pxShift * 0.3;
      const s5Ty = -pyShift * 0.2 - s5Lift - 0.6 * u5;
      const s5Scale = 1.02 + 0.04 * u5;
      layerTransforms.s5Scene = { tx: s5Tx / 100, ty: s5Ty / 100, s: s5Scale };
      setLayerTransform(els.s5Scene, s5Tx, s5Ty, s5Scale);
      syncSceneVideo(5, true, s5Tx, s5Ty, s5Scale, reduced);
      setLayerTransform(els.s5Mid, -1.5 - 1.5 * u5 + pxShift * 0.75, 1.5 - s5Lift * 0.85 + 0.6 * u5 + pyShift * 0.4, 1.02);
      setLayerTransform(els.s5Near, pxShift * 1.1 + leafSwayX * 0.9, 1.2 * u5 - s5Lift * 0.75 + pyShift * 0.6 + leafSwayY * 0.7, 1.055 + 0.03 * u5, false, -leafRot * 0.85);
    } else {
      scenes[5].style.clipPath = "none";
      syncSceneVideo(5, false, 0, 0, 1.02, reduced);
    }
    const c5In = p >= 0.845 ? seg(p, 0.845, 0.885) : 0;
    setCopyState(els.copy5, c5In);

    // Wipes
    // T1 (0.14..0.21) & T4 (0.79..0.86) share w1Column
    if (t1 > 0 && t1 < 1) {
      els.w1Column.style.zIndex = "25";
      showNode(els.w1Column, true);
      setLayerTransform(els.w1Column, 66 - 132 * t1, 0, 1.02, false);
    } else if (t4 > 0 && t4 < 1) {
      els.w1Column.style.zIndex = "55";
      showNode(els.w1Column, true);
      setLayerTransform(els.w1Column, -66 + 132 * t4, 0, 1.02, true);
    } else {
      showNode(els.w1Column, false);
    }

    // T2 (0.36..0.43): symmetrical parting cedar doors
    if (t2 > 0 && t2 < 1) {
      showNode(els.w2Left, true);
      showNode(els.w2Right, true);
      const doorShift = t2 < 0.48
        ? 55 * (1 - ease(t2 / 0.48))
        : t2 > 0.52
          ? 55 * ease((t2 - 0.52) / 0.48)
          : 0;
      setLayerTransform(els.w2Left, -doorShift, 0, 1.02);
      setLayerTransform(els.w2Right, doorShift, 0, 1.02);
    } else {
      showNode(els.w2Left, false);
      showNode(els.w2Right, false);
    }

    // T3 (0.58..0.65): pillar-free horizontal basalt beam bottom-to-top
    if (t3 > 0 && t3 < 1) {
      showNode(els.w3Ledge, true);
      setLayerTransform(els.w3Ledge, 0, 66 - 132 * t3, 1.02);
    } else {
      showNode(els.w3Ledge, false);
    }

    window.__KIRO_STATE__ = { p, pxShift, pyShift, reduced, windGust, transforms: layerTransforms, s4RevealV };
    window.__KIRO_AMBIENT__?.setState(p, pxShift, pyShift, reduced, layerTransforms, windGust, s4RevealV);
  }

  let currentP = pQuery !== null && Number.isFinite(pQuery) ? clamp01(pQuery) : 0;
  let targetP = currentP;
  let rafId = 0;
  let ambientTime = 0;
  let lastTickMs = performance.now();

  function readScrollProgress() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return clamp01(window.scrollY / maxScroll);
  }

  function tick(now = performance.now()) {
    rafId = 0;
    const dt = Math.min(0.1, Math.max(0, (now - lastTickMs) * 0.001));
    lastTickMs = now;
    const reduced = prefersReduced() || screenshotMode;
    if (reduced) {
      currentP = targetP;
      ambientTime = 0;
    } else {
      ambientTime += dt;
      currentP += (targetP - currentP) * 0.16;
      pointerX += (targetPointerX - pointerX) * 0.12;
      pointerY += (targetPointerY - pointerY) * 0.12;
    }

    render(currentP);

    if (!reduced && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function scheduleTick() {
    if (!rafId) {
      lastTickMs = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      Object.values(videos).forEach((v) => { if (v && !v.paused) v.pause(); });
    } else if (!prefersReduced() && !screenshotMode) {
      render(currentP);
      scheduleTick();
    }
  });

  mediaReduced.addEventListener("change", () => {
    if (mediaReduced.matches) {
      Object.entries(videos).forEach(([n, v]) => syncSceneVideo(Number(n), false, 0, 0, 1.02, true));
      render(currentP);
    } else if (!screenshotMode) {
      render(currentP);
      scheduleTick();
    }
  });

  if (pQuery === null) {
    window.addEventListener("scroll", () => {
      targetP = readScrollProgress();
      scheduleTick();
    }, { passive: true });
  }

  window.addEventListener("pointermove", () => {
    if (!prefersReduced() && !screenshotMode && finePointer.matches) scheduleTick();
  }, { passive: true });

  // Interactive navigation and dialogs
  navTopBtn?.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: prefersReduced() ? "instant" : "smooth" });
  });
  navReserveBtn?.addEventListener("click", () => reserveDialog?.showModal());
  finaleReserveBtn?.addEventListener("click", () => reserveDialog?.showModal());
  finaleGuideBtn?.addEventListener("click", () => guideDialog?.showModal());

  document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.getAttribute("data-close-dialog"));
      target?.close();
    });
  });

  [reserveDialog, guideDialog].forEach((dlg) => {
    dlg?.addEventListener("click", (e) => {
      if (e.target === dlg) dlg.close();
    });
  });

  reserveForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(reserveForm);
    const session = String(data.get("session") || "");
    const guests = String(data.get("guests") || "");
    const date = String(data.get("date") || "");
    reserveStatus.hidden = false;
    reserveStatus.textContent = `Demo request prepared for ${guests} (${session}) on ${date}. No payment or booking was processed.`;
  });

  // Boot gating strictly on Beat-0 visible layers + fonts
  function bootReady() {
    const bootImgs = [els.s1Scene, els.s1Mid, els.s1Near];
    const imgsLoaded = Promise.all(
      bootImgs.map((img) => {
        if (!img || (img.complete && img.naturalWidth > 0)) return Promise.resolve();
        return new Promise((res) => {
          img.addEventListener("load", res, { once: true });
          img.addEventListener("error", res, { once: true });
          setTimeout(res, 6000);
        });
      })
    );

    Promise.all([imgsLoaded, document.fonts.ready]).then(() => {
      if (pQuery !== null && Number.isFinite(pQuery)) {
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: clamp01(pQuery) * maxScroll, behavior: "instant" });
        currentP = targetP = clamp01(pQuery);
      } else {
        currentP = targetP = readScrollProgress();
      }
      render(currentP);
      if (screenshotMode) {
        loader.style.display = "none";
      } else {
        loader.classList.add("is-ready");
      }
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          document.body.id = "screenshot-ready";
          if (!screenshotMode) warmDecodeOffscreen();
          if (!prefersReduced() && !screenshotMode && !document.hidden) scheduleTick();
        });
      });
    });
  }

  bootReady();
})();
