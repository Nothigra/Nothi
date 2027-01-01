import { createContext, useContext, useMemo, useState } from 'react';
import { getPref, setPref } from './prefs';

const fr = {
  'tb.search': 'Rechercher', 'tb.go': 'Chercher', 'tb.clear': 'Effacer', 'hm.ph': 'Un preset, une LUT, un son…', 'hm.tour': 'Découvrir pack par pack', 'hm.trendIn': 'Tendances : {name}', 'hm.makers': 'Meilleurs créateurs', 'hm.shop': 'Voir la boutique', 'hm.cats': 'Par catégorie', 'hm.services': 'Services', 'hm.rank': 'Le classement', 'hm.by': 'par {name}',
  'ex.all': 'Tous les assets', 'pd.by': 'par', 'pd.now': 'Acheter maintenant', 'pd.seeCart': 'Voir le panier', 'pd.t1': 'Téléchargement immédiat, puis quand tu veux', 'pd.t2': 'Mises à jour comprises, gratuitement', 'pd.t3': 'Carte, PayPal, Apple Pay et plus, sécurisé par Stripe',
  'pd.in': 'Dans le fichier', 'p.files': 'Fichiers : {f}', 'p.dl': 'Téléchargement : {s}', 'pd.lic': 'Licence', 'pd.licText': 'Une licence, comprise dans le prix : utilise-le dans toutes tes vidéos, même pour tes clients. Revendre ou partager les fichiers est interdit.',
  'tab.feed': 'Feed', 'fd.share': 'Partager', 'pv.compare': 'Avant et après : glisse la ligne', 'pv.before': 'Avant', 'pv.after': 'Après', 'pv.listen': 'Écouter', 'pv.stop': 'Pause', 'pv.mute': 'Couper le son', 'pv.unmute': 'Mettre le son',
  'cart.title': 'Panier', 'cart.add': 'Ajouter au panier', 'cart.added': 'Ajouté au panier', 'cart.removed': 'Retiré du panier', 'cart.remove': 'Retirer du panier', 'cart.pay': 'Payer', 'cart.empty': 'Ton panier est vide', 'cart.emptySub': 'Ajoute des packs et paie tout en une fois.',
  'fd.you': 'Pour toi', 'fd.new': 'Nouveau', 'fd.free': 'Gratuit', 'fd.save': 'Mettre en favori', 'fd.open': 'Voir le pack', 'fd.hint': 'Glisse vers le haut', 'fd.setup': 'Mes logiciels',
  'fd.setupSub': 'Ce qui marche avec eux passe en premier, dans le feed et sur l\'accueil.', 'fd.setupOk': 'C\'est bon',
  'fd.end': 'Tu as tout vu', 'fd.endSub': '{n} packs regardés. De nouveaux arrivent quand les créateurs publient.', 'fd.endSub1': 'Un seul pack pour l\'instant. De nouveaux arrivent quand les créateurs publient.', 'fd.liked': 'Tes favoris du feed ({n})', 'fd.again': 'Recommencer',
  'fd.none': 'Rien ici pour l\'instant', 'fd.noneSub': 'Regarde tout le catalogue dans Explorer.',
  'hm.hero': 'Trouve ton prochain outil créatif', 'hm.heroSub': 'Presets, LUTs, transitions et sons, faits par des monteurs indépendants.', 
  'hm.top.sales': 'Ventes', 'hm.top.rating': 'Notes', 'hm.top.free': 'Gratuits', 
  'hm.sell': 'Tu crées des packs ?', 'hm.sellSub': 'Publie-les depuis ton téléphone et suis tes ventes en direct.', 'hm.sellGo': 'Commencer à vendre',
  'me.anySoft': 'Tous les logiciels', 'me.setupSub': 'Ce qui passe en premier', 'cat.plugins': 'Plugins', 'cat.extensions': 'Extensions',
  'ob.1t': 'Essaie avant d\'acheter', 'ob.1s': 'Glisse l\'avant et l\'après, écoute les sons, lance les transitions.', 'ob.2t': 'Tu montes avec quoi ?', 'ob.2s': 'On te montre d\'abord ce qui marche avec tes logiciels.', 'ob.3t': 'Tout reste avec toi',
  'tab.home': 'Accueil', 'tab.explore': 'Explorer', 'tab.library': 'Biblio', 'tab.inbox': 'Messages', 'tab.me': 'Profil',
  'ob.3s': 'Tes achats, tes téléchargements et tes messages avec les créateurs, au même endroit.',
  'ob.next': 'Suivant', 'ob.start': 'C\'est parti', 'ob.skip': 'Passer',
  'auth.title': 'Bon retour', 'auth.titleUp': 'Crée ton compte', 'auth.sub': 'Connecte-toi pour acheter, télécharger et parler aux créateurs.',
  'auth.email': 'Email', 'auth.password': 'Mot de passe', 'auth.login': 'Se connecter', 'auth.signup': 'Créer mon compte',
  'auth.google': 'Continuer avec Google', 'auth.or': 'ou', 'auth.noAcc': 'Pas encore de compte ?', 'auth.hasAcc': 'Déjà un compte ?',
  'auth.toUp': 'S\'inscrire', 'auth.toIn': 'Se connecter', 'auth.later': 'Plus tard', 'auth.check': 'Regarde tes emails pour confirmer ton compte, puis reviens te connecter.',
  'auth.bad': 'Email ou mot de passe incorrect.', 'auth.forgot': 'Mot de passe oublié ?', 'auth.resetSent': 'Un lien pour changer ton mot de passe a été envoyé.',
  'auth.needEmail': 'Écris ton email d\'abord.', 'auth.short': '6 caractères minimum.',
  'home.search': 'Rechercher un asset, un effet…', 'home.featured': 'À la une',
  'home.trending': 'Tendances de la semaine', 'home.new': 'Nouveautés', 'home.creators': 'Créateurs', 'home.seeAll': 'Tout voir', 'home.free': 'Gratuits',
  'cat.all': 'Tout', 'cat.packs': 'Packs', 'cat.effects': 'Effets', 'cat.projects': 'Projets', 'cat.luts': 'LUTs', 'cat.sfx': 'Sons',
  'cat.transitions': 'Transitions', 'cat.templates': 'Templates', 'cat.scripts': 'Scripts', 'cat.overlays': 'Overlays',
  'ex.title': 'Explorer', 'ex.results': '{n} résultats', 'ex.result': '1 résultat', 'ex.sort': 'Trier', 'ex.filters': 'Filtres',
  'ex.software': 'Logiciel', 'ex.category': 'Type', 'ex.price': 'Prix', 'ex.anyPrice': 'Tous', 'ex.freeOnly': 'Gratuits', 'ex.paidOnly': 'Payants',
  'ex.reset': 'Effacer', 'ex.apply': 'Voir les résultats', 'ex.none': 'Rien trouvé', 'ex.noneSub': 'Essaie un autre mot ou enlève un filtre.',
  'sort.popular': 'Populaires', 'sort.new': 'Plus récents', 'sort.priceUp': 'Prix croissant', 'sort.priceDown': 'Prix décroissant', 'sort.rating': 'Mieux notés',
  'p.free': 'Gratuit', 'p.buy': 'Acheter', 'p.get': 'Obtenir', 'p.download': 'Télécharger', 'p.owned': 'Dans ta bibliothèque', 'p.about': 'Description',
  'p.details': 'Détails', 'p.software': 'Compatible', 'p.size': 'Taille', 'p.format': 'Format', 'p.sales': 'ventes', 'p.reviews': 'Avis',
  'p.noReviews': 'Pas encore d\'avis.', 'p.more': 'Du même créateur', 'p.message': 'Écrire', 'p.follow': 'Suivre', 'p.following': 'Suivi',
  'p.paying': 'Ouverture du paiement…', 'p.payBack': 'Paiement fini ? Ton asset apparaît dans ta bibliothèque.', 'p.added': 'Ajouté à ta bibliothèque',
  'p.saved': 'Ajouté aux favoris', 'p.unsaved': 'Retiré des favoris', 'p.copied': 'Lien copié', 'p.sale': 'Promo', 'p.new': 'Nouveau', 'p.own': 'C\'est ton asset',
  'p.readMore': 'Lire plus', 'p.readLess': 'Réduire', 'p.err': 'Oups, ça n\'a pas marché. Réessaie.', 'p.notFound': 'Cet asset n\'existe plus.',
  'c.packs': 'assets', 'c.followers': 'abonnés', 'c.sales': 'ventes', 'c.none': 'Ce créateur n\'a pas encore d\'asset.',
  'lib.title': 'Bibliothèque', 'lib.bought': 'Mes assets', 'lib.saved': 'Favoris', 'lib.empty': 'Ta bibliothèque est vide',
  'lib.emptySub': 'Les assets que tu obtiens arrivent ici, prêts à télécharger.', 'lib.emptySaved': 'Aucun favori', 'lib.emptySavedSub': 'Touche le cœur sur un asset pour le garder ici.',
  'lib.browse': 'Explorer les assets', 'lib.on': 'Obtenu le {d}',
  'in.title': 'Messages', 'in.empty': 'Pas encore de messages', 'in.emptySub': 'Pose une question à un créateur depuis la page d\'un asset.',
  'in.you': 'Toi : ', 'in.unread': 'Non lus', 'in.write': 'Écris un message…', 'in.about': 'À propos de', 'in.today': 'Aujourd\'hui', 'in.yesterday': 'Hier', 'in.first': 'Dis bonjour',
  'me.title': 'Profil', 'me.guest': 'Tu n\'es pas connecté', 'me.guestSub': 'Connecte-toi pour retrouver tes assets partout.',
  'me.appearance': 'Apparence', 'me.dark': 'Sombre', 'me.light': 'Clair', 'me.system': 'Auto', 'me.on': 'Oui', 'me.off': 'Non', 'me.language': 'Langue',
  'me.sell': 'Vendre mes assets', 'me.sellSub': 'Publie, gère et suis tes ventes', 'me.help': 'Aide et contact', 'me.terms': 'Conditions', 'me.privacy': 'Confidentialité',
  'me.logout': 'Se déconnecter', 'me.version': 'Version', 'me.username': 'Choisis ton pseudo', 'me.save': 'Enregistrer', 'me.taken': 'Ce pseudo est déjà pris.',
  'me.account': 'Compte', 'me.app': 'Appli', 'me.pro': 'PRO', 'me.level': 'Niveau {n}',
  'common.back': 'Retour', 'common.retry': 'Réessayer', 'common.cancel': 'Annuler', 'common.offline': 'Pas de connexion. Tire vers le bas pour réessayer.',
  'common.demo': 'Mode démo : pas de vrai paiement ni de téléchargement.', 'common.demoTag': 'Mode démo',
  'common.loginFirst': 'Connecte-toi d\'abord', 'common.by': 'par',
};

const en = {
  'tb.search': 'Search', 'tb.go': 'Search', 'tb.clear': 'Clear', 'hm.ph': 'A preset, a LUT, a sound…', 'hm.tour': 'Discover pack by pack', 'hm.trendIn': 'Trending in {name}', 'hm.makers': 'Top creators', 'hm.shop': 'View shop', 'hm.cats': 'Shop by category', 'hm.services': 'Services', 'hm.rank': 'The ranking', 'hm.by': 'by {name}',
  'ex.all': 'All assets', 'pd.by': 'by', 'pd.now': 'Buy now', 'pd.seeCart': 'See the cart', 'pd.t1': 'Instant download, then anytime from your library', 'pd.t2': 'Updates included, for free', 'pd.t3': 'Card, PayPal, Apple Pay and more, secured by Stripe',
  'pd.in': 'What\'s in the file', 'p.files': 'Files: {f}', 'p.dl': 'Download size: {s}', 'pd.lic': 'Licence', 'pd.licText': 'One licence, included in the price: use it in all your videos, client work included. Reselling or sharing the files is not allowed.',
  'tab.feed': 'Feed', 'fd.share': 'Share', 'pv.compare': 'Before and after: slide the line', 'pv.before': 'Before', 'pv.after': 'After', 'pv.listen': 'Listen', 'pv.stop': 'Pause', 'pv.mute': 'Mute', 'pv.unmute': 'Turn the sound on',
  'cart.title': 'Cart', 'cart.add': 'Add to cart', 'cart.added': 'Added to cart', 'cart.removed': 'Removed from cart', 'cart.remove': 'Remove from cart', 'cart.pay': 'Pay', 'cart.empty': 'Your cart is empty', 'cart.emptySub': 'Add packs and pay for everything at once.',
  'fd.you': 'For you', 'fd.new': 'New', 'fd.free': 'Free', 'fd.save': 'Save to favourites', 'fd.open': 'See the pack', 'fd.hint': 'Swipe up', 'fd.setup': 'My software',
  'fd.setupSub': 'What works with them comes first, in the feed and on the home page.', 'fd.setupOk': 'Done',
  'fd.end': 'You\'ve seen it all', 'fd.endSub': '{n} packs seen. New ones come when creators publish.', 'fd.endSub1': 'Just one pack for now. New ones come when creators publish.', 'fd.liked': 'Your favourites from the feed ({n})', 'fd.again': 'Start again',
  'fd.none': 'Nothing here yet', 'fd.noneSub': 'See the whole catalogue in Explore.',
  'hm.hero': 'Find your next creative tool', 'hm.heroSub': 'Presets, LUTs, transitions and sounds, made by independent editors.', 
  'hm.top.sales': 'Sales', 'hm.top.rating': 'Ratings', 'hm.top.free': 'Free', 
  'hm.sell': 'Do you make packs?', 'hm.sellSub': 'Publish them from your phone and watch your sales live.', 'hm.sellGo': 'Start selling',
  'me.anySoft': 'Any software', 'me.setupSub': 'What comes first', 'cat.plugins': 'Plugins', 'cat.extensions': 'Extensions',
  'ob.1t': 'Try it before you buy', 'ob.1s': 'Slide before and after, listen to sounds, play transitions.', 'ob.2t': 'What do you edit with?', 'ob.2s': 'We show you what works with your software first.', 'ob.3t': 'Everything stays with you',
  'tab.home': 'Home', 'tab.explore': 'Explore', 'tab.library': 'Library', 'tab.inbox': 'Messages', 'tab.me': 'Profile',
  'ob.3s': 'Your purchases, downloads and chats with creators, all in one place.',
  'ob.next': 'Next', 'ob.start': 'Let\'s go', 'ob.skip': 'Skip',
  'auth.title': 'Welcome back', 'auth.titleUp': 'Create your account', 'auth.sub': 'Sign in to buy, download and talk to creators.',
  'auth.email': 'Email', 'auth.password': 'Password', 'auth.login': 'Sign in', 'auth.signup': 'Create my account',
  'auth.google': 'Continue with Google', 'auth.or': 'or', 'auth.noAcc': 'No account yet?', 'auth.hasAcc': 'Already have an account?',
  'auth.toUp': 'Sign up', 'auth.toIn': 'Sign in', 'auth.later': 'Later', 'auth.check': 'Check your email to confirm your account, then come back and sign in.',
  'auth.bad': 'Wrong email or password.', 'auth.forgot': 'Forgot password?', 'auth.resetSent': 'We sent you a link to change your password.',
  'auth.needEmail': 'Type your email first.', 'auth.short': '6 characters minimum.',
  'home.search': 'Search an asset, an effect…', 'home.featured': 'Featured',
  'home.trending': 'Trending this week', 'home.new': 'Newest', 'home.creators': 'Creators', 'home.seeAll': 'See all', 'home.free': 'Free',
  'cat.all': 'All', 'cat.packs': 'Packs', 'cat.effects': 'Effects', 'cat.projects': 'Projects', 'cat.luts': 'LUTs', 'cat.sfx': 'Sounds',
  'cat.transitions': 'Transitions', 'cat.templates': 'Templates', 'cat.scripts': 'Scripts', 'cat.overlays': 'Overlays',
  'ex.title': 'Explore', 'ex.results': '{n} results', 'ex.result': '1 result', 'ex.sort': 'Sort', 'ex.filters': 'Filters',
  'ex.software': 'Software', 'ex.category': 'Type', 'ex.price': 'Price', 'ex.anyPrice': 'All', 'ex.freeOnly': 'Free', 'ex.paidOnly': 'Paid',
  'ex.reset': 'Clear', 'ex.apply': 'Show results', 'ex.none': 'Nothing found', 'ex.noneSub': 'Try another word or remove a filter.',
  'sort.popular': 'Popular', 'sort.new': 'Newest', 'sort.priceUp': 'Price: low to high', 'sort.priceDown': 'Price: high to low', 'sort.rating': 'Top rated',
  'p.free': 'Free', 'p.buy': 'Buy', 'p.get': 'Get', 'p.download': 'Download', 'p.owned': 'In your library', 'p.about': 'Description',
  'p.details': 'Details', 'p.software': 'Works with', 'p.size': 'Size', 'p.format': 'Format', 'p.sales': 'sales', 'p.reviews': 'Reviews',
  'p.noReviews': 'No reviews yet.', 'p.more': 'More from this creator', 'p.message': 'Message', 'p.follow': 'Follow', 'p.following': 'Following',
  'p.paying': 'Opening checkout…', 'p.payBack': 'Paid? Your asset shows up in your library.', 'p.added': 'Added to your library',
  'p.saved': 'Saved to favourites', 'p.unsaved': 'Removed from favourites', 'p.copied': 'Link copied', 'p.sale': 'Sale', 'p.new': 'New', 'p.own': 'This is your asset',
  'p.readMore': 'Read more', 'p.readLess': 'Show less', 'p.err': 'Oops, that didn\'t work. Try again.', 'p.notFound': 'This asset no longer exists.',
  'c.packs': 'assets', 'c.followers': 'followers', 'c.sales': 'sales', 'c.none': 'This creator has no assets yet.',
  'lib.title': 'Library', 'lib.bought': 'My assets', 'lib.saved': 'Favourites', 'lib.empty': 'Your library is empty',
  'lib.emptySub': 'Assets you get land here, ready to download.', 'lib.emptySaved': 'No favourites', 'lib.emptySavedSub': 'Tap the heart on an asset to keep it here.',
  'lib.browse': 'Browse assets', 'lib.on': 'Got it on {d}',
  'in.title': 'Messages', 'in.empty': 'No messages yet', 'in.emptySub': 'Ask a creator a question from an asset page.',
  'in.you': 'You: ', 'in.unread': 'Unread', 'in.write': 'Write a message…', 'in.about': 'About', 'in.today': 'Today', 'in.yesterday': 'Yesterday', 'in.first': 'Say hi',
  'me.title': 'Profile', 'me.guest': 'You\'re not signed in', 'me.guestSub': 'Sign in to find your assets everywhere.',
  'me.appearance': 'Appearance', 'me.dark': 'Dark', 'me.light': 'Light', 'me.system': 'Auto', 'me.on': 'On', 'me.off': 'Off', 'me.language': 'Language',
  'me.sell': 'Sell my assets', 'me.sellSub': 'Publish, manage and track your sales', 'me.help': 'Help & contact', 'me.terms': 'Terms', 'me.privacy': 'Privacy',
  'me.logout': 'Sign out', 'me.version': 'Version', 'me.username': 'Pick your username', 'me.save': 'Save', 'me.taken': 'This username is taken.',
  'me.account': 'Account', 'me.app': 'App', 'me.pro': 'PRO', 'me.level': 'Level {n}',
  'common.back': 'Back', 'common.retry': 'Try again', 'common.cancel': 'Cancel', 'common.offline': 'No connection. Pull down to try again.',
  'common.demo': 'Demo mode: no real payment or download.', 'common.demoTag': 'Demo mode',
  'common.loginFirst': 'Sign in first', 'common.by': 'by',
};

import { fr as frV2, en as enV2 } from './i18nV2';
Object.assign(fr, frV2); Object.assign(en, enV2);
const DICTS = { fr, en };
const I18n = createContext(null);

function initialLang() {
  const saved = getPref('lang');
  if (saved) return saved;
  return (navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(initialLang);
  const value = useMemo(() => {
    const d = DICTS[lang] || fr;
    const t = (k, vars) => {
      let s = d[k] ?? fr[k] ?? k;
      if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, b);
      return s;
    };
    const setLang = (l) => { setPref('lang', l); setLangState(l); document.documentElement.lang = l; };
    return { t, lang, setLang };
  }, [lang]);
  return <I18n.Provider value={value}>{children}</I18n.Provider>;
}

export const useT = () => useContext(I18n);
