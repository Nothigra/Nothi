import { createBrowserRouter, Outlet, useNavigate } from 'react-router';
import { useEffect, useState, lazy, Suspense } from 'react';
import PageLoader from './components/common/PageLoader';

// Layouts
import Layout from './components/layout/Layout';
import DashboardLayout from './components/layout/DashboardLayout';

// Main Pages
import HomePage from './pages/HomePage';
// every other page is loaded only when it is opened (smaller first load)
const MarketplacePage = lazy(() => import('./pages/MarketplacePage'));
const ProductPage = lazy(() => import('./pages/ProductPage'));
const BestSellersPage = lazy(() => import('./pages/BestSellersPage'));
const PricingPage = lazy(() => import('./pages/PricingPage'));
const RewardsPage = lazy(() => import('./pages/RewardsPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const CreatorProfilePage = lazy(() => import('./pages/CreatorProfilePage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));

// Shopping Pages
const WishlistPage = lazy(() => import('./pages/WishlistPage'));
const DownloadsPage = lazy(() => import('./pages/DownloadsPage'));
const CheckoutSuccess = lazy(() => import('./pages/CheckoutSuccess'));
const CheckoutCancel = lazy(() => import('./pages/CheckoutCancel'));

import CookieBanner from './components/common/CookieBanner';
import XPGainPopup from './components/common/XPGainPopup';
import CommandPalette from './components/ui/CommandPalette';

// Auth Pages
const LoginPage = lazy(() => import('./pages/LoginPage'));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'));
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));

// Dashboard Pages
const DashboardOverview = lazy(() => import('./pages/dashboard/DashboardOverview'));
const DashboardProducts = lazy(() => import('./pages/dashboard/DashboardProducts'));
const DashboardFollowing = lazy(() => import('./pages/dashboard/DashboardFollowing'));
const DashboardAnalytics = lazy(() => import('./pages/dashboard/DashboardAnalytics'));
const DashboardPayouts = lazy(() => import('./pages/dashboard/DashboardPayouts'));
const DashboardSettings = lazy(() => import('./pages/dashboard/DashboardSettings'));
const DashboardPurchases = lazy(() => import('./pages/dashboard/DashboardPurchases'));
const UploadProductPage = lazy(() => import('./pages/dashboard/UploadProductPage'));
const DashboardBadges = lazy(() => import('./pages/dashboard/DashboardBadges'));

// Community Pages
const MessagesPage = lazy(() => import('./pages/MessagesPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));

// Fallback
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

import { useAuth } from './context/AuthContext';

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
  return (
    <>
      <Suspense fallback={<PageLoader full />}>
        <Outlet />
      </Suspense>
      <CookieBanner />
      <XPGainPopup />
      <CommandPalette isOpen={isCommandPaletteOpen} setIsOpen={setIsCommandPaletteOpen} />
    </>
  );
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppRoot />,
    children: [
      {
        element: <Layout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: "marketplace", element: <MarketplacePage /> },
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
          { path: "*", element: <NotFoundPage /> },
        ]
      },
      {
        path: "dashboard",
        element: <DashboardLayout />,
        children: [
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
          { path: "messages", element: <MessagesPage /> },
        ]
      }
    ]
  }
]);

export default AppRoot;
