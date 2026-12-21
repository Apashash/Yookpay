---
name: YookPay Hostinger deployment
description: Production deployment source and safe update procedure.
---

YookPay production is a Hostinger Node.js app built from the GitHub `main` branch. Pushing an approved commit to `main` starts the build, publication, and application restart.

Production is managed in Hostinger hPanel, not Plesk. Use Hostinger's Node.js and GitHub deployment settings for production instructions.

**Why:** The workspace can be checked out on a task branch while local `main` is stale; `git push origin main` may target an outdated commit instead of the approved changes. Hostinger's automatic clone can also fail even when the repository and branch are valid, while an explicit Node.js Git build can succeed.

**How to apply:** Before publishing, verify Hostinger's source branch and deployed commit, confirm the intended commit fast-forwards the remote production branch, push the exact approved commit as `HEAD:main`, then verify the completed build and live HTTP responses. Avoid starting a second Hostinger deployment if the push already triggered one. Hostinger's Node.js environment-variable API replaces the entire set, while list responses mask values; do not use it for a partial update. If cloning fails repeatedly, verify the repository access and use an explicit Node.js Git build with the verified installation rather than force-pushing.

The YookPay Hostinger root, API, backoffice, admin, and payment subdomains currently share the same `public_html` directory. A successful build from one domain can publish the shared files for all of them, but restart any separate Node.js app whose own automatic build failed.

**Why:** A production push triggered one clone failure and one successful build. The successful build updated the shared public root, after which restarting the other app and checking each live domain verified the release without starting a duplicate build.

**How to apply:** Recheck Hostinger's domain-to-directory mapping before each release. If builds for shared-root sites disagree, confirm the successful build used the intended commit, then restart and probe the affected app instead of racing a second build.

Hostinger's Node.js Git build can recreate or re-enable Git auto-deployment on the builder domain. For a GitHub Actions-controlled single build, update the full Git auto-deployment settings with `is_enabled: false` after each build, then read them back to verify the setting.

**Why:** Deleting auto-deployment settings before a build did not prevent Hostinger from restoring them during the Git build, which could cause a duplicate build on the next push.

**How to apply:** Preserve the verified installation, repository, branch, and directory when setting `is_enabled` to false. Verify it remains false before restarting the applications.

Hostinger's connected Git deployment path requires an active GitHub installation and enables Git auto-deployment for the site. When the low-level Node.js build endpoint returns 404, the connected Git deployment can still build the selected branch; remove its auto-deployment settings after the successful build to restore the single-trigger release policy.

**Why:** On 2026-12-20, the low-level build endpoint returned 404, while the connected Git deployment succeeded after GitHub was reconnected. That deployment re-enabled auto-deployment, which was removed after publishing.

**How to apply:** Confirm an active GitHub installation before using the connected Git deployment, verify its built commit, then remove auto-deployment settings after completion and verify they are absent.

Hostinger can finish both builds while GitHub Actions fails its five-minute post-restart health checks; probes from Replit may still return HTTP 200.

**Why:** On 2026-12-21 both app builds and restarts completed, but GitHub Actions timed out on its public probes while checks from Replit returned HTTP 200.

**How to apply:** When a release fails only at its post-restart probes, confirm the build commit, completed states, and disabled auto-deployment, then probe every public host from an independent client. Do not start another build before establishing the live state.

Hostinger Node.js runtime log queries may return the Pino message without its separate structured context fields. For webhook diagnosis, include a safe finite failure code in the message itself.

**Why:** A production webhook failure log contained the event context in code, but the Hostinger log response did not expose those fields for correlation.

**How to apply:** Log non-sensitive diagnostic codes in the message for webhook processing failures; keep secrets, signatures, and full payloads out of logs.

Hostinger's account API can list MySQL databases but does not expose their tables or run SQL; Node.js environment-variable values are masked. For a schema check, use a dedicated `HOSTINGER_MYSQL_DATABASE_URL` Replit Secret for a narrowly scoped, read-only `INFORMATION_SCHEMA` query. Never print the connection URL. Apply production DDL only after a recoverable Hostinger backup is confirmed.

**Why:** Database presence in hPanel does not prove that required application tables exist, and applying a non-idempotent migration twice can fail partway through.

**How to apply:** Check the exact required table names before deployment. If a migration is needed, verify backup availability, confirm the target schema, then apply only the approved one-time migration and verify its tables before pushing code that depends on them.

Replit's workspace Git safeguard can stop `deploy.sh` after its production build succeeds but before it stages or pushes files. After an approved release, resume only the blocked Git write with `DANGEROUSLY_ALLOW_GIT=1`, review the staged build outputs, and avoid rebuilding when the completed artifacts are still present.

**Why:** The safeguard blocked Git index modification after the full build had already completed, leaving the generated production assets available locally.

**How to apply:** Confirm the branch, remote `main`, working tree, and staged diff first. Then stage, review, commit, and push the exact approved build; do not bypass the safeguard for unrelated Git changes.
