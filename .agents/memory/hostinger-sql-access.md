---
name: Hostinger SQL access
description: Limits of Hostinger integration access to YookPay's production MySQL schema.
---

Hostinger's connected API can list databases assigned to a website and generate a phpMyAdmin sign-on link, but it does not provide direct SQL execution. The workspace's `.replit` configuration points `HOSTINGER_MYSQL_DATABASE_URL` to local `yookpay_dev`; a query from the development shell does not verify production.

**Why:** A local schema check can look successful while Hostinger production still lacks a required column or table.

**How to apply:** Before deploying code that depends on a production schema change, verify it through an approved production SQL path. Do not treat local MySQL results or Hostinger database metadata as schema verification.
