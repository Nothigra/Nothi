import { useEffect, Suspense } from 'react';
import PageLoader from '../common/PageLoader';
import { Outlet, useLocation } from 'react-router';
import SideNav from './SideNav';
import Footer from './Footer';
import CartDrawer from '../cart/CartDrawer';
import IceBackdrop from '../ice/IceBackdrop';
import { motion } from 'framer-motion';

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

  // a new page starts at the top
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  return (
    <div className={`app-col${pathname === '/' ? ' is-home' : ''}`}>
      <IceBackdrop />
      <SideNav />
      <main className="site-main" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: '80vh' }}>
        {/* the new page fades in right away: no exit animation that could get stuck
            and leave the page empty (it happened going back to the home page) */}
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
        >
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </motion.div>
      </main>
      <Footer />
      <CartDrawer />
    </div>
  );
}
