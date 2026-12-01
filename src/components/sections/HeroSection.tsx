"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowDown, ArrowDownRight, Phone } from "lucide-react";
import { FluidFighterCanvas } from "@/components/hero/FluidFighterCanvas";
import { ArenaFlashes } from "@/components/hero/ArenaFlashes";
import { playSound } from "@/lib/soundManager";
import { ManifestoTicker } from "@/components/hero/ManifestoTicker";

gsap.registerPlugin(ScrollTrigger);

const CYCLING_WORDS = ["FIGHTING.", "CONQUERING.", "EVOLVING."] as const;

type TunnelStageState = "hero" | "diving" | "section2";

export function HeroSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const heroLayerRef = useRef<HTMLDivElement | null>(null);
  const flashesWrapRef = useRef<HTMLDivElement | null>(null);
  const logoCrestTunnelRef = useRef<HTMLDivElement | null>(null);
  const logoCrestParallaxRef = useRef<HTMLDivElement | null>(null);
  const leftFighterRef = useRef<HTMLDivElement | null>(null);
  const rightFighterRef = useRef<HTMLDivElement | null>(null);
  const strikeBarRef = useRef<HTMLSpanElement | null>(null);
  const editorialRef = useRef<HTMLDivElement | null>(null);
  const telemetryRef = useRef<HTMLDivElement | null>(null);
  const flipWordRefs = useRef<(HTMLSpanElement | null)[]>([]);

  // Option 1 — "The Tunnel Dive" refs (Zero React setState on wheel/scroll!)
  const reticleRef = useRef<HTMLDivElement | null>(null);
  const portalRef = useRef<HTMLDivElement | null>(null);
  const portalFrameRef = useRef<HTMLDivElement | null>(null);
  const portalContentRef = useRef<HTMLDivElement | null>(null);
  const portalFooterRef = useRef<HTMLDivElement | null>(null);
  const returnBarRef = useRef<HTMLDivElement | null>(null);
  const returnPillRef = useRef<HTMLDivElement | null>(null);
  const stageStateRef = useRef<TunnelStageState>("hero");

  useEffect(() => {
    const sectionEl = sectionRef.current;
    if (!sectionEl) return;

    const getTopbarOffset = () => {
      const header = document.querySelector("header");
      return header ? Math.round(header.getBoundingClientRect().height) : 0;
    };

    const mm = gsap.matchMedia();

    // Shared Hero ambient motion (entrance settle, 3-word vertical flip, pointer parallax)
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const ctx = gsap.context(() => {
        // Section 1 stays 100% crisp & visible through the burning hole from frame 1 (zero autoAlpha: 0 flash!)
        const playEntrance = () => {
          if (window.scrollY > 4 || stageStateRef.current !== "hero") return;
          const intro = gsap.timeline({
            defaults: { ease: "power3.out", force3D: true },
          });
          intro
            .fromTo(
              logoCrestParallaxRef.current,
              { scale: 1.05 },
              { scale: 1, duration: 1.15 },
              0
            )
            .fromTo(
              [leftFighterRef.current, rightFighterRef.current],
              { scale: 1.025, y: 10 },
              { scale: 1, y: 0, duration: 1.05, stagger: 0.08 },
              0.05
            )
            .fromTo(
              editorialRef.current,
              { y: 10 },
              { y: 0, duration: 0.85 },
              0.15
            )
            .fromTo(
              strikeBarRef.current,
              { scaleX: 0 },
              { scaleX: 1, duration: 0.5, ease: "power2.inOut" },
              0.55
            );
        };

        const onArenaEntered = () => playEntrance();
        window.addEventListener("guts:arena-entered", onArenaEntered, {
          once: true,
        });

        // Smooth 3-word vertical kinetic flip ("FIGHTING." -> "CONQUERING." -> "EVOLVING.")
        // immediateRender: false prevents word 0's wrap-around fromTo from hiding "FIGHTING." at t=0
        let flipTl: gsap.core.Timeline | null = null;
        const words = flipWordRefs.current.filter(
          (el): el is HTMLSpanElement => el !== null
        );
        if (words.length === CYCLING_WORDS.length) {
          gsap.set(words, {
            yPercent: 110,
            rotateX: -55,
            autoAlpha: 0,
            force3D: true,
          });
          gsap.set(words[0], {
            yPercent: 0,
            rotateX: 0,
            autoAlpha: 1,
            force3D: true,
          });

          const HOLD = 2.1;
          const DUR = 0.65;
          const OVERLAP = 0.06;
          const STEP = HOLD + DUR + OVERLAP;

          flipTl = gsap.timeline({ repeat: -1 });
          words.forEach((current, i) => {
            const next = words[(i + 1) % words.length];
            const at = i * STEP + HOLD;

            flipTl!
              .to(
                current,
                {
                  yPercent: -110,
                  rotateX: 55,
                  autoAlpha: 0,
                  duration: DUR,
                  ease: "power3.inOut",
                  force3D: true,
                },
                at
              )
              .fromTo(
                next,
                { yPercent: 110, rotateX: -55, autoAlpha: 0, force3D: true },
                {
                  yPercent: 0,
                  rotateX: 0,
                  autoAlpha: 1,
                  duration: DUR,
                  ease: "power3.inOut",
                  immediateRender: false,
                  force3D: true,
                },
                at + OVERLAP
              );
          });
        }

        const pauseAmbient = () => {
          flipTl?.pause();
        };
        const resumeAmbient = () => {
          flipTl?.resume();
        };
        window.addEventListener("guts:hero-dive-start", pauseAmbient);
        window.addEventListener("guts:hero-active", resumeAmbient);

        // Subtle ref-based pointer parallax on the centered NO GUTS / NO GLORY watermark
        const heroEl = heroLayerRef.current;
        if (logoCrestParallaxRef.current && heroEl) {
          const xTo = gsap.quickTo(logoCrestParallaxRef.current, "x", {
            duration: 0.7,
            ease: "power3.out",
          });
          const yTo = gsap.quickTo(logoCrestParallaxRef.current, "y", {
            duration: 0.7,
            ease: "power3.out",
          });

          const onPointerMove = (e: PointerEvent) => {
            if (e.pointerType === "touch" || stageStateRef.current !== "hero") {
              return;
            }
            const rect = heroEl.getBoundingClientRect();
            const nx = (e.clientX - rect.left) / rect.width - 0.5;
            const ny = (e.clientY - rect.top) / rect.height - 0.5;
            xTo(-nx * 24);
            yTo(-ny * 12);
          };

          const onPointerLeave = () => {
            xTo(0);
            yTo(0);
          };

          heroEl.addEventListener("pointermove", onPointerMove, {
            passive: true,
          });
          heroEl.addEventListener("pointerleave", onPointerLeave);

          return () => {
            window.removeEventListener("guts:arena-entered", onArenaEntered);
            window.removeEventListener("guts:hero-dive-start", pauseAmbient);
            window.removeEventListener("guts:hero-active", resumeAmbient);
            heroEl.removeEventListener("pointermove", onPointerMove);
            heroEl.removeEventListener("pointerleave", onPointerLeave);
          };
        }

        return () => {
          window.removeEventListener("guts:arena-entered", onArenaEntered);
          window.removeEventListener("guts:hero-dive-start", pauseAmbient);
          window.removeEventListener("guts:hero-active", resumeAmbient);
        };
      }, sectionEl);

      return () => ctx.revert();
    });

    // DESKTOP: Butter-Smooth State-Driven Cinematic Tunnel Dive + Hard-Scroll Return Guard
    mm.add(
      "(min-width: 48rem) and (prefers-reduced-motion: no-preference)",
      () => {
        let diveTween: gsap.core.Tween | null = null;
        let decayTween: gsap.core.Tween | null = null;
        let decayTimer = 0;
        let downAccumTimer = 0;
        let downAccum = 0;
        let returnAccum = 0;
        let wasScrolledDown = window.scrollY > 4;
        let arrivedTopAt = 0;
        let touchStartY: number | null = null;
        let touchConsumed = false;

        const RETURN_THRESHOLD = 420;
        const RETURN_DECAY_DELAY = 450;
        const MAX_SINGLE_TICK = 160;
        const ARRIVAL_CUSHION = 160;
        const TOUCH_DIVE_THRESHOLD = 36;
        const TOUCH_RETURN_THRESHOLD = 140;

        const ctx = gsap.context(() => {
          const portalEl = portalRef.current;
          const reticleEl = reticleRef.current;
          const portalFrameEl = portalFrameRef.current;
          const portalContentEl = portalContentRef.current;
          const portalFooterEl = portalFooterRef.current;
          const returnBarEl = returnBarRef.current;
          const returnPillEl = returnPillRef.current;

          const setTunnelState = (next: TunnelStageState) => {
            stageStateRef.current = next;
            sectionEl.dataset.tunnelState = next;
          };

          const startInSection2 = window.scrollY > 4;
          setTunnelState(startInSection2 ? "section2" : "hero");
          if (startInSection2) {
            window.dispatchEvent(new CustomEvent("guts:hero-dive-start"));
          }

          const spotElements = sectionEl.querySelectorAll(
            ".fighter-spot-wrap, .fighter-spot-wrap-front, .fighter-spot-lamp, .fighter-floor-pool"
          );
          const nameplateElements = sectionEl.querySelectorAll(".hud-nameplate");

          gsap.set(
            [
              telemetryRef.current,
              editorialRef.current,
              leftFighterRef.current,
              rightFighterRef.current,
              logoCrestTunnelRef.current,
              flashesWrapRef.current,
            ],
            { force3D: true }
          );

          if (portalEl) {
            portalEl.style.pointerEvents = startInSection2 ? "auto" : "none";
            gsap.set(portalEl, {
              scale: 0.84,
              autoAlpha: 0,
              transformOrigin: "50% 50%",
              force3D: true,
            });
          }

          if (reticleEl) {
            gsap.set(reticleEl, {
              scale: 0.92,
              autoAlpha: 0,
              transformOrigin: "50% 50%",
              force3D: true,
            });
          }

          if (portalFrameEl) {
            gsap.set(portalFrameEl, { opacity: 0.95, force3D: true });
          }

          if (portalContentEl) {
            gsap.set(portalContentEl, { y: 24, autoAlpha: 0, force3D: true });
          }

          if (portalFooterEl) {
            gsap.set(portalFooterEl, { y: 24, autoAlpha: 0, force3D: true });
          }

          if (returnBarEl) {
            gsap.set(returnBarEl, { scaleX: 0, force3D: true });
          }

          if (returnPillEl) {
            gsap.set(returnPillEl, {
              xPercent: -50,
              y: -8,
              autoAlpha: 0,
              force3D: true,
            });
          }

          // Pure GPU-Composited Master Timeline (0.0 -> 1.0, ZERO clip-path repaints!)
          const tunnelTl = gsap.timeline({
            paused: true,
            defaults: { force3D: true },
          });

          // 0.00 -> 0.18: Heavy spotlight blurs, nameplates & flashes clear BEFORE fighter scale peaks
          tunnelTl
            .to(
              spotElements,
              {
                autoAlpha: 0,
                duration: 0.18,
                ease: "power2.out",
              },
              0.0
            )
            .to(
              nameplateElements,
              {
                autoAlpha: 0,
                duration: 0.16,
                ease: "power2.out",
              },
              0.0
            )
            .to(
              flashesWrapRef.current,
              {
                autoAlpha: 0,
                duration: 0.24,
                ease: "power2.out",
              },
              0.0
            )
            // 0.00 -> 0.28: Top telemetry & bottom editorial lockup clear smoothly
            .to(
              telemetryRef.current,
              {
                y: -24,
                autoAlpha: 0,
                duration: 0.28,
                ease: "power2.inOut",
              },
              0.0
            )
            .to(
              editorialRef.current,
              {
                y: 28,
                autoAlpha: 0,
                duration: 0.28,
                ease: "power2.inOut",
              },
              0.0
            )
            // 0.08 -> 0.70: Pure translate3d + scale3d parting fighters + rushing watermark (zero blur re-rasterization!)
            .to(
              leftFighterRef.current,
              {
                xPercent: -48,
                scale: 1.22,
                autoAlpha: 0,
                duration: 0.62,
                ease: "power2.inOut",
              },
              0.08
            )
            .to(
              rightFighterRef.current,
              {
                xPercent: 48,
                scale: 1.22,
                autoAlpha: 0,
                duration: 0.62,
                ease: "power2.inOut",
              },
              0.08
            )
            .to(
              logoCrestTunnelRef.current,
              {
                scale: 1.85,
                autoAlpha: 0,
                duration: 0.62,
                ease: "power2.in",
              },
              0.08
            )
            // 0.24 -> 0.48 -> 0.68: Center reticle scales & fades cleanly
            .to(
              reticleEl,
              {
                scale: 1,
                autoAlpha: 1,
                duration: 0.24,
                ease: "power2.out",
              },
              0.24
            )
            .to(
              reticleEl,
              {
                scale: 1.08,
                autoAlpha: 0,
                duration: 0.2,
                ease: "power2.in",
              },
              0.48
            )
            // 0.38 -> 1.00: Section 2 Cinema Portal rises seamlessly out of center Z-depth
            .to(
              portalEl,
              {
                scale: 1,
                duration: 0.62,
                ease: "power2.out",
              },
              0.38
            )
            .to(
              portalEl,
              {
                autoAlpha: 1,
                duration: 0.44,
                ease: "power2.out",
              },
              0.38
            )
            // Thin Fight Red border halo fades cleanly to zero as portal locks full-bleed
            .to(
              portalFrameEl,
              {
                opacity: 0,
                duration: 0.24,
                ease: "power2.out",
              },
              0.76
            )
            // Opening stage typography settles cleanly inside rising portal
            .to(
              portalContentEl,
              {
                y: 0,
                autoAlpha: 1,
                duration: 0.42,
                ease: "power2.out",
              },
              0.48
            )
            // ManifestoTicker + animated hazard stripe glide cleanly up into bottom edge
            .to(
              portalFooterEl,
              {
                y: 0,
                autoAlpha: 1,
                duration: 0.36,
                ease: "power2.out",
              },
              0.64
            );

          if (startInSection2) {
            tunnelTl.progress(1);
          }

          let riftResetGuardUntil = 0;

          const isIntroLocked = () =>
            document.body.style.overflow === "hidden" ||
            document.documentElement.style.overflow === "hidden" ||
            document.documentElement.dataset.dimensionalRiftActive === "true";

          const resetReturnGuard = (immediate: boolean) => {
            window.clearTimeout(decayTimer);
            decayTween?.kill();
            decayTween = null;
            returnAccum = 0;

            if (returnBarEl) {
              if (immediate) {
                gsap.set(returnBarEl, { scaleX: 0, force3D: true });
              } else {
                gsap.to(returnBarEl, {
                  scaleX: 0,
                  duration: 0.28,
                  ease: "power2.out",
                  overwrite: true,
                  force3D: true,
                });
              }
            }

            if (returnPillEl) {
              if (immediate) {
                gsap.set(returnPillEl, {
                  xPercent: -50,
                  y: -8,
                  autoAlpha: 0,
                  force3D: true,
                });
              } else {
                gsap.to(returnPillEl, {
                  xPercent: -50,
                  y: -8,
                  autoAlpha: 0,
                  duration: 0.24,
                  ease: "power2.out",
                  overwrite: true,
                  force3D: true,
                });
              }
            }
          };

          const updateReturnVisuals = (energy: number) => {
            const clamped = Math.max(0, Math.min(1, energy));
            if (returnBarEl) {
              gsap.to(returnBarEl, {
                scaleX: clamped,
                duration: 0.14,
                ease: "power2.out",
                overwrite: true,
                force3D: true,
              });
            }
            if (returnPillEl) {
              gsap.to(returnPillEl, {
                xPercent: -50,
                y: clamped > 0.01 ? 0 : -8,
                autoAlpha: clamped > 0.01 ? 1 : 0,
                duration: 0.18,
                ease: "power2.out",
                overwrite: true,
                force3D: true,
              });
            }
          };

          const scheduleReturnDecay = () => {
            window.clearTimeout(decayTimer);
            decayTimer = window.setTimeout(() => {
              const proxy = { val: returnAccum };
              decayTween?.kill();
              decayTween = gsap.to(proxy, {
                val: 0,
                duration: 0.36,
                ease: "power2.out",
                onUpdate: () => {
                  returnAccum = proxy.val;
                  if (returnBarEl) {
                    gsap.set(returnBarEl, {
                      scaleX: Math.max(0, returnAccum / RETURN_THRESHOLD),
                      force3D: true,
                    });
                  }
                },
                onComplete: () => {
                  returnAccum = 0;
                  if (returnBarEl) {
                    gsap.set(returnBarEl, { scaleX: 0, force3D: true });
                  }
                  if (returnPillEl) {
                    gsap.to(returnPillEl, {
                      xPercent: -50,
                      y: -8,
                      autoAlpha: 0,
                      duration: 0.22,
                      ease: "power2.out",
                      overwrite: true,
                      force3D: true,
                    });
                  }
                },
              });
            }, RETURN_DECAY_DELAY);
          };

          const diveToSection2 = (opts?: {
            duration?: number;
            onComplete?: () => void;
          }) => {
            if (stageStateRef.current === "section2") {
              opts?.onComplete?.();
              return;
            }
            if (stageStateRef.current === "diving") return;

            setTunnelState("diving");
            playSound("t1-tunnel");
            downAccum = 0;
            window.clearTimeout(downAccumTimer);
            resetReturnGuard(true);

            // Pause WebGL shaders, ambient flip word, and Lenis immediately (0% GPU shader load mid-dive!)
            window.dispatchEvent(new CustomEvent("guts:hero-dive-start"));
            window.dispatchEvent(new CustomEvent("guts:lenis-stop"));

            diveTween?.kill();
            diveTween = gsap.to(tunnelTl, {
              progress: 1,
              duration: opts?.duration ?? 1.25,
              ease: "power2.inOut",
              overwrite: true,
              onComplete: () => {
                setTunnelState("section2");
                if (portalEl) {
                  portalEl.style.pointerEvents = "auto";
                }
                window.scrollTo({
                  top: 0,
                  left: 0,
                  behavior: "instant" as ScrollBehavior,
                });
                window.dispatchEvent(
                  new CustomEvent("guts:lenis-start", {
                    detail: { resetTop: true },
                  })
                );
                opts?.onComplete?.();
              },
            });
          };

          const diveToHero = (opts?: {
            duration?: number;
            onComplete?: () => void;
          }) => {
            if (stageStateRef.current === "hero") {
              opts?.onComplete?.();
              return;
            }
            if (stageStateRef.current === "diving") return;

            setTunnelState("diving");
            playSound("t1-tunnel", { volumeScale: 0.7 });
            resetReturnGuard(false);

            if (portalEl) {
              portalEl.style.pointerEvents = "none";
            }

            window.dispatchEvent(new CustomEvent("guts:hero-dive-start"));
            window.dispatchEvent(new CustomEvent("guts:lenis-stop"));

            diveTween?.kill();
            diveTween = gsap.to(tunnelTl, {
              progress: 0,
              duration: opts?.duration ?? 1.2,
              ease: "power2.inOut",
              overwrite: true,
              onComplete: () => {
                setTunnelState("hero");
                if (portalEl) {
                  portalEl.style.pointerEvents = "none";
                }
                window.scrollTo({
                  top: 0,
                  left: 0,
                  behavior: "instant" as ScrollBehavior,
                });
                window.dispatchEvent(new CustomEvent("guts:hero-active"));
                window.dispatchEvent(
                  new CustomEvent("guts:lenis-start", {
                    detail: { resetTop: true },
                  })
                );
                opts?.onComplete?.();
              },
            });
          };

          const normalizeWheelDeltaY = (e: WheelEvent) => {
            if (e.deltaMode === 1) return e.deltaY * 34;
            if (e.deltaMode === 2) return e.deltaY * 300;
            return e.deltaY;
          };

          const onWheel = (e: WheelEvent) => {
            if (isIntroLocked()) return;

            if (stageStateRef.current === "diving") {
              e.preventDefault();
              e.stopPropagation();
              return;
            }

            const deltaY = normalizeWheelDeltaY(e);

            if (stageStateRef.current === "hero") {
              e.preventDefault();
              e.stopPropagation();

              if (deltaY > 12) {
                diveToSection2();
              } else if (deltaY > 0) {
                downAccum += deltaY;
                window.clearTimeout(downAccumTimer);
                downAccumTimer = window.setTimeout(() => {
                  downAccum = 0;
                }, 240);
                if (downAccum >= 18) {
                  diveToSection2();
                }
              }
              return;
            }

            // stageState === "section2"
            if (deltaY > 0) {
              if (returnAccum > 0) {
                resetReturnGuard(false);
              }
              return;
            }

            // Hard-Scroll Return Guard at top of Section 2 (window.scrollY <= 4)
            if (deltaY < 0 && window.scrollY <= 4) {
              e.preventDefault();
              e.stopPropagation();

              // Brief settling cushion immediately after gliding up from below #next-section
              if (performance.now() - arrivedTopAt < ARRIVAL_CUSHION) {
                return;
              }

              decayTween?.kill();
              decayTween = null;

              returnAccum += Math.min(Math.abs(deltaY), MAX_SINGLE_TICK);
              const energy = Math.min(returnAccum / RETURN_THRESHOLD, 1);
              updateReturnVisuals(energy);

              if (energy >= 1) {
                diveToHero();
              } else {
                scheduleReturnDecay();
              }
            }
          };

          const onTouchStart = (e: TouchEvent) => {
            if (isIntroLocked() || e.touches.length !== 1) return;
            touchStartY = e.touches[0].clientY;
            touchConsumed = false;
          };

          const onTouchMove = (e: TouchEvent) => {
            if (
              isIntroLocked() ||
              touchStartY === null ||
              e.touches.length !== 1
            ) {
              return;
            }

            if (stageStateRef.current === "diving") {
              e.preventDefault();
              return;
            }

            const currentY = e.touches[0].clientY;
            const deltaY = touchStartY - currentY; // > 0 = swipe up (scroll down)

            if (stageStateRef.current === "hero") {
              if (deltaY > 0) {
                e.preventDefault();
                if (!touchConsumed && deltaY > TOUCH_DIVE_THRESHOLD) {
                  touchConsumed = true;
                  diveToSection2();
                }
              }
              return;
            }

            // Touch return guard at top of Section 2 on hybrid touchscreens
            if (
              stageStateRef.current === "section2" &&
              window.scrollY <= 4 &&
              deltaY < 0
            ) {
              e.preventDefault();
              const dragDown = Math.abs(deltaY);
              const energy = Math.min(dragDown / TOUCH_RETURN_THRESHOLD, 1);
              returnAccum = energy * RETURN_THRESHOLD;
              updateReturnVisuals(energy);
              if (!touchConsumed && energy >= 1) {
                touchConsumed = true;
                diveToHero();
              }
            }
          };

          const onTouchEnd = () => {
            touchStartY = null;
            if (!touchConsumed && returnAccum > 0) {
              resetReturnGuard(false);
            }
            touchConsumed = false;
          };

          const onWindowScroll = () => {
            const y = window.scrollY;
            if (y > 4) {
              wasScrolledDown = true;
              if (returnAccum > 0) {
                resetReturnGuard(false);
              }
              // Safety net if user drags browser scrollbar thumb directly while in Hero
              if (
                stageStateRef.current === "hero" &&
                !isIntroLocked() &&
                performance.now() >= riftResetGuardUntil
              ) {
                diveToSection2({ duration: 0.85 });
              }
            } else if (wasScrolledDown) {
              wasScrolledDown = false;
              arrivedTopAt = performance.now();
            }
          };

          const onKeyDown = (e: KeyboardEvent) => {
            if (isIntroLocked() || stageStateRef.current === "diving") return;
            const target = e.target as HTMLElement | null;
            const isEditable =
              target &&
              (target.tagName === "INPUT" ||
                target.tagName === "TEXTAREA" ||
                target.tagName === "SELECT" ||
                target.isContentEditable);
            if (isEditable) return;

            if (stageStateRef.current === "hero") {
              if (
                e.key === "ArrowDown" ||
                e.key === "PageDown" ||
                (e.key === " " &&
                  !e.shiftKey &&
                  target?.tagName !== "BUTTON" &&
                  target?.tagName !== "A")
              ) {
                e.preventDefault();
                diveToSection2();
              }
            } else if (stageStateRef.current === "section2" && e.key === "Home") {
              e.preventDefault();
              if (window.scrollY > 4) {
                window.dispatchEvent(
                  new CustomEvent("guts:lenis-scroll-to", {
                    detail: {
                      target: 0,
                      duration: 0.7,
                      lock: true,
                      onComplete: () => diveToHero(),
                    },
                  })
                );
              } else {
                diveToHero();
              }
            }
          };

          const scrollToTrial = () => {
            const trialEl = document.getElementById("trial");
            if (!trialEl) return;
            window.dispatchEvent(
              new CustomEvent("guts:lenis-scroll-to", {
                detail: {
                  target: trialEl,
                  offset: -getTopbarOffset(),
                  duration: 0.95,
                },
              })
            );
          };

          const onAnchorClick = (e: MouseEvent) => {
            if (isIntroLocked()) return;
            const target = e.target as HTMLElement | null;
            const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
            if (!anchor) return;

            const rawHref = anchor.getAttribute("href") ?? "";
            const isHeroLink = rawHref === "#hero" || rawHref === "/#hero";
            const isTrialLink = rawHref === "#trial" || rawHref === "/#trial";

            if (isHeroLink) {
              e.preventDefault();
              if (stageStateRef.current === "section2") {
                if (window.scrollY > 4) {
                  window.dispatchEvent(
                    new CustomEvent("guts:lenis-scroll-to", {
                      detail: {
                        target: 0,
                        duration: 0.7,
                        lock: true,
                        onComplete: () => diveToHero(),
                      },
                    })
                  );
                } else {
                  diveToHero();
                }
              }
              return;
            }

            if (isTrialLink) {
              e.preventDefault();
              if (stageStateRef.current === "hero") {
                diveToSection2({
                  duration: 0.85,
                  onComplete: scrollToTrial,
                });
              } else if (stageStateRef.current === "section2") {
                scrollToTrial();
              }
            }
          };

          const onDimensionalLoopReset = () => {
            riftResetGuardUntil = performance.now() + 1400;
            window.clearTimeout(decayTimer);
            window.clearTimeout(downAccumTimer);
            diveTween?.kill();
            decayTween?.kill();
            downAccum = 0;
            resetReturnGuard(true);

            tunnelTl.progress(0);
            if (portalEl) {
              portalEl.style.pointerEvents = "none";
            }
            if (logoCrestParallaxRef.current) {
              gsap.set(logoCrestParallaxRef.current, { x: 0, y: 0, force3D: true });
            }
            // Keep Hero WebGL & 42 ArenaFlashes paused at 0% GPU load until horizon shutters finish opening
            setTunnelState("diving");
            window.dispatchEvent(new CustomEvent("guts:hero-dive-start"));
            wasScrolledDown = false;
            arrivedTopAt = performance.now();
          };

          const onDimensionalEmergenceComplete = () => {
            setTunnelState("hero");
            wasScrolledDown = false;
            arrivedTopAt = performance.now();
            window.dispatchEvent(new CustomEvent("guts:hero-active"));
          };

          window.addEventListener("wheel", onWheel, {
            passive: false,
            capture: true,
          });
          window.addEventListener("touchstart", onTouchStart, {
            passive: true,
          });
          window.addEventListener("touchmove", onTouchMove, {
            passive: false,
          });
          window.addEventListener("touchend", onTouchEnd, { passive: true });
          window.addEventListener("scroll", onWindowScroll, { passive: true });
          window.addEventListener("keydown", onKeyDown);
          window.addEventListener(
            "guts:dimensional-loop-reset",
            onDimensionalLoopReset
          );
          window.addEventListener(
            "guts:dimensional-emergence-complete",
            onDimensionalEmergenceComplete
          );
          document.addEventListener("click", onAnchorClick, true);

          return () => {
            window.removeEventListener("wheel", onWheel, true);
            window.removeEventListener("touchstart", onTouchStart);
            window.removeEventListener("touchmove", onTouchMove);
            window.removeEventListener("touchend", onTouchEnd);
            window.removeEventListener("scroll", onWindowScroll);
            window.removeEventListener("keydown", onKeyDown);
            window.removeEventListener(
              "guts:dimensional-loop-reset",
              onDimensionalLoopReset
            );
            window.removeEventListener(
              "guts:dimensional-emergence-complete",
              onDimensionalEmergenceComplete
            );
            document.removeEventListener("click", onAnchorClick, true);
          };
        }, sectionEl);

        return () => {
          window.clearTimeout(decayTimer);
          window.clearTimeout(downAccumTimer);
          diveTween?.kill();
          decayTween?.kill();
          stageStateRef.current = "hero";
          sectionEl.dataset.tunnelState = "hero";
          if (portalRef.current) {
            portalRef.current.style.pointerEvents = "";
          }
          window.dispatchEvent(new CustomEvent("guts:hero-active"));
          window.dispatchEvent(new CustomEvent("guts:lenis-start"));
          ctx.revert();
        };
      }
    );

    // MOBILE: Natural vertical scroll (zero scroll hijacking) — smooth parting parallax + Section 2 reveal
    mm.add(
      "(max-width: 47.9375rem) and (prefers-reduced-motion: no-preference)",
      () => {
        const ctx = gsap.context(() => {
          const heroEl = heroLayerRef.current;
          const portalEl = portalRef.current;

          if (heroEl) {
            const mobileHeroTl = gsap.timeline({
              defaults: { force3D: true },
              scrollTrigger: {
                trigger: heroEl,
                start: "top top",
                end: "bottom top",
                scrub: 0.9,
              },
            });

            mobileHeroTl
              .to(
                leftFighterRef.current,
                { xPercent: -14, scale: 1.08, ease: "none" },
                0
              )
              .to(
                rightFighterRef.current,
                { xPercent: 14, scale: 1.08, ease: "none" },
                0
              )
              .to(
                logoCrestTunnelRef.current,
                { scale: 1.08, yPercent: -10, autoAlpha: 0.35, ease: "none" },
                0
              );
          }

          if (portalEl) {
            gsap.fromTo(
              portalEl,
              { scale: 0.94, y: 24, autoAlpha: 0, force3D: true },
              {
                scale: 1,
                y: 0,
                autoAlpha: 1,
                duration: 0.72,
                ease: "power3.out",
                force3D: true,
                scrollTrigger: {
                  trigger: portalEl,
                  start: "top 86%",
                  once: true,
                },
              }
            );
          }
        }, sectionEl);

        return () => ctx.revert();
      }
    );

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="hero"
      aria-label="Guts Fight Club Hero"
      data-tunnel-state="hero"
      className="tunnel-stage-viewport"
    >
      {/* ===================================================================
          LAYER 1: APPROVED SECTION 1 HERO ARENA STAGE
         =================================================================== */}
      <div
        ref={heroLayerRef}
        className="hero-arena-bg tunnel-hero-layer relative flex w-full flex-col justify-between pb-[var(--space-5)] pt-[var(--space-4)] md:pb-[var(--space-6)]"
      >
        {/* 42 Distant Championship Arena Crowd Camera Flashlights */}
        <div
          ref={flashesWrapRef}
          className="tunnel-gpu-layer pointer-events-none absolute inset-0"
          aria-hidden="true"
        >
          <ArenaFlashes />
        </div>

        {/* Top Broadcast Telemetry Strip */}
        <div
          ref={telemetryRef}
          className="tunnel-gpu-layer relative z-[var(--z-hud)] mx-auto flex w-full max-w-[var(--container-wide)] flex-wrap items-center justify-between gap-[var(--space-3)] px-[var(--gutter-mobile)] md:px-[var(--gutter)]"
        >
          <div className="flex flex-wrap items-center gap-[var(--space-3)]">
            <span className="inline-flex items-center gap-[var(--space-2)] bg-[var(--color-red)] px-[var(--space-3)] py-[var(--space-1)] font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] uppercase tracking-[var(--tracking-eyebrow)] text-[var(--color-white)]">
              <span
                className="inline-block h-[var(--space-1)] w-[var(--space-1)] bg-[var(--color-white)]"
                aria-hidden="true"
              />
              ROUND ONE · ON US
            </span>

            <div className="hud-tabular flex items-center gap-[var(--space-2)] font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-semibold)] uppercase tracking-[var(--tracking-eyebrow)] text-[var(--color-text-dark-muted)]">
              <span className="text-[var(--color-canvas)]">
                CHAMPA GALI, NEW DELHI
              </span>
              <span className="hidden text-[var(--color-red)] sm:inline">
                //
              </span>
              <span className="hidden sm:inline">28.5186° N · 77.1972° E</span>
            </div>
          </div>

          <div className="hud-tabular flex items-center gap-[var(--space-3)] font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] uppercase tracking-[var(--tracking-hud)]">
            <span className="inline-flex items-center gap-[var(--space-1)] border border-[var(--border-strong)] bg-[var(--color-hud-glass)] px-[var(--space-3)] py-[var(--space-1)] text-[var(--color-amber)]">
              <span>★★★★★</span>
              <span className="text-[var(--color-white)]">5.0</span>
            </span>
            <span className="hidden text-[var(--color-text-dark-secondary)] sm:inline">
              HOVER OR CLICK FIGHTERS TO REVEAL COACHES
            </span>
          </div>
        </div>

        {/* Center Stage: Centered Gamified Tagline Backdrop + Dual Spotlighted Fluid Fighters */}
        <div className="relative mx-auto my-[var(--space-2)] flex w-full max-w-[var(--container-wide)] flex-1 flex-col items-center justify-center px-[var(--gutter-mobile)] md:px-[var(--gutter)]">
          {/* Dead-Centered Gamified Background Tagline (NO GUTS / NO GLORY) */}
          <div
            ref={logoCrestTunnelRef}
            aria-hidden="true"
            className="tunnel-gpu-layer pointer-events-none absolute inset-0 z-[var(--z-watermark)] flex items-center justify-center select-none"
          >
            <div
              ref={logoCrestParallaxRef}
              className="flex flex-col items-center justify-center text-center"
            >
              <span className="hero-tagline-top block whitespace-nowrap uppercase">
                NO GUTS
              </span>
              <span className="hero-tagline-bottom block whitespace-nowrap uppercase">
                NO GLORY
              </span>
            </div>
          </div>

          {/* Equal-Sized Fighter Pair with Soft Volumetric Overhead Spotlights */}
          <div className="relative z-[var(--z-stage)] grid w-full max-w-[var(--container)] grid-cols-2 items-end gap-[var(--space-3)] sm:gap-[var(--space-6)] md:gap-[var(--space-8)]">
            <div className="relative w-full">
              {/* Overhead spotlight blurs kept OUTSIDE scaled fighter wrapper so Chromium never re-rasterizes blurs mid-dive */}
              <div className="fighter-spot-lamp" aria-hidden="true" />
              <div className="fighter-spot-wrap" aria-hidden="true">
                <div className="fighter-spot-beam fighter-spot-left" />
              </div>
              <div className="fighter-spot-wrap-front" aria-hidden="true">
                <div className="fighter-spot-beam-front fighter-spot-left" />
              </div>
              <div
                ref={leftFighterRef}
                className="tunnel-gpu-layer relative z-[var(--z-stage)] w-full"
              >
                <FluidFighterCanvas
                  baseImage="/images/hero/ggg.png"
                  revealImage="/images/hero/harsh.png"
                  altBase="Gennady Golovkin boxing stance"
                  altReveal="Coach Harsh — Guts Fight Club Boxing Co-Founder"
                  discipline="BOXING"
                  legendName="GGG"
                  coachName="COACH HARSH"
                  coachRole="CO-FOUNDER · BOXING"
                  side="left"
                />
              </div>
            </div>

            <div className="relative w-full">
              <div className="fighter-spot-lamp" aria-hidden="true" />
              <div className="fighter-spot-wrap" aria-hidden="true">
                <div className="fighter-spot-beam fighter-spot-right" />
              </div>
              <div className="fighter-spot-wrap-front" aria-hidden="true">
                <div className="fighter-spot-beam-front fighter-spot-right" />
              </div>
              <div
                ref={rightFighterRef}
                className="tunnel-gpu-layer relative z-[var(--z-stage)] w-full"
              >
                <FluidFighterCanvas
                  baseImage="/images/hero/oliveira.png"
                  revealImage="/images/hero/chanderbhan.png"
                  altBase="Charles Oliveira MMA stance"
                  altReveal="Coach Chanderbhan — Guts Fight Club MMA Co-Founder"
                  discipline="MMA"
                  legendName="OLIVEIRA"
                  coachName="COACH CHANDERBHAN"
                  coachRole="CO-FOUNDER · MMA"
                  side="right"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Above-the-Fold Brand Voice Lockup + Smooth 3-Word Flipping Headline */}
        <div
          ref={editorialRef}
          className="tunnel-gpu-layer relative z-[var(--z-hud)] mx-auto flex w-full max-w-[var(--container-wide)] flex-col items-start justify-between gap-[var(--space-4)] px-[var(--gutter-mobile)] pt-[var(--space-3)] md:flex-row md:items-end md:px-[var(--gutter)]"
        >
          <div className="max-w-[var(--measure)]">
            <p className="eyebrow mb-[var(--space-2)]">
              MMA · BOXING · CHAMPA GALI, NEW DELHI
            </p>
            <h1 className="font-[family-name:var(--font-display)] text-[length:var(--text-hero-h1)] leading-[var(--leading-display)] tracking-[var(--tracking-display)] text-[var(--color-white)] uppercase">
              STOP{" "}
              <span className="hero-strike">
                WORKING OUT
                <span
                  ref={strikeBarRef}
                  className="hero-strike-bar"
                  aria-hidden="true"
                />
              </span>
              .{" "}
              <span className="inline-flex flex-wrap items-baseline gap-x-[var(--space-2)]">
                <span>START</span>
                <span
                  className="flip-word-viewport text-[var(--color-red)]"
                  aria-live="off"
                >
                  {CYCLING_WORDS.map((word, idx) => (
                    <span
                      key={word}
                      ref={(el) => {
                        flipWordRefs.current[idx] = el;
                      }}
                      className="flip-word-item"
                    >
                      {word}
                    </span>
                  ))}
                </span>
              </span>
            </h1>
            <p className="mt-[var(--space-3)] text-[length:var(--text-body)] leading-[var(--leading-body)] text-[var(--color-canvas)]">
              Gyms build bodies.{" "}
              <strong className="font-[var(--weight-bold)] text-[var(--color-white)]">
                We build fighters.
              </strong>{" "}
              Real MMA &amp; Boxing with coaches who actually fight — gloves
              provided, first class on us.
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-start gap-[var(--space-3)] md:items-end">
            <div className="flex flex-wrap items-center gap-[var(--space-3)]">
              <a
                href="#trial"
                className="cta-primary px-[var(--space-6)] py-[var(--space-3)] text-[length:var(--text-body)]"
              >
                <span>CLAIM ROUND ONE — FREE</span>
                <ArrowDownRight
                  className="h-[var(--space-4)] w-[var(--space-4)]"
                  aria-hidden="true"
                />
              </a>

              <a
                href="tel:+919958579939"
                className="hero-btn-secondary hud-tabular px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--text-sm)]"
              >
                <Phone
                  className="h-[var(--space-4)] w-[var(--space-4)] text-[var(--color-red)]"
                  aria-hidden="true"
                />
                <span>+91 99585 79939</span>
              </a>
            </div>

            <p className="font-[family-name:var(--font-cond)] text-[length:var(--text-xs)] font-[var(--weight-bold)] uppercase tracking-[var(--tracking-hud)] text-[var(--color-text-dark-secondary)]">
              BEGINNERS WELCOME · GLOVES PROVIDED · ZERO EGO POLICY
            </p>
          </div>
        </div>
      </div>

      {/* ===================================================================
          LAYER 2: CENTER TUNNEL RETICLE (DESKTOP FLY-THROUGH FLASH)
         =================================================================== */}
      <div
        ref={reticleRef}
        aria-hidden="true"
        className="tunnel-reticle-layer"
      >
        <div className="flex items-center gap-[var(--space-4)]">
          <span className="tunnel-reticle-tick" />
          <div className="tunnel-reticle-plate hud-tabular">
            <span className="tunnel-reticle-corner tunnel-reticle-corner-tl" />
            <span className="tunnel-reticle-corner tunnel-reticle-corner-tr" />
            <span className="tunnel-reticle-corner tunnel-reticle-corner-bl" />
            <span className="tunnel-reticle-corner tunnel-reticle-corner-br" />
            <span className="live-dot inline-block h-[var(--space-2)] w-[var(--space-2)] shrink-0" />
            <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] uppercase tracking-[var(--tracking-eyebrow)] text-[var(--color-canvas)]">
              ROUND 02{" "}
              <span className="text-[var(--color-red)]">//</span> ENTERING TALE
              OF THE TAPE
            </span>
          </div>
          <span className="tunnel-reticle-tick" />
        </div>
      </div>

      {/* ===================================================================
          LAYER 3: SECTION 2 CINEMA PORTAL (PURE GPU Z-DEPTH SCALE ON DESKTOP,
          CLEAN SCROLL-REVEAL FLOW ON MOBILE & REDUCED MOTION)
         =================================================================== */}
      <div
        ref={portalRef}
        id="round-two-portal"
        aria-labelledby="round-two-heading"
        className="tunnel-portal-layer flex flex-col justify-between"
      >
        {/* Hard-Scroll Return Guard HUD (Razor-Thin Fight Red Bar + Minimalist Pill) */}
        <div aria-hidden="true" className="tunnel-return-guard">
          <div className="tunnel-return-bar-track">
            <div ref={returnBarRef} className="tunnel-return-bar-fill" />
          </div>
          <div ref={returnPillRef} className="tunnel-return-pill hud-tabular">
            <span className="live-dot inline-block h-[var(--space-1)] w-[var(--space-1)] shrink-0" />
            <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] uppercase tracking-[var(--tracking-eyebrow)] text-[var(--color-canvas)]">
              HOLD / HARD SCROLL UP TO RETURN TO ARENA ↑
            </span>
          </div>
        </div>

        {/* Razor-Sharp Hairline Fight Red Cinema Portal Border (Fades as Portal Hits Full-Bleed) */}
        <div
          ref={portalFrameRef}
          aria-hidden="true"
          className="tunnel-portal-frame"
        />

        {/* Top Minimal Broadcast Strip Inside Portal */}
        <div className="relative z-[var(--z-stage)] mx-auto flex w-full max-w-[var(--container-wide)] items-center justify-between px-[var(--gutter-mobile)] pt-[var(--space-6)] md:px-[var(--gutter)]">
          <span className="hud-tabular inline-flex items-center gap-[var(--space-2)] font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] uppercase tracking-[var(--tracking-eyebrow)] text-[var(--color-text-dark-muted)]">
            <span
              className="inline-block h-[var(--space-1)] w-[var(--space-1)] bg-[var(--color-red)]"
              aria-hidden="true"
            />
            <span>ROUND 02</span>
            <span className="text-[var(--color-red)]">//</span>
            <span className="text-[var(--color-canvas)]">TALE OF THE TAPE</span>
          </span>

          <span className="hud-tabular hidden font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-semibold)] uppercase tracking-[var(--tracking-eyebrow)] text-[var(--color-text-dark-muted)] sm:inline">
            GUTS FIGHT CLUB · CHAMPA GALI
          </span>
        </div>

        {/* Center Opening Stage of Section 2 */}
        <div
          ref={portalContentRef}
          className="tunnel-gpu-layer relative z-[var(--z-stage)] mx-auto flex w-full max-w-[var(--container)] flex-1 flex-col justify-center px-[var(--gutter-mobile)] py-[var(--section-pad-y-mob)] md:px-[var(--gutter)] md:py-[var(--space-8)]"
        >
          <p className="eyebrow mb-[var(--space-4)]">
            ROUND 02 · THE HONEST COMPARISON
          </p>

          <h2
            id="round-two-heading"
            className="font-[family-name:var(--font-display)] text-[length:var(--text-display-lg)] leading-[var(--leading-display)] tracking-[var(--tracking-display)] text-[var(--color-white)] uppercase"
          >
            GYM MEMBERSHIP VS.{" "}
            <span className="text-[var(--color-red)]">FIGHT CLUB.</span>
          </h2>

          <p className="mt-[var(--space-5)] max-w-[var(--measure)] text-[length:var(--text-lead)] leading-[var(--leading-body)] text-[var(--color-text-dark-body)]">
            You don&apos;t lack discipline. Your workout lacks a point. Scroll
            down for the side-by-side reality check.
          </p>

          <div className="mt-[var(--space-6)] flex items-center gap-[var(--space-3)] font-[family-name:var(--font-cond)] text-[length:var(--text-xs)] font-[var(--weight-bold)] uppercase tracking-[var(--tracking-eyebrow)] text-[var(--color-text-dark-secondary)]">
            <ArrowDown
              className="h-[var(--space-4)] w-[var(--space-4)] text-[var(--color-red)]"
              aria-hidden="true"
            />
            <span>SCROLL FOR THE TALE OF THE TAPE</span>
          </div>
        </div>

        {/* Bottom Cohesive Transition Strip: ManifestoTicker + Animated Hazard Stripe */}
        <div
          ref={portalFooterRef}
          className="tunnel-gpu-layer relative z-[var(--z-stage)] w-full"
        >
          <ManifestoTicker />
          <div
            className="hazard-stripe hazard-stripe-animated"
            aria-hidden="true"
          />
        </div>
      </div>
    </section>
  );
}
