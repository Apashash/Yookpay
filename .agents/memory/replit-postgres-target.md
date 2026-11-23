---
name: YookPay Replit PostgreSQL target
description: The required database platform for YookPay's application runtime and schema changes.
---

YookPay's application runtime must use Replit's managed PostgreSQL database. Do not point it at an external MySQL/Plesk database.

**Why:** The user explicitly corrected the previous assumption and said they had already asked to use Replit's database.

**How to apply:** Keep the application database layer, schema, and migrations PostgreSQL-compatible. Let Replit's post-merge and Publish flows apply schema changes; do not add production DDL to deployment startup.
