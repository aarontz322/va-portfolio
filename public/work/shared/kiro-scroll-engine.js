/* Shared KIRO 4-Scene Full-Viewport Scroll Cinema Engine
 * Zero-dependency vanilla JS runtime.
 */
(() => {
  window.__KIRO_ENGINE_ACTIVE__ = true;

  const params = new URLSearchParams(window.location.search);
  const screenshotMode = params.get("screenshot") === "1";
  const reducedParam = params.get("reducedMotion") === "1";
  const pQuery = params.has("p") ? parseFloat(params.get("p")) : null;
  const mediaReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const prefersReduced = () => reducedParam || mediaReduced.matches;

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const seg = (p, a, b) => clamp01((p - a) / Math.max(1e-6, b - a));
  const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(t));

  const worldEl = document.getElementById("world") || document.querySelector(".world");
  const loader = document.getElementById("stage-loader") || document.querySelector(".stage-loader");
  const nav = document.querySelector(".corner-nav");
  const navThreshold = parseFloat(
    nav?.dataset.showAfter || document.body.dataset.navThreshold || "0.045"
  );

  // Locate scenes 1..4 via data-scene or #scene-N
  const scenes = {};
  const sceneMeta = {};
  [1, 2, 3, 4].forEach((n) => {
    const el =
      document.querySelector(`.scene[data-scene="${n}"]`) ||
      document.getElementById(`scene-${n}`);
    if (!el) return;
    scenes[n] = el;
    const vid = el.querySelector(".z-scene-video");
    const still = el.querySelector(".z-scene");
    if (vid && !still) {
      vid.classList.add("is-solo");
    }
    const rawOrigin = (el.dataset.portalOrigin || "50,50").split(",").map(Number);
    const portalOx = Number.isFinite(rawOrigin[0]) ? clamp01(rawOrigin[0] / 100) * 100 : 50;
    const portalOy = Number.isFinite(rawOrigin[1]) ? clamp01(rawOrigin[1] / 100) * 100 : 50;
    const rawZoom = parseFloat(el.dataset.portalZoom || "5.2");
    const portalZoom = Number.isFinite(rawZoom) ? Math.max(1.5, rawZoom) : 5.2;

    sceneMeta[n] = {
      el,
      still,
      portal: el.querySelector(".z-portal"),
      scrim: el.querySelector(".scene-scrim"),
      vid,
      hasStill: !!still,
      mid: el.querySelector(".z-mid"),
      near: el.querySelector(".z-near, .z-fg"),
      coverWrap: el.querySelector(".cover-wrap"),
      transition: el.dataset.transition || (n === 2 ? "wipe-left" : n === 3 ? "split" : "wipe-up"),
      portalOx,
      portalOy,
      portalZoom,
      navTone: el.dataset.navTone || el.dataset.tone || (n === 1 ? "light" : "dark"),
      coverFade: el.dataset.coverFade || (n === 1 ? "transition" : "never"),
      wipeFor: document.querySelector(`.wipe[data-wipe-for="${n}"]`),
      wipeLeft: document.querySelector(`.wipe[data-wipe-left="${n}"]`),
      wipeRight: document.querySelector(`.wipe[data-wipe-right="${n}"]`),
      copyEl:
        document.querySelector(`.scene-copy[data-copy-scene="${n}"]`) ||
        document.getElementById(`copy-${n}`),
    };
  });

  // Pointer parallax tracking
  let pointerX = 0;
  let pointerY = 0;
  let targetPointerX = 0;
  let targetPointerY = 0;
  const finePointer = window.matchMedia("(pointer: fine)");

  if (!screenshotMode && finePointer.matches) {
    window.addEventListener(
      "pointermove",
      (e) => {
        targetPointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
        targetPointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      },
      { passive: true }
    );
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

  function setLayerTransform(el, txPct, tyPct, scale = 1, mirrorX = false, rotateDeg = 0) {
    if (!el) return;
    const sx = mirrorX ? -scale : scale;
    const rot = Math.abs(rotateDeg) > 0.001 ? ` rotate(${rotateDeg.toFixed(3)}deg)` : "";
    el.style.transform = `translate3d(${txPct.toFixed(3)}%, ${tyPct.toFixed(3)}%, 0) scale(${sx.toFixed(4)}, ${scale.toFixed(4)})${rot}`;
  }

  function initVideoListeners() {
    Object.values(sceneMeta).forEach((m) => {
      const vid = m.vid;
      if (!vid) return;
      vid.addEventListener("playing", () => {
        if (prefersReduced() || screenshotMode) return;
        vid.classList.add("is-playing");
      });
    });
  }

  function syncSceneVideo(meta, isVisible, tx, ty, scale, reduced) {
    const vid = meta?.vid;
    if (!vid) return;
    if (reduced || screenshotMode) {
      if (!vid.paused) vid.pause();
      vid.classList.remove("is-playing");
      if (!meta.hasStill) {
        if (!vid.getAttribute("src") && vid.dataset.src) {
          vid.preload = "metadata";
          vid.src = vid.dataset.src;
        }
        setLayerTransform(vid, tx, ty, scale);
      }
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

  function applySceneTransition(meta, tRaw, wipeProgress, reduced) {
    if (!meta || !meta.el) return;
    const el = meta.el;
    const t = ease(tRaw);
    const kind = reduced && meta.transition.startsWith("slide-") ? "fade" : meta.transition;

    // Reset defaults before applying active transition
    el.style.opacity = "";
    el.style.transform = "";

    if (t >= 0.999) {
      el.style.clipPath = "none";
      if (meta.wipeFor) showNode(meta.wipeFor, false);
      if (meta.wipeLeft) showNode(meta.wipeLeft, false);
      if (meta.wipeRight) showNode(meta.wipeRight, false);
      return;
    }

    if (kind === "portal-doors") {
      if (reduced) {
        el.style.clipPath = "none";
        el.style.opacity = String(Number(t.toFixed(4)));
        if (meta.wipeLeft) showNode(meta.wipeLeft, false);
        if (meta.wipeRight) showNode(meta.wipeRight, false);
        return;
      }

      let shift = 58;
      let doorScale = 1.02;
      if (tRaw < 0.36) {
        const closeU = ease(seg(tRaw, 0, 0.36));
        shift = 56 * (1 - closeU);
        doorScale = 1.02 + 0.04 * closeU;
        el.style.opacity = "0";
        el.style.clipPath = "inset(0 50% 0 50%)";
      } else if (tRaw <= 0.44) {
        shift = 0;
        doorScale = 1.06;
        el.style.opacity = "1";
        el.style.clipPath = "inset(0 50% 0 50%)";
      } else {
        const openU = ease(seg(tRaw, 0.44, 1.0));
        shift = 58 * openU;
        doorScale = 1.06 + 0.2 * openU;
        const half = Math.max(0, 50 * (1 - openU));
        el.style.opacity = "1";
        el.style.clipPath = half > 0.05 ? `inset(0 ${half.toFixed(3)}% 0 ${half.toFixed(3)}%)` : "none";
        if (openU < 0.999) {
          el.style.transform = `scale(${(0.96 + 0.04 * openU).toFixed(4)})`;
        }
      }

      if (meta.wipeLeft && meta.wipeRight && wipeProgress > 0 && wipeProgress < 1) {
        showNode(meta.wipeLeft, true);
        showNode(meta.wipeRight, true);
        setLayerTransform(meta.wipeLeft, -shift, 0, doorScale, false);
        setLayerTransform(meta.wipeRight, shift, 0, doorScale, true);
      } else {
        if (meta.wipeLeft) showNode(meta.wipeLeft, false);
        if (meta.wipeRight) showNode(meta.wipeRight, false);
      }
      return;
    }

    if (kind === "portal-aperture") {
      el.style.clipPath = "none";
      el.style.opacity = reduced ? String(Number(t.toFixed(4))) : "1";
      return;
    }

    if (kind === "fade") {
      el.style.clipPath = "none";
      el.style.opacity = String(Number(t.toFixed(4)));
    } else if (kind === "slide-up") {
      el.style.clipPath = "none";
      el.style.transform = `translate3d(0, ${((1 - t) * 100).toFixed(3)}%, 0)`;
    } else if (kind === "slide-left") {
      el.style.clipPath = "none";
      el.style.transform = `translate3d(${((1 - t) * 100).toFixed(3)}%, 0, 0)`;
    } else if (kind === "slide-right") {
      el.style.clipPath = "none";
      el.style.transform = `translate3d(${(-(1 - t) * 100).toFixed(3)}%, 0, 0)`;
    } else if (kind === "wipe-right") {
      if (meta.wipeFor && wipeProgress > 0 && wipeProgress < 1) {
        const wCenter = 50 + (-72 + 144 * t);
        const clipR = Math.max(0, Math.min(100, 100 - wCenter));
        el.style.clipPath = clipR > 0 ? `inset(0 ${clipR.toFixed(3)}% 0 0)` : "none";
        showNode(meta.wipeFor, true);
        setLayerTransform(meta.wipeFor, -72 + 144 * t, 0, 1.04, true);
      } else {
        const clipR = Math.max(0, Math.min(100, (1 - t) * 100));
        el.style.clipPath = clipR > 0 ? `inset(0 ${clipR.toFixed(3)}% 0 0)` : "none";
        if (meta.wipeFor) showNode(meta.wipeFor, false);
      }
    } else if (kind === "wipe-up") {
      const clipT = Math.max(0, Math.min(100, (1 - t) * 100));
      el.style.clipPath = clipT > 0 ? `inset(${clipT.toFixed(3)}% 0 0 0)` : "none";
      if (meta.wipeFor && wipeProgress > 0 && wipeProgress < 1) {
        showNode(meta.wipeFor, true);
        setLayerTransform(meta.wipeFor, 0, 66 - 132 * t, 1.02);
      } else if (meta.wipeFor) {
        showNode(meta.wipeFor, false);
      }
    } else if (kind === "wipe-down") {
      const clipB = Math.max(0, Math.min(100, (1 - t) * 100));
      el.style.clipPath = clipB > 0 ? `inset(0 0 ${clipB.toFixed(3)}% 0)` : "none";
      if (meta.wipeFor && wipeProgress > 0 && wipeProgress < 1) {
        showNode(meta.wipeFor, true);
        setLayerTransform(meta.wipeFor, 0, -66 + 132 * t, 1.02);
      } else if (meta.wipeFor) {
        showNode(meta.wipeFor, false);
      }
    } else if (kind === "split") {
      const half = Math.max(0, Math.min(50, (1 - t) * 50));
      el.style.clipPath = half > 0 ? `inset(0 ${half.toFixed(3)}% 0 ${half.toFixed(3)}%)` : "none";
      if (meta.wipeLeft && meta.wipeRight && wipeProgress > 0 && wipeProgress < 1) {
        showNode(meta.wipeLeft, true);
        showNode(meta.wipeRight, true);
        const shift = wipeProgress < 0.48
          ? 55 * (1 - ease(wipeProgress / 0.48))
          : wipeProgress > 0.52
            ? 55 * ease((wipeProgress - 0.52) / 0.48)
            : 0;
        setLayerTransform(meta.wipeLeft, -shift, 0, 1.02);
        setLayerTransform(meta.wipeRight, shift, 0, 1.02);
      } else {
        if (meta.wipeLeft) showNode(meta.wipeLeft, false);
        if (meta.wipeRight) showNode(meta.wipeRight, false);
      }
    } else if (kind === "iris" || kind === "circle") {
      const r = t * 76;
      el.style.clipPath = `circle(${r.toFixed(3)}% at 50% 50%)`;
    } else {
      // Default: wipe-left (right-to-left architectural reveal)
      if (meta.wipeFor && wipeProgress > 0 && wipeProgress < 1) {
        const wCenter = 50 + (72 - 144 * t);
        const clipL = Math.max(0, Math.min(100, wCenter));
        el.style.clipPath = clipL > 0 ? `inset(0 0 0 ${clipL.toFixed(3)}%)` : "none";
        showNode(meta.wipeFor, true);
        setLayerTransform(meta.wipeFor, 72 - 144 * t, 0, 1.04);
      } else {
        const clipL = Math.max(0, Math.min(100, (1 - t) * 100));
        el.style.clipPath = clipL > 0 ? `inset(0 0 0 ${clipL.toFixed(3)}%)` : "none";
        if (meta.wipeFor) showNode(meta.wipeFor, false);
      }
    }
  }

  function warmDecodeOffscreen() {
    Object.values(sceneMeta).forEach((m) => {
      [m.still, m.portal, m.mid, m.near, m.wipeFor, m.wipeLeft, m.wipeRight].forEach((img) => {
        if (img && typeof img.decode === "function") {
          img.decode().catch(() => {});
        }
      });
      if (!prefersReduced() && !screenshotMode && m.vid && m.vid.dataset.src) {
        m.vid.preload = "auto";
        if (!m.vid.getAttribute("src")) {
          m.vid.src = m.vid.dataset.src;
          m.vid.load();
        }
      }
    });
  }

  initVideoListeners();

  const progressSubscribers = new Set();
  let ambientTime = 0;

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

  function resetPortalExit(outMeta) {
    if (!outMeta || !outMeta.el) return;
    outMeta.el.classList.remove("is-portal-exiting");
    if (outMeta.el.style.zIndex) outMeta.el.style.zIndex = "";
    if (outMeta.el.style.opacity) outMeta.el.style.opacity = "";
    if (outMeta.el.style.filter) outMeta.el.style.filter = "";
    if (outMeta.still && outMeta.still.style.opacity) outMeta.still.style.opacity = "";
    if (outMeta.scrim && outMeta.scrim.style.opacity) outMeta.scrim.style.opacity = "";
    if (outMeta.near && outMeta.near.style.opacity) outMeta.near.style.opacity = "";
    if (outMeta.portal) showNode(outMeta.portal, false);
  }

  function applyPortalAperturePair(outMeta, inMeta, tRaw, outIdx, restState, sOutOn, pxShift, pyShift, reduced) {
    if (!outMeta || !inMeta || inMeta.transition !== "portal-aperture") return;
    if (reduced || !sOutOn || tRaw <= 0 || tRaw >= 1) {
      resetPortalExit(outMeta);
      return;
    }

    const u = ease(tRaw);
    outMeta.el.classList.add("is-portal-exiting");
    outMeta.el.style.zIndex = String((outIdx + 1) * 10 + 5);

    const glassFade = 1 - ease(seg(tRaw, 0.0, 0.16));
    if (outMeta.still) outMeta.still.style.opacity = String(Number(glassFade.toFixed(4)));
    if (outMeta.scrim) outMeta.scrim.style.opacity = String(Number(glassFade.toFixed(4)));
    if (outMeta.near) {
      const nearFade = 1 - ease(seg(tRaw, 0.0, 0.45));
      outMeta.near.style.opacity = String(Number(nearFade.toFixed(4)));
    }
    if (outMeta.portal) showNode(outMeta.portal, true);

    const { tx, ty, S } = computeApertureTransform(
      inMeta.portalOx,
      inMeta.portalOy,
      u,
      restState.scale,
      inMeta.portalZoom,
      restState.tx,
      restState.ty
    );

    setLayerTransform(outMeta.portal, tx, ty, S);
    setLayerTransform(outMeta.still, tx, ty, S);
    if (outMeta.near) {
      const sNear = S * (1 + 0.16 * u);
      const maxNearShift = Math.max(0, 50 * (sNear - 1));
      const txNear = Math.max(-maxNearShift, Math.min(maxNearShift, tx));
      const tyNear = Math.max(-maxNearShift, Math.min(maxNearShift, ty));
      setLayerTransform(outMeta.near, txNear, tyNear, sNear);
    }

    const blurPx = seg(tRaw, 0.52, 0.94) * 5.0;
    outMeta.el.style.filter = blurPx > 0.1 ? `blur(${blurPx.toFixed(2)}px)` : "";
    const outOpacity = 1 - ease(seg(tRaw, 0.68, 0.98));
    outMeta.el.style.opacity = String(Number(outOpacity.toFixed(4)));

    // Incoming scene glides gently forward inside the opening
    const inScale = 0.94 + 0.08 * u;
    setLayerTransform(inMeta.still, -pxShift * 0.35 * u, -pyShift * 0.25, inScale);
  }

  function render(pRaw) {
    const p = clamp01(pRaw);
    const reduced = prefersReduced();
    const pxShift = reduced || screenshotMode ? 0 : pointerX;
    const pyShift = reduced || screenshotMode ? 0 : pointerY;

    const next2Portal = sceneMeta[2]?.transition === "portal-doors";
    const next4Portal = sceneMeta[4]?.transition === "portal-doors";
    const ap2 = sceneMeta[2]?.transition === "portal-aperture";
    const ap3 = sceneMeta[3]?.transition === "portal-aperture";
    const ap4 = sceneMeta[4]?.transition === "portal-aperture";

    const t1Start = ap2 ? 0.14 : next2Portal ? 0.16 : 0.19;
    const t1End = ap2 ? 0.30 : next2Portal ? 0.28 : 0.27;
    const t2Start = ap3 ? 0.41 : 0.43;
    const t2End = ap3 ? 0.56 : 0.51;
    const t3Start = ap4 ? 0.67 : next4Portal ? 0.68 : 0.69;
    const t3End = ap4 ? 0.82 : next4Portal ? 0.80 : 0.77;

    const t1 = seg(p, t1Start, t1End);
    const t2 = seg(p, t2Start, t2End);
    const t3 = seg(p, t3Start, t3End);

    const s1On = p < t1End;
    const s2On = p >= t1Start && p < t2End;
    const s3On = p >= t2Start && p < t3End;
    const s4On = p >= t3Start;

    const activeScene = p >= 0.73 ? 4 : p >= 0.47 ? 3 : p >= 0.23 ? 2 : 1;

    // Corner navigation visibility & contrast tone
    if (nav) {
      const showNav = p > navThreshold;
      nav.classList.toggle("is-visible", showNav);
      nav.inert = !showNav;
      nav.setAttribute("aria-hidden", String(!showNav));
      nav.dataset.tone = sceneMeta[activeScene]?.navTone || (activeScene === 1 ? "light" : "dark");
    }

    // Subtle organic rigid-body drift for foreground foliage/elements when active
    const windActive = !reduced && !screenshotMode;
    const wt = windActive ? ambientTime : 0;
    const swayX = windActive ? Math.sin(wt * 0.52) * 0.18 : 0;
    const swayY = windActive ? Math.cos(wt * 0.46 + 0.4) * 0.1 : 0;

    // Lift calculation for closing scene on taller-than-16:9 screens if opted in
    const worldH = worldEl ? worldEl.clientHeight : window.innerHeight;
    const bottomCropPct = Math.max(0, (worldH - window.innerHeight) / (2 * Math.max(1, worldH))) * 100;
    const finaleLiftOn = sceneMeta[4]?.el?.dataset.finaleLift === "auto";
    const s4Lift = finaleLiftOn ? Math.min(8.0, Math.max(0, bottomCropPct - 0.8)) : 0;

    const restStates = {
      1: { tx: -pxShift * 0.35, ty: -pyShift * 0.25, scale: 1.02 },
      2: { tx: -pxShift * 0.35, ty: -pyShift * 0.25, scale: 1.02 },
      3: { tx: -pxShift * 0.35, ty: -pyShift * 0.25, scale: 1.02 },
    };

    // Scene 1: Hero Atmosphere
    const m1 = sceneMeta[1];
    if (m1) {
      showNode(m1.el, s1On);
      if (s1On) {
        const u1 = reduced ? 0 : seg(p, 0, t1Start);
        const push1 = !reduced && next2Portal ? ease(seg(t1, 0, 0.72)) : 0;
        const tx = -pxShift * 0.35 - 1.0 * u1;
        const ty = -pyShift * 0.25;
        const scale = 1.02 + 0.045 * u1 + 0.18 * push1;
        restStates[1] = { tx, ty, scale };
        setLayerTransform(m1.still, tx, ty, scale);
        syncSceneVideo(m1, true, tx, ty, scale, reduced);
        setLayerTransform(m1.mid, -1.2 - 2.0 * u1 + pxShift * 0.85, 1.4 - 0.8 * u1 + pyShift * 0.5, 1.03 + 0.12 * push1);
        setLayerTransform(m1.near, pxShift * 1.35 + swayX, -0.8 * u1 + pyShift * 0.85 + swayY, 1.04 + 0.06 * u1 + 0.28 * push1);
        if (m1.coverWrap) {
          let titleAlpha = 1;
          if (m1.coverFade === "early") {
            titleAlpha = p < 0.02 ? 1 : 1 - ease(seg(p, 0.02, 0.065));
          } else if (m1.coverFade === "transition") {
            titleAlpha = p < 0.14 ? 1 : 1 - ease(seg(p, 0.14, 0.195));
          }
          m1.coverWrap.style.opacity = String(Number(titleAlpha.toFixed(4)));
          m1.coverWrap.style.transform = `translate3d(${(-pxShift * 0.5).toFixed(3)}%, ${(-8 * u1).toFixed(3)}%, 0)`;
        }
      } else {
        syncSceneVideo(m1, false, 0, 0, 1.02, reduced);
      }
      const c1In = ap2
        ? (p < 0.15 ? (p < 0.10 ? 1 : 1 - ease(seg(p, 0.10, 0.15))) : 0)
        : next2Portal
          ? (p < 0.185 ? (p < 0.135 ? 1 : 1 - ease(seg(p, 0.135, 0.185))) : 0)
          : (p < 0.205 ? (p < 0.155 ? 1 : 1 - ease(seg(p, 0.155, 0.205))) : 0);
      setCopyState(m1.copyEl, c1In);
    }

    // Scene 2: Detail / Story Split or Wipe
    const m2 = sceneMeta[2];
    if (m2) {
      showNode(m2.el, s2On);
      if (s2On) {
        applySceneTransition(m2, t1, t1, reduced);
        const u2 = reduced ? 0 : seg(p, t1End, t2Start);
        const tx = -pxShift * 0.35 - 0.9 * u2;
        const ty = -pyShift * 0.25;
        const scale = 1.02 + 0.045 * u2;
        restStates[2] = { tx, ty, scale };
        setLayerTransform(m2.still, tx, ty, scale);
        syncSceneVideo(m2, true, tx, ty, scale, reduced);
        setLayerTransform(m2.mid, 1.2 + 2.0 * u2 + pxShift * 0.85, 1.2 + 0.8 * u2 + pyShift * 0.5, 1.02);
        setLayerTransform(m2.near, 1.5 + 2.4 * u2 + pxShift * 1.3 + swayX * 0.6, -1.0 * u2 + pyShift * 0.75 + swayY * 0.6, 1.04);
      } else {
        m2.el.style.clipPath = "none";
        m2.el.style.opacity = "";
        m2.el.style.transform = "";
        if (m2.wipeFor) showNode(m2.wipeFor, false);
        if (m2.wipeLeft) showNode(m2.wipeLeft, false);
        if (m2.wipeRight) showNode(m2.wipeRight, false);
        syncSceneVideo(m2, false, 0, 0, 1.02, reduced);
      }
      const c2In = (ap2 || ap3)
        ? (p >= 0.27 && p < 0.425 ? (p < 0.305 ? ease(seg(p, 0.27, 0.305)) : p > 0.39 ? 1 - ease(seg(p, 0.39, 0.425)) : 1) : 0)
        : (p >= 0.23 && p < 0.45 ? (p < 0.27 ? ease(seg(p, 0.23, 0.27)) : p > 0.41 ? 1 - ease(seg(p, 0.41, 0.45)) : 1) : 0);
      setCopyState(m2.copyEl, c2In);
    }

    // Scene 3: Z-Sandwich Depth Stage (p = 0.55 showcase!)
    const m3 = sceneMeta[3];
    if (m3) {
      showNode(m3.el, s3On);
      if (s3On) {
        applySceneTransition(m3, t2, t2, reduced);
        const u3 = reduced ? 0 : seg(p, t2End, t3Start);
        const push3 = !reduced && next4Portal ? ease(seg(t3, 0, 0.72)) : 0;
        const tx = -pxShift * 0.35 - 0.8 * u3;
        const ty = -pyShift * 0.25;
        const scale = 1.02 + 0.045 * u3 + 0.18 * push3;
        restStates[3] = { tx, ty, scale };
        setLayerTransform(m3.still, tx, ty, scale);
        syncSceneVideo(m3, true, tx, ty, scale, reduced);

        // Middle display title sandwiched between z-scene (1) and z-near/z-fg (5)
        if (m3.coverWrap) {
          let titleAlpha = 1;
          if (m3.coverFade === "transition") {
            titleAlpha = p > 0.68 ? 1 - ease(seg(p, 0.68, 0.74)) : 1;
          }
          m3.coverWrap.style.opacity = String(Number(titleAlpha.toFixed(4)));
          const titleY = reduced ? 0 : 1.5 - 6.5 * u3;
          m3.coverWrap.style.transform = `translate3d(${(pxShift * 0.15).toFixed(3)}%, ${(titleY - pyShift * 0.4).toFixed(3)}%, 0)`;
        }

        setLayerTransform(m3.mid, -1.0 - 1.8 * u3 + pxShift * 0.85, 1.0 + 0.9 * u3 + pyShift * 0.5, 1.025 + 0.12 * push3);
        setLayerTransform(m3.near, pxShift * 1.4 + 1.6 * u3 + swayX * 0.5, pyShift * 0.85 + 1.8 * u3 + swayY * 0.5, 1.03 + 0.065 * u3 + 0.28 * push3);
      } else {
        m3.el.style.clipPath = "none";
        m3.el.style.opacity = "";
        m3.el.style.transform = "";
        if (m3.wipeFor) showNode(m3.wipeFor, false);
        if (m3.wipeLeft) showNode(m3.wipeLeft, false);
        if (m3.wipeRight) showNode(m3.wipeRight, false);
        syncSceneVideo(m3, false, 0, 0, 1.02, reduced);
      }
      const c3In = (ap3 || ap4)
        ? (p >= 0.53 && p < 0.685 ? (p < 0.565 ? ease(seg(p, 0.53, 0.565)) : p > 0.65 ? 1 - ease(seg(p, 0.65, 0.685)) : 1) : 0)
        : (p >= 0.47 && p < 0.71 ? (p < 0.51 ? ease(seg(p, 0.47, 0.51)) : p > 0.67 ? 1 - ease(seg(p, 0.67, 0.71)) : 1) : 0);
      setCopyState(m3.copyEl, c3In);
    }

    // Scene 4: Closing Nightfall / Brand Reveal Sanctuary (p = 0.96 showcase!)
    const m4 = sceneMeta[4];
    if (m4) {
      showNode(m4.el, s4On);
      if (s4On) {
        applySceneTransition(m4, t3, t3, reduced);
        const u4 = reduced ? 0 : seg(p, t3End, 1.0);
        const tx = -pxShift * 0.3;
        const ty = -pyShift * 0.2 - s4Lift - 0.6 * u4;
        const scale = 1.02 + 0.04 * u4;
        setLayerTransform(m4.still, tx, ty, scale);
        syncSceneVideo(m4, true, tx, ty, scale, reduced);
        setLayerTransform(m4.mid, -1.0 - 1.2 * u4 + pxShift * 0.75, 1.2 - s4Lift * 0.85 + 0.5 * u4 + pyShift * 0.4, 1.02);
        setLayerTransform(m4.near, pxShift * 1.1 + swayX * 0.7, 1.0 * u4 - s4Lift * 0.75 + pyShift * 0.6 + swayY * 0.6, 1.04 + 0.03 * u4);
        m4.el.style.setProperty("--finale-veil-opacity", (0.65 + 0.35 * u4).toFixed(3));
        if (m4.coverWrap) {
          m4.coverWrap.style.opacity = String(Number(ease(seg(p, 0.75, 0.84)).toFixed(4)));
          m4.coverWrap.style.transform = `translate3d(${(-pxShift * 0.35).toFixed(3)}%, ${(1 - u4) * 3}%, 0)`;
        }
      } else {
        m4.el.style.clipPath = "none";
        m4.el.style.opacity = "";
        m4.el.style.transform = "";
        if (m4.wipeFor) showNode(m4.wipeFor, false);
        if (m4.wipeLeft) showNode(m4.wipeLeft, false);
        if (m4.wipeRight) showNode(m4.wipeRight, false);
        syncSceneVideo(m4, false, 0, 0, 1.02, reduced);
      }
      const c4In = ap4
        ? (p >= 0.785 ? ease(seg(p, 0.785, 0.835)) : 0)
        : (p >= 0.74 ? ease(seg(p, 0.74, 0.80)) : 0);
      setCopyState(m4.copyEl, c4In);
    }

    // Apply in-photo doorway aperture zoom overrides cleanly on active pairs
    applyPortalAperturePair(m1, m2, t1, 1, restStates[1], s1On, pxShift, pyShift, reduced);
    applyPortalAperturePair(m2, m3, t2, 2, restStates[2], s2On, pxShift, pyShift, reduced);
    applyPortalAperturePair(m3, m4, t3, 3, restStates[3], s3On, pxShift, pyShift, reduced);

    const state = { p, pxShift, pyShift, reduced, screenshotMode, activeScene };
    window.__KIRO_STATE__ = state;
    progressSubscribers.forEach((cb) => {
      try { cb(state); } catch { /* ignore subscriber error */ }
    });
  }

  let currentP = pQuery !== null && Number.isFinite(pQuery) ? clamp01(pQuery) : 0;
  let targetP = currentP;
  let rafId = 0;
  let lastTickMs = performance.now();

  function readScrollProgress() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return clamp01(window.scrollY / maxScroll);
  }

  function scrollToProgress(nextP) {
    const clamped = clamp01(nextP);
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({
      top: clamped * maxScroll,
      behavior: prefersReduced() ? "instant" : "smooth",
    });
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
      Object.values(sceneMeta).forEach((m) => {
        if (m.vid && !m.vid.paused) m.vid.pause();
      });
    } else if (!prefersReduced() && !screenshotMode) {
      render(currentP);
      scheduleTick();
    }
  });

  mediaReduced.addEventListener("change", () => {
    if (mediaReduced.matches) {
      Object.values(sceneMeta).forEach((m) => syncSceneVideo(m, false, 0, 0, 1.02, true));
      render(currentP);
    } else if (!screenshotMode) {
      render(currentP);
      scheduleTick();
    }
  });

  if (pQuery === null) {
    window.addEventListener(
      "scroll",
      () => {
        targetP = readScrollProgress();
        scheduleTick();
      },
      { passive: true }
    );
  }

  window.addEventListener(
    "pointermove",
    () => {
      if (!prefersReduced() && !screenshotMode && finePointer.matches) scheduleTick();
    },
    { passive: true }
  );

  // Declarative navigation & modal dialog wiring
  function openDialogById(id) {
    if (!id) return;
    const dlg = document.getElementById(id);
    if (!dlg || typeof dlg.showModal !== "function") return;
    if (!dlg.open) dlg.showModal();
    if (!prefersReduced() && !screenshotMode) {
      dlg.querySelectorAll("video[data-autoplay-in-dialog]").forEach((v) => {
        v.play().catch(() => {});
      });
    }
  }

  function closeDialogById(id) {
    if (!id) return;
    const dlg = document.getElementById(id);
    if (dlg && dlg.open && typeof dlg.close === "function") dlg.close();
  }

  document.getElementById("nav-top-btn")?.addEventListener("click", () => scrollToProgress(0));
  document.querySelectorAll("[data-scroll-top]").forEach((btn) => {
    btn.addEventListener("click", () => scrollToProgress(0));
  });
  document.querySelectorAll("[data-scroll-to]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const target = parseFloat(btn.getAttribute("data-scroll-to"));
      if (Number.isFinite(target)) {
        e.preventDefault();
        scrollToProgress(target);
      }
    });
  });

  document.querySelectorAll("[data-open-dialog]").forEach((trigger) => {
    trigger.addEventListener("click", (e) => {
      e.preventDefault();
      openDialogById(trigger.getAttribute("data-open-dialog"));
    });
  });

  document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
    btn.addEventListener("click", () => {
      closeDialogById(btn.getAttribute("data-close-dialog"));
    });
  });

  document.querySelectorAll("dialog.modal").forEach((dlg) => {
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) dlg.close();
    });
    dlg.addEventListener("close", () => {
      dlg.querySelectorAll("video").forEach((v) => {
        if (!v.paused) v.pause();
      });
    });
  });

  // Boot gating strictly on initial visible scene layers + fonts
  function collectBootImages() {
    const pInit = pQuery !== null && Number.isFinite(pQuery) ? clamp01(pQuery) : 0;
    const next2Portal = sceneMeta[2]?.transition === "portal-doors";
    const next4Portal = sceneMeta[4]?.transition === "portal-doors";
    const ap2 = sceneMeta[2]?.transition === "portal-aperture";
    const ap3 = sceneMeta[3]?.transition === "portal-aperture";
    const ap4 = sceneMeta[4]?.transition === "portal-aperture";
    const t1Start = ap2 ? 0.14 : next2Portal ? 0.16 : 0.19;
    const t2Start = ap3 ? 0.41 : 0.43;
    const t2End = ap3 ? 0.56 : 0.51;
    const t3Start = ap4 ? 0.67 : next4Portal ? 0.68 : 0.69;
    const t3End = ap4 ? 0.82 : next4Portal ? 0.80 : 0.77;

    const targetScenes = new Set([1]);
    if (pInit >= t3Start) targetScenes.add(4);
    if (pInit >= t2Start && pInit < t3End) targetScenes.add(3);
    if (pInit >= t1Start && pInit < t2End) targetScenes.add(2);
    // When entering Scene 4 during ap4 transition, ensure Scene 3's portal cutout also finishes loading
    if (ap4 && pInit >= t3Start && pInit < t3End) targetScenes.add(3);
    if (ap3 && pInit >= t2Start && pInit < t2End) targetScenes.add(2);

    const imgs = [];
    targetScenes.forEach((n) => {
      const m = sceneMeta[n];
      if (!m) return;
      [m.still, m.portal, m.mid, m.near, m.wipeFor, m.wipeLeft, m.wipeRight].forEach((img) => {
        if (img) imgs.push(img);
      });
    });
    return imgs;
  }

  function bootReady() {
    const bootImgs = collectBootImages();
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

    const fontsReady = document.fonts?.ready || Promise.resolve();

    Promise.all([imgsLoaded, fontsReady]).then(() => {
      if (pQuery !== null && Number.isFinite(pQuery)) {
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: clamp01(pQuery) * maxScroll, behavior: "instant" });
        currentP = targetP = clamp01(pQuery);
      } else {
        currentP = targetP = readScrollProgress();
      }
      render(currentP);
      if (loader) {
        if (screenshotMode) {
          loader.style.display = "none";
        } else {
          loader.classList.add("is-ready");
        }
      }
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!document.body.id) document.body.id = "screenshot-ready";
          document.body.dataset.kiroReady = "true";
          if (!screenshotMode) warmDecodeOffscreen();
          if (!prefersReduced() && !screenshotMode && !document.hidden) scheduleTick();
        });
      });
    });
  }

  window.KiroScrollEngine = {
    getProgress: () => currentP,
    scrollToProgress,
    openDialog: openDialogById,
    closeDialog: closeDialogById,
    isReduced: prefersReduced,
    onProgress: (cb) => {
      if (typeof cb === "function") progressSubscribers.add(cb);
      return () => progressSubscribers.delete(cb);
    },
  };

  bootReady();
})();
