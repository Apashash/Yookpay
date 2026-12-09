#!/bin/bash
# ============================================================
#  deploy.sh — Build complet + push GitHub (Replit)
#
#  Usage :
#    bash deploy.sh
#    bash deploy.sh "message de commit"
#
#  Le workflow GitHub Actions construit une seule fois sur Hostinger,
#  puis redémarre les applications yookpay.com et api.yookpay.com.
# ============================================================

set -e

COMMIT_MSG="${1:-deploy: build $(date '+%Y-%m-%d %H:%M')}"

echo ""
echo "========================================="
echo "  YookPay — Build & Push"
echo "========================================="
echo ""

# ── 1. Build backend ──────────────────────────────────────
echo "▶ [1/2] Vérification du build complet..."
pnpm run build
echo "    ✓ Build local réussi"
echo ""

# ── 2. Git commit + push ──────────────────────────────────
echo "▶ [2/2] Git commit & push → GitHub main..."
git add -A
git diff --cached --stat
if ! git diff --cached --quiet; then
  git commit -m "$COMMIT_MSG"
else
  echo "    (rien de nouveau à committer)"
fi
git push origin HEAD:main
echo "    ✓ Push OK"

echo ""
echo "========================================="
echo "  ✅ Terminé !"
echo ""
echo "  Hostinger : le workflow GitHub lance un seul build et redémarre les deux apps."
echo "========================================="
echo ""
