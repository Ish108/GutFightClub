export interface FaqItem {
  readonly id: string;
  readonly number: string;
  readonly category: string;
  readonly question: string;
  readonly answer: string;
  readonly clearedLabel: string;
}

export type FightCardDiscipline =
  | "Boxing"
  | "MMA"
  | "Muay Thai"
  | "Wrestling & S&C"
  | "Both — surprise me";

export type FightCardBatchTime = "Morning" | "Evening";

export type FightCardExperience =
  | "Never trained — total beginner"
  | "Some experience"
  | "I train regularly";

export interface FightCardStep {
  readonly number: string;
  readonly title: string;
  readonly detail: string;
}

export interface FightCardSubmission {
  readonly name: string;
  readonly phone: string;
  readonly discipline: FightCardDiscipline;
  readonly preferredTime: FightCardBatchTime;
  readonly experience: FightCardExperience;
}

export interface FooterNavLink {
  readonly label: string;
  readonly href: string;
}

export const DISCIPLINE_STORAGE_KEY = "guts_selected_discipline" as const;
export const SELECT_DISCIPLINE_EVENT = "guts:select-discipline" as const;

export const WHATSAPP_CLUB_NUMBER = "919958579939" as const;

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "faq-01-hit",
    number: "01",
    category: "SAFETY",
    question: "Will I actually get hit?",
    answer:
      "Not as a beginner, no. Your first classes are technique, pads and bag work — nobody spars until they're trained, ready, and choose to. Sparring is always optional and always protected.",
    clearedLabel: "CLEARED ✓",
  },
  {
    id: "faq-02-beginner",
    number: "02",
    category: "BEGINNERS",
    question: "I've never trained before. Will I embarrass myself?",
    answer:
      "Everyone in the room started at zero — including the coaches. Strict zero-ego policy: beginners get patience, not attitude. By your third class you'll be throwing combos you didn't know you had.",
    clearedLabel: "CLEARED ✓",
  },
  {
    id: "faq-03-fitness",
    number: "03",
    category: "FITNESS",
    question: "I'm not fit enough for this.",
    answer:
      "You get fit by training, not before it. Every drill scales to your level — the coach adjusts intensity for you. You compete with yesterday's you, nobody else.",
    clearedLabel: "CLEARED ✓",
  },
  {
    id: "faq-04-women",
    number: "04",
    category: "INCLUSIVITY",
    question: "Is this for women too?",
    answer:
      "Absolutely — some of the most dedicated people on our mats are women. It's coached, structured training, and honestly there's no better self-defence investment.",
    clearedLabel: "CLEARED ✓",
  },
  {
    id: "faq-05-gear",
    number: "05",
    category: "LOADOUT",
    question: "What do I bring to the free class?",
    answer:
      "Workout clothes and a water bottle. Gloves and wraps are provided for your first class. Just show up 10 minutes early.",
    clearedLabel: "CLEARED ✓",
  },
  {
    id: "faq-06-after",
    number: "06",
    category: "ZERO PRESSURE",
    question: "What happens after the free class?",
    answer:
      "Nothing automatic. Loved it? The team walks you through membership options. Not for you? No follow-up spam — that's a promise.",
    clearedLabel: "CLEARED ✓",
  },
] as const;

export const FIGHT_CARD_DISCIPLINES: readonly FightCardDiscipline[] = [
  "Boxing",
  "MMA",
  "Muay Thai",
  "Wrestling & S&C",
  "Both — surprise me",
] as const;

export const FIGHT_CARD_TIMES: readonly FightCardBatchTime[] = [
  "Morning",
  "Evening",
] as const;

export const FIGHT_CARD_EXPERIENCE: readonly FightCardExperience[] = [
  "Never trained — total beginner",
  "Some experience",
  "I train regularly",
] as const;

export const FIGHT_CARD_STEPS: readonly FightCardStep[] = [
  {
    number: "01",
    title: "01 // FILL YOUR FIGHT CARD",
    detail: "Lock your name, mobile, discipline & preferred batch.",
  },
  {
    number: "02",
    title: "02 // WE CONFIRM ON WHATSAPP / CALL WITHIN 24 HRS",
    detail: "Direct human confirmation from the coaching desk — zero bots.",
  },
  {
    number: "03",
    title: "03 // SHOW UP & THROW HANDS",
    detail: "Gloves & hand wraps waiting for you at Champa Gali.",
  },
] as const;

export const GUTS_BRAND_META = {
  brandName: "GUTS FIGHT CLUB",
  altName: "Guts Boxing & MMA",
  tagline: "NO GUTS NO GLORY",
  logoDarkSrc: "/images/brand/logo-dark-hero.png",
  address:
    "Sultan Sadan, 276, Westend Marg, Champa Gali, Saidulajab, New Delhi 110030",
  shortVenue: "SULTAN SADAN, CHAMPA GALI",
  phoneDisplay: "+91 99585 79939",
  phoneHref: "tel:+919958579939",
  instagramHandle: "@gutsfightclub",
  instagramUrl: "https://www.instagram.com/gutsfightclub",
  mapsUrl:
    "https://maps.google.com/?q=Guts+Boxing+%26+MMA,+Sultan+Sadan,+276,+Westend+Marg,+Saidulajab,+Champa+Gali,+New+Delhi+110030",
  coordsLabel: "28.5186° N · 77.1972° E",
  ticketCode: "GFC-CG-RD01",
} as const;

export const FOOTER_LINKS: readonly FooterNavLink[] = [
  { label: "Arena", href: "#hero" },
  { label: "Tale of the Tape", href: "#tale-of-the-tape" },
  { label: "Programs", href: "#programs" },
  { label: "First 60 Min", href: "#first-class" },
  { label: "Proof", href: "#proof" },
  { label: "Champa Gali Map", href: "#location" },
  { label: "Free Trial", href: "#trial" },
] as const;

export function normalizeDisciplineSelection(
  raw: string | null | undefined
): FightCardDiscipline | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === "boxing" || cleaned === "p1 boxing") return "Boxing";
  if (cleaned === "mma" || cleaned === "p2 mma") return "MMA";
  if (
    cleaned === "muay thai" ||
    cleaned === "muay-thai" ||
    cleaned === "p3 muay thai"
  ) {
    return "Muay Thai";
  }
  if (
    cleaned === "wrestling" ||
    cleaned === "wrestling & s&c" ||
    cleaned === "p4 wrestling"
  ) {
    return "Wrestling & S&C";
  }
  if (cleaned.startsWith("both")) return "Both — surprise me";
  return null;
}

export function buildPlainTrialMessage(card: FightCardSubmission): string {
  return [
    "Hi Guts Fight Club! I want to claim my FREE FIRST CLASS.",
    "",
    `Name: ${card.name.trim()}`,
    `Phone: ${card.phone.trim()}`,
    `Discipline: ${card.discipline}`,
    `Preferred time: ${card.preferredTime}`,
    `Experience: ${card.experience}`,
  ].join("\n");
}

export function buildWhatsAppTrialUrl(card: FightCardSubmission): string {
  const message = buildPlainTrialMessage(card);
  return `https://wa.me/${WHATSAPP_CLUB_NUMBER}?text=${encodeURIComponent(message)}`;
}
