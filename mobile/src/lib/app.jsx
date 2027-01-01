import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { supabase } from './supa';
import { getPref, setPref } from './prefs';
import { isNative, paintStatusBar } from './native';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export const OAUTH_RETURN = 'app.nothi.mobile://auth';

/** What a favourite or a cart line keeps of a product. */
const slim = (p) => ({ id: p.id, title: p.title, price: p.price, sale_price: p.sale_price, sale_ends_at: p.sale_ends_at, media: p.media?.slice(0, 1), images: p.images?.slice(0, 1), category: p.category, software: p.software, creator_username: p.creator_username, seller_id: p.seller_id });

function systemTheme() {
  return matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function AppProvider({ children }) {
  /* ── account ── */
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState(null);
  const user = session?.user || null;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const loadProfile = useCallback(async () => {
    if (!user) { setProfile(null); return; }
    const { data } = await supabase.from('profiles').select('id,username,avatar_url,bio,level,xp,plan,wishlist_collections').eq('id', user.id).maybeSingle();
    setProfile(data || { id: user.id });
  }, [user]);
  useEffect(() => { loadProfile(); }, [loadProfile]);

  // Google sign-in comes back into the app through app.nothi.mobile://auth
  useEffect(() => {
    if (!isNative) return undefined;
    const h = CapApp.addListener('appUrlOpen', async ({ url }) => {
      if (!url.startsWith(OAUTH_RETURN)) return;
      Browser.close().catch(() => {});
      const u = new URL(url.replace('#', '?'));
      const code = u.searchParams.get('code');
      const at = u.searchParams.get('access_token');
      const rt = u.searchParams.get('refresh_token');
      if (code) await supabase.auth.exchangeCodeForSession(code);
      else if (at && rt) await supabase.auth.setSession({ access_token: at, refresh_token: rt });
    });
    return () => { h.then((x) => x.remove()); };
  }, []);

  /* ── look ── */
  // dark by default, like the website (black & white, an older choice, is the dark theme now)
  const [themePref, setThemePref] = useState(() => { const v = getPref('look', 'dark'); return v === 'mono' ? 'dark' : v; });
  const [sysTheme, setSysTheme] = useState(systemTheme);
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: light)');
    const f = () => setSysTheme(systemTheme());
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  const theme = themePref === 'system' ? sysTheme : themePref;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', { dark: '#18181A', light: '#F2F2F3' }[theme]);
    paintStatusBar(theme);
  }, [theme]);
  const chooseTheme = (v) => { setPref('look', v); setThemePref(v); };

  /* ── my software: what the feed shows first (empty = everything) ── */
  const [setup, setSetupState] = useState(() => getPref('setup', []));
  const setSetup = useCallback((v) => { setPref('setup', v); setSetupState(v); }, []);

  /* ── cart (on the phone; prices are read again by the server at checkout) ── */
  const [cart, setCart] = useState(() => getPref('cart', []));
  const [cartOpen, setCartOpen] = useState(false);
  const saveCart = useCallback((next) => { setPref('cart', next); setCart(next); }, []);
  const toggleCart = useCallback((p) => {
    const has = cart.some((x) => x.id === p.id);
    saveCart(has ? cart.filter((x) => x.id !== p.id) : [...cart, slim(p)]);
    return !has;
  }, [cart, saveCart]);

  /* ── favourites (on the phone, and copied into the account when signed in) ── */
  const [favs, setFavs] = useState(() => getPref('favs', []));
  const toggleFav = useCallback((p) => {
    setFavs((cur) => {
      const has = cur.some((x) => x.id === p.id);
      const next = has ? cur.filter((x) => x.id !== p.id)
        : [slim(p), ...cur];
      setPref('favs', next);
      if (user && profile) {
        const cols = Array.isArray(profile.wishlist_collections) && profile.wishlist_collections.length
          ? profile.wishlist_collections : [{ id: 'default', name: 'Saved Items', isPublic: false, items: [] }];
        const merged = cols.map((c, i) => (i === 0 ? { ...c, items: next } : c));
        supabase.from('profiles').update({ wishlist_collections: merged }).eq('id', user.id).then(() => {});
      }
      return next;
    });
    return !favs.some((x) => x.id === p.id);
  }, [favs, user, profile]);
  useEffect(() => {
    const items = profile?.wishlist_collections?.[0]?.items;
    if (!Array.isArray(items) || !items.length) return;
    setFavs((cur) => {
      const ids = new Set(cur.map((x) => x.id));
      const next = [...cur, ...items.filter((x) => x?.id && !ids.has(x.id))];
      setPref('favs', next);
      return next;
    });
  }, [profile?.wishlist_collections]);

  /* ── toast ── */
  const [toast, setToast] = useState(null);
  const tRef = useRef();
  const say = useCallback((msg) => {
    clearTimeout(tRef.current);
    setToast({ msg, k: Date.now() });
    tRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  /* ── Android back: open sheets close first ── */
  const backStack = useRef([]);
  const onBack = useCallback((fn) => {
    backStack.current.push(fn);
    return () => { backStack.current = backStack.current.filter((f) => f !== fn); };
  }, []);

  const value = useMemo(() => ({
    ready, session, user, profile, loadProfile,
    signOut: () => supabase.auth.signOut(),
    theme, themePref, chooseTheme, setup, setSetup,
    cart, toggleCart, saveCart, inCart: (id) => cart.some((x) => x.id === id), cartOpen, setCartOpen,
    favs, toggleFav, isFav: (id) => favs.some((x) => x.id === id),
    toast, say, onBack, backStack,
  }), [ready, session, user, profile, loadProfile, theme, themePref, setup, setSetup, cart, toggleCart, saveCart, cartOpen, favs, toggleFav, toast, say, onBack]); // eslint-disable-line react-hooks/exhaustive-deps

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
