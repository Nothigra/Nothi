import React from 'react';
import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ShoppingBag, X, ArrowRight, Tag, Info } from 'lucide-react';
import { m as motion, AnimatePresence } from 'framer-motion';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { getLocalizedString } from '../../utils/i18nHelpers';
import { createPurchase, getProductById } from '../../api/productApi';
import { supabase, isMockMode, invokeFunction, withTimeoutSafety } from '../../lib/supabase';
import { getThumbnailUrl } from '../../utils/mediaHelpers';
import LivingCapy from '../capy/LivingCapy';
import useS from '../../lib/useS';
import { checkCoupon, guessCountry, withdrawalDays } from '../../api/v2Api';
import './CartDrawer.css';
import tx from '../../lib/tx';

export default function CartDrawer() {
  const { t, i18n } = useTranslation();
  const { isCartOpen, closeCart, items, subtotal, removeItem, clearCart, rememberPendingCheckout } = useCart();
  const { formatPrice, formatEur, isConverted } = useCurrency();
  const { profile, updateProfile } = useAuth();
  const navigate = useNavigate();
  const baseLang = (i18n.language || 'en').split('-')[0];

  const [isCheckingOut, setIsCheckingOut] = React.useState(false);
  const [checkoutError, setCheckoutError] = React.useState(null);
  const s = useS();
  // Withdrawal right: ticked = "download now, I give up my right to cancel" (the law needs an explicit choice)
  const [waive, setWaive] = React.useState(true);
  const country = React.useMemo(() => guessCountry(profile), [profile]);
  const days = withdrawalDays(country);
  // Promo code
  const [couponOpen, setCouponOpen] = React.useState(false);
  const [coupon, setCoupon] = React.useState('');
  const [couponOff, setCouponOff] = React.useState({}); // productId -> percent
  const [couponMsg, setCouponMsg] = React.useState('');
  const priceOf = (item) => Number(item.chosenPrice ?? item.salePrice ?? item.sale_price ?? item.price);
  const discount = items.reduce((sum, item) => sum + (couponOff[item.id] ? priceOf(item) * couponOff[item.id] / 100 : 0), 0);
  const applyCoupon = async () => {
    const code = coupon.trim().toUpperCase();
    if (!code) return;
    const rows = await checkCoupon(code, items.map((i) => i.id));
    const map = Object.fromEntries(rows.map((r) => [r.product_id, Number(r.percent_off)]));
    setCouponOff(map);
    setCouponMsg(rows.length ? s('cart.couponOk', { n: rows.length }) : s('cart.couponBad'));
  };

  const handleCheckout = async () => {
    if (!profile) {
      closeCart();
      navigate('/login');
      return;
    }
    
    setIsCheckingOut(true);
    setCheckoutError(null);
    
    try {
      // Re-read every product: the cart is a snapshot and the price may have
      // changed since it was added. Free = CURRENT regular price 0 (a promotion
      // can never make a product free).
      const freshItems = [];
      for (const item of items) {
        // (mock mode: locally created demo products aren't in the seed list)
        const freshProduct = (await getProductById(item.id, isMockMode)) || (isMockMode ? item : null);
        if (!freshProduct) throw new Error(t('cart.productUnavailable', 'A product in your cart is no longer available.'));
        freshItems.push(freshProduct);
      }
      const freeItems  = freshItems.filter(p => Number(p.price ?? 0) === 0);
      const paidItems  = freshItems.filter(p => Number(p.price ?? 0) >  0);

      // ── Free items: direct insert (the DB re-checks that the product is free) ──
      for (const freshProduct of freeItems) {
        const claim = await createPurchase({
          buyer_id:   profile.id,
          seller_id:  freshProduct.seller_id || freshProduct.creator_id,
          product_id: freshProduct.id,
          price_paid: 0,
          currency:   'EUR',
          is_free:    true,
          status:     'completed'
        }, isMockMode);
        if (!claim?.success) {
          throw new Error(t('cart.claimFailed', 'Could not add a free product to your library. Please try again.'));
        }
      }

      // Free items are in the library now — take them out of the cart right away
      // (even if the buyer then cancels the payment for the paid ones).
      if (!isMockMode) freeItems.forEach(p => removeItem(p.id));

      // ── Paid items: ONE Stripe Checkout for all of them (any sellers) ────────
      if (paidItems.length > 0 && !isMockMode) {
        const data = await invokeFunction('create-checkout-session', {
          productIds: paidItems.map(p => p.id),
          waiveWithdrawal: waive,
          country,
          coupon: Object.keys(couponOff).length ? coupon.trim().toUpperCase() : undefined,
          prices: Object.fromEntries(items.filter((i) => i.chosenPrice).map((i) => [i.id, i.chosenPrice])),
        });
        if (data?.error) throw new Error(data.error);
        // Don't clear the cart yet — the buyer may cancel on Stripe's page.
        // CheckoutSuccess removes exactly these products once payment succeeds.
        rememberPendingCheckout(data.productIds || paidItems.map(p => p.id));
        closeCart();
        window.location.href = data.url;
        return;
      }

      if (isMockMode) {
        const currentPurchases = profile.purchases || [];
        const newPurchases = items.map(item => item.id);
        const uniquePurchases = Array.from(new Set([...currentPurchases, ...newPurchases]));
        await updateProfile({ purchases: uniquePurchases });
      }

      clearCart();
      closeCart();
      navigate('/dashboard/purchases');
    } catch (err) {
      console.error('Checkout error:', err);
      const msg = err.message || '';
      if (msg.includes('already_purchased') || msg.includes('nothing_to_pay')) {
        setCheckoutError(t('cart.alreadyOwned', 'You already own the products in your cart. Remove them to continue.'));
      } else if (msg.includes('too_many_items')) {
        setCheckoutError(t('cart.tooManyItems', 'Too many products for one payment (20 max). Remove a few and try again.'));
      } else if (msg.includes('seller_not_connected')) {
        setCheckoutError('A creator in your cart hasn\'t connected their Stripe account yet.');
      } else if (msg.includes('seller_not_ready')) {
        setCheckoutError('A creator\'s Stripe account isn\'t fully verified yet. Try again later.');
      } else {
        setCheckoutError(msg || t('cart.checkoutFailed', 'Failed to complete checkout.'));
      }
    } finally {
      setIsCheckingOut(false);
    }
  };

  return (
    <AnimatePresence>
      {isCartOpen && (
        <div className="cart-drawer-overlay" onClick={closeCart}>
          <motion.div 
            className="cart-drawer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cart-drawer-header">
              <h2>
                <ShoppingBag size={20} />
                {t('cart.title', 'Your Cart')}
              </h2>
              <button className="btn-icon" onClick={closeCart}>
                <X size={20} />
              </button>
            </div>

            <div className="cart-drawer-content">
              {items.length === 0 ? (
                <div className="cart-drawer-empty">
                  <LivingCapy mood="sleep" size={84} label={s('cart.sleepingCapy')} />
                  <h3>{t('cart.empty', 'Your cart is empty')}</h3>
                  <p className="text-muted text-sm">{t('cart.emptyDesc', 'Looks like you haven\'t added anything yet.')}</p>
                  <button className="btn btn-primary mt-sm" onClick={closeCart}>
                    {t('cart.continueShopping', 'Continue Shopping')}
                  </button>
                </div>
              ) : (
                items.map(item => (
                  <div key={item.id} className="cart-drawer-item">
                    <img 
                      src={getThumbnailUrl(item) || item.image || `https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=200&h=150&fit=crop&q=80&sig=${item.id}`} 
                      alt={getLocalizedString(item.title, baseLang)} 
                      className="cart-drawer-item-img"
                    />
                    <div className="cart-drawer-item-info">
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <Link 
                            to={`/product/${item.id}`} 
                            className="cart-drawer-item-title"
                            onClick={closeCart}
                          >
                            {getLocalizedString(item.title, baseLang)}
                          </Link>
                          <button 
                            className="btn-icon" 
                            style={{ padding: '4px', marginLeft: '8px', color: 'var(--color-danger, #ef4444)' }}
                            onClick={() => removeItem(item.id)}
                            aria-label={t('cart.remove', 'Remove')}
                          >
                            <X size={16} />
                          </button>
                        </div>
                      </div>
                      <div className="cart-drawer-item-price">
                        {item.chosenPrice ? formatPrice(item.chosenPrice) : (item.salePrice ?? item.sale_price) != null ? (
                          <>
                            <s style={{ opacity: 0.6, marginRight: 6, fontWeight: 400 }}>{formatPrice(item.price)}</s>
                            {formatPrice(item.salePrice ?? item.sale_price)}
                          </>
                        ) : formatPrice(item.price)}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {items.length > 0 && (
              <div className="cart-drawer-footer">
                <div className="cart-drawer-summary-row">
                  <span>{t('cart.subtotal', 'Subtotal')}</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="cart-drawer-summary-row cart-discount">
                    <span><Tag size={14} /> {coupon.toUpperCase()}</span>
                    <span>−{formatPrice(discount)}</span>
                  </div>
                )}
                {discount > 0 && (
                  <div className="cart-drawer-summary-row" style={{ fontWeight: 700 }}>
                    <span>{s('cart.total')}</span>
                    <span>{formatPrice(subtotal - discount)}</span>
                  </div>
                )}
                {!couponOpen ? (
                  <button type="button" className="cart-coupon-link" onClick={() => setCouponOpen(true)}>
                    <Tag size={14} /> {s('cart.haveCoupon')}
                  </button>
                ) : (
                  <div className="cart-coupon">
                    <input value={coupon} onChange={(e) => { setCoupon(e.target.value); setCouponMsg(''); }}
                      onKeyDown={(e) => e.key === 'Enter' && applyCoupon()}
                      placeholder={s('cart.couponPlaceholder')} maxLength={24} aria-label={s('cart.couponPlaceholder')} />
                    <button type="button" className="btn btn-outline btn-sm" onClick={applyCoupon}>{s('cart.apply')}</button>
                    {couponMsg && <p className="text-xs text-secondary" style={{ gridColumn: '1 / -1', margin: 0 }}>{couponMsg}</p>}
                  </div>
                )}
                <label className={`cart-waive ${waive ? 'on' : ''}`}>
                  <input type="checkbox" checked={waive} onChange={(e) => setWaive(e.target.checked)} />
                  <span>
                    <b>{s('cart.waiveTitle')}</b>
                    <small>{waive ? s('cart.waiveOn') : s('cart.waiveOff', { days })}</small>
                  </span>
                </label>
                <Link to="/refunds" className="cart-waive-more" onClick={closeCart}><Info size={12} /> {s('cart.waiveMore')}</Link>
                {isConverted && subtotal > 0 && (
                  <p className="text-xs text-secondary mb-sm" style={{ textAlign: 'right' }}>
                    {t('product.chargedInEur', { amount: formatEur(subtotal - discount), defaultValue: 'Charged in EUR: {{amount}}' })}
                  </p>
                )}
                <p className="text-xs text-secondary mb-sm" style={{ textAlign: 'right' }}>{tx('Card, PayPal, Apple Pay & more · secured by Stripe')}</p>
                {checkoutError && (
                  <div className="text-danger text-sm mb-sm text-center">
                    {checkoutError}
                  </div>
                )}
                <button 
                  className="btn btn-primary btn-block" 
                  onClick={handleCheckout}
                  disabled={isCheckingOut}
                >
                  {isCheckingOut ? (
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div className="loader spin" style={{ width: '16px', height: '16px', borderWidth: '2px' }}></div>
                      {t('cart.processing', 'Processing...')}
                    </span>
                  ) : (
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {t('cart.checkout', 'Checkout')} <ArrowRight size={18} />
                    </span>
                  )}
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
