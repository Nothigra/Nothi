import { useEffect, useState, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Download, ArrowRight, Package } from 'lucide-react';
import IceUnbox from '../components/v2/IceUnbox';
import useS from '../lib/useS';
import { isMockMode } from '../lib/supabase';
import { m as motion } from 'framer-motion';
import { useGamification } from '../context/GamificationContext';
import { useAuth } from '../context/AuthContext';
import { supabase, withTimeoutSafety } from '../lib/supabase';
import { useCart } from '../context/CartContext';

export default function CheckoutSuccess() {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const [dots, setDots] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [xpGain, setXpGain] = useState(0);
  const s = useS();
  
  const { gamificationState, refreshState } = useGamification();
  const { profile } = useAuth();
  
  // Payment succeeded: take the products that were just paid out of the cart.
  const { completePendingCheckout } = useCart();
  useEffect(() => {
    if (sessionId) completePendingCheckout();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  // Capture the XP before the webhook finishes
  const initialXpRef = useRef(gamificationState?.xp);

  // Animated dots while webhook processes
  useEffect(() => {
    const interval = setInterval(() => {
      setDots(d => d.length >= 3 ? '' : d + '.');
    }, 500);

    let isMounted = true;
    let pollCount = 0;
    const MAX_POLLS = 10; // 10 polls * 2 seconds = 20 seconds max

    const pollForWebhookCompletion = async () => {
      if (!profile || !isMounted) return;
      
      try {
        const { data } = await withTimeoutSafety(() =>
          supabase
            .from('profiles')
            .select('xp')
            .eq('id', profile.id)
            .single()
        );

        if (data) {
          // If XP has increased from what we knew before checkout, the webhook has processed the purchase!
          // (Or if we didn't know the initial XP, we just fallback to the max timeout)
          if (initialXpRef.current !== undefined && data.xp > initialXpRef.current) {
            if (isMounted) {
              setXpGain(data.xp - initialXpRef.current);
              refreshState();
              setIsVerified(true);
            }
            return; // Stop polling
          }
        }
      } catch (err) {
        console.error("Polling error:", err);
      }

      pollCount++;
      if (pollCount < MAX_POLLS) {
        setTimeout(pollForWebhookCompletion, 2000);
      } else {
        // Fallback: Max wait reached, refresh anyway just in case
        if (isMounted) {
          refreshState();
          setIsVerified(true);
        }
      }
    };

    // Start polling (test-data mode: pretend the payment came back)
    if (isMockMode) setTimeout(() => { if (isMounted) { setXpGain(50); setIsVerified(true); } }, 1200);
    else setTimeout(pollForWebhookCompletion, 2000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [profile, refreshState]);

  return (
    <div className="checkout-success-page">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        style={{ maxWidth: '480px', width: '100%', textAlign: 'center' }}
      >
        <h1 style={{ fontSize: '28px', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0 0 8px', fontFamily: 'var(--font-display)' }}>
          {s('unbox.title')}
        </h1>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: '15px', margin: '0 0 28px', lineHeight: 1.6 }}>
          {isVerified ? s('unbox.confirmed') : <>{s('unbox.verifying')}{dots}</>}
        </p>

        <IceUnbox ready={isVerified} xp={xpGain}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%', minWidth: 280, marginTop: 8 }}>
            <Link to="/dashboard/purchases" className="btn btn-primary"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '14px 24px', fontSize: '15px' }}>
              <Download size={18} /> {s('unbox.toPurchases')}
            </Link>
            <Link to="/marketplace" className="btn btn-outline"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '14px 24px', fontSize: '15px' }}>
              <Package size={18} /> {s('unbox.continue')} <ArrowRight size={16} />
            </Link>
          </div>
        </IceUnbox>
      </motion.div>
    </div>
  );
}
