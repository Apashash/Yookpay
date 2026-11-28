---
name: Hostinger runtime dependencies
description: Dependency placement for the YookPay Node.js bundle deployed from the monorepo root.
---

Any Node.js package externalized from the API bundle and loaded by `dist/index.cjs` must be declared in the workspace root `package.json`, in addition to the API package manifest when useful for local development.

**Why:** Hostinger installs production dependencies from the monorepo root and starts the built entry file there. A dependency declared only by a workspace package can be missing at runtime when the bundle leaves it external, causing the Node.js process to fail during startup.

**How to apply:** Check the API build's external package list against root production dependencies before deploying, then verify the live health endpoint after the build.
