# Nothi v2 — plan de travail (branche `nothi-v2`)

Base : `design-ice` (design ice + appli `mobile/`) fusionnée avec `launch-fixes` (52 corrections du 13 nov.).
Analyse de référence : https://claude.ai/artifact/Vasd3dpbStJ12YiCDZXHnK

## Décisions de Noah (28 nov. 2026)

- Base Supabase partagée avec le site en ligne : **je prépare, Noah applique** (fichiers SQL dans
  `supabase/migrations/`, fonctions dans `supabase/functions/`, guide `docs/APPLIQUER-NOTHI-V2.md`).
  Rien n'est déployé ni poussé sur `main` sans son accord. Stripe reste en mode test.
- Rétractation : case « je télécharge maintenant et je renonce » ; sans la case → remboursable,
  téléchargement bloqué jusqu'à la fin du délai (ou jusqu'à ce qu'il coche). Délai **14 j en Europe, 7 j ailleurs**.
  Une fois coché + téléchargé : pas de remboursement « changé d'avis », seulement si fichier cassé / différent de l'aperçu (décision admin).
- TVA / taxes : **pas maintenant**.
- Vendeurs = particuliers (pas de n° d'entreprise). Mineurs 13–17 ans : accord d'un parent (email + lien),
  virements via Stripe avec le parent comme tuteur. Pas de boutique avant 13 ans.
- Une seule licence par produit, incluse dans le prix (décision avec l'avocat, oct. 2026).
- Services façon Fiverr : **paiement gardé** (Nothi garde l'argent, versé à la validation ou 3 j après livraison), 5 %.
- Emails (Resend) + notifications téléphone (Firebase) : **Noah crée les comptes** et colle les clés dans Supabase. Jamais de clé dans le chat.
  Emails : peu nombreux (reçu, accord parental, résumé du lundi seulement s'il y a eu des ventes, tout désactivable).
- Notifications : demandées à la création du compte / connexion sur téléphone, chaque ligne cochée par défaut, sons inclus.
- Panneau « Nothi Library » séparé pour After Effects + Premiere Pro (Nothi Toolkit n'est pas sur GitHub).
- Pas de packs gratuits comme porte d'entrée. Pas de « demande de pack avec prime » (remplacé par les Services).
- Appui long sur une carte : oui, **sans vibration**. Capybara qui glisse sur la glace au rafraîchissement : oui.

## À faire

### Fondations
- [x] Fusion `launch-fixes` → `nothi-v2`
- [ ] Migration SQL v2 + guide d'application
- [ ] Remettre à jour l'analyse (ce qui était déjà corrigé)

### Acheteur (site + appli)
- [ ] Case de rétractation, délai selon le pays, déblocage plus tard, demande de remboursement
- [ ] Prix barré = prix le plus bas des 30 derniers jours
- [ ] Capybara vivant (panier, téléchargement, pages vides)
- [ ] Déballage de glace après achat (+XP)
- [ ] Fichiers propres (nom `Nothi_<titre>_v<version>.zip`, page licence)
- [ ] Aperçu audio (forme d'onde), vidéo au survol, avant/après LUT
- [ ] Liste des fichiers + config requise + version et mises à jour
- [ ] Page Licence, page Remboursements
- [ ] Vraies preuves sur l'accueil (plus de faux « 4.9/5 », plus de « N°1 »)
- [ ] Touche `/` pour chercher
- [ ] Favoris synchronisés, alerte promo, nouveau pack d'un créateur suivi

### Vendeur
- [ ] « Ouvrir ma boutique » : identité, date de naissance, accord parental (13–17)
- [ ] Publication : « tu touches X € », ce qui manque, version, config, fichiers lus dans le ZIP, droits, aperçu obligatoire, brouillon auto
- [ ] Entonnoir vues → panier → achats
- [ ] Vendu pendant que tu dormais, compteur en direct (avec son au choix)
- [ ] Première vente : célébration + carte à partager
- [ ] Score de qualité de la fiche
- [ ] Codes promo, lots, prix libre
- [ ] Prévenir les abonnés à chaque nouveau pack
- [ ] Parrainage
- [ ] Double authentification avant de changer le moyen de paiement

### Confiance
- [ ] File de modération des signalements (admin)
- [ ] Empreinte des fichiers (doublons / packs volés), déclaration des droits

### Nouveautés
- [ ] Page Idées et votes (site + appli)
- [ ] Services façon Fiverr (offres, commandes, paiement gardé, livraison, retouches, litiges)
- [ ] Vidéos « fait avec ce pack »
- [ ] Panneau Nothi Library (After Effects + Premiere Pro)
- [ ] Carte de partage TikTok, concours mensuel, lien Nothi Labs

### Appli
- [ ] Même compte, tableau de bord vendeur, ventes en direct
- [ ] Écran des notifications au premier lancement (tout coché)
- [ ] Notifications téléphone (Firebase)
- [ ] Appui long (sans vibration), capybara qui glisse, rayon « Sur ton téléphone »
- [ ] Services, Idées, Mes commandes
