import { useEffect } from 'react';

/* What arrives on screen gets a short staggered entrance (.nl-pop in styles/motion.css).
   Works for the first render of a page AND for data that shows up later
   (skeleton → real cards), without touching every page. */
const POP = [
  '.product-card', '.pc', '.ccard', '.v2-card', '.glass-card', '.settings-card', '.premium-stat-card', '.quick-link-card',
  '.card-elevated', '.dashboard-card', '.money-card', '.dp-stat-card', '.dp-list-item', '.stat-item',
  '.v2-row', '.idea-row', '.order-row', '.promo-row', '.admin-row', '.badge-item', '.badge-row',
  '.svc-card', '.purchase-card', '.download-card', '.review-card', '.creator-card', '.category-card',
  '.feature-item', '.trust-item', '.contact-card', '.team-card', '.pricing-card-wrapper', '.roadmap-item',
  '.payout-method-card', '.completion-item', '.pex-made-item', '.seller-item', '.spulse-card',
  '.v2-empty', '.empty-state', '.premium-empty-state', '.dp-empty', '.mx-empty', '.chat-empty',
  '.chat-row', '.mx-row-wrap', '.ia-card', '.nb-grade-card', '.profile-header-card',
  'tbody > tr',
].join(',');

const SKIP = '.sb, .site-footer, footer, .mobile-bottom-nav, .cart-drawer, [data-no-pop]';

function decorate(nodes) {
  const groups = new Map();
  for (const el of nodes) {
    if (el.classList.contains('nl-pop') || el.closest(SKIP)) continue;
    const p = el.parentElement;
    if (!groups.has(p)) groups.set(p, []);
    groups.get(p).push(el);
  }
  for (const list of groups.values()) {
    list.forEach((el, i) => {
      el.style.setProperty('--nl-i', String(Math.min(i, 10)));
      el.classList.add('nl-pop');
      // after it played, drop the class so a later re-mount of a parent does not replay it oddly
      el.addEventListener('animationend', () => el.classList.remove('nl-pop'), { once: true });
    });
  }
}

function fadeImages(root) {
  const imgs = root.matches?.('img') ? [root] : [...(root.querySelectorAll?.('img') || [])];
  for (const img of imgs) {
    if (img.complete || img.closest(SKIP) || img.dataset.noFade != null) continue;
    img.classList.add('nl-img');
    const done = () => img.classList.add('nl-img-ok');
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
  }
}

function reduced() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Watch a container for new content and animate it in. */
export default function useMotion(ref, ready = true) {
  useEffect(() => {
    const root = ref.current;
    if (!ready || !root || reduced()) return undefined;
    const pending = new Set();
    let raf = 0;
    const flush = () => {
      raf = 0;
      const found = [];
      for (const n of pending) {
        if (!n.isConnected) continue;
        if (n.matches?.(POP)) found.push(n);
        n.querySelectorAll?.(POP).forEach((x) => found.push(x));
        fadeImages(n);
      }
      pending.clear();
      decorate(found);
    };
    const queue = (n) => { pending.add(n); if (!raf) raf = requestAnimationFrame(flush); };
    queue(root);
    const mo = new MutationObserver((list) => {
      for (const m of list) m.addedNodes.forEach((n) => { if (n.nodeType === 1) queue(n); });
    });
    mo.observe(root, { childList: true, subtree: true });
    return () => { mo.disconnect(); if (raf) cancelAnimationFrame(raf); };
  }, [ref, ready]);
}

/** Reveal-on-scroll for [data-reveal] blocks and word-by-word titles. */
export function useReveal() {
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    document.documentElement.classList.add('reveal-on');
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('nl-in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    const watch = (r) => r.querySelectorAll?.('[data-reveal]:not(.nl-in), .nl-words:not(.nl-in)').forEach((el) => io.observe(el));
    watch(document);
    const mo = new MutationObserver((list) => { for (const m of list) m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.matches?.('[data-reveal], .nl-words')) io.observe(n); watch(n); } }); });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, []);
}
