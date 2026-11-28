import { useEffect, Suspense } from 'react';
import PageLoader from '../common/PageLoader';
import { Outlet, useNavigate } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import SideNav from './SideNav';
import HubTabs from '../hub/HubTabs';
import CartDrawer from '../cart/CartDrawer';
import IceBackdrop from '../ice/IceBackdrop';
import './DashboardLayout.css';
import '../../pages/dashboard/DashboardPages.css'; // shared by every dashboard page

/* Dashboard pages use the same left menu as the rest of the site. */
export default function DashboardLayout() {
  const navigate = useNavigate();
  const { profile, isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    // Only redirect if we are fully loaded and there is no authenticated session
    if (!isLoading && !isAuthenticated) {
      navigate('/login');
    } else if (!isLoading && profile && (!profile.onboarding_completed || !profile.username)) {
      navigate('/onboarding');
    }
  }, [isLoading, isAuthenticated, profile, navigate]);

  if (isLoading) {
    return (
      <div className="dashboard-layout" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="loader spin"></div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  return (
    <div className="app-col is-dash">
      <IceBackdrop />
      <SideNav />
      <main className="dashboard-content-area has-hub">
        <HubTabs />
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>
      <CartDrawer />
    </div>
  );
}
