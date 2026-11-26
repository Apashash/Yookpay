---
name: Hostinger Node.js build packaging
description: YookPay's Hostinger monorepo build and publication settings.
---

**Rule:** For YookPay's Hostinger Node.js Git deployment, explicitly set both the application root and publication output directory to `.` when deploying the repository-root Express app.

**Why:** An automatic build from `main` compiled successfully but failed during publication with `package.json file not found` while both settings were null. Setting both to `.` and rebuilding completed successfully.

**How to apply:** After changing Hostinger's Node.js build settings, confirm the stored root/output directories and wait for the build state to become completed. Check `/healthz` on each configured domain.
