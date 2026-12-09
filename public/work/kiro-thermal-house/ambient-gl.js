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
  const wS4 = smoothstep(0.653, 0.668, p) * (1 - smoothstep(0.772, 0.787, p));
  const wS5 = smoothstep(0.863, 0.878, p);

  const inWipe =
    (p >= 0.137 && p <= 0.213) ||
    (p >= 0.357 && p <= 0.433) ||
    (p >= 0.577 && p <= 0.653) ||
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
    uWeightS1: { value: 1 },
    uWeightS2: { value: 0 },
    uWeightS3: { value: 0 },
    uWeightS4: { value: 0 },
    uWeightS5: { value: 0 },
    uS1SceneXform: { value: new THREE.Vector3(0, 0, 1.02) },
    uS2SceneXform: { value: new THREE.Vector3(0, 0, 1.02) },
    uS2MidXform: { value: new THREE.Vector3(0.015, 0.015, 1.02) },
    uS3SceneXform: { value: new THREE.Vector3(0, 0, 1.02) },
    uS4SceneXform: { value: new THREE.Vector3(0, 0, 1.02) },
    uS5SceneXform: { value: new THREE.Vector3(0, 0, 1.02) },
  };

  const systems = [];

  // 0. Fullscreen Unidirectional Water Flow, Pool Surface Shimmer & Volumetric Steam (Zero photo distortion)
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
        uniform vec2 uPointer;
        uniform float uWindGust;
        uniform float uWeightS1;
        uniform float uWeightS2;
        uniform float uWeightS3;
        uniform float uWeightS4;
        uniform float uWeightS5;

        uniform vec3 uS1SceneXform;
        uniform vec3 uS2SceneXform;
        uniform vec3 uS2MidXform;
        uniform vec3 uS3SceneXform;
        uniform vec3 uS4SceneXform;
        uniform vec3 uS5SceneXform;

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

        float ellipseMask(vec2 uv, vec2 center, vec2 radius, float feather) {
          vec2 d = (uv - center) / radius;
          float len = length(d);
          return 1.0 - smoothstep(1.0 - feather, 1.0, len);
        }

        float boxMask(vec2 uv, vec2 bMin, vec2 bMax, vec2 feather) {
          vec2 lo = smoothstep(bMin, bMin + feather, uv);
          vec2 hi = 1.0 - smoothstep(bMax - feather, bMax, uv);
          return lo.x * lo.y * hi.x * hi.y;
        }

        vec2 toLayerUv(vec2 uv, vec3 xform) {
          return (uv - vec2(xform.x, -xform.y) - 0.5) / max(0.001, xform.z) + 0.5;
        }

        vec4 blendLayer(vec4 dst, vec3 srcCol, float srcAlpha) {
          float a = clamp(srcAlpha, 0.0, 0.92);
          float outA = a + dst.a * (1.0 - a);
          vec3 outCol = outA > 0.0001
            ? (srcCol * a + dst.rgb * dst.a * (1.0 - a)) / outA
            : dst.rgb;
          return vec4(outCol, outA);
        }

        void main() {
          vec2 uv = vUv;
          float t = uTime;
          float gust = 0.75 + 0.45 * uWindGust;
          vec4 accum = vec4(0.0);
          vec2 pShift = uPointer * vec2(0.004, 0.0025);

          // ------------------------------------------------------------
          // SCENE 1: Cover — Geothermal Steam, Infinity Pool Current Shimmer, Gorge Mist
          // ------------------------------------------------------------
          if (uWeightS1 > 0.002) {
            vec2 s1Uv = toLayerUv(uv, uS1SceneXform);
            float poolMask1 = boxMask(s1Uv, vec2(0.510, 0.232), vec2(0.778, 0.274), vec2(0.025, 0.010));
            if (poolMask1 > 0.002) {
              float current1 = smoothstep(0.46, 0.88, fbm(vec2(s1Uv.x * 26.0 - t * 0.75, s1Uv.y * 85.0 - t * 0.25)));
              float glint1 = smoothstep(0.68, 0.96, fbm(vec2(s1Uv.x * 48.0 - t * 1.15, s1Uv.y * 130.0)));
              float warmZone1 = 1.0 - smoothstep(0.02, 0.16, abs(s1Uv.x - 0.67));
              vec3 poolCol1 = mix(vec3(0.84, 0.89, 0.92), vec3(0.99, 0.85, 0.62), 0.55 * warmZone1);
              accum = blendLayer(accum, poolCol1, (current1 * 0.45 + glint1 * 0.65) * poolMask1 * 0.26 * uWeightS1);
            }

            vec2 u1 = uv - pShift;
            float s1Arch = ellipseMask(u1, vec2(0.655, 0.340), vec2(0.138, 0.128), 0.56);
            float s1Clip = smoothstep(0.228, 0.255, u1.y) * (1.0 - smoothstep(0.415, 0.460, u1.y));
            float steam1 = warpedSteam(u1, vec2(9.2, 6.0), vec2(-0.32 * gust, -0.56), 0.44);
            float steam1b = warpedSteam(u1 + vec2(0.31, 0.14), vec2(15.0, 9.0), vec2(-0.44 * gust, -0.82), 0.38);
            vec3 steamCol1 = mix(vec3(0.95, 0.92, 0.87), vec3(0.89, 0.92, 0.94), smoothstep(0.24, 0.43, u1.y));
            accum = blendLayer(accum, steamCol1, mix(steam1, steam1b, 0.45) * s1Arch * s1Clip * 0.40 * uWeightS1);

            float valleyMask1 = boxMask(u1, vec2(0.02, 0.15), vec2(0.50, 0.505), vec2(0.08, 0.09));
            float fog1 = warpedSteam(u1, vec2(4.2, 3.0), vec2(-0.40 * gust, -0.05), 0.26);
            accum = blendLayer(accum, vec3(0.89, 0.92, 0.93), fog1 * valleyMask1 * 0.22 * uWeightS1);

            float pineMask1 = boxMask(u1, vec2(0.68, 0.53), vec2(0.98, 0.81), vec2(0.07, 0.08));
            float fog1r = warpedSteam(u1 + vec2(0.4, 0.2), vec2(4.8, 3.4), vec2(-0.34 * gust, -0.06), 0.24);
            accum = blendLayer(accum, vec3(0.89, 0.92, 0.93), fog1r * pineMask1 * 0.16 * uWeightS1);
          }

          // ------------------------------------------------------------
          // SCENE 2: Cedar Courtyard — Unidirectional Downward Spout Flow, Rings, Pond & Chain
          // ------------------------------------------------------------
          if (uWeightS2 > 0.002) {
            vec2 mUv = toLayerUv(uv, uS2MidXform);
            vec2 s2Uv = toLayerUv(uv, uS2SceneXform);
            vec2 splashC = vec2(0.613, 0.160);

            // Clean outward concentric rings inside the stone basin (no photo distortion)
            vec2 relB = (mUv - splashC) / vec2(0.088, 0.028);
            float distB = length(relB);
            float basinMask = 1.0 - smoothstep(0.74, 1.0, distB);
            if (basinMask > 0.002) {
              float ringPhase = distB * 34.0 - t * 4.8;
              float ringSpec = pow(max(0.0, 0.5 + 0.5 * sin(ringPhase)), 3.2) * exp(-distB * 1.15);
              float goldGlow = 1.0 - smoothstep(0.0, 0.78, distB);
              vec3 ringCol = mix(vec3(0.88, 0.92, 0.95), vec3(1.0, 0.88, 0.65), 0.50 * goldGlow);
              accum = blendLayer(accum, ringCol, ringSpec * basinMask * 0.34 * uWeightS2);
            }

            // Strictly downward rushing specular ribbons along the bamboo pour stream (ZERO zigzag)
            float tY = clamp((mUv.y - 0.158) / 0.086, 0.0, 1.0);
            float streamCenter = mix(0.613, 0.625, pow(tY, 1.35));
            float streamYMask = smoothstep(0.158, 0.169, mUv.y) * (1.0 - smoothstep(0.235, 0.244, mUv.y));
            float streamXMask = 1.0 - smoothstep(0.0020, 0.0072, abs(mUv.x - streamCenter));
            float streamMask = streamXMask * streamYMask;
            if (streamMask > 0.002) {
              float dx = (mUv.x - streamCenter) * 160.0;
              float streak = smoothstep(0.42, 0.88, fbm(vec2(dx, mUv.y * 42.0 + t * 11.5)));
              float bead = smoothstep(0.66, 0.94, fbm(vec2(dx * 1.3, mUv.y * 72.0 + t * 17.5)));
              float flowAlpha = clamp(streak * 0.42 + bead * 0.55, 0.0, 1.0) * streamMask * 0.52 * uWeightS2;
              accum = blendLayer(accum, vec3(0.95, 0.98, 1.0), flowAlpha);
            }

            // Continuous splash froth dancing where falling water strikes basin surface
            float splashMask = ellipseMask(mUv, splashC, vec2(0.020, 0.008), 0.75);
            if (splashMask > 0.002) {
              float froth = smoothstep(0.46, 0.88, fbm(vec2(mUv.x * 165.0, mUv.y * 230.0 - t * 7.0)));
              accum = blendLayer(accum, vec3(0.95, 0.97, 0.99), froth * splashMask * 0.42 * uWeightS2);
            }

            // Delicate warm steam rising gently off the basin surface
            float basinSteamMask = ellipseMask(mUv, vec2(0.613, 0.205), vec2(0.065, 0.052), 0.72) * smoothstep(0.158, 0.175, mUv.y);
            float basinSteam = warpedSteam(mUv, vec2(18.0, 13.0), vec2(-0.22 * gust, -0.70), 0.48);
            accum = blendLayer(accum, vec3(0.90, 0.93, 0.95), basinSteam * basinSteamMask * 0.18 * uWeightS2);

            // Courtyard pond flowing specular surface shimmer (no photo distortion)
            float pondMask2 = boxMask(s2Uv, vec2(0.698, 0.208), vec2(0.945, 0.342), vec2(0.035, 0.022));
            if (pondMask2 > 0.002) {
              float pCurrent = smoothstep(0.50, 0.88, fbm(vec2(s2Uv.x * 24.0 - t * 0.55, s2Uv.y * 65.0 - t * 0.18)));
              float pGlint = smoothstep(0.70, 0.96, fbm(vec2(s2Uv.x * 46.0 - t * 0.85, s2Uv.y * 110.0)));
              accum = blendLayer(accum, vec3(0.86, 0.91, 0.94), (pCurrent * 0.4 + pGlint * 0.65) * pondMask2 * 0.22 * uWeightS2);
            }

            // Rainwater droplets gliding strictly downward along bronze rain chain
            vec2 u2 = uv - pShift;
            float chainMask = boxMask(u2, vec2(0.914, 0.06), vec2(0.946, 0.66), vec2(0.008, 0.04));
            if (chainMask > 0.002) {
              float dropPat = smoothstep(0.74, 0.94, fbm(vec2(u2.x * 165.0, u2.y * 44.0 + t * 6.5)));
              float dropX = 1.0 - smoothstep(0.002, 0.010, abs(u2.x - 0.930));
              accum = blendLayer(accum, vec3(0.94, 0.97, 1.0), dropPat * dropX * chainMask * 0.32 * uWeightS2);
            }

            // Courtyard mist floating right/center above moss and pond (clear of copy-2)
            float mistMask2 = boxMask(u2, vec2(0.60, 0.29), vec2(0.97, 0.66), vec2(0.08, 0.08));
            float mist2 = warpedSteam(u2, vec2(6.2, 4.4), vec2(-0.36 * gust, -0.18), 0.28);
            accum = blendLayer(accum, vec3(0.87, 0.91, 0.92), mist2 * mistMask2 * 0.20 * uWeightS2);

            float pulse2 = 0.65 + 0.35 * sin(t * 1.65);
            float lan2a = ellipseMask(u2, vec2(0.520, 0.606), vec2(0.055, 0.085), 0.92);
            float lan2b = ellipseMask(u2, vec2(0.548, 0.507), vec2(0.042, 0.068), 0.92);
            accum = blendLayer(accum, vec3(1.0, 0.78, 0.45), (lan2a + lan2b * 0.75) * pulse2 * 0.14 * uWeightS2);
          }

          // ------------------------------------------------------------
          // SCENE 3: Thermal Basin — Calm Flowing Pool Glints & Billowing Geothermal Steam
          // ------------------------------------------------------------
          if (uWeightS3 > 0.002) {
            vec2 s3Uv = toLayerUv(uv, uS3SceneXform);
            float vTop = mix(0.232, 0.142, clamp((s3Uv.x - 0.32) / 0.65, 0.0, 1.0));
            float poolMask3 = smoothstep(0.295, 0.365, s3Uv.x)
                            * (1.0 - smoothstep(0.94, 0.995, s3Uv.x))
                            * smoothstep(0.015, 0.045, s3Uv.y)
                            * (1.0 - smoothstep(vTop - 0.032, vTop, s3Uv.y));

            if (poolMask3 > 0.002) {
              float flowA = smoothstep(0.45, 0.88, fbm(vec2(s3Uv.x * 16.0 - t * 0.52, s3Uv.y * 44.0 - t * 0.18)));
              float flowB = smoothstep(0.60, 0.94, fbm(vec2(s3Uv.x * 28.0 - t * 0.85, s3Uv.y * 78.0 - t * 0.24)));
              accum = blendLayer(accum, vec3(0.93, 0.96, 0.98), (flowA * 0.45 + flowB * 0.65) * poolMask3 * 0.22 * uWeightS3);
            }

            vec2 u3 = uv - pShift;
            float steamZone3 = smoothstep(0.13, 0.25, u3.x)
                             * (1.0 - smoothstep(0.93, 0.99, u3.x))
                             * smoothstep(0.09, 0.17, u3.y)
                             * (1.0 - smoothstep(0.42, 0.56, u3.y));
            float copyGuard3 = 1.0 - smoothstep(0.52, 0.68, u3.x) * smoothstep(0.44, 0.55, u3.y);

            float plumeA = warpedSteam(u3, vec2(5.4, 4.0), vec2(-0.34 * gust, -0.54), 0.46);
            float plumeB = warpedSteam(u3 + vec2(0.27, 0.11), vec2(9.2, 6.8), vec2(-0.44 * gust, -0.80), 0.38);
            vec3 steamCol3 = mix(vec3(0.81, 0.85, 0.88), vec3(0.97, 0.98, 0.99), smoothstep(0.32, 0.76, plumeA));
            float s3Density = clamp(plumeA * 0.66 + plumeB * 0.50, 0.0, 1.0);
            accum = blendLayer(accum, steamCol3, s3Density * steamZone3 * copyGuard3 * 0.36 * uWeightS3);

            float bucketMask = ellipseMask(u3, vec2(0.115, 0.185), vec2(0.065, 0.105), 0.75) * smoothstep(0.085, 0.115, u3.y);
            float bucketSteam = warpedSteam(u3 + vec2(0.6, 0.2), vec2(16.0, 12.0), vec2(-0.24 * gust, -0.72), 0.45);
            accum = blendLayer(accum, vec3(0.95, 0.97, 0.98), bucketSteam * bucketMask * 0.24 * uWeightS3);
          }

          // ------------------------------------------------------------
          // SCENE 4: Tea Room at Dusk — Clean Teacups & Teapot Smoke, Window Mist & Lantern
          // ------------------------------------------------------------
          if (uWeightS4 > 0.002) {
            vec2 s4Uv = toLayerUv(uv, uS4SceneXform);

            // Left ceramic teacup steaming vapor locked to exact cup center (0.7344, 0.205)
            float vSpanC1 = smoothstep(0.204, 0.222, s4Uv.y) * (1.0 - smoothstep(0.320, 0.390, s4Uv.y));
            float riseC1 = clamp((s4Uv.y - 0.205) / 0.185, 0.0, 1.0);
            float cxC1 = 0.7344 + sin(s4Uv.y * 34.0 - t * 2.55 + 0.4) * 0.006 + 0.005 * riseC1;
            float wC1 = mix(0.0085, 0.022, riseC1);
            float maskC1 = (1.0 - smoothstep(0.0, wC1, abs(s4Uv.x - cxC1))) * vSpanC1;
            float wispC1a = warpedSteam(s4Uv + vec2(0.11, 0.03), vec2(26.0, 16.0), vec2(-0.14 * gust, -0.92), 0.56);
            float wispC1b = warpedSteam(s4Uv + vec2(0.39, 0.21), vec2(34.0, 22.0), vec2(0.10 * gust, -0.78), 0.44);
            float wispC1 = clamp(wispC1a * 0.62 + wispC1b * 0.52, 0.0, 1.0);
            accum = blendLayer(accum, vec3(0.96, 0.94, 0.90), wispC1 * maskC1 * 0.44 * uWeightS4);

            // Right ceramic teacup steaming vapor locked to exact cup center (0.7625, 0.205)
            float vSpanC2 = smoothstep(0.204, 0.222, s4Uv.y) * (1.0 - smoothstep(0.330, 0.400, s4Uv.y));
            float riseC2 = clamp((s4Uv.y - 0.205) / 0.195, 0.0, 1.0);
            float cxC2 = 0.7625 + sin(s4Uv.y * 30.0 - t * 2.25 + 2.5) * 0.0065 + 0.006 * riseC2;
            float wC2 = mix(0.0085, 0.023, riseC2);
            float maskC2 = (1.0 - smoothstep(0.0, wC2, abs(s4Uv.x - cxC2))) * vSpanC2;
            float wispC2a = warpedSteam(s4Uv + vec2(0.47, 0.19), vec2(24.0, 15.0), vec2(-0.16 * gust, -0.88), 0.54);
            float wispC2b = warpedSteam(s4Uv + vec2(0.83, 0.07), vec2(32.0, 20.0), vec2(0.08 * gust, -0.74), 0.42);
            float wispC2 = clamp(wispC2a * 0.62 + wispC2b * 0.52, 0.0, 1.0);
            accum = blendLayer(accum, vec3(0.96, 0.94, 0.90), wispC2 * maskC2 * 0.44 * uWeightS4);

            // Cast-iron teapot curling steam plume locked to s4Uv (0.807, 0.235)
            float vSpanPot = smoothstep(0.236, 0.258, s4Uv.y) * (1.0 - smoothstep(0.405, 0.485, s4Uv.y));
            float risePot = clamp((s4Uv.y - 0.236) / 0.249, 0.0, 1.0);
            float cxPot = 0.807 + sin(s4Uv.y * 22.0 - t * 2.25) * 0.011 + 0.008 * risePot;
            float wPot = mix(0.014, 0.038, risePot);
            float maskPot = (1.0 - smoothstep(0.0, wPot, abs(s4Uv.x - cxPot))) * vSpanPot;
            float wispPot = warpedSteam(s4Uv, vec2(22.0, 14.0), vec2(-0.14 * gust, -0.84), 0.52);
            accum = blendLayer(accum, vec3(0.95, 0.93, 0.90), wispPot * maskPot * 0.44 * uWeightS4);

            // Drifting twilight valley mist outside tall glazing
            vec2 u4 = uv - pShift;
            float winMistMask4 = boxMask(u4, vec2(0.66, 0.34), vec2(0.92, 0.71), vec2(0.06, 0.07));
            float winMist4 = warpedSteam(u4 + vec2(0.15, 0.35), vec2(6.5, 4.8), vec2(-0.40 * gust, -0.06), 0.28);
            accum = blendLayer(accum, vec3(0.76, 0.82, 0.86), winMist4 * winMistMask4 * 0.22 * uWeightS4);

            // Warm shoji floor lantern candle breath
            float pulse4 = 0.62 + 0.38 * sin(t * 1.45 + sin(t * 0.7));
            float lanMask4 = ellipseMask(u4, vec2(0.579, 0.292), vec2(0.115, 0.155), 0.92);
            accum = blendLayer(accum, vec3(0.98, 0.74, 0.42), lanMask4 * pulse4 * 0.16 * uWeightS4);
          }

          // ------------------------------------------------------------
          // SCENE 5: Nocturnal Finale — Flowing Night Pool Golden Shimmer & Backlit Steam
          // ------------------------------------------------------------
          if (uWeightS5 > 0.002) {
            vec2 s5Uv = toLayerUv(uv, uS5SceneXform);
            float poolMask5 = boxMask(s5Uv, vec2(0.415, 0.042), vec2(0.605, 0.102), vec2(0.032, 0.015));
            if (poolMask5 > 0.002) {
              float glint5a = smoothstep(0.48, 0.88, fbm(vec2(s5Uv.x * 28.0 - t * 0.68, s5Uv.y * 85.0 - t * 0.22)));
              float glint5b = smoothstep(0.68, 0.95, fbm(vec2(s5Uv.x * 52.0 - t * 1.05, s5Uv.y * 130.0)));
              accum = blendLayer(accum, vec3(0.99, 0.80, 0.48), (glint5a * 0.45 + glint5b * 0.65) * poolMask5 * 0.30 * uWeightS5);
            }

            vec2 u5 = uv - pShift;
            float pavMask5 = boxMask(u5, vec2(0.425, 0.065), vec2(0.588, 0.285), vec2(0.045, 0.045));
            float steam5 = warpedSteam(u5, vec2(12.0, 9.0), vec2(-0.18 * gust, -0.74), 0.46);
            float steam5b = warpedSteam(u5 + vec2(0.3, 0.1), vec2(19.0, 12.0), vec2(-0.24 * gust, -0.92), 0.38);
            vec3 goldSteam5 = mix(vec3(1.0, 0.88, 0.70), vec3(0.96, 0.82, 0.64), smoothstep(0.08, 0.25, u5.y));
            accum = blendLayer(accum, goldSteam5, mix(steam5, steam5b, 0.45) * pavMask5 * 0.42 * uWeightS5);

            float pulse5 = 0.68 + 0.32 * sin(t * 1.35);
            float glowMask5 = boxMask(u5, vec2(0.15, 0.06), vec2(0.88, 0.27), vec2(0.10, 0.07));
            accum = blendLayer(accum, vec3(0.98, 0.74, 0.40), glowMask5 * pulse5 * 0.14 * uWeightS5);
          }

          if (accum.a <= 0.002) discard;
          gl_FragColor = accum;
        }
      `,
    });

    const quad = new THREE.Mesh(geo, mat);
    quad.frustumCulled = false;
    quad.renderOrder = 1;
    scene.add(quad);
    systems.push({ geo, mat });
  }

  // 1. Clean Soft Translucent Mist Motes (Scenes 1, 2, 3)
  {
    const rng = createRng(2084);
    const total = 40;
    const positions = new Float32Array(total * 3);
    const paramsAttr = new Float32Array(total * 4);
    const regionAttr = new Float32Array(total * 2);

    for (let i = 0; i < total; i++) {
      const s2Friendly = rng() > 0.35 ? 1 : 0;
      const x = -0.95 + rng() * 1.9;
      const y = s2Friendly ? -0.82 + rng() * 1.15 : -0.60 + rng() * 1.2;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = 0;

      paramsAttr[i * 4] = 0.020 + rng() * 0.024;
      paramsAttr[i * 4 + 1] = rng() * 6.2831;
      paramsAttr[i * 4 + 2] = 6.5 + rng() * 8.5;
      paramsAttr[i * 4 + 3] = 0.07 + rng() * 0.06;

      regionAttr[i * 2] = s2Friendly;
      regionAttr[i * 2 + 1] = 0.02 + rng() * 0.03;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aParam", new THREE.BufferAttribute(paramsAttr, 4));
    geo.setAttribute("aRegion", new THREE.BufferAttribute(regionAttr, 2));

    const mat = new THREE.ShaderMaterial({
      uniforms: sharedUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      vertexShader: `
        attribute vec4 aParam;
        attribute vec2 aRegion;
        uniform float uTime;
        uniform float uViewportHeight;
        uniform vec2 uPointer;
        uniform float uWindGust;
        uniform float uWeightS1;
        uniform float uWeightS2;
        uniform float uWeightS3;
        varying float vAlpha;
        void main() {
          float speed = aParam.x;
          float phase = aParam.y;
          float size = aParam.z;
          float baseAlpha = aParam.w;
          float s2Bias = aRegion.x;
          float sway = aRegion.y;

          float windPush = 0.85 + 0.40 * uWindGust;
          float x = mod(position.x + 1.05 + uTime * speed * windPush, 2.1) - 1.05;
          float y = position.y + sin(uTime * 0.42 + phase) * sway;
          x += uPointer.x * 0.012;
          y += uPointer.y * 0.008;

          float copyGuard1 = (uWeightS1 > 0.01 && abs(x) < 0.62 && y > 0.02 && y < 0.58) ? 0.12 : 1.0;
          float copyGuard2 = (uWeightS2 > 0.01 && x < 0.02 && y > 0.02) ? 0.12 : 1.0;
          float copyGuard3 = (uWeightS3 > 0.01 && x > -0.02 && y > 0.05) ? 0.12 : 1.0;

          float w = max(uWeightS1, max(uWeightS2 * mix(0.45, 1.0, s2Bias), uWeightS3));
          float shimmer = 0.72 + 0.28 * sin(uTime * 0.9 + phase * 2.0);
          vAlpha = baseAlpha * w * copyGuard1 * copyGuard2 * copyGuard3 * shimmer;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(x, y, 0.0, 1.0);
          gl_PointSize = size * clamp(uViewportHeight / 900.0, 0.7, 1.3);
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.002) discard;
          float d = length(gl_PointCoord - 0.5);
          float alpha = smoothstep(0.5, 0.05, d) * vAlpha;
          if (alpha <= 0.001) discard;
          gl_FragColor = vec4(0.929, 0.949, 0.957, alpha);
        }
      `,
    });

    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 2;
    scene.add(pts);
    systems.push({ geo, mat });
  }

  // 2. Warm Dusk & Night Lantern Motes (Scenes 4 & 5)
  {
    const rng = createRng(3197);
    const countS4 = 18;
    const countS5 = 22;
    const total = countS4 + countS5;
    const positions = new Float32Array(total * 3);
    const paramsAttr = new Float32Array(total * 4);
    const flagAttr = new Float32Array(total * 2);

    for (let i = 0; i < total; i++) {
      const isS5 = i >= countS4;
      const x = isS5 ? -0.88 + rng() * 1.76 : 0.04 + rng() * 0.86;
      const y = isS5 ? -0.94 + rng() * 0.56 : -0.92 + rng() * 1.05;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = 0;

      paramsAttr[i * 4] = 0.042 + rng() * 0.035;
      paramsAttr[i * 4 + 1] = rng();
      paramsAttr[i * 4 + 2] = 7.0 + rng() * 11.0;
      paramsAttr[i * 4 + 3] = 0.14 + rng() * 0.14;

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
          float rise = isS5 > 0.5 ? 0.30 : 0.40;
          float maxY = isS5 > 0.5 ? -0.18 : 0.28;
          float y = min(maxY, position.y + life * rise);
          float x = position.x + sin(uTime * 0.65 + phase * 14.0) * 0.025 + life * 0.03 * uWindGust;
          x += uPointer.x * 0.012;
          y += uPointer.y * 0.008;

          float env = sin(life * 3.14159265);
          float flicker = 0.72 + 0.28 * sin(uTime * 1.9 + phase * 23.0);
          float w = mix(uWeightS4, uWeightS5, isS5);
          vAlpha = baseAlpha * env * flicker * w;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(x, y, 0.0, 1.0);
          gl_PointSize = size * clamp(uViewportHeight / 900.0, 0.7, 1.3);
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
    pts.renderOrder = 3;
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

  const updateVec3Xform = (vec, obj) => {
    if (!obj) return;
    vec.set(obj.tx || 0, obj.ty || 0, obj.s || 1.02);
  };

  const applyScrollState = (pRaw, pxShift = 0, pyShift = 0, reduced = false, transforms = null, windGust = 0.65) => {
    currentP = clamp01(Number.isFinite(pRaw) ? pRaw : 0);
    if (reduced) {
      disableEngine("reduced-motion");
      return;
    }
    const w = computeSceneWeights(currentP);
    currentWeights = w;
    sharedUniforms.uWeightS1.value = w.wS1;
    sharedUniforms.uWeightS2.value = w.wS2;
    sharedUniforms.uWeightS3.value = w.wS3;
    sharedUniforms.uWeightS4.value = w.wS4;
    sharedUniforms.uWeightS5.value = w.wS5;
    sharedUniforms.uPointer.value.set(pxShift || 0, pyShift || 0);
    sharedUniforms.uWindGust.value = Number.isFinite(windGust) ? windGust : 0.65;

    if (transforms) {
      updateVec3Xform(sharedUniforms.uS1SceneXform.value, transforms.s1Scene);
      updateVec3Xform(sharedUniforms.uS2SceneXform.value, transforms.s2Scene);
      updateVec3Xform(sharedUniforms.uS2MidXform.value, transforms.s2Mid);
      updateVec3Xform(sharedUniforms.uS3SceneXform.value, transforms.s3Scene);
      updateVec3Xform(sharedUniforms.uS4SceneXform.value, transforms.s4Scene);
      updateVec3Xform(sharedUniforms.uS5SceneXform.value, transforms.s5Scene);
    }
  };

  if (window.__KIRO_STATE__) {
    const s = window.__KIRO_STATE__;
    applyScrollState(s.p, s.pxShift, s.pyShift, s.reduced, s.transforms, s.windGust);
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
