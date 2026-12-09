---
name: YookPay visual reference
description: User-approved direction for YookPay light and dark visual styling
---

The user wants the same colors, light/dark themes, typography style, and icons as their two financial-dashboard reference images.

**Why:** The user explicitly requested this appearance across the site, not only on the dashboard.

**How to apply:** Use neutral white/light-gray surfaces in light mode, black/charcoal in dark mode, and pale lime highlights. Preserve readable contrast and actual operator branding. The references are `attached_assets/IMG_2197_1795135111158.jpeg` and `attached_assets/IMG_2198_1795135111158.jpeg`; inspect them rather than assuming exact font identification from a screenshot.

The icon request means matching the compact, partly filled pictograms and their small gray/lime backgrounds, not merely adjusting outline stroke widths.

**Why:** The user explicitly called out the icons after the first theme update had only unified stroke thickness.

**How to apply:** Preserve recognizable action meanings and readable contrast in both themes; do not describe outline-only tweaks as matching the reference icons.

Check route-specific accents as well as the shared theme before describing a theme update as site-wide.

**Why:** The user found the exchange page still using its old cyan/blue styling after the shared theme was updated.

**How to apply:** Audit tabs, payment-method branches, pending screens, and administrator views for hardcoded decorative colors. Preserve operator identities, meaningful status colors, and code syntax highlighting.

The user also provided a PayDunya landing-page recording as a typography reference and wants one consistent Poppins font across YookPay. This reference does not authorize changing YookPay's established colors or copying PayDunya's branding.

**Why:** The user explicitly said not to change the colors.

**How to apply:** Use the shared font token for Poppins, while preserving YookPay's existing neutral, charcoal, and pale-lime palette in light and dark themes.

The landing page should use real country flags and show operator logos in large circular badges like the reference. Use solid color sections instead of gradients, keep Poppins across the landing, user, and admin areas, and make mobile elements slightly larger than the last revision. Do not add decorative dashes before eyebrow labels.

**Why:** The user explicitly requested these corrections after reviewing the mobile landing page.

**How to apply:** Reuse YookPay's country metadata and operator assets across shared selectors and admin views. Preserve the neutral, charcoal, and pale-lime palette, and use flat fills rather than color gradients.

**Copy-only landing edits**

When the user asks to replace landing-page text, preserve the existing page structure, CSS, typography, operator logos, and icons. Do not add sections or redesign the page unless explicitly requested.

**Why:** The user corrected an over-broad landing redesign that changed layout, operator icons, and typography when they wanted copy replaced.

**How to apply:** Treat text-replacement requests as copy-only. Make changes to wording and factual content in the existing elements, then compare the preview against the pre-edit layout.

The user wants the landing page's responsive behavior and motion to take inspiration from PayDunya without copying its brand, content, or media.

**Why:** The user asked to match the way PayDunya adapts to screen sizes and animates its page, while keeping YookPay's identity.

**How to apply:** Use behavior patterns such as a mobile menu, scroll reveals, and restrained hover motion; preserve YookPay's colors and typography, and respect reduced-motion settings.

The user wants pure-white light surfaces on the landing page and user dashboard, like the PayDunya reference, while retaining YookPay's own copy and visual identity.

**Why:** The user called out the current warm off-white background and asked for PayDunya-like typography across these two surfaces.

**How to apply:** Keep regular text in Poppins, make only these light-theme surfaces pure white, and preserve the existing dark theme and YookPay accent colors.

The user wants every YookPay page to follow the PayDunya screenshots' typography scale and card/section styling, while keeping YookPay colors.

**Why:** The user explicitly requested the reference styling across all pages and said not to change the palette.

**How to apply:** Update shared type tokens and UI primitives first, then account for route-specific styles such as the landing and legal pages. Do not copy PayDunya's branding, text, or colors.

## API documentation reference

For YookPay API docs, match the Afribapay references' system-sans typography, compact heading/body scale, charcoal text, light header, hamburger/logo, and “Documentation Settings” dropdown. Keep the documentation body uniform and neutral: no colored cards or blocks, decorative icons, or emojis; use real thin-bordered tables where structured data needs columns. Keep dark syntax-highlighted code panels with a language chip, copy control, and line-wrap toggle. Start with every sidebar group collapsed and expand a group only after a click. The settings should expose the production environment, double/single-column layout, theme, and all 31 sample variants: C# HttpClient/RestSharp, cURL, Dart http, Go, raw HTTP, Java OkHttp/Unirest, JavaScript Fetch/jQuery/XHR, C libcurl, Node Axios/Native/Request/Unirest, Objective-C NSURLSession, OCaml Cohttp, PHP cURL/Guzzle/HTTP_Request2/pecl_http, PowerShell RestMethod, Python http.client/Requests, R httr/RCurl, Ruby Net::HTTP, Shell Httpie/wget, and Swift URLSession. Keep YookPay's logo, API content, and semantics; do not copy Afribapay branding or provider text. Do not show login or registration buttons in the documentation header.

**Why:** The user explicitly asked for the documentation typography, text colors, settings, and header to match Afribapay, without decorative backgrounds, icons, emojis, login, or registration buttons.

**How to apply:** Use functional collapsed folder navigation, method labels, language-specific request examples, syntax-highlighted code controls, and the theme toggle. Never encourage embedding merchant API keys in browser or mobile app bundles.
