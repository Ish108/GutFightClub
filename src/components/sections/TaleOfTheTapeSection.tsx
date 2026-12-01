"use client";

import { useCallback, useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowDownRight, Phone } from "lucide-react";
import {
  TALE_OF_THE_TAPE_ROUNDS,
  TAPE_METER_INITIAL,
  TAPE_STAGE_COPY,
} from "@/data/taleOfTheTape";
import {
  RealityWipeStage,
  type RealityWipeStageHandle,
} from "@/components/tape/RealityWipeStage";
import { HeavyBag3D, type HeavyBag3DHandle } from "@/components/tape/HeavyBag3D";

gsap.registerPlugin(ScrollTrigger);

export function TaleOfTheTapeSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const actARef = useRef<HTMLDivElement | null>(null);
  const wipeStageRef = useRef<RealityWipeStageHandle | null>(null);
  const heavyBagRef = useRef<HeavyBag3DHandle | null>(null);

  // Ref-driven Scoreboard HP Meter DOM nodes (0% React re-renders during scroll/interaction)
  const gymMeterFillRef = useRef<HTMLDivElement | null>(null);
  const gymMeterPctRef = useRef<HTMLSpanElement | null>(null);
  const gymMeterStatusRef = useRef<HTMLSpanElement | null>(null);
  const gutsMeterFillRef = useRef<HTMLDivElement | null>(null);
  const gutsMeterPctRef = useRef<HTMLSpanElement | null>(null);
  const gutsMeterStatusRef = useRef<HTMLSpanElement | null>(null);
  const roundReadoutRef = useRef<HTMLSpanElement | null>(null);
  const rowRefs = useRef<(HTMLLIElement | null)[]>([]);
  const stampRef = useRef<HTMLDivElement | null>(null);
  const verdictPlateRef = useRef<HTMLDivElement | null>(null);
  const ctaBarRef = useRef<HTMLDivElement | null>(null);
  const jabTimersRef = useRef<Map<HTMLLIElement, gsap.core.Tween>>(new Map());
  const syncMetersForRoundRef = useRef<((roundIndex: number) => void) | null>(
    null
  );

  const triggerRowJab = useCallback((rowEl: HTMLLIElement | null) => {
    if (!rowEl) return;
    const prevTimer = jabTimersRef.current.get(rowEl);
    if (prevTimer) {
      prevTimer.kill();
    }
    rowEl.removeAttribute("data-jab");
    void rowEl.offsetWidth;
    rowEl.setAttribute("data-jab", "true");
    const clearCall = gsap.delayedCall(0.24, () => {
      rowEl.removeAttribute("data-jab");
      jabTimersRef.current.delete(rowEl);
    });
    jabTimersRef.current.set(rowEl, clearCall);
  }, []);

  const handleRowInteract = useCallback(
    (roundIndex: number) => {
      const round = TALE_OF_THE_TAPE_ROUNDS[roundIndex];
      if (!round) return;

      heavyBagRef.current?.triggerStrike(1.0);
      syncMetersForRoundRef.current?.(roundIndex);

      const rowEl = rowRefs.current[roundIndex];
      if (rowEl) {
        rowEl.setAttribute("data-locked", "true");
        triggerRowJab(rowEl);
      }
    },
    [triggerRowJab]
  );

  const handleRowPointerEnter = useCallback(
    (e: React.PointerEvent<HTMLLIElement>) => {
      if (e.pointerType !== "mouse") return;
      heavyBagRef.current?.triggerStrike(1.0);
    },
    []
  );

  useEffect(() => {
    const sectionEl = sectionRef.current;
    if (!sectionEl) return;

    const totalRoundsLabel = String(TALE_OF_THE_TAPE_ROUNDS.length).padStart(
      2,
      "0"
    );
    const mm = gsap.matchMedia();

    // -----------------------------------------------------------------
    // REDUCED MOTION: Static final 08% vs 100% meters & immediate legibility
    // -----------------------------------------------------------------
    mm.add("(prefers-reduced-motion: reduce)", () => {
      const finalRound =
        TALE_OF_THE_TAPE_ROUNDS[TALE_OF_THE_TAPE_ROUNDS.length - 1];
      if (gymMeterPctRef.current) {
        gymMeterPctRef.current.textContent = `${String(finalRound.gymMeterPct).padStart(2, "0")}%`;
      }
      if (gymMeterStatusRef.current) {
        gymMeterStatusRef.current.textContent = finalRound.gymStatus;
      }
      if (gutsMeterPctRef.current) {
        gutsMeterPctRef.current.textContent = `${finalRound.gutsMeterPct}%`;
      }
      if (gutsMeterStatusRef.current) {
        gutsMeterStatusRef.current.textContent = finalRound.gutsStatus;
      }
      if (roundReadoutRef.current) {
        roundReadoutRef.current.textContent = `${finalRound.index}/${totalRoundsLabel}`;
      }
      for (const rowEl of rowRefs.current) {
        if (rowEl) {
          rowEl.setAttribute("data-locked", "true");
        }
      }
    });

    // -----------------------------------------------------------------
    // FULL SCROLL CHOREOGRAPHY (ACT A -> ACT B -> ACT C)
    // -----------------------------------------------------------------
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      let isDisposed = false;
      const ctx = gsap.context(() => {
        const gymFill = gymMeterFillRef.current;
        const gutsFill = gutsMeterFillRef.current;
        const meterProxy = {
          gym: TAPE_METER_INITIAL.gymPct as number,
          guts: TAPE_METER_INITIAL.gutsPct as number,
        };

        // Hand scaleX smoothing exclusively to GSAP so bars & tabular counters lock together
        if (gymFill && gutsFill) {
          gsap.set([gymFill, gutsFill], { transition: "none" });
        }

        if (roundReadoutRef.current) {
          roundReadoutRef.current.textContent = TAPE_METER_INITIAL.roundReadout;
        }

        const animateMeters = (
          targetGymPct: number,
          targetGutsPct: number,
          gymStatus: string,
          gutsStatus: string,
          roundText: string
        ) => {
          if (gymMeterStatusRef.current) {
            gymMeterStatusRef.current.textContent = gymStatus;
          }
          if (gutsMeterStatusRef.current) {
            gutsMeterStatusRef.current.textContent = gutsStatus;
          }
          if (roundReadoutRef.current) {
            roundReadoutRef.current.textContent = roundText;
          }

          if (gymFill) {
            gsap.to(gymFill, {
              scaleX: targetGymPct / 100,
              duration: 0.42,
              ease: "power3.out",
              overwrite: "auto",
            });
          }
          if (gutsFill) {
            gsap.to(gutsFill, {
              scaleX: targetGutsPct / 100,
              duration: 0.42,
              ease: "power3.out",
              overwrite: "auto",
            });
          }

          gsap.to(meterProxy, {
            gym: targetGymPct,
            guts: targetGutsPct,
            duration: 0.42,
            ease: "power3.out",
            overwrite: "auto",
            onUpdate: () => {
              if (gymMeterPctRef.current) {
                gymMeterPctRef.current.textContent = `${String(Math.round(meterProxy.gym)).padStart(2, "0")}%`;
              }
              if (gutsMeterPctRef.current) {
                gutsMeterPctRef.current.textContent = `${Math.round(meterProxy.guts)}%`;
              }
            },
          });
        };

        syncMetersForRoundRef.current = (roundIndex: number) => {
          const r = TALE_OF_THE_TAPE_ROUNDS[roundIndex];
          if (!r) return;
          animateMeters(
            r.gymMeterPct,
            r.gutsMeterPct,
            r.gymStatus,
            r.gutsStatus,
            `${r.index}/${totalRoundsLabel}`
          );
        };

        // ACT A: RealityWipeStage smooth entry + one-time interactive hint glide
        const actAEl = actARef.current;
        if (actAEl) {
          gsap.fromTo(
            actAEl,
            { y: 20, autoAlpha: 0, force3D: true },
            {
              y: 0,
              autoAlpha: 1,
              duration: 0.68,
              ease: "power3.out",
              force3D: true,
              scrollTrigger: {
                trigger: actAEl,
                start: "top 94%",
                once: true,
                fastScrollEnd: true,
                onEnter: () => {
                  wipeStageRef.current?.playHintGlide();
                },
              },
            }
          );
        }

        // ACT B: 6 Comparison Rounds + Sticky Dual HP Meter Sync
        TALE_OF_THE_TAPE_ROUNDS.forEach((round, idx) => {
          const rowEl = rowRefs.current[idx];
          if (!rowEl) return;

          // Smooth row reveal (fastScrollEnd ensures direct #trial jumps never leave rows hidden)
          gsap.fromTo(
            rowEl,
            { y: 22, autoAlpha: 0, force3D: true },
            {
              y: 0,
              autoAlpha: 1,
              duration: 0.54,
              ease: "power3.out",
              force3D: true,
              scrollTrigger: {
                trigger: rowEl,
                start: "top 94%",
                once: true,
                fastScrollEnd: true,
              },
            }
          );

          const syncRoundMeters = () => {
            rowEl.setAttribute("data-locked", "true");
            animateMeters(
              round.gymMeterPct,
              round.gutsMeterPct,
              round.gymStatus,
              round.gutsStatus,
              `${round.index}/${totalRoundsLabel}`
            );
          };

          const activateRoundDownward = () => {
            syncRoundMeters();
            triggerRowJab(rowEl);
            heavyBagRef.current?.triggerStrike(0.7);
          };

          ScrollTrigger.create({
            trigger: rowEl,
            start: "top 68%",
            end: "bottom 68%",
            onEnter: activateRoundDownward,
            onEnterBack: syncRoundMeters,
            onLeaveBack: () => {
              rowEl.setAttribute("data-locked", "false");
              if (idx === 0) {
                animateMeters(
                  TAPE_METER_INITIAL.gymPct,
                  TAPE_METER_INITIAL.gutsPct,
                  TAPE_METER_INITIAL.gymStatus,
                  TAPE_METER_INITIAL.gutsStatus,
                  TAPE_METER_INITIAL.roundReadout
                );
              } else {
                const prevRound = TALE_OF_THE_TAPE_ROUNDS[idx - 1];
                if (prevRound) {
                  animateMeters(
                    prevRound.gymMeterPct,
                    prevRound.gutsMeterPct,
                    prevRound.gymStatus,
                    prevRound.gutsStatus,
                    `${prevRound.index}/${totalRoundsLabel}`
                  );
                }
              }
            },
          });
        });

        // ACT C: DECISION: UNANIMOUS Stamp Slam + ROUND ONE. ON US. CTA Bar
        // Triggered on untransformed verdictPlateEl so stamp scale never skews ScrollTrigger bounds
        const stampEl = stampRef.current;
        const verdictPlateEl = verdictPlateRef.current;
        const ctaBarEl = ctaBarRef.current;

        if (stampEl && verdictPlateEl) {
          const verdictTl = gsap.timeline({
            scrollTrigger: {
              trigger: verdictPlateEl,
              start: "top 90%",
              once: true,
              fastScrollEnd: true,
            },
          });

          verdictTl
            .fromTo(
              stampEl,
              {
                scale: 1.38,
                autoAlpha: 0,
                rotation: -3,
                force3D: true,
              },
              {
                scale: 1,
                autoAlpha: 1,
                rotation: -3,
                duration: 0.4,
                ease: "power4.out",
                force3D: true,
                onStart: () => {
                  heavyBagRef.current?.triggerStrike(1.15);
                },
              },
              0
            )
            .fromTo(
              verdictPlateEl,
              { y: 2, force3D: true },
              {
                y: 0,
                duration: 0.16,
                ease: "power2.out",
                force3D: true,
              },
              0.3
            );

          if (ctaBarEl) {
            verdictTl.fromTo(
              ctaBarEl,
              {
                y: 16,
                autoAlpha: 0,
                force3D: true,
              },
              {
                y: 0,
                autoAlpha: 1,
                duration: 0.5,
                ease: "power3.out",
                force3D: true,
              },
              0.18
            );
          }
        }
      }, sectionEl);

      // Re-measure ScrollTrigger bounds after Tunnel Dive handoff & Google Font swap
      const handleLenisStartRefresh = () => {
        if (!isDisposed) {
          ScrollTrigger.refresh();
        }
      };
      window.addEventListener("guts:lenis-start", handleLenisStartRefresh);
      if (typeof document !== "undefined" && document.fonts?.ready) {
        document.fonts.ready.then(() => {
          if (!isDisposed) {
            ScrollTrigger.refresh();
          }
        });
      }

      return () => {
        isDisposed = true;
        syncMetersForRoundRef.current = null;
        window.removeEventListener("guts:lenis-start", handleLenisStartRefresh);
        ctx.revert();
        for (const timer of jabTimersRef.current.values()) {
          timer.kill();
        }
        jabTimersRef.current.clear();
      };
    });

    return () => {
      syncMetersForRoundRef.current = null;
      mm.revert();
      for (const timer of jabTimersRef.current.values()) {
        timer.kill();
      }
      jabTimersRef.current.clear();
    };
  }, [triggerRowJab]);

  return (
    <section
      ref={sectionRef}
      id="tale-of-the-tape"
      aria-labelledby="round-two-heading"
      data-tape-section="true"
      className="relative w-full bg-[var(--color-obsidian-deep)]"
      style={{
        overflowX: "clip",
        scrollMarginTop: "var(--topbar-height)",
      }}
    >
      {/* =================================================================
          STICKY DUAL-METER SCOREBOARD RAIL (DOCKED BELOW TOPBAR)
         ================================================================= */}
      <div
        data-tape-meter-rail="true"
        role="region"
        aria-label="Tale of the Tape comparison meters"
        className="tape-meter-rail sticky w-full"
      >
        <div className="mx-auto grid w-full max-w-[var(--container-wide)] grid-cols-2 items-center gap-x-[var(--space-4)] gap-y-[var(--space-2)] px-[var(--gutter-mobile)] py-[var(--space-3)] md:grid-cols-[1fr_auto_1fr] md:gap-x-[var(--space-6)] md:px-[var(--gutter)]">
          {/* Left Meter: REGULAR GYM (50% -> 08%) */}
          <div className="flex flex-col gap-[var(--space-1)]">
            <div className="flex items-baseline justify-between gap-[var(--space-2)]">
              <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-tape-gym-ink)] uppercase sm:text-[length:var(--text-xs)]">
                REGULAR GYM
              </span>
              <div className="hud-tabular flex items-baseline gap-[var(--space-2)]">
                <span
                  ref={gymMeterStatusRef}
                  data-tape-meter-gym-status="true"
                  className="hidden font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-semibold)] tracking-[var(--tracking-hud)] text-[var(--color-tape-gym-dim)] uppercase sm:inline"
                >
                  {TAPE_METER_INITIAL.gymStatus}
                </span>
                <span
                  ref={gymMeterPctRef}
                  data-tape-meter-gym-pct="true"
                  className="font-[family-name:var(--font-cond)] text-[length:var(--text-xs)] font-[var(--weight-bold)] tracking-[var(--tracking-cond)] text-[var(--color-tape-gym-ink)] sm:text-[length:var(--text-sm)]"
                >
                  {TAPE_METER_INITIAL.gymPct}%
                </span>
              </div>
            </div>
            <div className="tape-meter-track" aria-hidden="true">
              <div
                ref={gymMeterFillRef}
                data-tape-meter-gym-fill="true"
                className="tape-meter-fill tape-meter-fill-gym"
                style={{
                  transform: `scaleX(${TAPE_METER_INITIAL.gymPct / 100})`,
                }}
              />
            </div>
          </div>

          {/* Center Readout: ROUND 02 // 00-06 */}
          <div className="col-span-2 order-first flex items-center justify-center md:col-span-1 md:order-none">
            <div className="tape-meter-center-plate hud-tabular">
              <span
                aria-hidden="true"
                className="inline-block h-[var(--space-1)] w-[var(--space-1)] bg-[var(--color-red)]"
              />
              <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-eyebrow)] text-[var(--color-text-dark-muted)] uppercase">
                ROUND 02
              </span>
              <span
                aria-hidden="true"
                className="font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] text-[var(--color-red)]"
              >
                //
              </span>
              <span
                ref={roundReadoutRef}
                data-tape-round-readout="true"
                className="font-[family-name:var(--font-cond)] text-[length:var(--text-xs)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-white)] uppercase"
              >
                {TAPE_METER_INITIAL.roundReadout}
              </span>
            </div>
          </div>

          {/* Right Meter: GUTS FIGHT CLUB (20% -> 100%) */}
          <div className="flex flex-col gap-[var(--space-1)]">
            <div className="flex items-baseline justify-between gap-[var(--space-2)]">
              <div className="hud-tabular flex items-baseline gap-[var(--space-2)]">
                <span
                  ref={gutsMeterPctRef}
                  data-tape-meter-guts-pct="true"
                  className="font-[family-name:var(--font-cond)] text-[length:var(--text-xs)] font-[var(--weight-bold)] tracking-[var(--tracking-cond)] text-[var(--color-white)] sm:text-[length:var(--text-sm)]"
                >
                  {TAPE_METER_INITIAL.gutsPct}%
                </span>
                <span
                  ref={gutsMeterStatusRef}
                  data-tape-meter-guts-status="true"
                  className="hidden font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-red)] uppercase sm:inline"
                >
                  {TAPE_METER_INITIAL.gutsStatus}
                </span>
              </div>
              <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-white)] uppercase sm:text-[length:var(--text-xs)]">
                GUTS FIGHT CLUB
              </span>
            </div>
            <div className="tape-meter-track" aria-hidden="true">
              <div
                ref={gutsMeterFillRef}
                data-tape-meter-guts-fill="true"
                className="tape-meter-fill tape-meter-fill-guts"
                style={{
                  transform: `scaleX(${TAPE_METER_INITIAL.gutsPct / 100})`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* =================================================================
          ACT A: INTERACTIVE REALITY WIPE SPLIT SHOWCASE
         ================================================================= */}
      <div
        ref={actARef}
        data-tape-act="reality-wipe"
        className="mx-auto w-full max-w-[var(--container-wide)] px-[var(--gutter-mobile)] pt-[var(--space-6)] pb-[var(--space-7)] md:px-[var(--gutter)] md:pt-[var(--space-7)] md:pb-[var(--space-8)]"
      >
        <RealityWipeStage ref={wipeStageRef}>
          <HeavyBag3D ref={heavyBagRef} />
        </RealityWipeStage>
      </div>

      {/* =================================================================
          ACT B: 6 COMPARISON ROUND ROWS (01-06)
         ================================================================= */}
      <div
        data-tape-act="rounds"
        className="mx-auto w-full max-w-[var(--container-wide)] px-[var(--gutter-mobile)] pb-[var(--space-8)] md:px-[var(--gutter)]"
      >
        {/* Desktop Column Ledger Header */}
        <div
          aria-hidden="true"
          className="hidden border-x border-t border-[var(--color-border-dark)] bg-[var(--color-obsidian)] md:grid md:grid-cols-[1fr_var(--hud-nameplate-w)_1.15fr]"
        >
          <div className="border-r border-[var(--color-tape-gym-border)] bg-[var(--color-tape-gym-bg)] px-[var(--space-6)] py-[var(--space-3)]">
            <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-eyebrow)] text-[var(--color-tape-gym-ink)] uppercase">
              CORNER A // REGULAR GYM
            </span>
          </div>
          <div className="flex items-center justify-center border-r border-[var(--color-border-dark)] px-[var(--space-4)] py-[var(--space-3)]">
            <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-eyebrow)] text-[var(--color-text-dark-muted)] uppercase">
              BOUT CATEGORY
            </span>
          </div>
          <div className="flex items-center justify-between px-[var(--space-6)] py-[var(--space-3)]">
            <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-eyebrow)] text-[var(--color-white)] uppercase">
              CORNER B //{" "}
              <span className="text-[var(--color-red)]">GUTS FIGHT CLUB</span>
            </span>
            <span className="hud-tabular font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-eyebrow)] text-[var(--color-text-dark-muted)] uppercase">
              SCORECARD
            </span>
          </div>
        </div>

        {/* Ordered 6-Round Comparison List */}
        <ol className="m-[var(--space-0)] list-none border-t border-[var(--color-border-dark)] p-[var(--space-0)]">
          {TALE_OF_THE_TAPE_ROUNDS.map((round, idx) => (
            <li
              key={round.id}
              ref={(el) => {
                rowRefs.current[idx] = el;
              }}
              data-tape-row={round.index}
              data-tape-round={round.roundNumber}
              data-gym-pct={round.gymMeterPct}
              data-guts-pct={round.gutsMeterPct}
              data-gym-status={round.gymStatus}
              data-guts-status={round.gutsStatus}
              data-locked="false"
              tabIndex={0}
              onPointerEnter={handleRowPointerEnter}
              onClick={() => handleRowInteract(idx)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleRowInteract(idx);
                }
              }}
              className="tape-row group grid grid-cols-1 border-x border-b border-[var(--color-border-dark)] md:grid-cols-[1fr_var(--hud-nameplate-w)_1.15fr]"
            >
              {/* Mobile Header Strip (Round Number + Category + 10-9 GUTS) */}
              <div className="flex items-center justify-between border-b border-[var(--color-border-dark)] bg-[var(--color-obsidian)] px-[var(--space-4)] py-[var(--space-2)] md:hidden">
                <div className="hud-tabular flex items-center gap-[var(--space-2)]">
                  <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-xs)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-red)]">
                    {round.index}
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-[var(--color-border-dark-strong)]"
                  >
                    //
                  </span>
                  <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-xs)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-canvas)] uppercase">
                    {round.category}
                  </span>
                </div>
                <span className="hud-tabular font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-red)] uppercase">
                  {round.score}
                </span>
              </div>

              {/* LEFT CELL: REGULAR GYM (STERILE MUTED ATMOSPHERE) */}
              <div
                data-tape-gym-cell="true"
                className="tape-row-gym tape-scanlines relative flex flex-col justify-center px-[var(--space-5)] py-[var(--space-5)] md:border-r md:border-[var(--color-tape-gym-border)] md:px-[var(--space-6)] md:py-[var(--space-6)]"
              >
                <span className="mb-[var(--space-1)] font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-semibold)] tracking-[var(--tracking-eyebrow)] text-[var(--color-tape-gym-dim)] uppercase md:hidden">
                  REGULAR GYM
                </span>
                <p className="tape-gym-copy relative z-[var(--z-base)] m-[var(--space-0)] text-[length:var(--text-body)] font-[var(--weight-medium)] leading-[var(--leading-snug)] text-[var(--color-tape-gym-ink)] md:text-[length:var(--text-body-lg)]">
                  <span className="tape-gym-text relative inline-block">
                    {round.gymText}
                    <span aria-hidden="true" className="tape-gym-strike-line" />
                  </span>
                </p>
              </div>

              {/* CENTER SPINE (DESKTOP): ROUND INDEX + CATEGORY */}
              <div
                data-tape-center-cell="true"
                className="hidden flex-col items-center justify-center gap-[var(--space-1)] border-r border-[var(--color-border-dark)] bg-[var(--color-obsidian)] px-[var(--space-4)] py-[var(--space-5)] text-center md:flex"
              >
                <span className="hud-tabular font-[family-name:var(--font-cond)] text-[length:var(--text-xs)] font-[var(--weight-bold)] tracking-[var(--tracking-eyebrow)] text-[var(--color-red)] uppercase">
                  ROUND {round.index}
                </span>
                <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-eyebrow)] font-[var(--weight-bold)] leading-[var(--leading-tight)] tracking-[var(--tracking-hud)] text-[var(--color-canvas)] uppercase">
                  {round.category}
                </span>
              </div>

              {/* RIGHT CELL: GUTS FIGHT CLUB (LIVE OBSIDIAN + FIGHT RED RAIL) */}
              <div
                data-tape-guts-cell="true"
                className="tape-row-guts relative flex flex-col justify-center gap-[var(--space-3)] px-[var(--space-5)] py-[var(--space-5)] md:px-[var(--space-6)] md:py-[var(--space-6)]"
              >
                {/* Fight Red Accent Left Rail */}
                <span aria-hidden="true" className="tape-guts-rail" />

                {/* Hover / Focus / Lock-On Corner Reticle Ticks */}
                <span
                  aria-hidden="true"
                  className="tape-row-reticle tape-row-reticle-tr"
                />
                <span
                  aria-hidden="true"
                  className="tape-row-reticle tape-row-reticle-br"
                />

                <div className="flex flex-col gap-[var(--space-2)] sm:flex-row sm:items-center sm:justify-between sm:gap-[var(--space-4)]">
                  <div>
                    <span className="mb-[var(--space-1)] block font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-eyebrow)] text-[var(--color-red)] uppercase md:hidden">
                      GUTS FIGHT CLUB
                    </span>
                    <p className="m-[var(--space-0)] text-[length:var(--text-body-lg)] font-[var(--weight-semibold)] leading-[var(--leading-snug)] text-[var(--color-white)] md:text-[length:var(--text-lead)]">
                      {round.gutsText}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-[var(--space-2)] sm:flex-col sm:items-end sm:gap-[var(--space-1)]">
                    <span className="tape-hud-tag">{round.hudTag}</span>
                    <span className="tape-score-pill hud-tabular hidden md:inline-block">
                      {round.score}
                    </span>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* =================================================================
          ACT C: DECISION: UNANIMOUS STAMP + ROUND ONE. ON US. CTA BAR
         ================================================================= */}
      <div
        data-tape-act="verdict"
        className="mx-auto mt-[var(--space-5)] w-full max-w-[var(--container-wide)] px-[var(--gutter-mobile)] pb-[var(--section-pad-y-mob)] md:mt-[var(--space-7)] md:px-[var(--gutter)] md:pb-[var(--section-pad-y)]"
      >
        <div
          ref={verdictPlateRef}
          className="grid grid-cols-1 items-center gap-[var(--space-6)] border border-[var(--color-border-dark)] bg-[var(--color-obsidian)] p-[var(--space-6)] md:grid-cols-[auto_1fr] md:gap-[var(--space-8)] md:p-[var(--space-8)]"
        >
          {/* Official Rubber-Ink Stamp */}
          <div className="flex flex-col items-start gap-[var(--space-3)]">
            <div
              ref={stampRef}
              data-tape-stamp="true"
              className="tape-stamp"
            >
              <span className="block font-[family-name:var(--font-display)] text-[length:var(--text-stamp)] leading-[var(--leading-none)] tracking-[var(--tracking-display)] text-[var(--color-red)] uppercase">
                {TAPE_STAGE_COPY.verdictStamp}
              </span>
            </div>
            <p className="hud-tabular m-[var(--space-0)] font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-eyebrow)] text-[var(--color-text-dark-secondary)] uppercase">
              {TAPE_STAGE_COPY.verdictScorecard}
            </p>
          </div>

          {/* Spacious ROUND ONE. ON US. Action Bar */}
          <div
            ref={ctaBarRef}
            data-tape-cta-bar="true"
            className="tape-cta-bar flex flex-col justify-between gap-[var(--space-5)] p-[var(--space-6)] md:p-[var(--space-7)]"
          >
            <div>
              <h3 className="m-[var(--space-0)] font-[family-name:var(--font-display)] text-[length:var(--text-display-sm)] leading-[var(--leading-display)] tracking-[var(--tracking-display)] text-[var(--color-white)] uppercase md:text-[length:var(--text-display-md)]">
                {TAPE_STAGE_COPY.ctaTitleLead}{" "}
                <span className="text-[var(--color-red)]">
                  {TAPE_STAGE_COPY.ctaTitleAccent}
                </span>
              </h3>
              <p className="mt-[var(--space-2)] mb-[var(--space-0)] max-w-[var(--measure)] text-[length:var(--text-body)] leading-[var(--leading-body)] text-[var(--color-text-dark-body)]">
                {TAPE_STAGE_COPY.ctaSubcopy}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-[var(--space-3)]">
              <a
                href={TAPE_STAGE_COPY.ctaPrimaryHref}
                className="cta-primary px-[var(--space-6)] py-[var(--space-3)] text-[length:var(--text-sm)] no-underline sm:text-[length:var(--text-body)]"
              >
                <span>{TAPE_STAGE_COPY.ctaPrimaryLabel}</span>
                <ArrowDownRight
                  aria-hidden="true"
                  className="h-[var(--space-4)] w-[var(--space-4)]"
                />
              </a>

              <a
                href={TAPE_STAGE_COPY.phoneHref}
                aria-label={`Call Guts Fight Club at ${TAPE_STAGE_COPY.phoneDisplay}`}
                className="hero-btn-secondary hud-tabular px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--text-sm)] no-underline"
              >
                <Phone
                  aria-hidden="true"
                  className="h-[var(--space-4)] w-[var(--space-4)] text-[var(--color-red)]"
                />
                <span>{TAPE_STAGE_COPY.phoneDisplay}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
