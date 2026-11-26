export type YookProductIconName =
  | "yook-in"
  | "yook-out"
  | "yooklink"
  | "yookswap"
  | "yookpage";

export function YookProductIcon({
  product,
  compact = false,
}: {
  product: YookProductIconName;
  compact?: boolean;
}) {
  return (
    <span
      className={`yp-product-icon yp-product-icon--${product}${compact ? " yp-product-icon--compact" : ""}`}
      aria-hidden="true"
      data-testid={`icon-product-${product}`}
    >
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        {product === "yook-in" && (
          <>
            <rect x="10" y="14" width="44" height="34" rx="5" stroke="currentColor" strokeWidth="3.5" />
            <path d="M11.5 24h41M17 33h12" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="45" cy="44" r="10" fill="white" />
            <path d="m40.5 44 3 3 6-7" stroke="#1479ed" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {product === "yook-out" && (
          <>
            <path d="M12 23h34a5 5 0 0 1 5 5v19H17a5 5 0 0 1-5-5V23Z" stroke="currentColor" strokeWidth="3.5" strokeLinejoin="round" />
            <path d="m13 23 8-8h22l5 8M12 30h16" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M27 37h22m-7-7 7 7-7 7" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {product === "yooklink" && (
          <>
            <path d="m26 39-4 4a9 9 0 0 1-13-13l10-10a9 9 0 0 1 13 0" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <path d="m38 25 4-4a9 9 0 0 1 13 13L45 44a9 9 0 0 1-13 0" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <path d="m23 41 18-18" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          </>
        )}
        {product === "yookswap" && (
          <>
            <path d="M15 27a19 19 0 0 1 32-8l3 3m0-9v9h-9" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M49 37a19 19 0 0 1-32 8l-3-3m0 9v-9h9" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="25" cy="33" r="9" fill="currentColor" />
            <circle cx="42" cy="39" r="9" fill="currentColor" />
            <text x="25" y="37" textAnchor="middle" fill="#f29509" fontFamily="Arial, sans-serif" fontSize="13" fontWeight="700">$</text>
            <text x="42" y="43" textAnchor="middle" fill="#f29509" fontFamily="Arial, sans-serif" fontSize="12" fontWeight="700">€</text>
          </>
        )}
        {product === "yookpage" && (
          <>
            <rect x="10" y="13" width="44" height="38" rx="4" stroke="currentColor" strokeWidth="3.5" />
            <path d="M11.5 23h41" stroke="currentColor" strokeWidth="3.5" />
            <circle cx="17" cy="18" r="1.5" fill="currentColor" />
            <circle cx="23" cy="18" r="1.5" fill="currentColor" />
            <circle cx="29" cy="18" r="1.5" fill="currentColor" />
            <rect x="17" y="31" width="30" height="13" rx="3" stroke="currentColor" strokeWidth="3" />
            <path d="M21 36h9m-9 4h5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </>
        )}
      </svg>
    </span>
  );
}
