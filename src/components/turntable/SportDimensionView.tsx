"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Player, type CallbackListener, type PlayerRef } from "@remotion/player";
import gsap from "gsap";
import {
  ArrowDownRight,
  ArrowLeft,
  Pause,
  Play,
  Shield,
} from "lucide-react";
import {
  AERIAL_STAGE_COPY,
  type FightProgram,
  type ProgramProgressionStats,
} from "@/data/programs";
import {
  DISCIPLINE_STORAGE_KEY,
  SELECT_DISCIPLINE_EVENT,
} from "@/data/faqAndFightCard";
import {
  SPORT_CHAPTER_FRAMES,
  SPORT_VIDEO_DURATION,
  SPORT_VIDEO_FPS,
  SPORT_VIDEO_HEIGHT,
  SPORT_VIDEO_WIDTH,
  SportShowcaseVideo,
} from "@/remotion/SportShowcaseVideo";

const RANK_ATTRIBUTES: readonly {
  readonly key: keyof ProgramProgressionStats;
  readonly label: string;
}[] = [
  { key: "technique", label: "TECHNIQUE" },
  { key: "conditioning", label: "CONDITIONING" },
  { key: "combatIq", label: "COMBAT IQ" },
] as const;

export interface SportDimensionViewProps {
  program: FightProgram;
  isClosing: boolean;
  onRequestClose: () => void;
  onClaimTrial: () => void;
}

export function SportDimensionView({
  program,
  isClosing,
  onRequestClose,
  onClaimTrial,
}: SportDimensionViewProps) {
  const [activeChapter, setActiveChapter] = useState<number>(0);
  const [activeMilestone, setActiveMilestone] = useState<number>(0);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(() => !reducedMotion);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const backButtonRef = useRef<HTMLButtonElement | null>(null);
  const returnBarRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<PlayerRef | null>(null);

  // Fighter Rank Track + Live Level-Up Stat Bars refs (Zero React setState per animation tick!)
  const rankTabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const rankBeamRef = useRef<HTMLDivElement | null>(null);
  const milestoneBodyRef = useRef<HTMLDivElement | null>(null);
  const statBarRefs = useRef<(HTMLDivElement | null)[]>([]);
  const statValueRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const statDisplayedRef = useRef<[number, number, number]>([0, 0, 0]);
  const rankTweensRef = useRef<gsap.core.Tween[]>([]);
  const lastProgramIdRef = useRef<string>(program.id);
  const hasMountedRankRef = useRef<boolean>(false);

  const activeChapterRef = useRef<number>(0);
  const isClosingRef = useRef<boolean>(isClosing);
  isClosingRef.current = isClosing;

  const onRequestCloseRef = useRef(onRequestClose);
  onRequestCloseRef.current = onRequestClose;

  const playerInputProps = useMemo(() => ({ program }), [program]);
  const moves = program.moveSequence.slice(0, 4);
  const activeProgression =
    program.progression[activeMilestone] ?? program.progression[0];

  // Reset active step & progression tab whenever program changes + honor reduced motion
  useEffect(() => {
    activeChapterRef.current = 0;
    setActiveChapter(0);
    setActiveMilestone(0);

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    setReducedMotion(prefersReduced);
    setIsPlaying(!prefersReduced);

    if (prefersReduced) {
      playerRef.current?.pause();
    }
  }, [program.id]);

  // Focus Back button cleanly on mount
  useEffect(() => {
    backButtonRef.current?.focus({ preventScroll: true });
  }, [program.id]);

  // Fighter Rank Track Beam + Kinetic Milestone Swap + Live Level-Up Stat Bars (GSAP refs only)
  useEffect(() => {
    const step = program.progression[activeMilestone] ?? program.progression[0];
    if (!step) return;

    // Kill any in-flight rank tweens cleanly before starting next transition
    rankTweensRef.current.forEach((tween) => tween.kill());
    rankTweensRef.current = [];

    const programChanged = lastProgramIdRef.current !== program.id;
    if (programChanged) {
      lastProgramIdRef.current = program.id;
      statDisplayedRef.current = [0, 0, 0];
      hasMountedRankRef.current = false;
    }

    const totalSteps = program.progression.length;
    const beamTarget =
      totalSteps > 1 ? activeMilestone / (totalSteps - 1) : 0;
    const targets: [number, number, number] = [
      step.stats.technique,
      step.stats.conditioning,
      step.stats.combatIq,
    ];

    const beamEl = rankBeamRef.current;
    const bodyEl = milestoneBodyRef.current;

    if (reducedMotion) {
      if (beamEl) {
        gsap.set(beamEl, { scaleX: beamTarget, force3D: true });
      }
      if (bodyEl) {
        gsap.set(bodyEl, { y: 0, autoAlpha: 1, force3D: true });
      }
      targets.forEach((val, idx) => {
        statDisplayedRef.current[idx] = val;
        const barEl = statBarRefs.current[idx];
        const valEl = statValueRefs.current[idx];
        if (barEl) {
          gsap.set(barEl, { scaleX: val / 100, force3D: true });
        }
        if (valEl) {
          valEl.textContent = `${val}%`;
        }
      });
      hasMountedRankRef.current = true;
      return;
    }

    const activeTweens: gsap.core.Tween[] = [];

    // 1. Glowing Fight Red Progress Beam (scaleX: 0 -> 0.5 -> 1.0, pure GPU transform)
    if (beamEl) {
      if (!hasMountedRankRef.current) {
        gsap.set(beamEl, { scaleX: beamTarget, force3D: true });
      } else {
        activeTweens.push(
          gsap.to(beamEl, {
            scaleX: beamTarget,
            duration: 0.55,
            ease: "power3.out",
            overwrite: "auto",
            force3D: true,
          })
        );
      }
    }

    // 2. Smooth Kinetic Milestone Swap (subtle y: 8 -> 0, autoAlpha: 0 -> 1)
    if (bodyEl) {
      if (hasMountedRankRef.current) {
        activeTweens.push(
          gsap.fromTo(
            bodyEl,
            { y: 8, autoAlpha: 0, force3D: true },
            {
              y: 0,
              autoAlpha: 1,
              duration: 0.38,
              ease: "power3.out",
              overwrite: "auto",
              force3D: true,
            }
          )
        );
      } else {
        gsap.set(bodyEl, { y: 0, autoAlpha: 1, force3D: true });
      }
    }

    // 3. Minimalist UFC Attribute Bars + Tabular % Counter (staggered 0.06s, zero setState)
    targets.forEach((targetVal, idx) => {
      const barEl = statBarRefs.current[idx];
      const valEl = statValueRefs.current[idx];
      const startVal = statDisplayedRef.current[idx];
      const delay = idx * 0.06;

      if (barEl) {
        if (!hasMountedRankRef.current) {
          gsap.set(barEl, { scaleX: startVal / 100, force3D: true });
        }
        activeTweens.push(
          gsap.to(barEl, {
            scaleX: targetVal / 100,
            duration: 0.6,
            delay,
            ease: "power3.out",
            overwrite: "auto",
            force3D: true,
          })
        );
      }

      const counterProxy = { val: startVal };
      activeTweens.push(
        gsap.to(counterProxy, {
          val: targetVal,
          duration: 0.6,
          delay,
          ease: "power3.out",
          onUpdate: () => {
            const rounded = Math.round(counterProxy.val);
            statDisplayedRef.current[idx] = rounded;
            if (valEl) {
              valEl.textContent = `${rounded}%`;
            }
          },
          onComplete: () => {
            statDisplayedRef.current[idx] = targetVal;
            if (valEl) {
              valEl.textContent = `${targetVal}%`;
            }
          },
        })
      );
    });

    rankTweensRef.current = activeTweens;
    hasMountedRankRef.current = true;

    return () => {
      activeTweens.forEach((tween) => tween.kill());
    };
  }, [program.id, program.progression, activeMilestone, reducedMotion]);

  // Sync Remotion Player playback events (chapter changes only — NEVER every frame!)
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const handleFrameUpdate: CallbackListener<"frameupdate"> = (event) => {
      const nextChapter = Math.min(
        moves.length - 1,
        Math.max(0, Math.floor(event.detail.frame / SPORT_CHAPTER_FRAMES))
      );
      if (nextChapter !== activeChapterRef.current) {
        activeChapterRef.current = nextChapter;
        setActiveChapter(nextChapter);
      }
    };

    const handlePlay: CallbackListener<"play"> = () => setIsPlaying(true);
    const handlePause: CallbackListener<"pause"> = () => setIsPlaying(false);

    player.addEventListener("frameupdate", handleFrameUpdate);
    player.addEventListener("play", handlePlay);
    player.addEventListener("pause", handlePause);

    return () => {
      player.removeEventListener("frameupdate", handleFrameUpdate);
      player.removeEventListener("play", handlePlay);
      player.removeEventListener("pause", handlePause);
    };
  }, [moves.length, program.id]);

  // Keyboard ESC + Upward Firm Wheel Exit Guard (Zero React setState on wheel!)
  useEffect(() => {
    const rootEl = rootRef.current;
    const returnBarEl = returnBarRef.current;
    if (!rootEl) return;

    const rawThreshold = getComputedStyle(document.documentElement).getPropertyValue(
      "--dimension-return-threshold"
    );
    const parsedThreshold = Number.parseFloat(rawThreshold);
    const RETURN_THRESHOLD =
      Number.isFinite(parsedThreshold) && parsedThreshold > 0
        ? parsedThreshold
        : 280;
    const MAX_SINGLE_TICK = 140;
    const DECAY_DELAY_MS = 420;

    let accum = 0;
    let decayTimer = 0;
    let decayTween: gsap.core.Tween | null = null;
    let triggeredExit = false;

    const setBarProgress = (ratio: number, immediate = false) => {
      if (!returnBarEl) return;
      const clamped = Math.max(0, Math.min(1, ratio));
      if (immediate) {
        gsap.set(returnBarEl, { scaleX: clamped, force3D: true });
      } else {
        gsap.to(returnBarEl, {
          scaleX: clamped,
          duration: 0.14,
          ease: "power2.out",
          overwrite: true,
          force3D: true,
        });
      }
    };

    const scheduleDecay = () => {
      window.clearTimeout(decayTimer);
      decayTimer = window.setTimeout(() => {
        const proxy = { val: accum };
        decayTween?.kill();
        decayTween = gsap.to(proxy, {
          val: 0,
          duration: 0.3,
          ease: "power2.out",
          onUpdate: () => {
            accum = proxy.val;
            setBarProgress(accum / RETURN_THRESHOLD, true);
          },
          onComplete: () => {
            accum = 0;
            setBarProgress(0, true);
          },
        });
      }, DECAY_DELAY_MS);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (isClosingRef.current) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onRequestCloseRef.current();
      }
    };

    const onWheel = (event: WheelEvent) => {
      if (isClosingRef.current || triggeredExit) {
        event.preventDefault();
        return;
      }

      const deltaY =
        event.deltaMode === 1
          ? event.deltaY * 34
          : event.deltaMode === 2
            ? event.deltaY * 300
            : event.deltaY;

      // On mobile where overflow-y is active, allow scrolling back to top before exit triggers
      if (rootEl.scrollTop > 2) {
        if (accum > 0) {
          accum = 0;
          setBarProgress(0, false);
        }
        return;
      }

      if (deltaY < 0) {
        event.preventDefault();
        event.stopPropagation();

        decayTween?.kill();
        decayTween = null;

        accum += Math.min(Math.abs(deltaY), MAX_SINGLE_TICK);
        const energy = Math.min(accum / RETURN_THRESHOLD, 1);
        setBarProgress(energy, false);

        if (energy >= 1) {
          triggeredExit = true;
          window.clearTimeout(decayTimer);
          onRequestCloseRef.current();
        } else {
          scheduleDecay();
        }
      } else if (deltaY > 0) {
        if (accum > 0) {
          accum = 0;
          window.clearTimeout(decayTimer);
          decayTween?.kill();
          setBarProgress(0, false);
        }
        // Prevent downward wheel events from bleeding into background document on desktop
        if (rootEl.scrollHeight <= rootEl.clientHeight + 2) {
          event.preventDefault();
          event.stopPropagation();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    rootEl.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      rootEl.removeEventListener("wheel", onWheel);
      window.clearTimeout(decayTimer);
      decayTween?.kill();
    };
  }, [program.id]);

  const handleTogglePlay = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    if (player.isPlaying()) {
      player.pause();
    } else {
      player.play();
    }
  }, []);

  const handleSeekChapter = useCallback((idx: number) => {
    const player = playerRef.current;
    activeChapterRef.current = idx;
    setActiveChapter(idx);
    if (!player) return;
    player.seekTo(idx * SPORT_CHAPTER_FRAMES);
    if (!player.isPlaying()) {
      player.play();
    }
  }, []);

  const handleRankKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>, idx: number) => {
      const count = program.progression.length;
      if (count === 0) return;

      let nextIdx: number | null = null;
      if (event.key === "ArrowRight") {
        nextIdx = (idx + 1) % count;
      } else if (event.key === "ArrowLeft") {
        nextIdx = (idx - 1 + count) % count;
      } else if (event.key === "Home") {
        nextIdx = 0;
      } else if (event.key === "End") {
        nextIdx = count - 1;
      }

      if (nextIdx !== null) {
        event.preventDefault();
        setActiveMilestone(nextIdx);
        rankTabRefs.current[nextIdx]?.focus();
      }
    },
    [program.progression.length]
  );

  const handleClaimRoundOne = useCallback(() => {
    try {
      window.sessionStorage.setItem(DISCIPLINE_STORAGE_KEY, program.title);
    } catch {
      // sessionStorage unavailable; continue with custom event dispatch
    }
    window.dispatchEvent(
      new CustomEvent(SELECT_DISCIPLINE_EVENT, {
        detail: {
          discipline: program.title,
          programId: program.id,
        },
      })
    );
    onClaimTrial();
  }, [onClaimTrial, program.id, program.title]);

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sport-dimension-title"
      data-sport-dimension={program.id}
      className="dimension-shell fixed inset-[var(--space-0)] flex h-[100svh] w-full flex-col overflow-y-auto lg:overflow-hidden"
    >
      {/* Top Razor-Thin Fight Red Upward-Scroll Exit Progress Bar */}
      <div
        aria-hidden="true"
        className="dimension-return-track"
      >
        <div
          ref={returnBarRef}
          data-dim-return-bar="true"
          className="dimension-return-bar"
        />
      </div>

      {/* ===================================================================
          TOP BROADCAST HEADER BAR
         =================================================================== */}
      <header className="dimension-topbar sticky top-[var(--space-0)] z-[var(--z-overlay)] shrink-0">
        <div className="mx-auto flex h-full w-full max-w-[var(--container-wide)] items-center justify-between gap-[var(--space-3)] px-[var(--gutter-mobile)] md:px-[var(--gutter)]">
          {/* Left: Back Button + Micro-Hint */}
          <div className="flex items-center gap-[var(--space-3)]">
            <button
              ref={backButtonRef}
              type="button"
              onClick={onRequestClose}
              disabled={isClosing}
              className="dimension-back-btn hud-tabular"
            >
              <ArrowLeft
                aria-hidden="true"
                className="h-[var(--space-4)] w-[var(--space-4)] text-[var(--color-red)]"
              />
              <span>BACK TO SELECTION</span>
            </button>

            <span className="hidden font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-semibold)] tracking-[var(--tracking-eyebrow)] text-[var(--color-text-dark-muted)] uppercase xl:inline">
              SCROLL UP OR ESC TO RETURN
            </span>
          </div>

          {/* Center: Dimension Code + Coordinates */}
          <div className="hud-tabular flex items-center gap-[var(--space-3)]">
            <span className="dimension-badge">
              <span
                aria-hidden="true"
                className="live-dot inline-block h-[var(--space-1)] w-[var(--space-1)]"
              />
              <span>DIMENSION // {program.roleTag}</span>
            </span>
            <span className="hidden font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-semibold)] tracking-[var(--tracking-hud)] text-[var(--color-text-dark-muted)] uppercase md:inline">
              {AERIAL_STAGE_COPY.coordinates}
            </span>
          </div>

          {/* Right: Coach Badge */}
          <div className="hidden items-center gap-[var(--space-2)] border border-[var(--color-border-dark-strong)] bg-[var(--color-dimension-panel)] px-[var(--space-3)] py-[var(--space-1)] font-[family-name:var(--font-cond)] text-[length:var(--text-xs)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-canvas)] uppercase sm:inline-flex">
            <span className="text-[var(--color-red)]">//</span>
            <span>{program.coach}</span>
          </div>
        </div>
      </header>

      {/* ===================================================================
          FULL-SCREEN SPLIT STAGE (60% REMOTION CINEMA / 40% DISCIPLINE HUD)
         =================================================================== */}
      <div className="mx-auto flex min-h-0 w-full max-w-[var(--container-wide)] flex-1 items-start px-[var(--gutter-mobile)] py-[var(--space-4)] pb-[var(--space-6)] md:px-[var(--gutter)] lg:items-center lg:py-[var(--space-4)]">
        <div className="grid w-full grid-cols-1 items-center gap-[var(--space-5)] lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-[var(--space-6)]">
          {/* LEFT (~60%): Live Remotion Cinema Player + Interactive Move Lab Deck */}
          <div className="flex min-w-0 flex-col gap-[var(--space-3)]">
            <div className="dimension-player-frame relative aspect-video w-full">
              {/* Crisp Fight Red Cinema Corner Brackets */}
              <span aria-hidden="true" className="dimension-bracket dimension-bracket-tl" />
              <span aria-hidden="true" className="dimension-bracket dimension-bracket-tr" />
              <span aria-hidden="true" className="dimension-bracket dimension-bracket-bl" />
              <span aria-hidden="true" className="dimension-bracket dimension-bracket-br" />

              <Player
                key={program.id}
                ref={playerRef}
                component={SportShowcaseVideo}
                inputProps={playerInputProps}
                durationInFrames={SPORT_VIDEO_DURATION}
                fps={SPORT_VIDEO_FPS}
                compositionWidth={SPORT_VIDEO_WIDTH}
                compositionHeight={SPORT_VIDEO_HEIGHT}
                loop
                autoPlay={!reducedMotion}
                clickToPlay
                acknowledgeRemotionLicense
                style={{ width: "100%", height: "100%" }}
              />
            </div>

            {/* Interactive Play/Pause + 4 Move Lab Chapter Seek Buttons */}
            <div className="flex flex-wrap items-stretch gap-[var(--space-2)]">
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? "Pause showcase reel" : "Play showcase reel"}
                className="dimension-play-btn hud-tabular"
              >
                {isPlaying ? (
                  <Pause aria-hidden="true" className="h-[var(--space-4)] w-[var(--space-4)]" />
                ) : (
                  <Play aria-hidden="true" className="h-[var(--space-4)] w-[var(--space-4)]" />
                )}
                <span>{isPlaying ? "PAUSE" : "PLAY"}</span>
              </button>

              <div
                role="tablist"
                aria-label="Move Lab video chapters"
                className="grid flex-1 grid-cols-2 gap-[var(--space-2)] sm:grid-cols-4"
              >
                {moves.map((move, idx) => {
                  const isActive = idx === activeChapter;
                  return (
                    <button
                      key={move}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      data-active={isActive ? "true" : "false"}
                      onClick={() => handleSeekChapter(idx)}
                      className="dimension-chapter-btn hud-tabular"
                    >
                      <span className="dimension-chapter-num">
                        {`0${idx + 1}`}
                      </span>
                      <span className="truncate">{move}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT (~40%): Giant Anton Title + 3-Tab Progression + Gear + Skewed CTA */}
          <div className="flex flex-col justify-between gap-[var(--space-4)]">
            {/* Title & 2-Line Editorial Summary */}
            <div className="flex flex-col gap-[var(--space-2)]">
              <p className="eyebrow m-[var(--space-0)]">
                {program.subtitle}
              </p>

              <h2
                id="sport-dimension-title"
                className="m-[var(--space-0)] font-[family-name:var(--font-display)] text-[length:var(--text-dimension-title)] leading-[var(--leading-none)] tracking-[var(--tracking-display)] text-[var(--color-white)] uppercase"
              >
                {program.title}
              </h2>

              <p className="dimension-summary m-[var(--space-0)] mt-[var(--space-1)] text-[length:var(--text-body)] leading-[var(--leading-snug)] text-[var(--color-text-dark-body)]">
                {program.summary}
              </p>
            </div>

            {/* Minimalist Cinematic Fighter Rank Track + Live Level-Up Stat Bars */}
            <div className="dimension-progression-box">
              {/* 3-Node Connected Horizontal Rank Rail */}
              <div className="dimension-rank-rail-wrap">
                <div
                  role="tablist"
                  aria-label="Fighter rank progression"
                  className="dimension-rank-rail"
                >
                  <div aria-hidden="true" className="dimension-rank-track">
                    <div ref={rankBeamRef} className="dimension-rank-beam" />
                  </div>

                  {program.progression.map((stage, idx) => {
                    const isSelected = idx === activeMilestone;
                    const isReached = idx <= activeMilestone;
                    const tabId = `rank-tab-${program.id}-${idx}`;
                    const panelId = `rank-panel-${program.id}`;
                    return (
                      <button
                        key={stage.milestone}
                        ref={(el) => {
                          rankTabRefs.current[idx] = el;
                        }}
                        id={tabId}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        aria-controls={panelId}
                        tabIndex={isSelected ? 0 : -1}
                        data-active={isSelected ? "true" : "false"}
                        data-reached={isReached ? "true" : "false"}
                        onClick={() => setActiveMilestone(idx)}
                        onKeyDown={(e) => handleRankKeyDown(e, idx)}
                        className="dimension-rank-tab hud-tabular"
                      >
                        <span aria-hidden="true" className="dimension-rank-node" />
                        <span className="whitespace-nowrap">
                          <span className="dimension-rank-index">
                            {`0${idx + 1} // `}
                          </span>
                          <span>{stage.milestone}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Kinetic Milestone Swap + 3 Minimalist UFC Attribute Bars */}
              {activeProgression && (
                <div
                  id={`rank-panel-${program.id}`}
                  role="tabpanel"
                  aria-labelledby={`rank-tab-${program.id}-${activeMilestone}`}
                  className="flex flex-col gap-[var(--space-3)] px-[var(--space-4)] py-[var(--space-3)]"
                >
                  <div
                    ref={milestoneBodyRef}
                    className="flex flex-col gap-[var(--space-1)]"
                  >
                    <div className="hud-tabular flex items-center justify-between gap-[var(--space-2)]">
                      <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-eyebrow)] text-[var(--color-red)] uppercase">
                        {activeProgression.rankLabel}
                      </span>
                      <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-semibold)] tracking-[var(--tracking-hud)] text-[var(--color-text-dark-muted)] uppercase">
                        {`0${activeMilestone + 1} / 0${program.progression.length}`}
                      </span>
                    </div>
                    <p className="m-[var(--space-0)] text-[length:var(--text-sm)] leading-[var(--leading-snug)] text-[var(--color-text-dark-body)]">
                      {activeProgression.focus}
                    </p>
                  </div>

                  {/* 3 Minimalist UFC Attribute Bars (TECHNIQUE · CONDITIONING · COMBAT IQ) */}
                  <div className="flex flex-col gap-[var(--space-2)] border-t border-[var(--color-border-dark)] pt-[var(--space-3)]">
                    {RANK_ATTRIBUTES.map((attr, idx) => (
                      <div
                        key={attr.key}
                        className="flex flex-col gap-[var(--space-1)]"
                      >
                        <div className="hud-tabular flex items-center justify-between">
                          <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-text-dark-secondary)] uppercase">
                            {attr.label}
                          </span>
                          <span
                            ref={(el) => {
                              statValueRefs.current[idx] = el;
                            }}
                            className="font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-white)] uppercase"
                          >
                            {`${program.progression[0]?.stats[attr.key] ?? 0}%`}
                          </span>
                        </div>
                        <div className="dimension-rank-stat-track">
                          <div
                            ref={(el) => {
                              statBarRefs.current[idx] = el;
                            }}
                            className="dimension-rank-stat-fill"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Minimalist Gear Loadout Pill */}
            <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] border border-[var(--color-border-dark)] bg-[var(--color-dimension-panel)] px-[var(--space-4)] py-[var(--space-3)]">
              <div className="flex items-center gap-[var(--space-2)]">
                <Shield
                  aria-hidden="true"
                  className="h-[var(--space-4)] w-[var(--space-4)] shrink-0 text-[var(--color-red)]"
                />
                <span className="font-[family-name:var(--font-cond)] text-[length:var(--text-xs)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-white)] uppercase">
                  {program.gearLoadout}
                </span>
              </div>
              <span className="border border-[var(--color-red)] bg-[var(--color-tape-stamp-bg)] px-[var(--space-2)] py-[var(--space-1)] font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-bold)] tracking-[var(--tracking-hud)] text-[var(--color-canvas)] uppercase">
                {AERIAL_STAGE_COPY.lockerGearStamp}
              </span>
            </div>

            {/* Primary Skewed Fight Red CTA */}
            <div className="flex flex-col gap-[var(--space-2)]">
              <button
                type="button"
                onClick={handleClaimRoundOne}
                disabled={isClosing}
                className="cta-primary w-full cursor-pointer px-[var(--space-6)] py-[var(--space-4)] text-[length:var(--text-sm)]"
              >
                <span>{`LOCK ${program.title} & CLAIM ROUND ONE`}</span>
                <ArrowDownRight
                  aria-hidden="true"
                  className="h-[var(--space-4)] w-[var(--space-4)]"
                />
              </button>

              <span className="hud-tabular font-[family-name:var(--font-cond)] text-[length:var(--text-micro)] font-[var(--weight-semibold)] tracking-[var(--tracking-hud)] text-[var(--color-text-dark-muted)] uppercase">
                {program.telemetry}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
