# Mettre Nothi v2 en ligne — le guide pas à pas

Tout est prêt dans la branche `nothi-v2`. Rien n'a été touché sur la vraie base ni sur le site en ligne.
Fais les étapes **dans l'ordre**. Stripe reste en **mode test** tant que tu n'as pas tout essayé.

Compte environ 30 minutes.

---

## 1. La base de données (Supabase)

1. Ouvre Supabase → ton projet → **Database → Backups** et vérifie qu'il y a une sauvegarde récente.
2. **Database → Extensions** : active **pg_cron** (sert à valider les commandes de services après 3 jours et au résumé du lundi).
3. **SQL Editor → New query** : colle tout le fichier `supabase/migrations/028_nothi_v2.sql`, puis **Run**.
   - Le fichier peut être relancé sans danger (il ne supprime aucune donnée).
   - Si tu avais oublié pg_cron : active-le, puis lance ces 2 lignes :
     ```sql
     select cron.schedule('nothi-orders-autocomplete', '17 * * * *', 'select public.service_orders_autocomplete()');
     select cron.schedule('nothi-weekly-summary', '0 7 * * 1', 'select public.queue_weekly_summaries()');
     ```
4. Lance aussi `supabase_migrations/2026-11-28_theme_default_light.sql` (le thème clair par défaut).
5. Mets-toi **admin** (pour la page Modération). Remplace l'email par le tien :
   ```sql
   insert into public.app_admins (user_id)
   select id from auth.users where email = 'TON-EMAIL@exemple.com';
   ```
6. **Les vendeurs qui ont déjà des packs** : leurs packs restent en ligne. Pour publier un **nouveau** pack, ils devront
   d'abord « Ouvrir ma boutique » (nom, pays, date de naissance — 2 minutes). C'est voulu.

## 2. Les comptes Resend (emails) et Firebase (notifications téléphone)

Tu crées les comptes toi-même. **Ne colle jamais une clé dans le chat.**

**Resend**
1. Crée un compte sur resend.com, ajoute ton domaine et suis leurs étapes DNS.
2. Crée une clé API (« Sending access »).

**Firebase** (pour les notifications sur Android)
1. console.firebase.google.com → nouveau projet → ajoute une appli **Android** avec le nom `app.nothi.mobile`.
2. Télécharge `google-services.json`.
3. GitHub → ton dépôt → **Settings → Secrets and variables → Actions → New secret** :
   nom `GOOGLE_SERVICES_JSON`, valeur = tout le contenu du fichier. L'APK aura alors les notifications.
4. Firebase → ⚙️ **Paramètres du projet → Comptes de service → Générer une nouvelle clé privée** (un fichier .json).

## 3. Les clés côté serveur (Supabase → Edge Functions → Secrets)

| Nom | Valeur |
|---|---|
| `RESEND_API_KEY` | la clé Resend |
| `EMAIL_FROM` | ex. `Nothi <hello@ton-domaine.com>` (domaine vérifié chez Resend) |
| `APP_URL` | l'adresse du site |
| `FCM_SERVICE_ACCOUNT` | tout le contenu du fichier .json de compte de service Firebase |
| `PAYOUT_HOLD_DAYS` | facultatif, `7` par défaut |

## 4. Les fonctions serveur

Dans un terminal, à la racine du projet (branche `nothi-v2`) :

```
npx supabase functions deploy create-checkout-session stripe-webhook generate-download-url settle-pending-payouts paypal-payout request-refund admin-refund create-service-checkout
npx supabase functions deploy send-push send-email --no-verify-jwt
```

`send-push` et `send-email` sont appelées par la base elle-même (sans compte connecté) : c'est pour ça qu'elles ont
`--no-verify-jwt`. Elles relisent tout dans la base et n'envoient qu'une fois, donc personne ne peut s'en servir pour spammer.

Le webhook Stripe ne change pas (mêmes événements).

## 5. Essayer (Stripe en mode test, carte `4242 4242 4242 4242`)

- [ ] Acheter un pack **en cochant** « Télécharger tout de suite » → le téléchargement marche, le fichier s'appelle `Nothi_<titre>_v1.0.zip`.
- [ ] Acheter un pack **sans cocher** → « Annulable jusqu'au … » → « Annuler et rembourser » → remboursé tout seul.
- [ ] Le reçu arrive par email (un seul, même avec plusieurs packs).
- [ ] « Ouvrir ma boutique » avec une date de naissance de 15 ans → l'email au parent arrive → le lien ouvre la boutique.
- [ ] Créer un service, le commander avec un autre compte, livrer, valider → l'argent apparaît pour le vendeur.
- [ ] Créer un code promo, l'utiliser dans le panier.
- [ ] Proposer une idée, voter.
- [ ] Le tableau de bord vendeur : « Vendu pendant que tu dormais » et le compteur en direct.
- [ ] Appli : à la connexion, l'écran « Qu'est-ce que tu veux recevoir ? » apparaît, tout est coché.
- [ ] Page Modération (`/dashboard/admin`) : une demande de remboursement « fichier cassé » → Rembourser.

## 6. Le panneau After Effects / Premiere

Le dossier `panels/nothi-library` (et le zip `Nothi-Library-panel.zip`) contient le panneau et les installeurs
Windows / Mac. Voir `panels/nothi-library/LISEZ-MOI.md`. Pour le distribuer au public, il faudra le signer avec
l'outil gratuit d'Adobe (`ZXPSignCmd`).

## 7. Mettre en ligne le site

Quand tout marche : fusionne `nothi-v2` dans `main` (ou dis-moi « vas-y » et je le fais).

---

### Ce que fait chaque partie (pour info)

- **Rétractation** : 14 jours en Europe (UE, Islande, Norvège, Liechtenstein, Royaume-Uni), 7 jours ailleurs.
  Case cochée = téléchargement immédiat, plus de « changé d'avis ». Case non cochée = remboursable, téléchargement bloqué
  jusqu'à la fin du délai ou jusqu'à « Télécharger maintenant ». Le vendeur est payé après la fin du délai.
- **Prix barré** : c'est le prix le plus bas des 30 derniers jours (règle européenne), calculé tout seul.
- **Services** : l'acheteur paie, Nothi garde l'argent, le monteur est payé (moins 5 %) quand l'acheteur valide ou 3 jours
  après la livraison. En cas de litige, c'est toi qui tranches dans Modération. Les services sont versés par Stripe
  (pas encore par PayPal).
- **Parrainage** : la personne qui amène un nouveau compte touche 2,5 % (la moitié des 5 % de Nothi) pendant 30 jours.
- **Doublons** : si un pack contient le même fichier qu'un pack d'un autre vendeur, il est caché et part en Modération.
- **Double authentification** : si elle est activée, changer l'email PayPal ou le moyen de paiement demande le code.
- **Emails** : reçu, accord parental, résumé du lundi (seulement s'il y a eu des ventes). Tout se désactive dans Réglages.
