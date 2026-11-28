---
name: Identifiants publics YookPay
description: Règles voulues pour les numéros de compte visibles et les références de dépôt.
---

Les comptes YookPay doivent avoir un identifiant public de neuf chiffres, visible par chaque personne dans ses paramètres. Dans le détail d’un dépôt, ne pas afficher l’identifiant interne de transaction : la référence de paiement suffit.

**Why:** L’utilisateur a demandé que les identifiants de compte ressemblent à `578965468`, soient consultables dans les paramètres, et que les dépôts n’affichent que leur référence.

**How to apply:** Garder les clés primaires internes et les relations de base de données séparées des identifiants publics. Préserver les références de paiement; masquer l’identifiant interne du dépôt dans les vues destinées aux utilisateurs.
