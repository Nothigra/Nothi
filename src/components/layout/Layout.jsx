import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router';
import SideNav from './SideNav';
import Footer from './Footer';
import CartDrawer from '../cart/CartDrawer';
import IceBackdrop from '../ice/IceBackdrop';
import { motion } from 'framer-motion';

export default function Layout() {
  const { pathname } = useLocation();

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
          <Outlet />
        </motion.div>
      </main>
      <Footer />
      <CartDrawer />
    </div>
  );
}
