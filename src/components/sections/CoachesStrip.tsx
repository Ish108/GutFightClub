import Image from "next/image";
import { ArrowRight } from "lucide-react";

interface CoachProfile {
  readonly id: string;
  readonly name: string;
  readonly discipline: string;
  readonly role: string;
  readonly summary: string;
  readonly focus: readonly string[];
  readonly imageSrc: string;
  readonly imageAlt: string;
}

const COACHES: readonly CoachProfile[] = [
  {
    id: "coach-harsh",
    name: "COACH HARSH",
    discipline: "BOXING",
    role: "CO-FOUNDER · BOXING & FOOTWORK",
    summary:
      "Teaches real boxing stance, guard, footwork, and pad combinations from Day One. Beginners get hands-on attention every round — zero ego, zero guesswork.",
    focus: ["Stance & Guard", "Coach Pad Combos", "Heavy Bag Rounds"],
    imageSrc: "/images/hero/harsh.png",
    imageAlt: "Coach Harsh — Boxing Coach at Guts Fight Club, Champa Gali",
  },
  {
    id: "coach-chanderbhan",
    name: "COACH CHANDERBHAN",
    discipline: "MMA",
    role: "CO-FOUNDER · MMA & GRAPPLING",
    summary:
      "Bridges striking, clinch, takedowns, and fighter conditioning into practical sessions built for complete beginners and serious athletes alike.",
    focus: ["Striking & Clinch", "Takedowns & Mat Work", "Fighter Conditioning"],
    imageSrc: "/images/hero/chanderbhan.png",
    imageAlt: "Coach Chanderbhan — MMA Coach at Guts Fight Club, Champa Gali",
  },
] as const;

export function CoachesStrip() {
  return (
    <section
      id="coaches"
      aria-labelledby="coaches-heading"
      className="coaches-band"
    >
      <div className="coaches-inner">
        <header className="coaches-header">
          <div className="coaches-header-copy">
            <p className="eyebrow">REAL COACHES · ZERO EGO</p>
            <h2 id="coaches-heading" className="coaches-heading">
              TRAIN WITH FIGHTERS,{" "}
              <span className="text-[var(--color-red)]">NOT INFLUENCERS.</span>
            </h2>
          </div>

          <a href="#fight-card" className="coaches-cta no-underline">
            <span>TRAIN WITH US — ROUND ONE FREE</span>
            <ArrowRight
              aria-hidden="true"
              style={{ width: "var(--space-4)", height: "var(--space-4)" }}
            />
          </a>
        </header>

        <div className="coaches-grid">
          {COACHES.map((coach) => (
            <article key={coach.id} className="coach-card">
              <div className="coach-portrait-wrap">
                <Image
                  src={coach.imageSrc}
                  alt={coach.imageAlt}
                  fill
                  sizes="(max-width: 768px) 92vw, 44vw"
                  className="coach-portrait-img"
                />
                <div className="coach-portrait-scrim" aria-hidden="true" />
                <span className="coach-discipline-badge hud-tabular">
                  {coach.discipline}
                </span>
              </div>

              <div className="coach-body">
                <p className="coach-role hud-tabular">{coach.role}</p>
                <h3 className="coach-name">{coach.name}</h3>
                <p className="coach-summary">{coach.summary}</p>
                <ul className="coach-focus-list" aria-label={`${coach.name} coaching focus`}>
                  {coach.focus.map((item) => (
                    <li key={item} className="coach-focus-item hud-tabular">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>

        <p className="coaches-schedule-note hud-tabular">
          MORNING &amp; EVENING BATCHES AT CHAMPA GALI · GLOVES &amp; HAND WRAPS PROVIDED · FIRST 60-MIN CLASS FREE
        </p>
      </div>
    </section>
  );
}
