"use client";

import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { LivePreviewVideo } from "@/components/ui/live-preview-video";
import { industries, portfolioProjects } from "@/lib/portfolio-projects";
import styles from "./studio-portal.module.css";

const monitorPreviews = portfolioProjects.slice(0, 3).map((project) => ({
  title: project.title,
  industry: industries[project.industry],
  desc: project.desc,
  image: `/works/${project.slug}.webp`,
  alt: project.alt,
  href: `/work/${project.slug}`,
  previewVideo: project.previewVideo,
}));

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const ease = (t: number) => t * t * (3 - 2 * t);

function setLayerTransform(el: HTMLElement | null, txPct: number, tyPct: number, scale = 1) {
  if (!el) return;
  el.style.transform = `translate3d(${txPct.toFixed(3)}%, ${tyPct.toFixed(3)}%, 0) scale(${scale.toFixed(4)})`;
}

function computeApertureTransform(
  ox: number,
  oy: number,
  u: number,
  sStart: number,
  sMax: number,
  restTx: number,
  restTy: number
) {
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

/** Two-scene architectural studio walkthrough leading from the exterior facade into the Work Samples monitor. */
export function StudioPortalSection() {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const topBlendRef = useRef<HTMLDivElement>(null);

  const s1GroupRef = useRef<HTMLDivElement>(null);
  const s1PortalRef = useRef<HTMLImageElement>(null);
  const s1DoorLRef = useRef<HTMLImageElement>(null);
  const s1DoorRRef = useRef<HTMLImageElement>(null);
  const s1RoofRef = useRef<HTMLImageElement>(null);
  const s1TitleWrapRef = useRef<HTMLDivElement>(null);

  const s2GroupRef = useRef<HTMLDivElement>(null);
  const s2PortalRef = useRef<HTMLImageElement>(null);

  const monitorStageRef = useRef<HTMLDivElement>(null);
  const monitorInnerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    const world = worldRef.current;
    if (!track || !stage || !world) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const params = new URLSearchParams(window.location.search);
    const forcedP = params.has("portalP") ? clamp01(Number(params.get("portalP"))) : null;

    if (forcedP !== null && Number.isFinite(forcedP)) {
      const targetTop = track.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: targetTop, behavior: "instant" as ScrollBehavior });
    }

    let rafId = 0;

    const renderFrame = () => {
      rafId = 0;
      if (motionQuery.matches) {
        if (monitorStageRef.current) {
          monitorStageRef.current.style.pointerEvents = "auto";
          monitorStageRef.current.inert = false;
        }
        return;
      }

      const rect = track.getBoundingClientRect();
      const scrollable = Math.max(1, track.offsetHeight - window.innerHeight);
      const p =
        forcedP !== null && Number.isFinite(forcedP)
          ? forcedP
          : clamp01(-rect.top / scrollable);

      if (topBlendRef.current) {
        topBlendRef.current.style.opacity = String(Number((1 - ease(seg(p, 0.08, 0.24))).toFixed(3)));
      }

      // Scene 1: Operations Studio Exterior + Smoked-Glass Sliding Doors
      const doorOpen = ease(seg(p, 0.03, 0.22));
      const fly1 = ease(seg(p, 0.14, 0.48));
      const restScale1 = 1.02 + 0.02 * seg(p, 0, 0.14);
      const ap1 =
        fly1 > 0
          ? computeApertureTransform(50.0, 59.5, fly1, restScale1, 7.4, 0, 0)
          : { tx: 0, ty: 0, S: restScale1 };

      const s1Active = p < 0.50;
      if (s1GroupRef.current) {
        if (s1Active) {
          setLayerTransform(s1PortalRef.current, ap1.tx, ap1.ty, ap1.S);

          const slideOffset = 8.40 * doorOpen * ap1.S;
          setLayerTransform(s1DoorLRef.current, ap1.tx - slideOffset, ap1.ty, ap1.S);
          setLayerTransform(s1DoorRRef.current, ap1.tx + slideOffset, ap1.ty, ap1.S);

          const roofScale = ap1.S * (1 + 0.05 * fly1);
          setLayerTransform(s1RoofRef.current, ap1.tx, ap1.ty, roofScale);
          if (s1RoofRef.current) {
            s1RoofRef.current.style.opacity = String(Number((1 - ease(seg(p, 0.14, 0.24))).toFixed(4)));
          }

          if (s1TitleWrapRef.current) {
            const titleAlpha = p < 0.04 ? 1 : 1 - ease(seg(p, 0.04, 0.16));
            s1TitleWrapRef.current.style.opacity = String(Number(titleAlpha.toFixed(4)));
            s1TitleWrapRef.current.style.transform = `translate3d(-50%, ${(-14 * seg(p, 0, 0.16)).toFixed(2)}px, 0)`;
          }

          const blur1 = seg(fly1, 0.48, 0.92) * 4.5;
          s1GroupRef.current.style.visibility = "visible";
          s1GroupRef.current.style.filter = blur1 > 0.1 ? `blur(${blur1.toFixed(2)}px)` : "";
          s1GroupRef.current.style.opacity = String(Number((1 - ease(seg(fly1, 0.72, 0.98))).toFixed(4)));
        } else {
          s1GroupRef.current.style.visibility = "hidden";
          s1GroupRef.current.style.opacity = "0";
          s1GroupRef.current.style.filter = "";
        }
      }

      // Scene 2: Interior Walnut Studio Desk & 32-inch Monitor Portal
      const hold2 = seg(p, 0.48, 0.60);
      const fly2 = ease(seg(p, 0.60, 0.94));
      let ap2: { tx: number; ty: number; S: number };

      if (p < 0.48) {
        // Fit Scene 2 back inside Scene 1's doorway frame (~0.485x when doors are closed) so walnut slats frame the monitor
        const doorCenterY = 50 + ap1.ty + ap1.S * (59.5 - 50);
        const doorHalfH = 21.9 * ap1.S;
        const visTop = Math.max(0, doorCenterY - doorHalfH);
        const visBot = Math.min(100, doorCenterY + doorHalfH);
        const ty2 = (doorCenterY - 50) * (1 - ease(seg(fly1, 0.10, 0.50)));
        const topReq = Math.max(0, 50 + ty2 - visTop);
        const botReq = Math.max(0, visBot - (50 + ty2));
        const s2Enter = Math.min(1.02, Math.max(0.485, (Math.max(topReq, botReq) / 50) * 1.05));
        ap2 = { tx: 0, ty: ty2, S: s2Enter };
      } else {
        const restScale2 = 1.02 + 0.04 * hold2;
        ap2 =
          fly2 > 0
            ? computeApertureTransform(50.0, 50.0, fly2, restScale2, 5.15, 0, 0)
            : { tx: 0, ty: 0, S: restScale2 };
      }

      if (s2GroupRef.current) {
        const s2Active = p < 0.96;
        if (s2Active) {
          setLayerTransform(s2PortalRef.current, ap2.tx, ap2.ty, ap2.S);
          const blur2 = seg(fly2, 0.48, 0.92) * 4.5;
          s2GroupRef.current.style.visibility = "visible";
          s2GroupRef.current.style.filter = blur2 > 0.1 ? `blur(${blur2.toFixed(2)}px)` : "";
          s2GroupRef.current.style.opacity = String(Number((1 - ease(seg(fly2, 0.72, 0.98))).toFixed(4)));
        } else {
          s2GroupRef.current.style.visibility = "hidden";
          s2GroupRef.current.style.opacity = "0";
          s2GroupRef.current.style.filter = "";
        }
      }

      // Layer 3: Work Samples monitor preview kept fitted inside the 32-inch bezel, zooming to 1:1
      if (monitorInnerRef.current && monitorStageRef.current) {
        const worldW = world.clientWidth || 1600;
        const worldH = world.clientHeight || 900;
        const holeW = 0.225 * worldW * ap2.S;
        const holeH = 0.2242 * worldH * ap2.S;
        const innerW = monitorInnerRef.current.offsetWidth || 960;
        const innerH = monitorInnerRef.current.offsetHeight || 500;
        const screenFit = Math.min(1, Math.min(holeW / innerW, holeH / innerH) * 0.92);
        const expandOut = ease(seg(fly2, 0.72, 0.96));
        const finalScale = Math.min(1, screenFit + (1 - screenFit) * expandOut);
        const tyPx = (ap2.ty / 100) * worldH;
        const monitorAlpha = 0.76 + 0.24 * ease(seg(p, 0.14, 0.68));
        monitorInnerRef.current.style.transform = `translate3d(0, ${tyPx.toFixed(2)}px, 0) scale(${finalScale.toFixed(4)})`;
        monitorInnerRef.current.style.opacity = String(Number(monitorAlpha.toFixed(3)));
        const monitorInteractive = p >= 0.78;
        monitorStageRef.current.style.pointerEvents = monitorInteractive ? "auto" : "none";
        monitorStageRef.current.inert = !monitorInteractive;
      }
    };

    const schedule = () => {
      if (!rafId) rafId = requestAnimationFrame(renderFrame);
    };

    renderFrame();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    motionQuery.addEventListener("change", schedule);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      motionQuery.removeEventListener("change", schedule);
    };
  }, []);

  return (
    <section aria-label="Interactive studio walkthrough" className={styles.section}>
      <div ref={trackRef} className={styles.track} data-studio-track="">
        <div ref={stageRef} className={styles.stage} data-studio-stage="">
          <div ref={topBlendRef} className={styles.topBlend} aria-hidden="true" />

          {/* Layer 3: Live Work Samples screen behind the 32-inch studio monitor */}
          <div ref={monitorStageRef} className={styles.monitorStage}>
            <div ref={monitorInnerRef} className={styles.monitorInner}>
              <p className={styles.monitorEyebrow}>Selected work</p>
              <h2 className={styles.monitorHeading}>Work Samples</h2>
              <p className={styles.monitorSubtitle}>
                Live web builds, outbound lead systems, and clean CRM pipelines ready to explore below.
              </p>

              <div className={styles.monitorCards}>
                {monitorPreviews.map((item) => (
                  <Link key={item.href} href={item.href} className={styles.monitorCard}>
                    <div className={styles.monitorThumbWrap}>
                      <img src={item.image} alt={item.alt} className={styles.monitorThumb} loading="lazy" />
                      {item.previewVideo ? <LivePreviewVideo src={item.previewVideo} className="object-cover" /> : null}
                    </div>
                    <div className={styles.monitorMeta}>
                      <div className={styles.monitorTitleRow}>
                        <h3 className={styles.monitorCardTitle}>{item.title}</h3>
                        <ArrowUpRight size={15} className={styles.monitorArrow} aria-hidden="true" />
                      </div>
                      <span className={styles.monitorIndustry}>{item.industry}</span>
                      <p className={styles.monitorDesc}>{item.desc}</p>
                    </div>
                  </Link>
                ))}
              </div>

              <ul className={styles.monitorProof}>
                <li>
                  <span className={styles.proofDot} aria-hidden="true" />
                  76.9% Open Rate
                </li>
                <li>
                  <span className={styles.proofDot} aria-hidden="true" />
                  82 Opportunities
                </li>
                <li>
                  <span className={styles.proofDot} aria-hidden="true" />
                  12 Live Builds
                </li>
              </ul>
            </div>
          </div>

          {/* 16:9 Architectural Portal Stage */}
          <div ref={worldRef} className={styles.world} aria-hidden="true">
            {/* Layer 2: Scene 2 Studio Interior & 32-inch Monitor */}
            <div ref={s2GroupRef} className={`${styles.layerGroup} ${styles.s2Layer}`}>
              <img
                ref={s2PortalRef}
                src="/portal/studio-s2-portal.webp"
                alt=""
                className={styles.layerImg}
                decoding="async"
              />
            </div>

            {/* Layer 1: Scene 1 Exterior Facade, Sliding Smoked Doors, Roof-Tucked Title */}
            <div ref={s1GroupRef} className={`${styles.layerGroup} ${styles.s1Layer}`}>
              <img
                ref={s1DoorLRef}
                src="/portal/studio-s1-door-left.webp"
                alt=""
                className={`${styles.layerImg} ${styles.s1Doors}`}
                decoding="async"
              />
              <img
                ref={s1DoorRRef}
                src="/portal/studio-s1-door-right.webp"
                alt=""
                className={`${styles.layerImg} ${styles.s1Doors}`}
                decoding="async"
              />
              <img
                ref={s1PortalRef}
                src="/portal/studio-s1-portal.webp"
                alt=""
                className={`${styles.layerImg} ${styles.s1Portal}`}
                decoding="async"
              />
              <div className={styles.s1TitleLayer}>
                <div ref={s1TitleWrapRef} className={styles.studioTitleWrap}>
                  <h2 className={styles.studioTitle}>Hi, I&apos;m Aaron</h2>
                </div>
              </div>
              <img
                ref={s1RoofRef}
                src="/portal/studio-s1-roof-fg.webp"
                alt=""
                className={`${styles.layerImg} ${styles.s1Roof}`}
                decoding="async"
              />
            </div>
          </div>

          <a href="#works" className={styles.skipLink} data-studio-skip="">
            Skip to work samples <ArrowDown size={15} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
