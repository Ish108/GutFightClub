export type ProofMediaType = "video" | "photo" | "upcoming";

export interface ProofMediaItem {
  readonly id: string;
  readonly code: string;
  readonly type: ProofMediaType;
  readonly title: string;
  readonly caption: string;
  readonly discipline: string;
  readonly posterSrc: string;
  readonly videoSrc?: string;
  readonly alt: string;
}

export interface MemberReview {
  readonly id: string;
  readonly index: string;
  readonly name: string;
  readonly role: string;
  readonly initial: string;
  readonly rating: 5;
  readonly disciplineTag: string;
  readonly pullQuote: string;
  readonly quote: string;
}

export interface MapLandmark {
  readonly id: string;
  readonly name: string;
  readonly code: string;
  readonly coords: [number, number];
}

export interface ChampaGaliLocation {
  readonly name: string;
  readonly shortName: string;
  readonly sector: string;
  readonly address: string;
  readonly streetHeader: string;
  readonly phone: string;
  readonly phoneHref: string;
  readonly instagram: string;
  readonly instagramUrl: string;
  readonly mapsUrl: string;
  readonly delhiCenter: [number, number];
  readonly clubCenter: [number, number];
  readonly delhiCoordsLabel: string;
  readonly clubCoordsLabel: string;
  readonly landmarks: readonly MapLandmark[];
}

export const PROOF_MEDIA_ITEMS: readonly ProofMediaItem[] = [
  {
    id: "reel-01",
    code: "REEL 01",
    type: "video",
    title: "TRAINING REEL — PAD & BAG ROUNDS",
    caption: "Live coach pad rounds and heavy bag conditioning inside Champa Gali.",
    discipline: "MMA · BOXING",
    posterSrc: "/videos/training-poster.jpg",
    videoSrc: "/videos/training.mp4",
    alt: "Training reel showing pad work and heavy bag rounds at Guts Fight Club Champa Gali",
  },
  {
    id: "frame-02",
    code: "FRAME 02",
    type: "photo",
    title: "BOXING MITTS WITH COACH",
    caption: "Boxing mitts training with a coach at Guts Fight Club.",
    discipline: "BOXING",
    posterSrc: "/images/programs/boxing.jpg",
    alt: "Boxing mitts training with a coach at Guts Fight Club",
  },
  {
    id: "frame-03",
    code: "FRAME 03",
    type: "photo",
    title: "PAD WORK SESSION",
    caption: "Pad work session at Guts Fight Club — member training with coach.",
    discipline: "MMA",
    posterSrc: "/images/programs/mma.jpg",
    alt: "Pad work session at Guts Fight Club — member training with coach",
  },
  {
    id: "reel-04",
    code: "REEL 04",
    type: "video",
    title: "FIGHT NIGHT ATMOSPHERE",
    caption: "Inside the Guts Fight Club training floor at Sultan Sadan, Westend Marg.",
    discipline: "CHAMPA GALI",
    posterSrc: "/videos/hero-poster.jpg",
    videoSrc: "/videos/hero.mp4",
    alt: "Fight night atmosphere and live mat rounds at Guts Fight Club Champa Gali",
  },
  {
    id: "frame-05",
    code: "FRAME 05",
    type: "photo",
    title: "HEAVY BAG ROUNDS",
    caption: "Member working the heavy bag at Guts Fight Club.",
    discipline: "STRIKING",
    posterSrc: "/images/programs/muay-thai.jpg",
    alt: "Member working the heavy bag at Guts Fight Club",
  },
  {
    id: "frame-06",
    code: "FRAME 06",
    type: "photo",
    title: "MAT WORK & GRAPPLING",
    caption: "Training on the mats at Guts Fight Club.",
    discipline: "GRAPPLING",
    posterSrc: "/images/programs/wrestling.jpg",
    alt: "Training on the mats at Guts Fight Club",
  },
  {
    id: "slot-07",
    code: "SLOT 07",
    type: "upcoming",
    title: "SPARRING ARCHIVE — COMING SOON",
    caption: "Reserved archive slot for upcoming protected sparring footage.",
    discipline: "UPCOMING REEL",
    posterSrc: "/images/programs/mma.jpg",
    alt: "Upcoming sparring archive reel slot at Guts Fight Club",
  },
  {
    id: "slot-08",
    code: "SLOT 08",
    type: "upcoming",
    title: "COACH CORNER — COMING SOON",
    caption: "Reserved archive slot for upcoming corner breakdown reels.",
    discipline: "UPCOMING REEL",
    posterSrc: "/images/programs/boxing.jpg",
    alt: "Upcoming coach corner reel slot at Guts Fight Club",
  },
] as const;

export const MEMBER_REVIEWS: readonly MemberReview[] = [
  {
    id: "mohak-kashyap",
    index: "01",
    name: "Mohak Kashyap",
    role: "Member",
    initial: "M",
    rating: 5,
    disciplineTag: "COMPETITION · SELF-DEFENSE · FITNESS",
    pullQuote: "Truly feels like a second home.",
    quote:
      "Joining this academy has been the best decision I ever made. The coaches are highly skilled, push you beyond your limits, and at the same time make sure you grow with proper technique and discipline. Whether you want to compete, learn self-defense, or just get fitter and stronger, this place gives you everything. Truly feels like a second home.",
  },
  {
    id: "rudra-mishra",
    index: "02",
    name: "Rudra Mishra",
    role: "Member",
    initial: "R",
    rating: 5,
    disciplineTag: "BOXING · MMA · MUAY THAI · WRESTLING",
    pullQuote: "Top notch equipment and environment with full positive vibes.",
    quote:
      "The gym is very well built, top facilities and best training is given for several combat sports like boxing, MMA, muay thai, wrestling and gymnastics. All thanks to Harsh bhaiya for opening such a wonderful gym where you can learn how to fight and self defense for yourself. Top notch equipment and environment with full positive vibes.",
  },
  {
    id: "krishna-mishra",
    index: "03",
    name: "Krishna Mishra",
    role: "Member",
    initial: "K",
    rating: 5,
    disciplineTag: "BEGINNERS TO PROS · MINDSET",
    pullQuote: "Feels like family here.",
    quote:
      "Best academy to build strength, discipline, and real fighting skills. Feels like family here. Perfect place for beginners to pros — technique, fitness, and mindset all covered.",
  },
  {
    id: "pooja-dutt",
    index: "04",
    name: "Pooja Dutt",
    role: "Member",
    initial: "P",
    rating: 5,
    disciplineTag: "BOXING · WORKOUT ENVIRONMENT",
    pullQuote: "Best place for boxing.",
    quote:
      "Best place for boxing. They have best coaches and workout environment. 😇",
  },
  {
    id: "vishal-tawar",
    index: "05",
    name: "Vishal Tawar",
    role: "Member",
    initial: "V",
    rating: 5,
    disciplineTag: "MMA & BOXING",
    pullQuote: "Best place for MMA & boxing.",
    quote: "Best place for MMA & boxing. ❣️",
  },
] as const;

export const REVIEWS_SECTION_COPY = {
  eyebrow: "REAL MEMBERS, REAL WORDS",
  heading: "WHAT THE MAT SAYS ABOUT US.",
  plaqueScore: "5.0",
  plaqueLabel: "RATED BY OUR MEMBERS",
  verifiedLabel: "VERIFIED MEMBER",
  prevLabel: "PREV",
  nextLabel: "NEXT",
} as const;

export const CHAMPA_GALI_LOCATION: ChampaGaliLocation = {
  name: "Guts Fight Club (Guts Boxing & MMA)",
  shortName: "GUTS FIGHT CLUB",
  sector: "CHAMPA GALI",
  address:
    "Sultan Sadan, 276, Westend Marg, Champa Gali, Saidulajab, New Delhi 110030",
  streetHeader: "SULTAN SADAN, 276, WESTEND MARG",
  phone: "+91 99585 79939",
  phoneHref: "tel:+919958579939",
  instagram: "@gutsfightclub",
  instagramUrl: "https://www.instagram.com/gutsfightclub",
  mapsUrl:
    "https://maps.google.com/?q=Guts+Boxing+%26+MMA,+Sultan+Sadan,+276,+Westend+Marg,+Saidulajab,+Champa+Gali,+New+Delhi+110030",
  delhiCenter: [77.209, 28.6139],
  clubCenter: [77.1972, 28.5186],
  delhiCoordsLabel: "28.6139° N · 77.2090° E",
  clubCoordsLabel: "28.5186° N · 77.1972° E",
  landmarks: [
    {
      id: "saket-metro",
      name: "Saket Metro Station",
      code: "METRO · YELLOW LINE",
      coords: [77.2015, 28.5206],
    },
    {
      id: "champa-gali-lane",
      name: "Champa Gali Lane",
      code: "LANDMARK · WESTEND MARG",
      coords: [77.1965, 28.5192],
    },
  ],
};

export const MAP_SECTION_COPY = {
  eyebrow: "FIND THE MAT · SOUTH DELHI",
  heading: "CHAMPA GALI, NEW DELHI.",
  subcopy:
    "Minutes from Saket Metro on Westend Marg. Walk in for Round One — gloves and hand wraps are waiting on the mat.",
  overviewHudTitle: "NEW DELHI // CLICK MAP TO LOCK CHAMPA GALI",
  overviewCta: "LOCATE GUTS FIGHT CLUB →",
  flyingHudTitle: "ACQUIRING TARGET // WESTEND MARG · CHAMPA GALI",
  lockedHudTitle: "TARGET LOCKED // SULTAN SADAN, 276, WESTEND MARG",
  replayLabel: "REPLAY FLY-IN ↺",
  openMapsLabel: "OPEN IN GOOGLE MAPS →",
  markerCallout: "GUTS FIGHT CLUB // CHAMPA GALI",
  radarLabel: "SOUTH DELHI SECTOR",
  fallbackBadge: "TACTICAL VECTOR FALLBACK // SOUTH DELHI",
} as const;
