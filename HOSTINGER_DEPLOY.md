# Déploiement Hostinger — YookPay

## Déploiement depuis GitHub

Le workflow GitHub Actions `.github/workflows/hostinger-deploy.yml` orchestre
les déploiements depuis `Apashash/Yookpay`, branche `main`. Un push sur `main`
lance un seul build Hostinger, puis redémarre les applications Node.js du site
principal et de l'API.

### Configuration du déploiement unique

Les hôtes YookPay partagent le même `public_html`, mais `yookpay.com` et
`api.yookpay.com` ont des processus Node.js distincts. Le workflow construit
depuis `api.yookpay.com`, puis redémarre les deux processus et vérifie la page
publique, la documentation et `/healthz`.

Avant de lancer un build, le workflow vérifie puis désactive l'auto-déploiement
Git Hostinger sur `yookpay.com` et `api.yookpay.com`. Les pushes seuls ne
publient donc pas le site : le workflow GitHub Actions reste l'unique déclencheur.

Dans GitHub, créez l'environnement **HOSTINGER_API_TOKEN** dans
**Settings → Environments**, puis ajoutez-y le secret d'environnement
`HOSTINGER_API_TOKEN` dans **Environment secrets**. Le workflow cible cet
environnement afin de lire le jeton API Hostinger sans l'exposer. Ne placez
jamais ce jeton dans Git, les variables publiques du workflow ou le chat. Le
workflow s'arrête avant le build si le secret manque ou si l'auto-déploiement
Hostinger reste actif.

Le workflow vérifie que l'événement correspond toujours au commit courant de
`main`, évite un build en double pour un commit déjà publié, refuse de démarrer
si un autre build Hostinger est actif, attend la fin du build et contrôle les
réponses publiques après redémarrage. Hostinger peut réactiver son réglage
d'auto-déploiement sur l'application API lors d'un build Git; le workflow le
désactive à nouveau et vérifie le réglage avant de redémarrer les applications.

Pour déclencher un déploiement depuis Replit, `bash deploy.sh` construit et
pousse le commit courant vers `main`; GitHub Actions effectue ensuite le
déploiement de production.

### Rôle des domaines

| Domaine | Usage |
|---|---|
| `yookpay.com` et `www.yookpay.com` | Landing page publique |
| `backoffice-ashtech.yookpay.com` | Espace utilisateur |
| `ashtech-backadmin.yookpay.com` | Espace administrateur |
| `api.yookpay.com` | API uniquement et callbacks des prestataires |
| `pay.yookpay.com` | Pages publiques des liens de paiement |
| `docs.yookpay.com` | Documentation développeur publique à la racine `/` |

Les hôtes YookPay sont rattachés au même répertoire public Hostinger. Le sous-domaine
`docs.yookpay.com` doit être ajouté à l'application Node.js et pointer vers ce
même répertoire pour servir la documentation adaptée au nom d'hôte. Activez son
certificat SSL et la redirection HTTP vers HTTPS. Le client
web utilise `api.yookpay.com` pour ses requêtes API; ce sous-domaine ne doit
jamais servir la landing page ou les portails. `pay.yookpay.com` sert les pages
`/pay/{token}` et les nouveaux liens utilisent cet hôte. `APP_URL` reste l'URL
publique de la landing page, tandis que les URL IPN et callbacks utilisent
l'hôte API.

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
- `TELEGRAM_BOT_TOKEN` — token du bot YookPay créé avec @BotFather; ajoutez-le au processus Node.js de `api.yookpay.com`, pas à GitHub Actions
- `ADMIN_TOTP_ENCRYPTION_KEY` (32 octets encodés en hexadécimal ou base64)
- `TURNSTILE_SECRET_KEY`
- `VITE_TURNSTILE_SITE_KEY` (available during the frontend build)
- `PIXPAY_ENV=production`
- `PIXPAY_API_KEY_XAF`, `PIXPAY_API_KEY_XOF` et `PIXPAY_API_KEY_CDF`
- `PAYDUNYA_MODE=live`
- `PAYDUNYA_MASTER_KEY`, `PAYDUNYA_PUBLIC_KEY`, `PAYDUNYA_PRIVATE_KEY` et `PAYDUNYA_TOKEN`
- `PAYDUNYA_CALLBACK_BASE_URL=https://api.yookpay.com`
- `PAYDUNYA_RETURN_BASE_URL=https://backoffice-ashtech.yookpay.com`
- `YOOKLINK_BASE_URL=https://pay.yookpay.com` (optional; this is also the production default)
- `MESOMB_APPLICATION_KEY`, `MESOMB_ACCESS_KEY` et `MESOMB_SECRET_KEY`
- `MESOMB_WEBHOOK_SECRET`
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` et `R2_BUCKET_NAME`

### Stockage des documents KYC/KYB dans Cloudflare R2

Créez un bucket R2 privé et un jeton S3 limité à ce bucket, avec les droits de
lecture, écriture et suppression nécessaires à l’application. Ajoutez les
quatre variables R2 ci-dessus dans l’environnement de l’application Node.js
Hostinger. Ne rendez pas le bucket public et ne placez pas ces valeurs dans
GitHub, le code source ou le chat.

Les nouveaux fichiers sont stockés sous des clés de type
`kyc/id-front/id-front-<identifiant-aléatoire>.jpg` ou
`kyb/rccm/rccm-<identifiant-aléatoire>.pdf`; la signature électronique KYB
utilise aussi une clé R2 dédiée. La clé ne reprend ni le nom du client ni le nom
original du fichier. Les documents et signatures déjà présents en base ne sont
pas transférés; ils restent consultables jusqu’à leur remplacement ou suppression.
Les administrateurs consultent les fichiers via l’API authentifiée, jamais via
une URL publique R2.

Les dépôts PayDunya SoftPay et les retraits nécessitent la clé principale,
la clé privée, le token de production et `PAYDUNYA_MODE=live`. Ajoutez aussi
`PAYDUNYA_PUBLIC_KEY` pour conserver les quatre clés de production dans hPanel;
le contrôle actuel des flux PayIn/Payout ne dépend pas de la clé publique. Les variables de
callback, de retour utilisateur et de paiement YookLink ci-dessus doivent
rester séparées : callback API sur `api.yookpay.com`, retour client sur le
backoffice, et liens marchands sur `pay.yookpay.com`. Les retraits sont limités
aux routes documentées explicitement mappées, dont MTN Cameroun en XAF, et aux montants entiers. N’ajoutez pas les valeurs
des clés au dépôt Git ou dans le chat.

Pour MeSomb, configurez le webhook dans le tableau de bord du fournisseur vers
`https://api.yookpay.com/api/ipn/mesomb` et placez son secret de signature dans
`MESOMB_WEBHOOK_SECRET`. Les routes ne sont proposées que si les clés API sont
présentes, que le pays est activé sur l’application MeSomb et que l’opérateur
est mappé. Les opérations en attente sont également vérifiées par l’API MeSomb.

PixPay utilise `PIXPAY_ENV=production` lorsqu'il est défini. Pour éviter
qu'une instance Hostinger démarrée sans cette variable bloque les paiements,
le serveur ne l'infère qu'avec une URL HTTPS `*.yookpay.com`, MySQL Hostinger,
une clé PixPay par devise et hors du domaine de développement Replit. Une
valeur explicite différente de `production` garde PixPay désactivé.

Générez `ADMIN_TOTP_ENCRYPTION_KEY` côté serveur (par exemple avec
`openssl rand -hex 32`) et conservez la même valeur lors des redémarrages et
déploiements. Ne placez aucune de ces valeurs dans Git ou dans le chat.

### Migration de sécurité — à faire avant le premier déploiement

1. Faites une sauvegarde MySQL Hostinger et vérifiez qu’elle est récupérable.
2. Exécutez **une seule fois** `lib/db/migrations/20261127_auth_hardening.sql`
   sur la base MySQL Hostinger. Cette migration ajoute les tables de 2FA et le
   journal d’administration. Les jetons d’email historiques ne sont plus utilisés.
3. Exécutez `lib/db/migrations/20261210_admin_action_pin_lockout.sql` sur cette
   même base. Cette migration idempotente ajoute l’état persistant du blocage
   global après trois codes PIN incorrects.
4. Ajoutez `ADMIN_ACTION_PIN` (exactement 4 chiffres) à l’environnement de
   l’application Node.js Hostinger, sans le mettre dans GitHub Actions.
5. Ajoutez `ADMIN_TOTP_ENCRYPTION_KEY` à l’application Node.js Hostinger.
6. Vérifiez aussi `SESSION_SECRET`, les deux clés Turnstile et les paramètres
   PixPay avant de construire puis de déployer.

Ne déployez pas le nouveau code avant ces migrations SQL : les routes
d’authentification et la vérification du PIN utilisent les tables créées par
celles-ci. La migration du blocage PIN peut être relancée sans créer de doublon.

### Révocation des sessions — avant de publier cette amélioration

1. Vérifiez qu’une sauvegarde MySQL Hostinger récente peut être restaurée.
2. Publiez le commit approuvé. Avant de construire l’API, le build Hostinger
   vérifie la clé `users.id`, crée `auth_sessions` avec la migration
   `lib/db/migrations/20261218_auth_sessions.sql` si elle n’existe pas, puis
   vérifie ses colonnes, index, moteur InnoDB et clé étrangère. Le contrôle est
   verrouillé et idempotent; le build local sur socket de développement l’ignore.

Les sessions émises avant cette mise à jour ne possèdent pas d’enregistrement
serveur et ne seront plus acceptées. Chaque utilisateur devra se reconnecter une
fois après la mise à jour. La déconnexion révoque ensuite la session de ce
navigateur sans fermer les autres sessions actives.

Cloudflare Turnstile doit autoriser les domaines `yookpay.com`,
`www.yookpay.com`, `backoffice-ashtech.yookpay.com` et
`ashtech-backadmin.yookpay.com`. Ajoutez la clé secrète à
`TURNSTILE_SECRET_KEY` et la clé publique à `VITE_TURNSTILE_SITE_KEY` avant
le prochain build. Les actions autorisées doivent inclure `login`, `register`
et `payment`. Sans ces deux valeurs, la connexion, l’inscription et les
formulaires de paiement restent bloqués volontairement.

## Réglages de sécurité côté Hostinger et Cloudflare

- Activez le certificat SSL pour les six hôtes (`yookpay.com`, `www`,
  `backoffice-ashtech`, `ashtech-backadmin`, `api.yookpay.com` et
  `docs.yookpay.com`) et gardez la
  redirection HTTP vers HTTPS active. L’API ajoute aussi HSTS et les en-têtes
  de protection.
- Si Cloudflare est devant Hostinger, activez les règles WAF et anti-DDoS, puis
  limitez les requêtes abusives sur `/api/*`. Les limites dans l’application
  restent actives même sans Cloudflare.
- Dans hPanel, limitez l’accès MySQL aux seules adresses/connexions nécessaires
  à l’application. Ne publiez pas le port de la base de données sur Internet.
- Gardez SSH par clé si cette option est utilisée et n’ouvrez que les ports
  nécessaires au service.
- Activez des sauvegardes MySQL chiffrées et planifiées, puis testez une
  restauration avant de compter sur elles.
- `ADMIN_ALLOWED_IPS` est facultatif. Ne le renseignez que si vous avez une
  adresse d’administration stable et que l’adresse client réelle est vérifiée
  derrière le proxy Cloudflare/Hostinger ; une mauvaise valeur peut bloquer
  tout accès admin.

## Échec de clonage GitHub

Si le workflow échoue à « Cloning repository », ce n'est pas une erreur du
build ou de Node.js. Vérifiez dans hPanel que l'installation GitHub peut lire
`Apashash/Yookpay` et la branche `main`, puis relancez le workflow après la
vérification. Ne réactivez pas l'auto-déploiement des deux domaines : cela
relancerait deux builds concurrents.

## Après un changement

1. Construire et tester le code localement avec `pnpm run build`.
2. Pousser le commit approuvé sur `main`.
3. Suivre l'exécution **Deploy YookPay to Hostinger** dans GitHub Actions.
4. Vérifier `https://yookpay.com/`, `https://docs.yookpay.com/` et
   `https://api.yookpay.com/healthz`.

Ne lancez aucune transaction réelle pour vérifier un déploiement.
