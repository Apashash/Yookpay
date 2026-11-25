---
name: YookPay Hostinger MySQL migration
description: The user's current target for YookPay's production database.
---

The user now wants YookPay to run on Hostinger MySQL and migrate all existing tables and data from the current Replit-managed PostgreSQL source.

**Why:** The user explicitly changed the previous database target and requested a full migration.

**How to apply:** Keep Replit PostgreSQL active until the MySQL schema, driver, queries, and migrated data are verified. Do not point production at MySQL or retire the source until the user approves the final cutover.
