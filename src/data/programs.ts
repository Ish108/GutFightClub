export interface ProgramProgressionStats {
  readonly technique: number;
  readonly conditioning: number;
  readonly combatIq: number;
}

export interface ProgramProgressionStep {
  readonly milestone: string;
  readonly rankLabel: string;
  readonly focus: string;
  readonly stats: ProgramProgressionStats;
}

export interface FightProgram {
  readonly id: "boxing" | "mma" | "muay-thai" | "wrestling";
  readonly code: "P1" | "P2" | "P3" | "P4";
  readonly index: string;
  readonly title: string;
  readonly roleTag: string;
  readonly subtitle: string;
  readonly coach: string;
  readonly telemetry: string;
  readonly telemetryItems: readonly string[];
  readonly summary: string;
  readonly image: string;
  readonly imageAlt: string;
  readonly orbitAngleDeg: number;
  readonly moveSequence: readonly string[];
  readonly progression: readonly ProgramProgressionStep[];
  readonly gearLoadout: string;
}

export const AERIAL_STAGE_COPY = {
  roundLabel: "ROUND 03",
  sectionTag: "FIGHT DISCIPLINES",
  coordinates: "28.5186° N · 77.1972° E",
  altitudeInitial: "ALT 120M",
  calloutEyebrow: "ROUND 03",
  calloutHeadline: "CHOOSE YOUR FIGHT STYLE",
  returnGuardLabel: "HARD SCROLL UP TO RETURN TO TALE OF THE TAPE ↑",
  inspectCue: "TAP TO INSPECT →",
  trialCtaLabel: "BOOK FREE TRIAL →",
  trialHref: "#trial",
  lockerCtaLabel: "LOCK THIS PROGRAM →",
  lockerGearStamp: "PROVIDED FREE FOR ROUND ONE",
} as const;

export const FIGHT_PROGRAMS: readonly FightProgram[] = [
  {
    id: "boxing",
    code: "P1",
    index: "01",
    title: "BOXING",
    roleTag: "P1 BOXING",
    subtitle: "PADS · BAGS · FOOTWORK",
    coach: "COACH HARSH & TEAM",
    telemetry: "GLOVES PROVIDED · BEGINNERS WELCOME · MORNING & EVENING",
    telemetryItems: [
      "GLOVES PROVIDED",
      "BEGINNERS WELCOME",
      "MORNING & EVENING",
    ],
    summary:
      "Real boxing stance, guard, footwork, pad combos, and heavy-bag rounds—zero sparring until you choose.",
    image: "/images/programs/boxing.jpg",
    imageAlt:
      "Boxing training session with gloves and pad work at Guts Fight Club Champa Gali",
    orbitAngleDeg: 0,
    moveSequence: ["JAB", "CROSS", "LEAD HOOK", "SLIP"],
    progression: [
      {
        milestone: "WEEK 1",
        rankLabel: "LVL 01 · FOUNDATION",
        focus: "Stance balance, high guard, straight jab-cross mechanics, and hand-wrap fundamentals.",
        stats: { technique: 35, conditioning: 38, combatIq: 32 },
      },
      {
        milestone: "MONTH 1",
        rankLabel: "LVL 02 · CONTENDER",
        focus: "3-to-4 punch pad combinations, defensive slips, and controlled heavy-bag rounds.",
        stats: { technique: 72, conditioning: 74, combatIq: 68 },
      },
      {
        milestone: "MONTH 3",
        rankLabel: "LVL 03 · FIGHTER",
        focus: "Footwork angles, counter-punch timing, and optional supervised technical sparring.",
        stats: { technique: 96, conditioning: 94, combatIq: 92 },
      },
    ],
    gearLoadout: "Hand wraps + 16oz boxing gloves",
  },
  {
    id: "mma",
    code: "P2",
    index: "02",
    title: "MMA",
    roleTag: "P2 MMA",
    subtitle: "STRIKING · GRAPPLING · DEFENSE",
    coach: "COACH CHANDERBHAN & TEAM",
    telemetry: "COMPLETE COMBAT · ZERO EGO · MORNING & EVENING",
    telemetryItems: ["COMPLETE COMBAT", "ZERO EGO", "MORNING & EVENING"],
    summary:
      "Integrated stand-up striking, takedowns, clinch control, and real self-defense coached step by step.",
    image: "/images/programs/mma.jpg",
    imageAlt:
      "Mixed Martial Arts striking and grappling coaching at Guts Fight Club Champa Gali",
    orbitAngleDeg: 90,
    moveSequence: ["FEINT", "LEVEL CHANGE", "CLINCH", "CONTROL"],
    progression: [
      {
        milestone: "WEEK 1",
        rankLabel: "LVL 01 · FOUNDATION",
        focus: "MMA stance, distance management, basic striking combinations, and safe breakfalls.",
        stats: { technique: 32, conditioning: 36, combatIq: 34 },
      },
      {
        milestone: "MONTH 1",
        rankLabel: "LVL 02 · CONTENDER",
        focus: "Linking punches to takedown entries, wall clinch posture, and sprawl defense.",
        stats: { technique: 70, conditioning: 76, combatIq: 72 },
      },
      {
        milestone: "MONTH 3",
        rankLabel: "LVL 03 · FIGHTER",
        focus: "Full-range striking-to-grappling transitions and live positional situational rounds.",
        stats: { technique: 94, conditioning: 95, combatIq: 96 },
      },
    ],
    gearLoadout: "Hand wraps + gloves provided on the mat",
  },
  {
    id: "muay-thai",
    code: "P3",
    index: "03",
    title: "MUAY THAI",
    roleTag: "P3 MUAY THAI",
    subtitle: "8-LIMB STRIKING · CLINCH",
    coach: "GUTS STRIKING COACHES",
    telemetry: "KICKS, KNEES & ELBOWS · ALL LEVELS · CHAMPA GALI",
    telemetryItems: ["KICKS, KNEES & ELBOWS", "ALL LEVELS", "CHAMPA GALI"],
    summary:
      "Authentic Muay Thai conditioning, shin & pad rounds, and crisp technical combinations.",
    image: "/images/programs/muay-thai.jpg",
    imageAlt:
      "Muay Thai pad work, kicks, and 8-limb striking at Guts Fight Club Champa Gali",
    orbitAngleDeg: 180,
    moveSequence: ["TEEP", "ROUND KICK", "KNEE", "ELBOW"],
    progression: [
      {
        milestone: "WEEK 1",
        rankLabel: "LVL 01 · FOUNDATION",
        focus: "Upright Thai stance, push kick (teep), hip-turned roundhouse mechanics, and shield checks.",
        stats: { technique: 34, conditioning: 40, combatIq: 30 },
      },
      {
        milestone: "MONTH 1",
        rankLabel: "LVL 02 · CONTENDER",
        focus: "8-limb pad combinations blending punches, low kicks, knees, and tight guard resets.",
        stats: { technique: 74, conditioning: 78, combatIq: 66 },
      },
      {
        milestone: "MONTH 3",
        rankLabel: "LVL 03 · FIGHTER",
        focus: "Thai clinch frames, sweep timing, and high-output 5-round pad conditioning.",
        stats: { technique: 95, conditioning: 98, combatIq: 90 },
      },
    ],
    gearLoadout: "Hand wraps, gloves & Thai pads provided",
  },
  {
    id: "wrestling",
    code: "P4",
    index: "04",
    title: "WRESTLING & S&C",
    roleTag: "P4 WRESTLING",
    subtitle: "TAKEDOWNS · FIGHTER GAS TANK",
    coach: "GUTS FIGHT TEAM",
    telemetry: "MAT CONTROL · CONDITIONING · BEGINNERS WELCOME",
    telemetryItems: [
      "MAT CONTROL",
      "CONDITIONING",
      "BEGINNERS WELCOME",
    ],
    summary:
      "Explosive wrestling fundamentals, balance, takedown defense, and fighter-grade strength & conditioning.",
    image: "/images/programs/wrestling.jpg",
    imageAlt:
      "Wrestling mat control and fighter strength and conditioning at Guts Fight Club Champa Gali",
    orbitAngleDeg: 270,
    moveSequence: ["STANCE", "SPRAWL", "SINGLE LEG", "FINISH"],
    progression: [
      {
        milestone: "WEEK 1",
        rankLabel: "LVL 01 · FOUNDATION",
        focus: "Low athletic stance, penetration steps, hip-heist movement, and foundational sprawl mechanics.",
        stats: { technique: 33, conditioning: 42, combatIq: 31 },
      },
      {
        milestone: "MONTH 1",
        rankLabel: "LVL 02 · CONTENDER",
        focus: "Single-leg and double-leg entries, underhook battles, and functional fighter conditioning circuits.",
        stats: { technique: 71, conditioning: 82, combatIq: 68 },
      },
      {
        milestone: "MONTH 3",
        rankLabel: "LVL 03 · FIGHTER",
        focus: "Chain wrestling scrambles, top-pressure mat control, and full-round explosive output.",
        stats: { technique: 93, conditioning: 99, combatIq: 91 },
      },
    ],
    gearLoadout: "Clean athletic gear & water bottle — mats ready",
  },
] as const;
