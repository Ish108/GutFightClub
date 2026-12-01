const MANIFESTO_ITEMS = [
  "NO TREADMILLS",
  "NO MIRRORS-ONLY MUSCLES",
  "NO EGO",
  "REAL COACHES",
  "REAL SKILLS",
  "GLOVES PROVIDED",
];

export function ManifestoTicker() {
  const repeated = [...MANIFESTO_ITEMS, ...MANIFESTO_ITEMS];

  return (
    <div className="manifesto-ticker" aria-hidden="true">
      <div className="manifesto-ticker-track">
        {[0, 1].map((groupIdx) => (
          <div
            key={groupIdx}
            className="flex shrink-0 items-center font-[family-name:var(--font-cond)] text-[length:var(--text-sm)] font-[var(--weight-semibold)] uppercase tracking-[var(--tracking-hud)] text-[var(--color-grey)]"
          >
            {repeated.map((item, idx) => (
              <span
                key={`${groupIdx}-${idx}`}
                className="inline-flex items-center"
              >
                <span className="px-[var(--space-4)]">{item}</span>
                <span className="text-[var(--color-red)]">●</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
