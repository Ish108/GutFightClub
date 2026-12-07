"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import {
  DISCIPLINE_STORAGE_KEY,
  SELECT_DISCIPLINE_EVENT,
} from "@/data/faqAndFightCard";

type CoachId = "harsh" | "chanderbhan";

interface CoachCorner {
  readonly id: CoachId;
  readonly index: string;
  readonly cornerLabel: string;
  readonly watermark: string;
  readonly name: string;
  readonly role: string;
  readonly disciplineValue: "Boxing" | "MMA";
  readonly summary: string;
  readonly callouts: readonly { readonly num: string; readonly label: string }[];
  readonly ctaLabel: string;
  readonly imageSrc: string;
  readonly imageAlt: string;
  readonly defaultSpotX: number; // % across stage
}

const COACHES: readonly CoachCorner[] = [
  {
    id: "harsh",
    index: "01",
    cornerLabel: "RED CORNER · BOXING",
    watermark: "COACH HARSH",
    name: "COACH HARSH",
    role: "CO-FOUNDER · HEAD BOXING COACH",
    disciplineValue: "Boxing",
    summary:
      "Real boxing stance, guard, footwork, and sharp pad combinations from Day One — hands-on coaching every round with zero ego.",
    callouts: [
      { num: "01", label: "STANCE & GUARD" },
      { num: "02", label: "COACH PAD COMBOS" },
      { num: "03", label: "HEAVY BAG ROUNDS" },
    ],
    ctaLabel: "TRAIN BOXING WITH HARSH — ROUND ONE FREE",
    imageSrc: "/images/hero/harsh.png",
    imageAlt: "Coach Harsh in boxing stance at Guts Fight Club Champa Gali",
    defaultSpotX: 28,
  },
  {
    id: "chanderbhan",
    index: "02",
    cornerLabel: "BLACK CORNER · MMA",
    watermark: "CHANDERBHAN",
    name: "COACH CHANDERBHAN",
    role: "CO-FOUNDER · HEAD MMA COACH",
    disciplineValue: "MMA",
    summary:
      "Bridges striking, clinch, takedowns, and fighter conditioning into practical sessions built for total beginners and competitors alike.",
    callouts: [
      { num: "01", label: "STRIKING & CLINCH" },
      { num: "02", label: "TAKEDOWNS & MAT WORK" },
      { num: "03", label: "FIGHTER CONDITIONING" },
    ],
    ctaLabel: "TRAIN MMA WITH CHANDERBHAN — ROUND ONE FREE",
    imageSrc: "/images/hero/chanderbhan.png",
    imageAlt: "Coach Chanderbhan in MMA stance at Guts Fight Club Champa Gali",
    defaultSpotX: 72,
  },
] as const;

export function CoachesStrip() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [activeId, setActiveId] = useState<CoachId>("harsh");
  const activeIdRef = useRef<CoachId>("harsh");

  // Smooth spring-lerp spotlight coordinates (0 React re-renders per frame!)
  const spotTargetRef = useRef({ x: 28, y: 58 });
  const spotCurrentRef = useRef({ x: 28, y: 58 });
  const pointerActiveRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const activeCoach =
    COACHES.find((c) => c.id === activeId) ?? COACHES[0];

  const selectCoach = useCallback((id: CoachId) => {
    activeIdRef.current = id;
    setActiveId(id);
    const coach = COACHES.find((c) => c.id === id);
    if (coach) {
      spotTargetRef.current = { x: coach.defaultSpotX, y: 58 };
    }
  }, []);

  // Pure-GPU 60fps spotlight beam & floor pool spring-lerp loop
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const writeVars = (xPct: number, yPct: number) => {
      // Compute beam pivot angle from overhead center rig (50%, 0%) to target (xPct, yPct)
      const dx = xPct - 50;
      const dy = Math.max(24, yPct);
      const angleDeg = -Math.atan2(dx, dy) * (180 / Math.PI) * 0.85;
      stageEl.style.setProperty("--spot-x", `${xPct.toFixed(2)}%`);
      stageEl.style.setProperty("--spot-y", `${yPct.toFixed(2)}%`);
      stageEl.style.setProperty("--spot-angle", `${angleDeg.toFixed(2)}deg`);
    };

    writeVars(spotCurrentRef.current.x, spotCurrentRef.current.y);
    if (prefersReduced) return;

    const tick = () => {
      const cur = spotCurrentRef.current;
      const tgt = spotTargetRef.current;
      const lerp = pointerActiveRef.current ? 0.14 : 0.08;
      cur.x += (tgt.x - cur.x) * lerp;
      cur.y += (tgt.y - cur.y) * lerp;

      writeVars(cur.x, cur.y);
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === "touch") return;
      const stageEl = stageRef.current;
      if (!stageEl) return;

      const rect = stageEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      pointerActiveRef.current = true;
      const xPct = Math.max(
        14,
        Math.min(86, ((e.clientX - rect.left) / rect.width) * 100)
      );
      const yPct = Math.max(
        30,
        Math.min(84, ((e.clientY - rect.top) / rect.height) * 100)
      );
      spotTargetRef.current = { x: xPct, y: yPct };

      // Switch active corner seamlessly as beam crosses the center line (with 4% hysteresis)
      if (xPct < 48 && activeIdRef.current !== "harsh") {
        activeIdRef.current = "harsh";
        setActiveId("harsh");
      } else if (xPct > 52 && activeIdRef.current !== "chanderbhan") {
        activeIdRef.current = "chanderbhan";
        setActiveId("chanderbhan");
      }
    },
    []
  );

  const handlePointerLeave = useCallback(() => {
    pointerActiveRef.current = false;
    const coach = COACHES.find((c) => c.id === activeIdRef.current) ?? COACHES[0];
    spotTargetRef.current = { x: coach.defaultSpotX, y: 58 };
  }, []);

  const handleBookWithCoach = useCallback((coach: CoachCorner) => {
    try {
      window.sessionStorage.setItem(
        DISCIPLINE_STORAGE_KEY,
        coach.disciplineValue
      );
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(
      new CustomEvent(SELECT_DISCIPLINE_EVENT, {
        detail: { discipline: coach.disciplineValue },
      })
    );
    const targetEl =
      document.getElementById("fight-card") ?? document.getElementById("trial");
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  return (
    <section
      id="coaches"
      aria-labelledby="coaches-spotlight-heading"
      className="spotlight-coaches-section"
    >
      <div
        ref={stageRef}
        className="spotlight-stage"
        data-active-coach={activeId}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        {/* Overhead Arena Rig Fixture + Pivoting Volumetric Spotlight Cone */}
        <div className="spotlight-rig-housing" aria-hidden="true">
          <span className="spotlight-rig-lamp" />
        </div>
        <div className="spotlight-beam-layer" aria-hidden="true">
          <div className="spotlight-beam-cone" />
          <div className="spotlight-beam-core" />
        </div>

        {/* Dynamic Circular Floor Light Pool Tracking the Beam */}
        <div className="spotlight-floor-pool" aria-hidden="true" />

        {/* Giant Outlined Sculptural Watermark Behind the Coaches */}
        <div className="spotlight-watermark-wrap" aria-hidden="true">
          <span className="spotlight-watermark-text">{activeCoach.watermark}</span>
        </div>

        {/* Top Editorial Header + Corner Switcher Pills */}
        <header className="spotlight-header">
          <div className="spotlight-header-copy">
            <p className="eyebrow">YOUR CORNERMEN · CHAMPA GALI</p>
            <h2 id="coaches-spotlight-heading" className="spotlight-heading">
              TRAIN WITH FIGHTERS,{" "}
              <span className="text-[var(--color-red)]">NOT INFLUENCERS.</span>
            </h2>
          </div>

          <div className="spotlight-controls">
            <span className="spotlight-hint hud-tabular hidden md:inline">
              SWEEP CURSOR TO AIM SPOTLIGHT
            </span>
            <div
              className="spotlight-switcher"
              role="tablist"
              aria-label="Spotlight a coach"
            >
              {COACHES.map((coach) => {
                const isLit = coach.id === activeId;
                return (
                  <button
                    key={coach.id}
                    type="button"
                    role="tab"
                    aria-selected={isLit}
                    data-active={isLit ? "true" : "false"}
                    onClick={() => selectCoach(coach.id)}
                    className="spotlight-switch-btn hud-tabular"
                  >
                    <span className="spotlight-switch-idx">{coach.index}</span>
                    <span>
                      {coach.id === "harsh"
                        ? "HARSH · BOXING"
                        : "CHANDERBHAN · MMA"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        {/* Frameless Arena Floor: Two Life-Sized Coaches Standing Directly Inside the Hall */}
        <div className="spotlight-fighters-arena">
          {COACHES.map((coach) => {
            const isLit = coach.id === activeId;
            const side = coach.id === "harsh" ? "left" : "right";
            return (
              <div
                key={coach.id}
                role="button"
                tabIndex={0}
                data-side={side}
                data-lit={isLit ? "true" : "false"}
                aria-label={`Spotlight ${coach.name} — ${coach.role}`}
                onClick={() => selectCoach(coach.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    selectCoach(coach.id);
                  }
                }}
                className="spotlight-fighter-slot"
              >
                {/* Crimson Floor Halo Beneath the Active Coach's Stance */}
                <div className="spotlight-stance-ring" aria-hidden="true" />

                {/* Floating Frameless Kinetic Callouts in Open Air (Zero Card Box!) */}
                <ul
                  className="spotlight-callouts"
                  aria-label={`${coach.name} specialties`}
                >
                  {coach.callouts.map((c) => (
                    <li key={c.num} className="spotlight-callout-item hud-tabular">
                      <span className="spotlight-callout-num">{c.num}</span>
                      <span className="spotlight-callout-label">{c.label}</span>
                    </li>
                  ))}
                </ul>

                {/* Frameless Full Cutout Fighter Figure */}
                <div className="spotlight-cutout-wrap">
                  <Image
                    src={coach.imageSrc}
                    alt={coach.imageAlt}
                    fill
                    priority
                    loading="eager"
                    sizes="(max-width: 768px) 52vw, 42vw"
                    className="spotlight-cutout-img"
                  />
                </div>

                {/* Floor Anchor Nameplate (Subtle Broadcast Tag Only) */}
                <div className="spotlight-corner-tag hud-tabular">
                  <span className="spotlight-corner-dot" aria-hidden="true" />
                  <span>{coach.cornerLabel}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Frameless UFC Broadcast Lower-Third Dossier Bar */}
        <div className="spotlight-chyron">
          <div className="spotlight-chyron-info">
            <div className="spotlight-chyron-kicker-row">
              <span className="spotlight-chyron-idx hud-tabular">
                {activeCoach.index}
              </span>
              <span className="spotlight-chyron-role hud-tabular">
                {activeCoach.role}
              </span>
            </div>
            <h3 className="spotlight-chyron-name">{activeCoach.name}</h3>
            <p className="spotlight-chyron-summary">{activeCoach.summary}</p>
          </div>

          <div className="spotlight-chyron-actions">
            <button
              type="button"
              onClick={() => handleBookWithCoach(activeCoach)}
              className="cta-primary cursor-pointer px-[var(--space-6)] py-[var(--space-3)] text-[length:var(--text-xs)] sm:text-[length:var(--text-sm)]"
            >
              <span>{activeCoach.ctaLabel}</span>
              <ArrowRight
                aria-hidden="true"
                style={{ width: "var(--space-4)", height: "var(--space-4)" }}
              />
            </button>
            <span className="spotlight-chyron-meta hud-tabular">
              MORNING &amp; EVENING BATCHES · GLOVES &amp; WRAPS PROVIDED
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
