"use client";

import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import {
  isSoundMuted,
  subscribeSoundMute,
  toggleSoundMuted,
} from "@/lib/soundManager";

export function SoundToggleButton() {
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    setMuted(isSoundMuted());
    return subscribeSoundMute(setMuted);
  }, []);

  return (
    <button
      type="button"
      onClick={() => toggleSoundMuted()}
      aria-pressed={muted}
      aria-label={muted ? "Unmute arena sound effects" : "Mute arena sound effects"}
      title={muted ? "Unmute SFX" : "Mute SFX"}
      className="hud-tabular inline-flex cursor-pointer items-center uppercase transition-colors hover:border-[var(--color-red)] hover:text-[var(--color-white)]"
      style={{
        gap: "var(--space-2)",
        paddingBlock: "var(--space-1)",
        paddingInline: "var(--space-3)",
        backgroundColor: "var(--color-surface-card)",
        border: "var(--border-hairline) solid var(--color-border-dark-strong)",
        borderRadius: "var(--radius-sharp)",
        fontFamily: "var(--font-cond)",
        fontSize: "var(--text-micro)",
        fontWeight: "var(--weight-bold)",
        letterSpacing: "var(--tracking-hud)",
        color: muted ? "var(--color-text-dark-muted)" : "var(--color-canvas)",
        transitionDuration: "var(--dur-fast)",
      }}
    >
      {muted ? (
        <VolumeX
          aria-hidden="true"
          style={{
            width: "var(--space-4)",
            height: "var(--space-4)",
            color: "var(--color-text-dark-muted)",
          }}
        />
      ) : (
        <Volume2
          aria-hidden="true"
          style={{
            width: "var(--space-4)",
            height: "var(--space-4)",
            color: "var(--color-red)",
          }}
        />
      )}
      <span className="hidden lg:inline">{muted ? "SFX OFF" : "SFX ON"}</span>
    </button>
  );
}
