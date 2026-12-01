export type RoundId = "warm-up" | "technique" | "pads-bags" | "conditioning";

export type RoundIntensity =
  | "IGNITION"
  | "TECHNICAL FOCUS"
  | "PEAK OUTPUT"
  | "FINAL BELL";

export type RoundIntensityTone = "warmup" | "technique" | "peak" | "cooldown";

export interface FirstClassRound {
  readonly id: RoundId;
  readonly code: "RD 01" | "RD 02" | "RD 03" | "RD 04";
  readonly index: "01" | "02" | "03" | "04";
  readonly roundBadge: string;
  readonly timeRange: string;
  readonly clockStart: number;
  readonly clockTarget: number;
  readonly clockDisplay: string;
  readonly minuteLabel: string;
  readonly title: string;
  readonly intensity: RoundIntensity;
  readonly intensityTone: RoundIntensityTone;
  readonly copy: string;
  readonly cues: readonly [string, string, string];
  readonly image: string;
  readonly imageAlt: string;
  readonly offerCallout?: string;
}

export const FIGHT_CLOCK_COPY = {
  sectionHeading: "The 60-Minute Fight Clock — Your First Class",
  eyebrow: "WHAT ACTUALLY HAPPENS · FIRST CLASS SIMULATOR",
  returnGuardLabel: "HARD SCROLL UP TO EXIT CAGE ↑",
  gateStatusLocked: "GATE LOCKED // STEP ON THE MAT",
  gateStatusOpen: "GATE OPEN // ENTERING ROUND 01",
  nextRoundCue: "SCROLL FOR NEXT ROUND ↓",
  offerKickerPrefix: "ROUND ONE.",
  offerKickerAccent: "ON US.",
  offerCtaLabel: "CLAIM ROUND ONE — FREE →",
  offerHref: "#trial",
  phoneLabel: "+91 99585 79939",
  phoneHref: "tel:+919958579939",
  clockInitial: "00:00",
} as const;

export const FIRST_CLASS_ROUNDS: readonly FirstClassRound[] = [
  {
    id: "warm-up",
    code: "RD 01",
    index: "01",
    roundBadge: "ROUND 01 / 04 · 00–10 MIN",
    timeRange: "00:00 – 10:00",
    clockStart: 0,
    clockTarget: 10,
    clockDisplay: "10:00",
    minuteLabel: "00–10 MIN",
    title: "WARM UP & WRAP UP",
    intensity: "IGNITION",
    intensityTone: "warmup",
    copy: "Hand wraps on, joints warm, heart rate up. Coach meets you personally — first-timers get extra attention all class.",
    cues: [
      "HAND WRAPS PROVIDED",
      "JOINT MOBILITY",
      "1-ON-1 COACH INTRO",
    ],
    image: "/images/programs/wrestling.jpg",
    imageAlt:
      "First-class warm up, joint mobility, and hand-wrap prep at Guts Fight Club Champa Gali",
  },
  {
    id: "technique",
    code: "RD 02",
    index: "02",
    roundBadge: "ROUND 02 / 04 · 10–25 MIN",
    timeRange: "10:00 – 25:00",
    clockStart: 10,
    clockTarget: 25,
    clockDisplay: "25:00",
    minuteLabel: "10–25 MIN",
    title: "TECHNIQUE",
    intensity: "TECHNICAL FOCUS",
    intensityTone: "technique",
    copy: "Stance, guard, jab, cross — broken down step by step. No experience assumed, no one rushing you.",
    cues: [
      "STANCE & GUARD",
      "JAB · CROSS BREAKDOWN",
      "ZERO EXPERIENCE NEEDED",
    ],
    image: "/images/programs/boxing.jpg",
    imageAlt:
      "Boxing stance, high guard, and jab-cross coaching breakdown at Guts Fight Club Champa Gali",
  },
  {
    id: "pads-bags",
    code: "RD 03",
    index: "03",
    roundBadge: "ROUND 03 / 04 · 25–45 MIN",
    timeRange: "25:00 – 45:00",
    clockStart: 25,
    clockTarget: 45,
    clockDisplay: "45:00",
    minuteLabel: "25–45 MIN",
    title: "PADS & BAG WORK",
    intensity: "PEAK OUTPUT",
    intensityTone: "peak",
    copy: "Now you hit things. Combos on the pads with your coach, rounds on the bag. This is the part you'll get addicted to.",
    cues: [
      "COACH PAD COMBOS",
      "HEAVY BAG ROUNDS",
      "1 · 2 · HOOK RHYTHM",
    ],
    image: "/images/programs/muay-thai.jpg",
    imageAlt:
      "Coach pad combinations and heavy-bag strike rounds at Guts Fight Club Champa Gali",
  },
  {
    id: "conditioning",
    code: "RD 04",
    index: "04",
    roundBadge: "ROUND 04 / 04 · 45–60 MIN",
    timeRange: "45:00 – 60:00",
    clockStart: 45,
    clockTarget: 60,
    clockDisplay: "60:00",
    minuteLabel: "45–60 MIN",
    title: "CONDITIONING & COOLDOWN",
    intensity: "FINAL BELL",
    intensityTone: "cooldown",
    copy: "Fighter conditioning to empty the tank, then stretch it out. You leave drenched, grinning, and planning your comeback.",
    cues: [
      "FIGHTER CONDITIONING",
      "RECOVERY STRETCH",
      "ROUND ONE · ON US",
    ],
    image: "/images/programs/mma.jpg",
    imageAlt:
      "Final-round fighter conditioning and recovery cooldown at Guts Fight Club Champa Gali",
    offerCallout:
      "One full class — MMA ya Boxing, aap choose karo. Real technique, real sweat, real coaching. Gloves and wraps provided. If you don't walk out buzzing, don't come back. Simple.",
  },
] as const;
