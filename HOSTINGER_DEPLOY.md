# Déploiement Hostinger — YookPay

## Déploiement depuis GitHub

Hostinger construit l'application Node.js depuis le dépôt `Apashash/Yookpay`,
branche `main`. Un push sur `main` déclenche le build et le redémarrage.

Réglages Node.js actuellement utilisés :

| Réglage | Valeur |
|---|---|
| Version Node.js | 20 |
| Framework | Express |
| Dossier racine | `.` |
| Gestionnaire de paquets | `pnpm` |
| Commande de build | `build` |
| Fichier d'entrée | `dist/index.cjs` |
| Dossier de sortie | `.` |

Le build complet se vérifie depuis le dépôt avec :

```bash
pnpm run build
```

## Variables de production

Dans hPanel, ouvrez l'application Node.js du site et vérifiez les variables
d'environnement. Ne copiez jamais les valeurs secrètes dans le dépôt.

- `NODE_ENV=production`
- `APP_URL=https://yookpay.com` (ou l'URL publique configurée pour l'application)
- `YOOKPAY_DATABASE_DRIVER=mysql`
- `HOSTINGER_MYSQL_DATABASE_URL`
- `SESSION_SECRET`
- `TURNSTILE_SECRET_KEY`
- `VITE_TURNSTILE_SITE_KEY` (available during the frontend build)
- `PIXPAY_ENV=production`
- `PIXPAY_API_KEY_XAF`, `PIXPAY_API_KEY_XOF` et `PIXPAY_API_KEY_CDF`

PixPay utilise `PIXPAY_ENV=production` lorsqu'il est défini. Pour éviter
qu'une instance Hostinger démarrée sans cette variable bloque les paiements,
le serveur ne l'infère qu'avec une URL HTTPS `*.yookpay.com`, MySQL Hostinger,
une clé PixPay par devise et hors du domaine de développement Replit. Une
valeur explicite différente de `production` garde PixPay désactivé.

Cloudflare Turnstile doit autoriser les domaines `yookpay.com`,
`www.yookpay.com`, `backoffice-ashtech.yookpay.com` et
`ashtech-backadmin.yookpay.com`. Ajoutez la clé secrète à
`TURNSTILE_SECRET_KEY` et la clé publique à `VITE_TURNSTILE_SITE_KEY` avant
le prochain build. Sans ces deux valeurs, la connexion, l’inscription et
les formulaires de paiement restent bloqués volontairement.

## Échec de clonage GitHub

Si Hostinger échoue à « Cloning repository », ce n'est pas une erreur du build
ou de Node.js. Vérifiez dans hPanel que l'installation GitHub est autorisée à
lire `Apashash/Yookpay` et la branche `main`, puis relancez le build. Le dépôt
et la branche doivent rester accessibles à l'installation Hostinger associée
à l'application Node.js.

## Après un changement

1. Construire et tester le code localement avec `pnpm run build`.
2. Pousser le commit approuvé sur `main`.
3. Suivre le build Hostinger jusqu'à son état terminé.
4. Vérifier les journaux de démarrage et `https://api.yookpay.com/healthz`.

Ne lancez aucune transaction réelle pour vérifier un déploiement.
