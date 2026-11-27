---
name: API client typecheck output
description: Why YookPay's web typecheck may fail before reaching changed UI code.
---

The API-client package can have build metadata while its declaration output is missing, so a regular TypeScript project build may skip generating declarations. A forced build currently fails because source imports end in `.ts` while the package TypeScript config does not allow those extensions.

**Why:** Web typecheck reports TS6305 for the missing API-client declaration; forcing its project build reports TS5097 on `.ts` import paths.

**How to apply:** When web typecheck stops at TS6305, distinguish this package output/config issue from errors in the changed UI. The application build can still be used to validate React/Vite compilation.
