---
name: YookPay Replit PostgreSQL target
description: The required database platform for YookPay's application runtime and schema changes.
---

YookPay must use Replit's managed PostgreSQL database as its sole active data source. Do not connect to or import from MySQL/Plesk unless the user explicitly changes this instruction later.

**Why:** The user explicitly corrected the previous assumption and said they had already asked to use Replit's database.

**How to apply:** Keep the application database layer, schema, and queries PostgreSQL-compatible. Let Replit's post-merge and Publish flows apply schema changes; do not add production DDL to deployment startup or use a MySQL URL for runtime or migration.
