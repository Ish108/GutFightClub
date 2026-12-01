export interface WireframeTreadmillProps {
  className?: string;
}

export function WireframeTreadmill({ className }: WireframeTreadmillProps) {
  return (
    <svg
      viewBox="0 0 420 260"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {/* Architectural blueprint registration ticks */}
      <g
        stroke="var(--color-tape-gym-border)"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      >
        <line x1="20" y1="226" x2="400" y2="226" />
        <line x1="20" y1="220" x2="20" y2="232" />
        <line x1="400" y1="220" x2="400" y2="232" />
        <line x1="210" y1="222" x2="210" y2="230" />
      </g>

      {/* Rear deck frame & motor hood */}
      <g
        stroke="var(--color-tape-gym-wire)"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      >
        {/* Front motor shroud */}
        <polygon points="74,174 134,174 148,208 66,208" />
        <line x1="82" y1="184" x2="128" y2="184" />
        <line x1="86" y1="194" x2="124" y2="194" />

        {/* Main deck chassis */}
        <polygon points="134,186 356,196 356,210 144,210" />
        {/* Under-deck stabilizer feet */}
        <rect x="82" y="208" width="24" height="18" />
        <rect x="326" y="210" width="22" height="16" />
        <line x1="106" y1="218" x2="326" y2="218" strokeDasharray="4 6" />

        {/* Upright twin console posts */}
        <line x1="94" y1="174" x2="122" y2="62" />
        <line x1="112" y1="174" x2="138" y2="68" />

        {/* Side safety handrails */}
        <polyline points="128,108 188,118 228,136" />
        <polyline points="122,122 178,132 214,148" />
        <line x1="188" y1="118" x2="178" y2="132" />
        <line x1="228" y1="136" x2="214" y2="148" />

        {/* Sterile console head & dead telemetry screen */}
        <polygon points="104,48 164,58 156,90 96,78" />
        <polygon
          points="112,56 154,63 149,81 107,73"
          stroke="var(--color-tape-gym-dim)"
        />
        {/* Monotonous flatline readout inside console */}
        <line
          x1="114"
          y1="67"
          x2="146"
          y2="72"
          stroke="var(--color-tape-gym-ink)"
        />
      </g>

      {/* Running belt top track & roller cylinders */}
      <g
        stroke="var(--color-tape-gym-dim)"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      >
        <circle cx="144" cy="197" r="9" />
        <circle cx="348" cy="203" r="6" />
        <line x1="144" y1="188" x2="348" y2="197" />
        <line x1="144" y1="206" x2="348" y2="209" />
      </g>

      {/* Animated monotonous belt dashes */}
      <line
        x1="148"
        y1="191"
        x2="346"
        y2="200"
        stroke="var(--color-tape-gym-ink)"
        strokeWidth="1.5"
        strokeDasharray="10 6"
        vectorEffect="non-scaling-stroke"
        className="tape-treadmill-belt"
      />

      {/* Secondary perspective inner belt rail */}
      <line
        x1="154"
        y1="195"
        x2="342"
        y2="204"
        stroke="var(--color-tape-gym-wire)"
        strokeWidth="1"
        strokeDasharray="6 10"
        vectorEffect="non-scaling-stroke"
        className="tape-treadmill-belt"
      />

      {/* Minimalist blueprint dimension callout lines */}
      <g
        stroke="var(--color-tape-gym-border)"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      >
        <line x1="66" y1="48" x2="66" y2="226" strokeDasharray="2 4" />
        <line x1="60" y1="48" x2="72" y2="48" />
        <line x1="60" y1="226" x2="72" y2="226" />
      </g>
    </svg>
  );
}
