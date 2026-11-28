import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, SlidersHorizontal, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useUnifiedSearch } from '../../hooks/useUnifiedSearch';
import SearchDropdown from '../common/SearchDropdown';
import './Hero.css';
import useS from '../../lib/useS';
import { useAuth } from '../../context/AuthContext';
import { supabase, isMockMode } from '../../lib/supabase';
import { MOCK_PRODUCTS } from '../../lib/seed';

const searchTerms = [
  "hero.searchPresets",
  "hero.searchTransitions",
  "hero.searchOverlays",
  "hero.searchProjectFiles"
];

/* ─────────────── Animated Search ─────────────── */
function AnimatedSearch() {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [query, setQuery] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const baseLang = i18n.language.split('-')[0];
  const { results: searchResults, debouncedQuery } = useUnifiedSearch(query, baseLang);

  useEffect(() => {
    if (query || isFocused) return;
    const interval = setInterval(() => {
      setIndex((prev) => (prev + 1) % searchTerms.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [query, isFocused]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (query) {
      navigate(`/marketplace?q=${encodeURIComponent(query)}`);
    }
  };

  return (
    <div className={`hero-search-wrapper ${isFocused ? 'focused' : ''}`}>
      <form className="hero-search-form" onSubmit={handleSubmit}>
        <div className="search-icon-wrapper">
          <Search size={20} className={isFocused ? 'icon-focused' : ''} />
        </div>
        
        <input 
          type="text" 
          className="hero-search-input" 
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setIsFocused(true)}
        />

        {!query && !isFocused && (
          <div className="hero-search-placeholder">
            <AnimatePresence mode="wait">
              <motion.span
                key={index}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.4, ease: "easeInOut" }}
                className="placeholder-text"
              >
                {t(searchTerms[index])}
              </motion.span>
            </AnimatePresence>
          </div>
        )}

        <button type="button" className="search-filter-btn" aria-label="Filter" onClick={() => navigate('/marketplace')}>
          <SlidersHorizontal size={18} />
        </button>
      </form>
      
      <SearchDropdown 
        query={query}
        debouncedQuery={debouncedQuery}
        results={searchResults}
        isVisible={isFocused}
        onClose={() => setIsFocused(false)}
      />
    </div>
  );
}

/* ─────────────── Proof line (under the buttons): real numbers only ─────────────── */
function Proof() {
  const s = useS();
  const [n, setN] = useState(null);
  useEffect(() => {
    let off = false;
    (async () => {
      if (isMockMode) { setN({ packs: MOCK_PRODUCTS.length, creators: new Set(MOCK_PRODUCTS.map((p) => p.creator_id)).size }); return; }
      const [{ count: packs }, { data: sellers }] = await Promise.all([
        supabase.from('public_products').select('id', { count: 'exact', head: true }),
        supabase.from('public_products').select('seller_id').limit(1000),
      ]);
      if (!off) setN({ packs: packs || 0, creators: new Set((sellers || []).map((r) => r.seller_id)).size });
    })().catch(() => {});
    return () => { off = true; };
  }, []);
  return (
    <p className="hero-proof ice-fade" style={{ animationDelay: '1.05s' }}>
      {n && n.packs > 0 && <span><b>{n.packs}</b>&nbsp;{s('hero.packs')}</span>}
      {n && n.creators > 0 && <span><b>{n.creators}</b>&nbsp;{s('hero.creators')}</span>}
      <span><i className="hero-proof-live" />{s('hero.secure')}</span>
    </p>
  );
}

/* ─────────────── Hero Component ─────────────── */
export default function Hero() {
  const s = useS();
  const { isAuthenticated } = useAuth();
  return (
    <section className="hero-section">
      <div className="hero-inner">
        <div className="hero-content">
          <h1 className="hero-headline">
            <span className="ln"><span>{s('hero.l1')}</span></span>
            <span className="ln"><span className="fx ice-t">{s('hero.l2')}</span></span>
          </h1>

          <p className="hero-subheadline ice-fade" style={{ animationDelay: '.7s' }}>
            {s('hero.sub')}
          </p>

          <div className="hero-search-row ice-fade" style={{ animationDelay: '.8s' }}>
            <AnimatedSearch />
          </div>

          <div className="hero-ctas ice-fade" style={{ animationDelay: '.9s' }}>
            <Link to="/marketplace" className="btn btn-primary btn-lg hero-cta-solid">
              {s('hero.browse')}
              <span className="ice-sq" aria-hidden="true"><ArrowRight size={16} strokeWidth={2.2} /></span>
            </Link>
            <Link to={isAuthenticated ? '/dashboard/upload' : '/login'} className="btn btn-outline btn-lg hero-cta-ghost">
              {s('hero.sell')}
            </Link>
          </div>

          <Proof />
        </div>
      </div>
    </section>
  );
}
