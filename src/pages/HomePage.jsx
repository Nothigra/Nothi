import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { queryPublicProducts } from '../api/productApi';
import { getTopSellers } from '../api/leaderboardApi';
import ProductRail from '../components/market/ProductRail';
import { CATS, catLabel } from '../components/market/cats';
import CapyMark from '../components/ice/CapyMark';
import tx from '../lib/tx';
import '../components/market/market.css';
import './HomePage.css';

/**
 * The home page IS the marketplace: shelves of products, like a shop floor.
 * Visitors get one line saying what Nothi is; everything else is products.
 */
export default function HomePage() {
  const { t } = useTranslation();
  const { isAuthenticated, profile, isMockMode, isLoading } = useAuth();
  const [data, setData] = useState(null);
  const [creators, setCreators] = useState([]);

  const mySoftware = (profile?.software || []).filter((s) => s && s !== 'All')[0] || null;

  useEffect(() => {
    if (isLoading) return undefined;
    let alive = true;
    const q = (opts) => queryPublicProducts(opts, isMockMode).then((r) => r.items || []);
    Promise.all([
      q({ sort: 'popular', limit: 9 }),
      q({ sort: 'newest', limit: 12 }),
      q({ free: true, sort: 'popular', limit: 12 }),
      q({ sort: 'popular', limit: 120 }),
      mySoftware ? q({ software: [mySoftware], sort: 'popular', limit: 12 }) : Promise.resolve([]),
    ]).then(([trending, fresh, free, pool, forYou]) => {
      if (!alive) return;
      const byCat = {};
      for (const p of pool) (byCat[p.category] ||= []).push(p);
      setData({ trending, fresh, free, byCat, forYou });
    });
    getTopSellers(false, isMockMode).then((list) => { if (alive) setCreators((list || []).slice(0, 8)); });
    return () => { alive = false; };
  }, [isMockMode, isLoading, mySoftware]);

  const loading = !data;
  // a category gets its own shelf once it has enough products to browse
  const catShelves = data ? CATS.filter((c) => (data.byCat[c.id] || []).length >= 3).slice(0, 5) : [];

  return (
    <div className="mk-page mk-home">
      {!isAuthenticated && (
        <div className="welcome">
          <h1>{tx('The marketplace for video editors.')} <em>{tx('Made by editors.')}</em></h1>
          <div className="welcome-cta">
            <Link to="/sell" className="btn btn-outline">{tx('Sell on Nothi')}</Link>
            <Link to="/login" className="btn btn-primary">{tx('Create an account')}</Link>
          </div>
        </div>
      )}

      <nav className="catbar" aria-label={tx('Categories')}>
        {CATS.map(({ id, icon: Icon }) => (
          <Link key={id} to={`/marketplace?category=${id}`}>
            <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
            {catLabel(t, id)}
          </Link>
        ))}
      </nav>

      <div className="mk-shelves">
        <ProductRail size="lg" title={tx('Trending this week')} to="/marketplace?sort=popular" products={data?.trending} loading={loading} />

        {data?.forYou?.length > 0 && (
          <ProductRail title={tx('For {{software}}', { software: mySoftware })} to={`/marketplace?software=${encodeURIComponent(mySoftware)}`} products={data.forYou} />
        )}

        <ProductRail title={tx('New this week')} to="/marketplace?sort=newest" products={data?.fresh} loading={loading} />

        {catShelves.slice(0, 2).map((c) => (
          <ProductRail key={c.id} title={catLabel(t, c.id)} to={`/marketplace?category=${c.id}`} products={data.byCat[c.id].slice(0, 12)} />
        ))}

        <ProductRail title={tx('Free to download')} sub={tx('Try a creator before you buy from them.')} to="/marketplace?price=free" products={data?.free} />

        {creators.length > 0 && (
          <section className="rail">
            <header className="rail-h">
              <div className="rail-t"><h2><Link to="/best-sellers">{tx('Creators to follow')}</Link></h2></div>
              <div className="rail-nav"><Link to="/best-sellers" className="rail-all">{tx('See all')}</Link></div>
            </header>
            <div className="crow">
              {creators.map((c) => (
                <Link key={c.id || c.username} to={`/creator/${c.username}`} className="ccard">
                  <span className="ccard-av">{c.avatar_url ? <img src={c.avatar_url} alt="" /> : (c.username || '?').charAt(0).toUpperCase()}</span>
                  <span className="ccard-t">
                    <b>{c.username}</b>
                    <small>{c.bio || (c.products_count ? tx('{{n}} products', { n: c.products_count }) : tx('Creator on Nothi'))}</small>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {catShelves.slice(2).map((c) => (
          <ProductRail key={c.id} title={catLabel(t, c.id)} to={`/marketplace?category=${c.id}`} products={data.byCat[c.id].slice(0, 12)} />
        ))}
      </div>

      {(
        <aside className="sellband">
          <CapyMark className="mark" />
          <div>
            <b>{tx('Your presets could be paying you.')}</b>
            <p>{tx('Open your shop in two minutes. You keep 95% of each sale, minus payment fees.')}</p>
          </div>
          <Link to={isAuthenticated ? '/dashboard/upload' : '/sell'} className="btn">{isAuthenticated ? tx('Publish a product') : tx('Sell on Nothi')}</Link>
        </aside>
      )}
    </div>
  );
}
