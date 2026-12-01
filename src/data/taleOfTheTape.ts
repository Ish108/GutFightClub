export interface TaleOfTheTapeRound {
  readonly id: string;
  readonly index: string;
  readonly roundNumber: number;
  readonly category: string;
  readonly gymText: string;
  readonly gutsText: string;
  readonly hudTag: string;
  readonly score: string;
  readonly gymMeterPct: number;
  readonly gutsMeterPct: number;
  readonly gymStatus: string;
  readonly gutsStatus: string;
}

export const TALE_OF_THE_TAPE_ROUNDS: readonly TaleOfTheTapeRound[] = [
  {
    id: "round-01-what-you-learn",
    index: "01",
    roundNumber: 1,
    category: "WHAT YOU LEARN",
    gymText: "How to use machines",
    gutsText: "How to actually fight",
    hudTag: "+REAL SKILL",
    score: "10–9 GUTS",
    gymMeterPct: 43,
    gutsMeterPct: 34,
    gymStatus: "AUTO-PILOT",
    gutsStatus: "WARMING UP",
  },
  {
    id: "round-02-whos-coaching-you",
    index: "02",
    roundNumber: 2,
    category: "WHO'S COACHING YOU",
    gymText: "Nobody / YouTube",
    gutsText: "Coaches in every class",
    hudTag: "100% COACHED",
    score: "10–9 GUTS",
    gymMeterPct: 36,
    gutsMeterPct: 48,
    gymStatus: "NO CORNER",
    gutsStatus: "DIALED IN",
  },
  {
    id: "round-03-cardio",
    index: "03",
    roundNumber: 3,
    category: "CARDIO",
    gymText: "Staring at a wall",
    gutsText: "Pads, bags & drills",
    hudTag: "FIGHTER GAS TANK",
    score: "10–9 GUTS",
    gymMeterPct: 29,
    gutsMeterPct: 62,
    gymStatus: "FADING",
    gutsStatus: "DIALED IN",
  },
  {
    id: "round-04-confidence",
    index: "04",
    roundNumber: 4,
    category: "CONFIDENCE",
    gymText: "Looks good in mirror",
    gutsText: "Can handle yourself",
    hudTag: "REAL CONFIDENCE",
    score: "10–9 GUTS",
    gymMeterPct: 22,
    gutsMeterPct: 76,
    gymStatus: "FADING",
    gutsStatus: "LOCKED IN",
  },
  {
    id: "round-05-community",
    index: "05",
    roundNumber: 5,
    category: "COMMUNITY",
    gymText: "Headphones & silence",
    gutsText: "Training partners who push you",
    hudTag: "ZERO EGO",
    score: "10–9 GUTS",
    gymMeterPct: 15,
    gutsMeterPct: 90,
    gymStatus: "JANUARY ONLY",
    gutsStatus: "FIGHT READY",
  },
  {
    id: "round-06-do-you-show-up",
    index: "06",
    roundNumber: 6,
    category: "DO YOU SHOW UP?",
    gymText: "January only",
    gutsText: "You'll count hours till next class",
    hudTag: "BUILT TO LAST",
    score: "10–9 GUTS",
    gymMeterPct: 8,
    gutsMeterPct: 100,
    gymStatus: "JANUARY ONLY",
    gutsStatus: "FIGHT READY",
  },
] as const;

export const TAPE_METER_INITIAL = {
  gymPct: 50,
  gymStatus: "IDLE",
  gutsPct: 20,
  gutsStatus: "WARMING UP",
  roundReadout: "01–06",
} as const;

export const TAPE_STAGE_COPY = {
  gymCornerLabel: "REGULAR GYM // AUTO-PILOT",
  gymCornerShort: "REGULAR GYM",
  gymCornerDetail: "// AUTO-PILOT",
  gymHeadline: "DEAD ZONE",
  gymCallouts: ["Machines", "Headphones", "January Only"] as const,
  gutsCornerLabel: "GUTS FIGHT CLUB // REAL FIGHTERS",
  gutsCornerShort: "GUTS FIGHT CLUB",
  gutsCornerDetail: "// REAL FIGHTERS",
  gutsHeadline: "LIVE ARENA",
  gutsCallouts: [
    "Pads & Bags",
    "Coaches Every Class",
    "Zero Ego",
  ] as const,
  verdictStamp: "DECISION: UNANIMOUS",
  verdictScorecard: "OFFICIAL SCORECARD // 6–0 GUTS FIGHT CLUB · CHAMPA GALI",
  ctaTitleLead: "ROUND ONE.",
  ctaTitleAccent: "ON US.",
  ctaSubcopy:
    "One full 60-minute class — Boxing or MMA. Gloves and wraps provided.",
  ctaPrimaryLabel: "CLAIM ROUND ONE — FREE",
  ctaPrimaryHref: "#trial",
  phoneDisplay: "+91 99585 79939",
  phoneHref: "tel:+919958579939",
} as const;
