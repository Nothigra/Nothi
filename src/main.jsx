import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { LazyMotion } from 'framer-motion';
import { RouterProvider } from 'react-router';
import { router } from './App.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { WishlistProvider } from './context/WishlistContext.jsx';
import { CurrencyProvider } from './context/CurrencyContext.jsx';
import { GamificationProvider } from './context/GamificationContext.jsx';
import './config/i18n.js';
import './fonts.css';
import './index.css';
import './styles/foundation.css';
import './styles/ice.css';
import './styles/fields.css';
import './styles/motion.css';
import './styles/frost.css';
import './styles/smoke.css';
import './styles/porcelain.css';
import './styles/mosaic.css';
import './styles/ring.css';
import { isNativeApp, platform, startNativeApp } from './lib/native';
import { supabase } from './lib/supabase';

if (isNativeApp) document.documentElement.classList.add('is-app', `platform-${platform}`);
startNativeApp({ router, supabase });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LazyMotion features={() => import('./lib/motionFeatures').then((r) => r.default)}>
    <AuthProvider>
      <ThemeProvider>
        <CartProvider>
          <WishlistProvider>
            <CurrencyProvider>
              <GamificationProvider>
                <Suspense fallback={isNativeApp ? null : <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div className="loader spin"></div></div>}>
                  <RouterProvider router={router} />
                </Suspense>
              </GamificationProvider>
            </CurrencyProvider>
          </WishlistProvider>
        </CartProvider>
      </ThemeProvider>
    </AuthProvider>
    </LazyMotion>
  </StrictMode>
);

// installable app: the service worker makes the app open fast and survive a weak connection
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
