export type YookFeatureIconName = "operations" | "verification" | "complete";

export function YookFeatureIcon({
  kind,
  compact = false,
  className = "",
}: {
  kind: YookFeatureIconName;
  compact?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`yp-product-icon yp-feature-brand-icon--${kind}${compact ? " yp-product-icon--compact" : ""}${className ? ` ${className}` : ""}`}
      aria-hidden="true"
      data-testid={`icon-feature-${kind}`}
    >
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        {kind === "operations" && (
          <>
            <circle cx="32" cy="33" r="19" stroke="currentColor" strokeWidth="4" />
            <path d="M32 21v13l9 5" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M15 13v10h10M49 53V43H39" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {kind === "verification" && (
          <>
            <path d="M32 10 50 17v14c0 12-7 20-18 24-11-4-18-12-18-24V17l18-7Z" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
            <path d="m23 31 6 6 13-14" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {kind === "complete" && (
          <>
            <rect x="11" y="13" width="42" height="38" rx="5" stroke="currentColor" strokeWidth="4" />
            <path d="M12 24h40" stroke="currentColor" strokeWidth="4" />
            <circle cx="20" cy="19" r="1.5" fill="currentColor" />
            <circle cx="26" cy="19" r="1.5" fill="currentColor" />
            <path d="M20 33h15M20 41h9m10 0 4 4 7-8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
      </svg>
    </span>
  );
}
