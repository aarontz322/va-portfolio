"use client";

import { useEffect, useRef, useState } from "react";

type LivePreviewVideoProps = {
  src: string;
  className?: string;
};

/** Silent, viewport-gated card preview video that falls back cleanly to the static poster. */
export function LivePreviewVideo({ src, className = "" }: LivePreviewVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;

    const stopPlayback = (unload = false) => {
      if (!video.paused) video.pause();
      setIsPlaying(false);
      if (unload && video.getAttribute("src")) {
        video.removeAttribute("src");
        video.load();
      }
    };

    const syncPlayback = () => {
      if (reducedMotion.matches) {
        stopPlayback(true);
        return;
      }
      if (inView && !document.hidden) {
        if (!video.getAttribute("src")) {
          video.src = src;
        }
        video.play().catch(() => {});
      } else if (!video.paused) {
        video.pause();
      }
    };

    const onPlaying = () => {
      if (!reducedMotion.matches) setIsPlaying(true);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        inView = entries.some((entry) => entry.isIntersecting);
        syncPlayback();
      },
      { threshold: 0.15, rootMargin: "120px 0px" }
    );

    observer.observe(video);
    video.addEventListener("playing", onPlaying);
    document.addEventListener("visibilitychange", syncPlayback);
    reducedMotion.addEventListener("change", syncPlayback);

    return () => {
      observer.disconnect();
      video.removeEventListener("playing", onPlaying);
      document.removeEventListener("visibilitychange", syncPlayback);
      reducedMotion.removeEventListener("change", syncPlayback);
      stopPlayback(false);
    };
  }, [src]);

  return (
    <video
      ref={videoRef}
      muted
      loop
      playsInline
      preload="none"
      disablePictureInPicture
      disableRemotePlayback
      aria-hidden="true"
      tabIndex={-1}
      className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-200 ease-out ${
        isPlaying ? "opacity-100" : "opacity-0"
      } ${className}`.trim()}
    />
  );
}
