import { useEffect } from 'react';

// While the page's own big search is on screen, the top bar hides its search.
export default function useHeroSearch(selector, dep) {
  useEffect(() => {
    const el = document.querySelector(selector);
    const root = document.documentElement;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([e]) => root.classList.toggle('hero-search-on', e.isIntersecting), { rootMargin: '-70px 0px 0px 0px' });
    io.observe(el);
    return () => { io.disconnect(); root.classList.remove('hero-search-on'); };
  }, [selector, dep]);
}
