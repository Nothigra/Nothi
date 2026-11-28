/* The merged menu pages: one menu entry, several tabs on top of the page. */
export const HUBS = {
  purchases: [
    { to: '/dashboard/purchases', k: 'assets' },
    { to: '/dashboard/orders', role: 'buying', k: 'svcBought' },
  ],
  favorites: [
    { to: '/dashboard/wishlist', k: 'assets' },
    { to: '/dashboard/following', k: 'following' },
  ],
  products: [
    { to: '/dashboard/products', k: 'assets' },
    { to: '/dashboard/services', k: 'services' },
    { to: '/dashboard/orders', role: 'selling', k: 'svcSold' },
    { to: '/dashboard/promo', k: 'promo' },
  ],
  dashboard: [
    { to: '/dashboard', k: 'overview' },
    { to: '/dashboard/analytics', k: 'analytics' },
    { to: '/dashboard/payouts', k: 'payouts' },
  ],
  rewards: [
    { to: '/rewards', k: 'rewards' },
    { to: '/dashboard/badges', k: 'badges' },
  ],
};

const tabMatches = (tab, pathname, role) =>
  pathname === tab.to && (!tab.role || tab.role === (role || 'buying'));

/* Which hub (and tab) the current page belongs to, if any */
export function findHub(pathname, search) {
  const role = new URLSearchParams(search).get('role');
  for (const [id, tabs] of Object.entries(HUBS)) {
    const tab = tabs.find((t) => tabMatches(t, pathname, role));
    if (tab) return { id, tab };
  }
  return null;
}

