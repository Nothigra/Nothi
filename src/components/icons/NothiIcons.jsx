/*
 * Nothi icons — drawn for the marketplace, not taken from a kit.
 * One line weight, round ends, a 24 grid, and one small filled detail ("na")
 * that takes the brand colour (blue in light, silver in dark).
 * Same props as the icon library used elsewhere: size, strokeWidth, className.
 */
import './NothiIcons.css';

const mk = (name, draw) => {
  function Icon({ size = 20, strokeWidth = 1.8, className = '', ...rest }) {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`ni ni-${name} ${className}`}
        aria-hidden="true"
        focusable="false"
        {...rest}
      >
        {draw}
      </svg>
    );
  }
  Icon.displayName = `Ni${name}`;
  return Icon;
};

/* ── categories ── */
export const NiAll = mk('all', <>
  <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
  <rect x="13.5" y="3.5" width="7" height="7" rx="2" className="na" />
  <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
  <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
</>);
export const NiTransitions = mk('transitions', <>
  <rect x="2.5" y="6" width="12" height="12" rx="2.5" />
  <path d="M14.5 6h4.5a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1-2.5 2.5h-4.5" />
  <path d="M10.5 6 14.5 18V6Z" className="na" />
</>);
export const NiLuts = mk('luts', <>
  <circle cx="12" cy="12" r="8.5" />
  <path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" className="na" />
  <path d="M12 7.5v9" />
</>);
export const NiSfx = mk('sfx', <>
  <path d="M3.5 10.5v3M7.5 7v10M16.5 6v12M20.5 10v4" />
  <rect x="10.6" y="3.5" width="2.8" height="17" rx="1.4" className="na" />
</>);
export const NiEffects = mk('effects', <>
  <path d="M10 3.5c.6 3.8 2.2 5.4 6 6-3.8.6-5.4 2.2-6 6-.6-3.8-2.2-5.4-6-6 3.8-.6 5.4-2.2 6-6Z" />
  <circle cx="18" cy="17.5" r="2.4" className="na" />
</>);
export const NiOverlays = mk('overlays', <>
  <rect x="7.5" y="3.5" width="13" height="10" rx="2.2" />
  <path d="M5.5 7v8.3a2.2 2.2 0 0 0 2.2 2.2H17" />
  <path d="M3.5 10.5v7.8A2.2 2.2 0 0 0 5.7 20.5H13" />
  <rect x="10" y="6" width="5" height="3" rx="1" className="na" />
</>);
export const NiTemplates = mk('templates', <>
  <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" />
  <path d="M3.5 9.5h17M10 9.5v11" />
  <path d="M6 3.6h12a2.4 2.4 0 0 1 2.4 2.4v3.4H3.6V6A2.4 2.4 0 0 1 6 3.6Z" className="na" />
</>);
export const NiPacks = mk('packs', <>
  <path d="M12 2.8 20.5 7v10L12 21.2 3.5 17V7Z" />
  <path d="M3.5 7 12 11.2 20.5 7M12 11.2v10" />
  <path d="m7.4 4.9 8.5 4.2v3.4l-1.6.8V9.9L5.8 5.7Z" className="na" />
</>);
export const NiProjects = mk('projects', <>
  <path d="M3.5 7.2A2.2 2.2 0 0 1 5.7 5h3.6l2 2.2h7a2.2 2.2 0 0 1 2.2 2.2v8.4A2.2 2.2 0 0 1 18.3 20H5.7a2.2 2.2 0 0 1-2.2-2.2Z" />
  <path d="m10.5 11.2 4 2.4-4 2.4Z" className="na" />
</>);
export const NiScripts = mk('scripts', <>
  <rect x="2.5" y="4" width="19" height="16" rx="2.6" />
  <path d="m6.5 9.5 3 2.5-3 2.5" />
  <rect x="11.5" y="13.6" width="5.5" height="2.2" rx="1.1" className="na" />
</>);

export const NiPlugins = mk('plugins', <>
  <path d="M9 3.5h6v3a1.6 1.6 0 1 0 3.2 0v-.2A1.8 1.8 0 0 1 20 8.1V12h-2.8a2 2 0 1 0 0 4H20v2.7a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 18.7V5.3a1.8 1.8 0 0 1 1.8-1.8Z" />
  <rect x="7.5" y="10" width="5" height="5" rx="1.4" className="na" />
</>);
export const NiExtensions = mk('extensions', <>
  <rect x="3" y="4" width="18" height="16" rx="2.6" />
  <path d="M14.5 4v16" />
  <rect x="16.4" y="7.5" width="2.8" height="2.6" rx="0.9" className="na" />
  <path d="M16.6 12.8h2.4M16.6 15.8h2.4" />
</>);

/* ── menu ── */
export const NiHome = mk('home', <>
  <path d="M3.5 10.4 12 3.8l8.5 6.6v8.2a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z" />
  <rect x="9.6" y="13.5" width="4.8" height="7" rx="1.4" className="na" />
</>);
export const NiExplore = mk('explore', <>
  <circle cx="12" cy="12" r="8.5" />
  <path d="m14.8 9.2-1.8 4.6-4.6 1.8 1.8-4.6Z" className="na" />
</>);
export const NiServices = mk('services', <>
  <rect x="3" y="7" width="18" height="13" rx="2.4" />
  <path d="M8.5 7V5.4A1.9 1.9 0 0 1 10.4 3.5h3.2a1.9 1.9 0 0 1 1.9 1.9V7M3 12.5h18" />
  <rect x="10.2" y="11" width="3.6" height="3" rx="1" className="na" />
</>);
export const NiCreators = mk('creators', <>
  <circle cx="9" cy="8.5" r="3.5" />
  <path d="M2.8 19.5a6.2 6.2 0 0 1 12.4 0" />
  <circle cx="17.5" cy="8" r="2.6" className="na" />
  <path d="M17 13.4a5 5 0 0 1 4.5 4.6" />
</>);
export const NiLibrary = mk('library', <>
  <rect x="3.5" y="4" width="17" height="16" rx="2.4" />
  <path d="M3.5 9h17" />
  <path d="m10.5 12 4 2.5-4 2.5Z" className="na" />
</>);
export const NiHeart = mk('heart', <>
  <path d="M12 20s-7.5-4.4-7.5-10.1A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.5 2.7C19.5 15.6 12 20 12 20Z" />
  <circle cx="8.6" cy="10" r="1.3" className="na" />
</>);
export const NiMessages = mk('messages', <>
  <path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-9.5L6 21v-3.5H4A1.5 1.5 0 0 1 2.5 16V7A1.5 1.5 0 0 1 4 5.5Z" />
  <rect x="6.5" y="9.6" width="6" height="2.2" rx="1.1" className="na" />
</>);
export const NiRewards = mk('rewards', <>
  <path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0Z" />
  <path d="M7.5 6H4.5a3 3 0 0 0 3 4M16.5 6h3a3 3 0 0 1-3 4M12 14v3M8.5 20.5h7" />
  <rect x="10" y="17" width="4" height="3.5" rx="1" className="na" />
</>);
export const NiDashboard = mk('dashboard', <>
  <rect x="3.5" y="3.5" width="7.5" height="9" rx="2" className="na" />
  <rect x="13" y="3.5" width="7.5" height="5.5" rx="2" />
  <rect x="3.5" y="14.5" width="7.5" height="6" rx="2" />
  <rect x="13" y="11" width="7.5" height="9.5" rx="2" />
</>);
export const NiAnalytics = mk('analytics', <>
  <path d="M3.5 20.5h17" />
  <rect x="5" y="12" width="3.4" height="6" rx="1" />
  <rect x="10.3" y="7.5" width="3.4" height="10.5" rx="1" className="na" />
  <rect x="15.6" y="4" width="3.4" height="14" rx="1" />
</>);
export const NiProducts = mk('products', <>
  <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
  <path d="M3.5 15l4.6-4.4 4 3.6 2.8-2.4 5.6 4.7" />
  <circle cx="15.5" cy="8" r="1.8" className="na" />
</>);
export const NiOrders = mk('orders', <>
  <path d="M5.5 3.5h13v17l-2.2-1.4-2.1 1.4-2.2-1.4-2.2 1.4-2.1-1.4-2.2 1.4Z" />
  <path d="M8.5 8h7M8.5 11.5h7" />
  <rect x="8.5" y="14" width="4" height="2.2" rx="1.1" className="na" />
</>);
export const NiPromo = mk('promo', <>
  <path d="M3.5 13.5V10a1.5 1.5 0 0 1 1.5-1.5h3l8-4.5v15l-8-4.5H5a1.5 1.5 0 0 1-1.5-1.5Z" />
  <path d="M8.5 15v4.5" />
  <path d="M19 9.5a3.4 3.4 0 0 1 0 5" className="ns" />
</>);
export const NiWallet = mk('wallet', <>
  <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H18v4" />
  <rect x="3.5" y="8" width="17" height="12" rx="2.5" />
  <rect x="14.5" y="12.2" width="6" height="3.6" rx="1.8" className="na" />
</>);
export const NiPlan = mk('plan', <>
  <path d="m3.5 8 4.2 3.4L12 5l4.3 6.4L20.5 8l-1.8 10.5H5.3Z" />
  <circle cx="12" cy="14.2" r="1.9" className="na" />
</>);
export const NiShop = mk('shop', <>
  <path d="M4 9.5V19a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19V9.5" />
  <path d="M3 9.2 5 3.5h14l2 5.7a2.9 2.9 0 0 1-5.6 1 2.9 2.9 0 0 1-5.6 0 2.9 2.9 0 0 1-5.6 0" />
  <rect x="9.8" y="14.5" width="4.4" height="6" rx="1.2" className="na" />
</>);
export const NiBadges = mk('badges', <>
  <circle cx="12" cy="9.5" r="6" />
  <path d="m8.5 14.5-1.5 6.5 5-2.5 5 2.5-1.5-6.5" />
  <circle cx="12" cy="9.5" r="2.6" className="na" />
</>);
export const NiInvite = mk('invite', <>
  <rect x="3.5" y="8" width="17" height="4.5" rx="1.5" />
  <path d="M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5M12 8v12.5" />
  <path d="M12 8c-1-3-5-4.4-5-1.8C7 7.6 9.5 8 12 8c2.5 0 5-.4 5-1.8C17 3.6 13 5 12 8Z" className="na" />
</>);
export const NiAdmin = mk('admin', <>
  <path d="M12 3 19.5 6v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6Z" />
  <rect x="10.6" y="8" width="2.8" height="6" rx="1.4" className="na" />
</>);
export const NiBuy = mk('buy', <>
  <path d="M5 8h14l-1.2 11.2a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3Z" />
  <path d="M9 10.5V6.5a3 3 0 0 1 6 0v4" />
  <circle cx="12" cy="15" r="1.7" className="na" />
</>);
export const NiSell = mk('sell', <>
  <path d="M12.6 3.5H19a1.5 1.5 0 0 1 1.5 1.5v6.4a1.5 1.5 0 0 1-.4 1L12 20.5a1.5 1.5 0 0 1-2.1 0l-6.4-6.4a1.5 1.5 0 0 1 0-2.1l8-8a1.5 1.5 0 0 1 1.1-.5Z" />
  <circle cx="16" cy="8" r="2" className="na" />
</>);
export const NiPublish = mk('publish', <>
  <path d="M12 16V4.5M7.5 9 12 4.5 16.5 9" />
  <rect x="3.5" y="17.5" width="17" height="3" rx="1.5" className="na" />
</>);
export const NiCart = mk('cart', <>
  <path d="M2.5 4h2.6l2.2 11.1a1.6 1.6 0 0 0 1.6 1.3h8.6a1.6 1.6 0 0 0 1.6-1.2L21 7.5H6" />
  <circle cx="9" cy="20" r="1.4" className="na" />
  <circle cx="17.5" cy="20" r="1.4" className="na" />
</>);
export const NiFilters = mk('filters', <>
  <path d="M3.5 7h9M17.5 7h3M3.5 17h3M11.5 17h9" />
  <rect x="12.5" y="4.6" width="5" height="4.8" rx="2.4" className="na" />
  <rect x="6.5" y="14.6" width="5" height="4.8" rx="2.4" />
</>);
export const NiSearch = mk('search', <>
  <circle cx="10.5" cy="10.5" r="6.5" />
  <path d="m15.5 15.5 5 5" />
  <path d="M8 8.6a3 3 0 0 1 2.2-1.3" className="ns" />
</>);
export const NiBack = mk('back', <>
  <path d="M10 5.5 3.5 12l6.5 6.5M4 12h16.5" />
</>);
export const NiEye = mk('eye', <>
  <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
  <circle cx="12" cy="12" r="3" className="na" />
</>);
