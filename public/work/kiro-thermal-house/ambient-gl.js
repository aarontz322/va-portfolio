import * as THREE from "/work/kiro-thermal-house/assets/vendor/three.module.js";

const params = new URLSearchParams(window.location.search);
const screenshotMode = params.get("screenshot") === "1";
const reducedParam = params.get("reducedMotion") === "1";
const mediaReduced = window.matchMedia("(prefers-reduced-motion: reduce)");

const canvas = document.getElementById("ambient-gl");

const disabledApi = (reason) => ({
  setState() {},
  getDebugInfo: () => ({
    active: false,
    shaderQuadActive: false,
    reason,
    frameCount: 0,
    bufWidth: 0,
    bufHeight: 0,
    dpr: 0,
    p: 0,
    weights: { wS1: 0, wS2: 0, wS3: 0, wS4: 0, wS5: 0 },
    wipeActive: false,
  }),
});

if (!canvas || screenshotMode || reducedParam || mediaReduced.matches) {
  if (canvas) canvas.style.display = "none";
  window.__KIRO_AMBIENT__ = disabledApi(!canvas ? "no-canvas" : "reduced-or-screenshot");
} else {
  initAmbientWebGL(canvas);
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function computeSceneWeights(p) {
  const wS1 = 1 - smoothstep(0.122, 0.137, p);
  const wS2 = smoothstep(0.213, 0.228, p) * (1 - smoothstep(0.342, 0.357, p));
  const wS3 = smoothstep(0.433, 0.448, p) * (1 - smoothstep(0.562, 0.577, p));
  const wS4 = smoothstep(0.600, 0.618, p) * (1 - smoothstep(0.772, 0.787, p));
  const wS5 = smoothstep(0.863, 0.878, p);

  const inWipe =
    (p >= 0.137 && p <= 0.213) ||
    (p >= 0.357 && p <= 0.433) ||
    (p >= 0.577 && p <= 0.600) ||
    (p >= 0.787 && p <= 0.863);

  return { wS1, wS2, wS3, wS4, wS5, wipeActive: inWipe };
}

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function initAmbientWebGL(el) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: el,
      alpha: true,
      antialias: false,
      powerPreference: "low-power",
      depth: false,
      stencil: false,
    });
  } catch {
    el.style.display = "none";
    window.__KIRO_AMBIENT__ = disabledApi("webgl-unavailable");
    return;
  }

  const worldEl = document.getElementById("world") || el.parentElement;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(1);

  const applySize = () => {
    const w = Math.max(1, worldEl ? worldEl.clientWidth : window.innerWidth);
    const h = Math.max(1, worldEl ? worldEl.clientHeight : window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const bufW = Math.min(Math.round(w * dpr), 1440);
    const bufH = Math.max(1, Math.round((bufW * h) / w));
    renderer.setSize(bufW, bufH, false);
    return { dpr, bufW, bufH };
  };
  let sizeInfo = applySize();

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.z = 2;

  const sharedUniforms = {
    uTime: { value: 0 },
    uViewportHeight: { value: sizeInfo.bufH },
    uPointer: { value: new THREE.Vector2(0, 0) },
    uWindGust: { value: 0.65 },
    uWeightS4: { value: 0 },
    uWeightS5: { value: 0 },
    uS4ClipV: { value: 1 },
    uS4SceneXform: { value: new THREE.Vector3(0, 0, 1.02) },
  };

  const systems = [];

  // 0. Delicate Scene 4 Ceramic Teacup Steam (paired cleanly with Google Flow's teapot steam)
  {
    const geo = new THREE.PlaneGeometry(2, 2);
    const mat = new THREE.ShaderMaterial({
      uniforms: sharedUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;
        varying vec2 vUv;

        uniform float uTime;
        uniform float uWindGust;
        uniform float uWeightS4;
        uniform float uS4ClipV;
        uniform vec3 uS4SceneXform;

        float hash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = rot * p * 2.02 + vec2(17.1, 31.7);
            a *= 0.5;
          }
          return v;
        }

        float warpedSteam(vec2 uv, vec2 scale, vec2 flow, float speed) {
          vec2 p = uv * scale + flow * uTime * speed;
          vec2 q = vec2(
            fbm(p + vec2(0.0, -uTime * 0.22 * speed)),
            fbm(p + vec2(5.2, 1.3 + uTime * 0.16 * speed))
          );
          float f = fbm(p + 1.85 * q);
          return clamp(smoothstep(0.28, 0.78, f), 0.0, 1.0);
        }

        vec2 toLayerUv(vec2 uv, vec3 xform) {
          return (uv - vec2(xform.x, -xform.y) - 0.5) / max(0.001, xform.z) + 0.5;
        }

        void main() {
          if (uWeightS4 <= 0.002) discard;

          float t = uTime;
          float gust = 0.75 + 0.45 * uWindGust;
          vec2 s4Uv = toLayerUv(vUv, uS4SceneXform);

          // Left ceramic teacup (0.7344, 0.205)
          float vSpanC1 = smoothstep(0.204, 0.220, s4Uv.y) * (1.0 - smoothstep(0.295, 0.355, s4Uv.y));
          float riseC1 = clamp((s4Uv.y - 0.205) / 0.150, 0.0, 1.0);
          float cxC1 = 0.7344 + sin(s4Uv.y * 34.0 - t * 2.4 + 0.4) * 0.005 + 0.004 * riseC1;
          float wC1 = mix(0.0075, 0.019, riseC1);
          float maskC1 = (1.0 - smoothstep(0.0, wC1, abs(s4Uv.x - cxC1))) * vSpanC1;
          float wispC1a = warpedSteam(s4Uv + vec2(0.11, 0.03), vec2(26.0, 16.0), vec2(-0.14 * gust, -0.92), 0.54);
          float wispC1b = warpedSteam(s4Uv + vec2(0.39, 0.21), vec2(34.0, 22.0), vec2(0.10 * gust, -0.78), 0.42);
          float alpha1 = clamp(wispC1a * 0.60 + wispC1b * 0.50, 0.0, 1.0) * maskC1 * 0.34 * uWeightS4;

          // Right ceramic teacup (0.7625, 0.205)
          float vSpanC2 = smoothstep(0.204, 0.220, s4Uv.y) * (1.0 - smoothstep(0.305, 0.365, s4Uv.y));
          float riseC2 = clamp((s4Uv.y - 0.205) / 0.160, 0.0, 1.0);
          float cxC2 = 0.7625 + sin(s4Uv.y * 30.0 - t * 2.1 + 2.5) * 0.0055 + 0.005 * riseC2;
          float wC2 = mix(0.0075, 0.020, riseC2);
          float maskC2 = (1.0 - smoothstep(0.0, wC2, abs(s4Uv.x - cxC2))) * vSpanC2;
          float wispC2a = warpedSteam(s4Uv + vec2(0.47, 0.19), vec2(24.0, 15.0), vec2(-0.16 * gust, -0.88), 0.52);
          float wispC2b = warpedSteam(s4Uv + vec2(0.83, 0.07), vec2(32.0, 20.0), vec2(0.08 * gust, -0.74), 0.40);
          float alpha2 = clamp(wispC2a * 0.60 + wispC2b * 0.50, 0.0, 1.0) * maskC2 * 0.34 * uWeightS4;

          float revealMask = 1.0 - smoothstep(uS4ClipV - 0.015, uS4ClipV, vUv.y);
          float alpha = clamp(alpha1 + alpha2, 0.0, 0.45) * revealMask;
          if (alpha <= 0.002) discard;
          gl_FragColor = vec4(0.95, 0.93, 0.89, alpha);
        }
      `,
    });

    const quad = new THREE.Mesh(geo, mat);
    quad.frustumCulled = false;
    quad.renderOrder = 1;
    scene.add(quad);
    systems.push({ geo, mat });
  }

  // 1. Subtle Warm Dusk & Night Lantern Motes (Scenes 4 & 5)
  {
    const rng = createRng(3197);
    const countS4 = 12;
    const countS5 = 16;
    const total = countS4 + countS5;
    const positions = new Float32Array(total * 3);
    const paramsAttr = new Float32Array(total * 4);
    const flagAttr = new Float32Array(total * 2);

    for (let i = 0; i < total; i++) {
      const isS5 = i >= countS4;
      const x = isS5 ? -0.85 + rng() * 1.70 : 0.12 + rng() * 0.72;
      const y = isS5 ? -0.92 + rng() * 0.48 : -0.88 + rng() * 0.92;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = 0;

      paramsAttr[i * 4] = 0.038 + rng() * 0.032;
      paramsAttr[i * 4 + 1] = rng();
      paramsAttr[i * 4 + 2] = 6.5 + rng() * 9.5;
      paramsAttr[i * 4 + 3] = 0.11 + rng() * 0.10;

      flagAttr[i * 2] = isS5 ? 1 : 0;
      flagAttr[i * 2 + 1] = rng();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aParam", new THREE.BufferAttribute(paramsAttr, 4));
    geo.setAttribute("aMeta", new THREE.BufferAttribute(flagAttr, 2));

    const mat = new THREE.ShaderMaterial({
      uniforms: sharedUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec4 aParam;
        attribute vec2 aMeta;
        uniform float uTime;
        uniform float uViewportHeight;
        uniform vec2 uPointer;
        uniform float uWindGust;
        uniform float uWeightS4;
        uniform float uWeightS5;
        varying float vAlpha;
        varying float vTone;
        void main() {
          float speed = aParam.x;
          float phase = aParam.y;
          float size = aParam.z;
          float baseAlpha = aParam.w;
          float isS5 = aMeta.x;
          vTone = aMeta.y;

          float life = fract(phase + uTime * speed);
          float rise = isS5 > 0.5 ? 0.26 : 0.34;
          float maxY = isS5 > 0.5 ? -0.22 : 0.22;
          float y = min(maxY, position.y + life * rise);
          float x = position.x + sin(uTime * 0.60 + phase * 14.0) * 0.02 + life * 0.025 * uWindGust;
          x += uPointer.x * 0.010;
          y += uPointer.y * 0.007;

          float env = sin(life * 3.14159265);
          float flicker = 0.72 + 0.28 * sin(uTime * 1.8 + phase * 23.0);
          float w = mix(uWeightS4, uWeightS5, isS5);
          vAlpha = baseAlpha * env * flicker * w;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(x, y, 0.0, 1.0);
          gl_PointSize = size * clamp(uViewportHeight / 900.0, 0.7, 1.25);
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        varying float vTone;
        void main() {
          if (vAlpha <= 0.002) discard;
          float d = length(gl_PointCoord - 0.5);
          float glow = pow(smoothstep(0.5, 0.0, d), 1.65);
          float alpha = glow * vAlpha;
          if (alpha <= 0.001) discard;
          vec3 col = mix(vec3(0.957, 0.745, 0.447), vec3(1.0, 0.878, 0.667), vTone);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 2;
    scene.add(pts);
    systems.push({ geo, mat });
  }

  let currentP = 0;
  let currentWeights = computeSceneWeights(0);
  let frameCount = 0;
  let rafId = 0;
  let isDisposed = false;
  let contextLost = false;
  const startTime = performance.now();

  const applyScrollState = (pRaw, pxShift = 0, pyShift = 0, reduced = false, transforms = null, windGust = 0.65, s4RevealV = 1) => {
    currentP = clamp01(Number.isFinite(pRaw) ? pRaw : 0);
    if (reduced) {
      disableEngine("reduced-motion");
      return;
    }
    const w = computeSceneWeights(currentP);
    currentWeights = w;
    sharedUniforms.uWeightS4.value = w.wS4;
    sharedUniforms.uWeightS5.value = w.wS5;
    sharedUniforms.uS4ClipV.value = Number.isFinite(s4RevealV) ? s4RevealV : 1;
    sharedUniforms.uPointer.value.set(pxShift || 0, pyShift || 0);
    sharedUniforms.uWindGust.value = Number.isFinite(windGust) ? windGust : 0.65;

    if (transforms && transforms.s4Scene) {
      const x = transforms.s4Scene;
      sharedUniforms.uS4SceneXform.value.set(x.tx || 0, x.ty || 0, x.s || 1.02);
    }
  };

  if (window.__KIRO_STATE__) {
    const s = window.__KIRO_STATE__;
    applyScrollState(s.p, s.pxShift, s.pyShift, s.reduced, s.transforms, s.windGust, s.s4RevealV);
  }

  function renderFrame() {
    rafId = 0;
    if (isDisposed || document.hidden || contextLost) return;

    sharedUniforms.uTime.value = (performance.now() - startTime) * 0.001;
    renderer.render(scene, camera);
    frameCount += 1;

    rafId = requestAnimationFrame(renderFrame);
  }

  function startLoop() {
    if (!isDisposed && !document.hidden && !contextLost && !rafId) {
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function disableEngine(reason) {
    if (isDisposed) return;
    isDisposed = true;
    stopLoop();
    el.style.display = "none";
    for (const sys of systems) {
      sys.geo.dispose();
      sys.mat.dispose();
    }
    renderer.dispose();
    window.__KIRO_AMBIENT__ = disabledApi(reason);
  }

  window.addEventListener("resize", () => {
    if (isDisposed) return;
    sizeInfo = applySize();
    sharedUniforms.uViewportHeight.value = sizeInfo.bufH;
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopLoop();
    } else {
      startLoop();
    }
  });

  el.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    contextLost = true;
    stopLoop();
  });

  el.addEventListener("webglcontextrestored", () => {
    contextLost = false;
    startLoop();
  });

  mediaReduced.addEventListener("change", () => {
    if (mediaReduced.matches) disableEngine("prefers-reduced-motion");
  });

  window.__KIRO_AMBIENT__ = {
    setState: applyScrollState,
    getDebugInfo: () => ({
      active: !isDisposed && !contextLost,
      shaderQuadActive: !isDisposed && !contextLost,
      frameCount,
      dpr: sizeInfo.dpr,
      bufWidth: sizeInfo.bufW,
      bufHeight: sizeInfo.bufH,
      p: currentP,
      weights: {
        wS1: Number(currentWeights.wS1.toFixed(3)),
        wS2: Number(currentWeights.wS2.toFixed(3)),
        wS3: Number(currentWeights.wS3.toFixed(3)),
        wS4: Number(currentWeights.wS4.toFixed(3)),
        wS5: Number(currentWeights.wS5.toFixed(3)),
      },
      wipeActive: currentWeights.wipeActive,
    }),
  };

  startLoop();
}
