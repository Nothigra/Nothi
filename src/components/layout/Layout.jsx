import { useEffect, useRef, Suspense } from 'react';
import PageLoader from '../common/PageLoader';
import { Outlet, useLocation } from 'react-router';
import SideNav from './SideNav';
import Footer from './Footer';
import QuickLook from '../market/QuickLook';
import CartDrawer from '../cart/CartDrawer';
import IceBackdrop from '../ice/IceBackdrop';
import useMotion, { useReveal } from '../../lib/useMotion';

export default function Layout() {
  const { pathname } = useLocation();

  // once the first page is shown, quietly fetch the pages people open next
  useEffect(() => {
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
    const id = idle(() => {
      import('../../pages/MarketplacePage');
      import('../../pages/ProductPage');
    });
    return () => (window.cancelIdleCallback || clearTimeout)(id);
  }, []);

  // reveal on scroll + every page and card animates in
  useReveal();
  const mainRef = useRef(null);
  useMotion(mainRef);

  // a new page starts at the top
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  return (
    <div className={`app-col${pathname === '/sell' ? ' is-home' : ''}`}>
      <IceBackdrop />
      <SideNav />
      <main ref={mainRef} className="site-main" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: '80vh' }}>
        {/* the page animates in once its code is loaded (inside Suspense),
            never an exit animation that could get stuck */}
        <Suspense fallback={<PageLoader />}>
          <div key={pathname} className="page-in">
            <Outlet />
          </div>
        </Suspense>
      </main>
      {!/^\/(login|onboarding|auth\/|parent\/|checkout\/)/.test(pathname) && <Footer />}
      <CartDrawer />
      <QuickLook />
    </div>
  );
}
