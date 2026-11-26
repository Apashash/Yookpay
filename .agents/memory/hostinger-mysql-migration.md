---
name: YookPay Hostinger MySQL migration
description: The user's current target for YookPay's production database.
---

The user now wants YookPay to run on Hostinger MySQL and migrate all existing tables and data from the current Replit-managed PostgreSQL source.

**Why:** The user explicitly changed the previous database target and requested a full migration.

**How to apply:** Keep Replit PostgreSQL active until the MySQL schema, driver, queries, and migrated data are verified. Do not point production at MySQL or retire the source until the user approves the final cutover.

**Why:** Bundling Drizzle into the API server duplicated its runtime classes and made PostgreSQL encoder checks fail with `instanceof` errors.

**How to apply:** Keep `drizzle-orm` external in the API bundle so schema objects, SQL fragments, and both database drivers use the same installed runtime.

**Production copy path**

Copy production rows from a server-side action running in the published app, directly from its PostgreSQL connection to Hostinger. Do not export customer rows through the agent's production SQL callback.

**Why:** The production SQL callback is read-only, and sensitive production row exports are not available for an agent-side transfer. A direct server-to-server copy keeps passwords and KYC files out of agent output.

**How to apply:** Keep the source database active, require authenticated admin confirmation, verify the Hostinger schema and empty target first, copy within a repeatable-read source snapshot and a target transaction, then compare row counts before considering cutover.

**Published-runtime guard**

Use `REPLIT_DEPLOYMENT === "1"` to restrict the copy action to published deployments; do not require `NODE_ENV === "production"` as an additional gate.

**Why:** The published YookPay API has run with a non-production `NODE_ENV`, causing an authenticated migration request to return 404 before any copy began. Replit documents `REPLIT_DEPLOYMENT=1` as the published-runtime marker.

**How to apply:** Gate production-only migration actions on the documented deployment marker, while keeping normal authentication and admin authorization. Development leaves this marker unset.

**Final synchronization before cutover**

The initial copy is a snapshot, not a live replica. PostgreSQL can change while YookPay continues using it, and equal row counts alone do not prove every field is unchanged.

**Why:** The source remains active until the user approves cutover, so production writes can occur after or during the initial copy.

**How to apply:** Before switching drivers, pause ordinary writes, reconcile pending provider callbacks/transactions, take a final consistent snapshot into Hostinger, and verify the result. Keep PostgreSQL intact for rollback.

**Hostinger schema introspection**

Drizzle Kit 0.31.9 can fail while introspecting this Hostinger database with a `checkConstraint` TypeError, even when its process exits with status zero.

**Why:** The target server's MariaDB metadata is not fully handled by the current Drizzle Kit introspector; the initial schema was created, but later pushes did not reliably apply changes.

**How to apply:** Verify DDL results directly through `information_schema`; do not trust the CLI exit code alone. Use explicit reviewed DDL for remaining schema adjustments until introspection is compatible.

**Hostinger domain versus app hosting**

The user says `yookpay.com` is at Hostinger and that this motivated the MySQL migration; this alone does not establish whether Hostinger also runs the application server.

**Why:** Replit's published URL and the Hostinger-managed domain can serve different deployments, so a database change in one environment may not affect the other.

**How to apply:** Before debugging or changing `yookpay.com`, confirm whether Hostinger manages only the domain/DNS or also hosts the app and API.

**Hostinger Node.js deployments**

Hostinger's Git auto-deployment must have an explicit build script for YookPay. With `build_script` unset, deployment can report success while serving a stale compiled API bundle. Runtime dependencies externalized by that root bundle must also be declared at the repository root.

**Why:** YookPay runs a compiled Express entry point from the repository root, so updating source files alone does not guarantee that the live bundle is rebuilt or that external packages resolve there.

**How to apply:** Keep Hostinger's build script set to the root `build` script, retain the `main` deployment branch, and verify a database-dependent API route after each build.
