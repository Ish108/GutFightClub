import type { Metadata } from "next";
import { Anton, Barlow, Barlow_Condensed } from "next/font/google";
import type { ReactNode } from "react";
import { SmoothScrollProvider } from "@/components/providers/SmoothScrollProvider";
import "./globals.css";

const anton = Anton({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
});

const barlowCondensed = Barlow_Condensed({
  weight: ["500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-cond",
});

const barlow = Barlow({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://gutsfightclub.com"),
  title: "Round One Free — Guts Fight Club | MMA & Boxing Training",
  description:
    "Train real MMA and Boxing in Champa Gali, Saket, New Delhi. Beginner-friendly coaching by Coach Harsh and Coach Chanderbhan. Your first full 60-minute class is free.",
  keywords: [
    "Guts Fight Club",
    "MMA training New Delhi",
    "Boxing gym Champa Gali",
    "Saket boxing classes",
    "MMA classes South Delhi",
    "Free trial boxing class Delhi",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://gutsfightclub.com",
    siteName: "Guts Fight Club",
    title: "Round One Free — Guts Fight Club | MMA & Boxing Training",
    description:
      "Stop working out. Start fighting. Real MMA and Boxing coaching in Champa Gali, New Delhi. Claim your free Round One trial class.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Round One Free — Guts Fight Club | MMA & Boxing Training",
    description:
      "Real MMA and Boxing coaching in Champa Gali, New Delhi. Zero ego. Round One is on us.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "SportsActivityLocation",
  name: "Guts Fight Club",
  description:
    "MMA and Boxing training gym in Champa Gali, Saket, New Delhi offering beginner-friendly and fighter-level coaching. First class free.",
  url: "https://gutsfightclub.com",
  telephone: "+91-99585-79939",
  sport: ["Boxing", "Mixed Martial Arts"],
  address: {
    "@type": "PostalAddress",
    streetAddress: "Champa Gali, Lane 3, Saidulajab, Saket",
    addressLocality: "New Delhi",
    addressRegion: "DL",
    postalCode: "110030",
    addressCountry: "IN",
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: 28.5186,
    longitude: 77.1972,
  },
  aggregateRating: {
    "@type": "AggregateRating",
    ratingValue: "5.0",
    bestRating: "5",
    ratingCount: "50",
  },
};

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html
      lang="en"
      className={`${anton.variable} ${barlowCondensed.variable} ${barlow.variable}`}
    >
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <SmoothScrollProvider>{children}</SmoothScrollProvider>
      </body>
    </html>
  );
}
