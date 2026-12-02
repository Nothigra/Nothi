import { createBrowserRouter, Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { useEffect, useState, Suspense } from 'react';
import { lazyPage, preloadPages } from './lib/lazyPage';
import PageLoader from './components/common/PageLoader';
import CapyToastHost from './components/capy/CapyToastHost';
import { rememberReferrer, applyReferrer } from './api/v2Api';

// Layouts
import Layout from './components/layout/Layout';
import DashboardLayout from './components/layout/DashboardLayout';

// Main Pages
const HomePage = lazyPage(() => import('./pages/HomePage'));
const SellPage = lazyPage(() => import('./pages/SellPage'));
const MarketplacePage = lazyPage(() => import('./pages/MarketplacePage'));
const ProductPage = lazyPage(() => import('./pages/ProductPage'));
const BestSellersPage = lazyPage(() => import('./pages/BestSellersPage'));
const PricingPage = lazyPage(() => import('./pages/PricingPage'));
const RewardsPage = lazyPage(() => import('./pages/RewardsPage'));
const TermsPage = lazyPage(() => import('./pages/TermsPage'));
const PrivacyPage = lazyPage(() => import('./pages/PrivacyPage'));
const CreatorProfilePage = lazyPage(() => import('./pages/CreatorProfilePage'));
const ContactPage = lazyPage(() => import('./pages/ContactPage'));
const AboutPage = lazyPage(() => import('./pages/AboutPage'));

// Shopping Pages
const WishlistPage = lazyPage(() => import('./pages/WishlistPage'));
const DownloadsPage = lazyPage(() => import('./pages/DownloadsPage'));
const CheckoutSuccess = lazyPage(() => import('./pages/CheckoutSuccess'));
const CheckoutCancel = lazyPage(() => import('./pages/CheckoutCancel'));

import CookieBanner from './components/common/CookieBanner';
import XPGainPopup from './components/common/XPGainPopup';
import ConfirmHost from './components/common/ConfirmHost';
import CommandPalette from './components/ui/CommandPalette';

// Auth Pages
const LoginPage = lazyPage(() => import('./pages/LoginPage'));
const OnboardingPage = lazyPage(() => import('./pages/OnboardingPage'));
const VerifyEmailPage = lazyPage(() => import('./pages/VerifyEmailPage'));
const ResetPasswordPage = lazyPage(() => import('./pages/ResetPasswordPage'));

// Dashboard Pages
const DashboardOverview = lazyPage(() => import('./pages/dashboard/DashboardOverview'));
const DashboardProducts = lazyPage(() => import('./pages/dashboard/DashboardProducts'));
const DashboardFollowing = lazyPage(() => import('./pages/dashboard/DashboardFollowing'));
const DashboardAnalytics = lazyPage(() => import('./pages/dashboard/DashboardAnalytics'));
const DashboardPayouts = lazyPage(() => import('./pages/dashboard/DashboardPayouts'));
const DashboardSettings = lazyPage(() => import('./pages/dashboard/DashboardSettings'));
const DashboardPurchases = lazyPage(() => import('./pages/dashboard/DashboardPurchases'));
const UploadProductPage = lazyPage(() => import('./pages/dashboard/UploadProductPage'));
const DashboardBadges = lazyPage(() => import('./pages/dashboard/DashboardBadges'));
const DashboardSubscription = lazyPage(() => import('./pages/dashboard/DashboardSubscription'));

// Community Pages
const MessagesPage = lazyPage(() => import('./pages/MessagesPage'));
const NotificationsPage = lazyPage(() => import('./pages/NotificationsPage'));

// Fallback
const NotFoundPage = lazyPage(() => import('./pages/NotFoundPage'));
// v2
const IdeasPage = lazyPage(() => import('./pages/v2/IdeasPage'));
const ServicesIndexPage = lazyPage(() => import('./pages/v2/ServicesPages').then((m) => ({ default: m.ServicesIndexPage })));
const ServicePage = lazyPage(() => import('./pages/v2/ServicesPages').then((m) => ({ default: m.ServicePage })));
const DashboardOrders = lazyPage(() => import('./pages/v2/ServicesPages').then((m) => ({ default: m.DashboardOrders })));
const OrderPage = lazyPage(() => import('./pages/v2/ServicesPages').then((m) => ({ default: m.OrderPage })));
const DashboardServices = lazyPage(() => import('./pages/v2/ServicesPages').then((m) => ({ default: m.DashboardServices })));
const OpenShopPage = lazyPage(() => import('./pages/v2/ShopPages').then((m) => ({ default: m.OpenShopPage })));
const ParentConsentPage = lazyPage(() => import('./pages/v2/ShopPages').then((m) => ({ default: m.ParentConsentPage })));
const LicensePage = lazyPage(() => import('./pages/v2/LegalPages').then((m) => ({ default: m.LicensePage })));
const RefundsPage = lazyPage(() => import('./pages/v2/LegalPages').then((m) => ({ default: m.RefundsPage })));
const AdminPage = lazyPage(() => import('./pages/v2/AdminPage'));
const ContestPage = lazyPage(() => import('./pages/v2/ContestPage'));
const DashboardPromo = lazyPage(() => import('./pages/v2/SellerTools').then((m) => ({ default: m.DashboardPromo })));
const DashboardReferral = lazyPage(() => import('./pages/v2/SellerTools').then((m) => ({ default: m.DashboardReferral })));

import { useAuth } from './context/AuthContext';

// Mobile app (Capacitor): its own shell + a few app-only screens
import { isNativeApp } from './lib/native';
import { useRouteTitles } from './lib/pageTitle';
import AppShell from './components/app/AppShell';
import AppDiscoverPage from './pages/app/AppDiscoverPage';
import AppProfilePage from './pages/app/AppProfilePage';
import AppSearchPage from './pages/app/AppSearchPage';
const AppPublishPage = lazyPage(() => import('./pages/app/AppPublishPage'));
const AppMenuPage = lazyPage(() => import('./pages/app/AppMenuPage'));
const AppLibraryPage = lazyPage(() => import('./pages/app/AppLibraryPage'));
const AppConversationsPage = lazyPage(() => import('./pages/app/AppConversationsPage'));
const AppChatPage = lazyPage(() => import('./pages/app/AppChatPage'));
const AppPayoutsPage = lazyPage(() => import('./pages/app/AppPayoutsPage'));
const AppActivityPage = lazyPage(() => import('./pages/app/AppActivityPage'));


function AuthCallback() {
  const navigate = useNavigate();
  const { user, profile, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      if (user) {
        if (!profile || !profile.onboarding_completed || !profile.username) {
          navigate('/onboarding');
        } else {
          navigate('/marketplace');
        }
      } else {
        navigate('/login');
      }
    }
  }, [user, profile, isLoading, navigate]);

  return (
    <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="loader spin"></div>
    </div>
  );
}

// AppRoot renders the Outlet so that context providers in main.jsx can wrap everything.
function AppRoot() {
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  useRouteTitles();
  useEffect(() => { preloadPages(); rememberReferrer(); }, []);
  const { profile: rootProfile } = useAuth();
  useEffect(() => { if (rootProfile?.id) applyReferrer(); }, [rootProfile?.id]);
  // "/" anywhere (outside a text field) → search
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = document.activeElement;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      const field = document.querySelector('.hero-search-input, .marketplace-search-input input, input.marketplace-search-input');
      e.preventDefault();
      if (field) field.focus();
      else setIsCommandPaletteOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <>
      <Suspense fallback={<PageLoader full />}>
        <Outlet />
      </Suspense>
      {!isNativeApp && <CookieBanner />}
      <XPGainPopup />
      <CapyToastHost />
      <ConfirmHost />
      {!isNativeApp && <CommandPalette isOpen={isCommandPaletteOpen} setIsOpen={setIsCommandPaletteOpen} />}
    </>
  );
}

// Old or guessed addresses still land somewhere useful
function SearchRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/marketplace${search}`} replace />;
}

const sitePages = [
  { path: "search", element: <SearchRedirect /> },
  { path: "marketplace", element: <MarketplacePage /> },
  { path: "sell", element: <SellPage /> },
  { path: "vendre", element: <Navigate to="/sell" replace /> },
  { path: "product/:id", element: <ProductPage /> },
  { path: "best-sellers", element: <BestSellersPage /> },
  { path: "pricing", element: <PricingPage /> },
  { path: "rewards", element: <RewardsPage /> },
  { path: "creator/:username", element: <CreatorProfilePage /> },
  { path: "contact", element: <ContactPage /> },
  { path: "about", element: <AboutPage /> },
  { path: "terms", element: <TermsPage /> },
  { path: "privacy", element: <PrivacyPage /> },
  { path: "downloads", element: <DownloadsPage /> },
  { path: "checkout/success", element: <CheckoutSuccess /> },
  { path: "checkout/cancel", element: <CheckoutCancel /> },
  { path: "login", element: <LoginPage /> },
  { path: "onboarding", element: <OnboardingPage /> },
  { path: "auth/callback", element: <AuthCallback /> },
  { path: "auth/verify", element: <VerifyEmailPage /> },
  { path: "auth/reset-password", element: <ResetPasswordPage /> },
  { path: "notifications", element: <NotificationsPage /> },
  { path: "ideas", element: <IdeasPage /> },
  { path: "ideas/:id", element: <IdeasPage /> },
  { path: "services", element: <ServicesIndexPage /> },
  { path: "services/:id", element: <ServicePage /> },
  { path: "license", element: <LicensePage /> },
  { path: "refunds", element: <RefundsPage /> },
  { path: "contest", element: <ContestPage /> },
  { path: "parent/:token", element: <ParentConsentPage /> },
];

const dashboardPages = [
  { index: true, element: <DashboardOverview /> },
  { path: "products", element: <DashboardProducts /> },
  { path: "following", element: <DashboardFollowing /> },
  { path: "analytics", element: <DashboardAnalytics /> },
  { path: "payouts", element: <DashboardPayouts /> },
  { path: "settings", element: <DashboardSettings /> },
  { path: "purchases", element: <DashboardPurchases /> },
  { path: "upload", element: <UploadProductPage /> },
  { path: "wishlist", element: <WishlistPage /> },
  { path: "badges", element: <DashboardBadges /> },
  { path: "subscription", element: <DashboardSubscription /> },
  { path: "messages", element: <MessagesPage /> },
  { path: "shop", element: <OpenShopPage /> },
  { path: "services", element: <DashboardServices /> },
  { path: "orders", element: <DashboardOrders /> },
  { path: "orders/:id", element: <OrderPage /> },
  { path: "promo", element: <DashboardPromo /> },
  { path: "referral", element: <DashboardReferral /> },
  { path: "admin", element: <AdminPage /> },
  { path: "notifications", element: <Navigate to="/notifications" replace /> },
  { path: "library", element: <Navigate to="/dashboard/purchases" replace /> },
];

// App versions of account screens (same URL as on the website)
const APP_SCREENS = isNativeApp ? {
  messages: <AppConversationsPage />,
  payouts: <AppPayoutsPage />,
} : {};

// Website: public layout + dashboard layout.
// App: ONE persistent shell for every screen, so the tab bar and the kept-alive
// tabs never unmount when moving between public pages and account pages.
const layoutRoutes = isNativeApp
  ? [{
      element: <AppShell />,
      children: [
        { index: true, element: <AppDiscoverPage /> },
        { path: "library", element: <AppLibraryPage /> },
        { path: "me", element: <AppProfilePage /> },
        { path: "search", element: <AppSearchPage /> },
        { path: "publish", element: <AppPublishPage /> },
        { path: "menu", element: <AppMenuPage /> },
        { path: "messages/:id", element: <AppChatPage /> },
        ...sitePages.filter((r) => r.path !== 'search').map((r) => (r.path === 'notifications' ? { ...r, element: <AppActivityPage /> } : r)),
        { path: "dashboard", children: dashboardPages.map((r) => (APP_SCREENS[r.path] ? { ...r, element: APP_SCREENS[r.path] } : r)) },
        { path: "*", element: <NotFoundPage /> },
      ],
    }]
  : [
      {
        element: <Layout />,
        children: [
          { index: true, element: <HomePage /> },
          ...sitePages,
          { path: "*", element: <NotFoundPage /> },
        ],
      },
      { path: "dashboard", element: <DashboardLayout />, children: dashboardPages },
    ];

export const router = createBrowserRouter([
  { path: "/", element: <AppRoot />, children: layoutRoutes },
]);

export default AppRoot;
