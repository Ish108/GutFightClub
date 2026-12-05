import { Topbar } from "@/components/layout/Topbar";
import { MobileStickyBar } from "@/components/layout/MobileStickyBar";
import { WalkoutIntro } from "@/components/hero/WalkoutIntro";
import { DimensionalRiftOverlay } from "@/components/transitions/DimensionalRiftOverlay";
import { HeroSection } from "@/components/sections/HeroSection";
import { TaleOfTheTapeSection } from "@/components/sections/TaleOfTheTapeSection";
import { AerialTurntableStage } from "@/components/sections/AerialTurntableStage";
import { OctagonFightClockSection } from "@/components/sections/OctagonFightClockSection";
import { ProofShowcaseSection } from "@/components/sections/ProofShowcaseSection";
import { FinalShowdownSection } from "@/components/sections/FinalShowdownSection";

export default function HomePage() {
  return (
    <>
      <WalkoutIntro />
      <DimensionalRiftOverlay />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-0 focus:left-0"
        style={{
          zIndex: "var(--z-modal)",
          backgroundColor: "var(--color-red)",
          color: "var(--color-white)",
          paddingBlock: "var(--space-2)",
          paddingInline: "var(--space-4)",
          fontFamily: "var(--font-cond)",
          fontSize: "var(--text-sm)",
          fontWeight: "var(--weight-bold)",
          letterSpacing: "var(--tracking-hud)",
          textTransform: "uppercase",
        }}
      >
        Skip to main content
      </a>

      <Topbar />

      <main id="main-content">
        <HeroSection />

        <TaleOfTheTapeSection />

        <AerialTurntableStage />

        <div className="hazard-stripe hazard-stripe-animated" aria-hidden="true" />

        <OctagonFightClockSection />

        <div className="hazard-stripe hazard-stripe-animated" aria-hidden="true" />

        <ProofShowcaseSection />

        <div className="hazard-stripe hazard-stripe-animated" aria-hidden="true" />

        <FinalShowdownSection />
      </main>

      <MobileStickyBar />
    </>
  );
}
