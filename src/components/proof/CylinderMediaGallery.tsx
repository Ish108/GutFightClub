"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import {
  PROOF_MEDIA_ITEMS,
  type ProofMediaItem,
} from "@/data/proofAndReviews";
import { ReplayLightbox } from "@/components/proof/ReplayLightbox";

export interface CylinderMediaGalleryProps {
  isExternalPause?: boolean;
}

const TOTAL_ITEMS = PROOF_MEDIA_ITEMS.length;
const BASE_CONVEYOR_SPEED = 0.24; // Continuous slow items per second
const DRAG_THRESHOLD = 6;
const STEP_SPACING_PCT = 58;
const STEP_EXPONENT = 0.86;
const SCALE_DROP_PER_STEP = 0.165;
const MIN_CARD_SCALE = 0.36;
const Y_CENTER_OFFSET_PCT = -8;
const Y_STEP_DROP_PCT = 11.2;
const HOVER_LIFT_PCT = -3.8;
const HOVER_SCALE_BOOST = 0.045;
const SEAM_FADE_START = 3.1;
const SEAM_FADE_END = 3.65;

function wrapMod(value: number, mod: number): number {
  return ((value % mod) + mod) % mod;
}

function wrapSignedDelta(target: number, current: number, mod: number): number {
  let diff = wrapMod(target - current, mod);
  if (diff > mod * 0.5) diff -= mod;
  return diff;
}

function getInspectChipLabel(item: ProofMediaItem): string {
  if (item.type === "video") return "VIEW REEL";
  if (item.type === "upcoming") return "ARCHIVE SLOT";
  return "INSPECT FRAME";
}

export function CylinderMediaGallery({
  isExternalPause = false,
}: CylinderMediaGalleryProps) {
  const rootRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardElsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const veilElsRef = useRef<Array<HTMLSpanElement | null>>([]);
  const videoElsRef = useRef<Array<HTMLVideoElement | null>>([]);

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [isReducedMotion, setIsReducedMotion] = useState<boolean>(false);

  // High-frequency animation state kept strictly in refs (zero setState per frame)
  const scrollPosRef = useRef<number>(0);
  const spreadRef = useRef<number>(1);
  const velocityRef = useRef<number>(BASE_CONVEYOR_SPEED);
  const inertiaVelRef = useRef<number>(0);
  const targetScrollPosRef = useRef<number | null>(null);
  const hoverProgsRef = useRef<number[]>(
    Array.from({ length: TOTAL_ITEMS }, () => 0)
  );
  const activeIndexRef = useRef<number>(0);
  const hoveredIndexRef = useRef<number | null>(null);

  const isInViewRef = useRef<boolean>(false);
  const isPausedRef = useRef<boolean>(false);
  const isExternalPauseRef = useRef<boolean>(isExternalPause);
  const isLightboxOpenRef = useRef<boolean>(false);
  const isReducedMotionRef = useRef<boolean>(false);

  // Pointer drag state refs
  const pointerDownRef = useRef<boolean>(false);
  const activePointerIdRef = useRef<number | null>(null);
  const downXRef = useRef<number>(0);
  const downYRef = useRef<number>(0);
  const lastXRef = useRef<number>(0);
  const lastDragTimeRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const didDragRef = useRef<boolean>(false);
  const rafIdRef = useRef<number | null>(null);

  isPausedRef.current = isPaused;
  isExternalPauseRef.current = isExternalPause;
  isLightboxOpenRef.current = lightboxIndex !== null;

  // Apply stepped Z-depth pyramid transforms directly to DOM refs
  const applyPyramidFrame = useCallback((dt: number, immediate = false) => {
    const scrollPos = scrollPosRef.current;
    let closestIdx = activeIndexRef.current;
    let minAbsD = Infinity;

    for (let i = 0; i < TOTAL_ITEMS; i += 1) {
      const cardEl = cardElsRef.current[i];
      if (!cardEl) continue;

      let rel = wrapMod(i - scrollPos, TOTAL_ITEMS);
      if (rel > TOTAL_ITEMS * 0.5) rel -= TOTAL_ITEMS;
      const absD = Math.abs(rel);

      if (absD < minAbsD) {
        minAbsD = absD;
        closestIdx = i;
      }

      const isHovered = hoveredIndexRef.current === i && !isDraggingRef.current;
      const targetHover = isHovered ? 1 : 0;
      const currentHover = hoverProgsRef.current[i] ?? 0;
      const nextHover = immediate
        ? targetHover
        : currentHover + (targetHover - currentHover) * Math.min(1, dt * 12);
      hoverProgsRef.current[i] = nextHover;

      // Symmetrical Voku.Studio stepped pyramid geometry (% units relative to card box)
      const spread = spreadRef.current;
      const xShiftPct =
        Math.sign(rel) * Math.pow(absD, STEP_EXPONENT) * STEP_SPACING_PCT * spread;
      const txPct = -50 + xShiftPct;

      const baseScale = Math.max(MIN_CARD_SCALE, 1 - absD * SCALE_DROP_PER_STEP);
      const scale =
        (absD < 0.5 ? baseScale : baseScale * (0.84 + 0.16 * spread)) +
        nextHover * HOVER_SCALE_BOOST;

      const yStepPct =
        Y_CENTER_OFFSET_PCT +
        Math.pow(absD, 1.05) * Y_STEP_DROP_PCT * spread +
        nextHover * HOVER_LIFT_PCT;
      const tyPct = -50 + yStepPct;

      const zIndex = Math.round(100 - absD * 22) + (isHovered ? 60 : 0);

      let baseOpacity = 1;
      if (absD >= SEAM_FADE_END) {
        baseOpacity = 0;
      } else if (absD > SEAM_FADE_START) {
        baseOpacity =
          0.55 * (1 - (absD - SEAM_FADE_START) / (SEAM_FADE_END - SEAM_FADE_START));
      } else if (absD > 1.2) {
        baseOpacity = 1 - ((absD - 1.2) / (SEAM_FADE_START - 1.2)) * 0.45;
      }
      const spreadFade =
        absD < 0.5 ? 1 : Math.min(1, Math.max(0, (spread - 0.04) / 0.56));
      const opacity =
        Math.min(1, baseOpacity + nextHover * (1 - baseOpacity)) * spreadFade;

      cardEl.style.transform = `translate3d(${txPct.toFixed(3)}%, ${tyPct.toFixed(3)}%, 0) scale(${scale.toFixed(4)})`;
      cardEl.style.zIndex = String(zIndex);
      cardEl.style.opacity = opacity.toFixed(4);
      cardEl.style.pointerEvents = absD >= 3.4 ? "none" : "auto";
      cardEl.dataset.center = absD < 0.52 ? "true" : "false";

      const veilEl = veilElsRef.current[i];
      if (veilEl) {
        const baseVeil =
          absD <= 0.65 ? 0 : Math.min(0.62, (absD - 0.65) * 0.22);
        const veilOpacity = baseVeil * (1 - nextHover);
        veilEl.style.opacity = veilOpacity.toFixed(4);
      }
    }

    if (closestIdx !== activeIndexRef.current) {
      activeIndexRef.current = closestIdx;
      setActiveIndex(closestIdx);
    }
  }, []);

  // Strictly gate live video playback to in-view, unpaused, non-reduced-motion states
  const syncCardVideos = useCallback(() => {
    const shouldPlay =
      isInViewRef.current &&
      !isExternalPauseRef.current &&
      !isLightboxOpenRef.current &&
      !isReducedMotionRef.current &&
      typeof document !== "undefined" &&
      !document.hidden;

    for (let i = 0; i < TOTAL_ITEMS; i += 1) {
      const videoEl = videoElsRef.current[i];
      if (!videoEl) continue;
      if (shouldPlay) {
        if (videoEl.paused) {
          void videoEl.play().catch(() => {
            // Autoplay rejected gracefully; poster stays visible
          });
        }
      } else if (!videoEl.paused) {
        videoEl.pause();
      }
    }
  }, []);

  const openLightbox = useCallback((index: number) => {
    hoveredIndexRef.current = null;
    setHoveredIndex(null);
    setLightboxIndex(index);
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxIndex(null);
  }, []);

  const jumpToIndex = useCallback(
    (index: number) => {
      const normalized = wrapMod(index, TOTAL_ITEMS);
      inertiaVelRef.current = 0;

      if (isReducedMotionRef.current) {
        scrollPosRef.current = normalized;
        targetScrollPosRef.current = null;
        applyPyramidFrame(0, true);
        return;
      }

      targetScrollPosRef.current = normalized;
    },
    [applyPyramidFrame]
  );

  const handleStep = useCallback(
    (delta: number) => {
      const baseIdx =
        targetScrollPosRef.current !== null
          ? Math.round(targetScrollPosRef.current)
          : activeIndexRef.current;
      jumpToIndex(baseIdx + delta);
    },
    [jumpToIndex]
  );

  // Sync prefers-reduced-motion preference
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      isReducedMotionRef.current = mq.matches;
      setIsReducedMotion(mq.matches);
      if (mq.matches) {
        velocityRef.current = 0;
        inertiaVelRef.current = 0;
        targetScrollPosRef.current = null;
        applyPyramidFrame(0, true);
      }
      syncCardVideos();
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [applyPyramidFrame, syncCardVideos]);

  // Listen for Transition 4 Broadcast Pull-Out deck fan-out progress (zero React re-renders)
  useEffect(() => {
    const handleVokuSpread = (event: Event) => {
      const detail = (
        event as CustomEvent<{ spread?: number; resetToCenter?: boolean } | undefined>
      ).detail;
      if (!detail) return;
      if (detail.resetToCenter) {
        scrollPosRef.current = 0;
        targetScrollPosRef.current = null;
        inertiaVelRef.current = 0;
      }
      if (typeof detail.spread === "number" && Number.isFinite(detail.spread)) {
        spreadRef.current = Math.max(0, Math.min(1, detail.spread));
        applyPyramidFrame(0, true);
      }
    };

    window.addEventListener("guts:voku-spread", handleVokuSpread);
    return () => {
      window.removeEventListener("guts:voku-spread", handleVokuSpread);
    };
  }, [applyPyramidFrame]);

  // Reset cleanly on Transition 6 Dimensional Rift loop
  useEffect(() => {
    const handleLoopReset = () => {
      scrollPosRef.current = 0;
      spreadRef.current = 1;
      velocityRef.current = isReducedMotionRef.current ? 0 : BASE_CONVEYOR_SPEED;
      inertiaVelRef.current = 0;
      targetScrollPosRef.current = null;
      hoveredIndexRef.current = null;
      setHoveredIndex(null);
      setIsPaused(false);
      setLightboxIndex(null);
      applyPyramidFrame(0, true);
    };

    window.addEventListener("guts:dimensional-loop-reset", handleLoopReset);
    return () => {
      window.removeEventListener("guts:dimensional-loop-reset", handleLoopReset);
    };
  }, [applyPyramidFrame]);

  // Main pure-GPU requestAnimationFrame conveyor loop + viewport visibility observer
  useEffect(() => {
    const rootEl = rootRef.current;
    if (!rootEl) return;

    // Paint initial stepped pyramid immediately so first render is never stacked
    applyPyramidFrame(0, true);

    let lastTime = performance.now();

    const stopLoop = () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (
        !isInViewRef.current ||
        isExternalPauseRef.current ||
        isLightboxOpenRef.current ||
        isReducedMotionRef.current ||
        document.hidden
      ) {
        stopLoop();
        return;
      }

      if (!isDraggingRef.current) {
        if (targetScrollPosRef.current !== null) {
          const diff = wrapSignedDelta(
            targetScrollPosRef.current,
            scrollPosRef.current,
            TOTAL_ITEMS
          );
          if (Math.abs(diff) < 0.004) {
            scrollPosRef.current = targetScrollPosRef.current;
            targetScrollPosRef.current = null;
            velocityRef.current = 0;
          } else {
            scrollPosRef.current = wrapMod(
              scrollPosRef.current + diff * Math.min(1, dt * 8.5),
              TOTAL_ITEMS
            );
          }
        } else {
          if (Math.abs(inertiaVelRef.current) > 0.01) {
            scrollPosRef.current = wrapMod(
              scrollPosRef.current + inertiaVelRef.current * dt,
              TOTAL_ITEMS
            );
            inertiaVelRef.current *= Math.exp(-dt * 4.8);
          } else {
            inertiaVelRef.current = 0;
          }

          const shouldBrake =
            hoveredIndexRef.current !== null || isPausedRef.current;
          const targetVel = shouldBrake ? 0 : BASE_CONVEYOR_SPEED;
          velocityRef.current +=
            (targetVel - velocityRef.current) * Math.min(1, dt * 10);

          if (shouldBrake && Math.abs(velocityRef.current) < 0.001) {
            velocityRef.current = 0;
          }

          scrollPosRef.current = wrapMod(
            scrollPosRef.current + velocityRef.current * dt,
            TOTAL_ITEMS
          );
        }
      }

      applyPyramidFrame(dt, false);
      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    const syncLoopState = () => {
      syncCardVideos();
      const shouldRun =
        isInViewRef.current &&
        !isExternalPauseRef.current &&
        !isLightboxOpenRef.current &&
        !isReducedMotionRef.current &&
        !document.hidden;

      if (shouldRun && rafIdRef.current === null) {
        lastTime = performance.now();
        rafIdRef.current = window.requestAnimationFrame(tick);
      } else if (!shouldRun) {
        stopLoop();
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isInViewRef.current = entry.isIntersecting;
        syncLoopState();
      },
      { threshold: 0.05 }
    );
    observer.observe(rootEl);

    const onVisibilityChange = () => syncLoopState();
    document.addEventListener("visibilitychange", onVisibilityChange);

    // Trigger check in case already visible on mount
    syncLoopState();

    return () => {
      stopLoop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [
    applyPyramidFrame,
    isExternalPause,
    isReducedMotion,
    lightboxIndex,
    syncCardVideos,
  ]);

  // Ensure static frame refreshes when reduced-motion user hovers/focuses
  useEffect(() => {
    if (isReducedMotion) {
      applyPyramidFrame(0, true);
    }
  }, [applyPyramidFrame, hoveredIndex, isReducedMotion]);

  // Pointer drag scrubbing with inertial release
  const handleStagePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0 && event.pointerType === "mouse") return;
      pointerDownRef.current = true;
      activePointerIdRef.current = event.pointerId;
      downXRef.current = event.clientX;
      downYRef.current = event.clientY;
      lastXRef.current = event.clientX;
      lastDragTimeRef.current = performance.now();
      isDraggingRef.current = false;
      didDragRef.current = false;
      inertiaVelRef.current = 0;
      targetScrollPosRef.current = null;
    },
    []
  );

  const handleStagePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!pointerDownRef.current) return;
      const stageEl = stageRef.current;
      if (!stageEl) return;

      const totalDx = event.clientX - downXRef.current;
      const totalDy = event.clientY - downYRef.current;

      if (!isDraggingRef.current) {
        if (Math.abs(totalDx) >= DRAG_THRESHOLD && Math.abs(totalDx) >= Math.abs(totalDy)) {
          isDraggingRef.current = true;
          didDragRef.current = true;
          setIsDragging(true);
          hoveredIndexRef.current = null;
          setHoveredIndex(null);
          try {
            stageEl.setPointerCapture(event.pointerId);
          } catch {
            // Ignore capture failures on synthetic events
          }
        } else {
          return;
        }
      }

      const now = performance.now();
      const dt = Math.max(0.008, (now - lastDragTimeRef.current) / 1000);
      const dx = event.clientX - lastXRef.current;
      lastXRef.current = event.clientX;
      lastDragTimeRef.current = now;

      const sampleCardW = cardElsRef.current[0]?.offsetWidth || 260;
      const stepSpan = Math.max(120, sampleCardW * 0.68);
      const deltaItems = -dx / stepSpan;

      scrollPosRef.current = wrapMod(
        scrollPosRef.current + deltaItems,
        TOTAL_ITEMS
      );
      inertiaVelRef.current = Math.max(
        -5.5,
        Math.min(5.5, deltaItems / dt * 0.45)
      );

      if (isReducedMotionRef.current) {
        applyPyramidFrame(0, true);
      }
    },
    [applyPyramidFrame]
  );

  const finishDrag = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerDownRef.current) return;
    pointerDownRef.current = false;

    const stageEl = stageRef.current;
    if (stageEl && activePointerIdRef.current !== null) {
      try {
        if (stageEl.hasPointerCapture(activePointerIdRef.current)) {
          stageEl.releasePointerCapture(activePointerIdRef.current);
        }
      } catch {
        // Ignore
      }
    }
    activePointerIdRef.current = null;

    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      setIsDragging(false);
      // Clear didDrag on next frame so synthetic click right after drag is ignored
      window.requestAnimationFrame(() => {
        didDragRef.current = false;
      });
    } else {
      didDragRef.current = false;
    }
    void event;
  }, []);

  const handleCardEnter = useCallback((index: number) => {
    if (isDraggingRef.current) return;
    hoveredIndexRef.current = index;
    setHoveredIndex(index);
  }, []);

  const handleCardLeave = useCallback((index: number) => {
    if (hoveredIndexRef.current === index) {
      hoveredIndexRef.current = null;
      setHoveredIndex(null);
    }
  }, []);

  const handleCardClick = useCallback(
    (index: number) => {
      if (didDragRef.current) return;
      openLightbox(index);
    },
    [openLightbox]
  );

  const indexLabel = String(activeIndex + 1).padStart(2, "0");
  const totalLabel = String(TOTAL_ITEMS).padStart(2, "0");

  return (
    <section
      ref={rootRef}
      className="voku-gallery-root"
      aria-label="Guts Fight Club live training proof media archive"
    >
      {/* Minimal Top Architectural Telemetry Bar */}
      <div className="voku-top-bar">
        <div className="voku-top-bar-inner">
          <div className="voku-top-left">
            <span className="voku-live-dot" aria-hidden="true" />
            <span className="voku-top-tag">
              CHAMPA GALI · LIVE TRAINING PROOF
            </span>
          </div>
          <span className="voku-top-cue">
            HOVER TO STOP · DRAG TO SCRUB · CLICK TO INSPECT
          </span>
        </div>
      </div>

      {/* Stepped Z-Depth Infinite Media Conveyor Stage */}
      <div
        ref={stageRef}
        className="voku-stage"
        data-dragging={isDragging ? "true" : "false"}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
      >
        <span className="voku-stage-bracket voku-stage-bracket-tl" aria-hidden="true" />
        <span className="voku-stage-bracket voku-stage-bracket-tr" aria-hidden="true" />
        <span className="voku-stage-bracket voku-stage-bracket-bl" aria-hidden="true" />
        <span className="voku-stage-bracket voku-stage-bracket-br" aria-hidden="true" />

        {/* Monumental Editorial Watermark */}
        <div className="voku-watermark-layer" aria-hidden="true">
          <h2 className="voku-watermark-title">PROOF</h2>
        </div>

        {/* Pure-GPU Stepped Pyramid Cards */}
        <div className="voku-track">
          {PROOF_MEDIA_ITEMS.map((item, index) => {
            const isCardHovered = hoveredIndex === index;
            const inspectLabel = getInspectChipLabel(item);

            return (
              <button
                key={item.id}
                ref={(el) => {
                  cardElsRef.current[index] = el;
                }}
                type="button"
                className="voku-card"
                data-hovered={isCardHovered ? "true" : "false"}
                data-center={activeIndex === index ? "true" : "false"}
                aria-label={`${item.code}: ${item.title} — ${inspectLabel}`}
                onPointerEnter={() => handleCardEnter(index)}
                onPointerLeave={() => handleCardLeave(index)}
                onFocus={() => handleCardEnter(index)}
                onBlur={() => handleCardLeave(index)}
                onClick={() => handleCardClick(index)}
              >
                {item.type === "video" && item.videoSrc ? (
                  <video
                    ref={(el) => {
                      videoElsRef.current[index] = el;
                    }}
                    src={item.videoSrc}
                    poster={item.posterSrc}
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    className="voku-card-media"
                    aria-hidden="true"
                  />
                ) : item.type === "photo" ? (
                  <Image
                    src={item.posterSrc}
                    alt={item.alt}
                    fill
                    priority
                    loading="eager"
                    sizes="(max-width: 768px) 78vw, 420px"
                    draggable={false}
                    className="voku-card-media"
                  />
                ) : (
                  <div className="voku-card-upcoming">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.posterSrc}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="voku-card-upcoming-bg"
                    />
                    <div className="voku-card-upcoming-frame">
                      <span className="voku-card-upcoming-bar" aria-hidden="true" />
                      <div className="voku-card-upcoming-body">
                        <span className="voku-card-upcoming-code">
                          {item.code} // {item.discipline}
                        </span>
                        <h3 className="voku-card-upcoming-title">{item.title}</h3>
                      </div>
                      <p className="voku-card-upcoming-note">
                        CHAMPA GALI ARCHIVE · RESERVED
                      </p>
                    </div>
                  </div>
                )}

                {/* Obsidian Depth-Dimming Veil */}
                <span
                  ref={(el) => {
                    veilElsRef.current[index] = el;
                  }}
                  className="voku-card-veil"
                  aria-hidden="true"
                />

                {/* Card Inspection HUD & Caption Strip */}
                <div className="voku-card-hud">
                  <div className="voku-card-hud-top">
                    <span className="voku-card-code-tag hud-tabular">
                      {item.code}
                    </span>
                    <span className="voku-card-inspect-chip">
                      <span>{inspectLabel}</span>
                      <span className="voku-card-inspect-dot" aria-hidden="true" />
                    </span>
                  </div>

                  <div className="voku-card-caption">
                    <span className="voku-card-discipline">{item.discipline}</span>
                    <span className="voku-card-title">{item.title}</span>
                  </div>
                </div>

                {/* Razor-Sharp Fight Red Hover Rim */}
                <span className="voku-card-rim" aria-hidden="true" />
              </button>
            );
          })}
        </div>

        <div className="voku-stage-vignette" aria-hidden="true" />
      </div>

      {/* Minimalist Centered Voku-Style Controls & Artifact Switcher Rail */}
      <div className="voku-controls-bar">
        <div className="voku-controls-inner">
          <div
            className="voku-controls-primary"
            role="group"
            aria-label="Media conveyor navigation controls"
          >
            <button
              type="button"
              onClick={() => handleStep(-1)}
              className="voku-ctrl-btn"
              aria-label="Previous proof artifact"
            >
              <ChevronLeft className="voku-ctrl-icon" aria-hidden="true" />
              <span>PREV</span>
            </button>

            <span className="voku-index-readout hud-tabular" aria-live="polite">
              <span className="voku-index-current">{indexLabel}</span>
              <span className="voku-index-sep">/</span>
              <span>{totalLabel}</span>
            </span>

            {!isReducedMotion && (
              <button
                type="button"
                onClick={() => setIsPaused((prev) => !prev)}
                data-active={isPaused ? "true" : "false"}
                aria-pressed={isPaused}
                className="voku-ctrl-btn"
              >
                {isPaused ? (
                  <Play className="voku-ctrl-icon" aria-hidden="true" />
                ) : (
                  <Pause className="voku-ctrl-icon" aria-hidden="true" />
                )}
                <span>{isPaused ? "RESUME" : "PAUSE"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleStep(1)}
              className="voku-ctrl-btn"
              aria-label="Next proof artifact"
            >
              <span>NEXT</span>
              <ChevronRight className="voku-ctrl-icon" aria-hidden="true" />
            </button>
          </div>

          <div
            className="voku-pill-rail"
            role="tablist"
            aria-label="Select training proof artifact"
          >
            {PROOF_MEDIA_ITEMS.map((item, index) => {
              const isSelected = activeIndex === index;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-active={isSelected ? "true" : "false"}
                  onClick={() => jumpToIndex(index)}
                  className="voku-pill-btn hud-tabular"
                >
                  {item.type === "video" && (
                    <span className="voku-pill-type-dot" aria-hidden="true" />
                  )}
                  <span>{item.code}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Full-Screen UFC Replay Cinema Lightbox */}
      <ReplayLightbox
        items={PROOF_MEDIA_ITEMS}
        activeIndex={lightboxIndex}
        onClose={closeLightbox}
        onSelectIndex={setLightboxIndex}
      />
    </section>
  );
}
