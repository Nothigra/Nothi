import { useTranslation } from 'react-i18next';
import { useWishlist } from '../context/WishlistContext';
import ProductCard from '../components/product/ProductCard';
import './WishlistPage.css';
import EmptyState from '../components/common/EmptyState';
import tx from '../lib/tx';

export default function WishlistPage() {
  const { t } = useTranslation();
  const { items, removeFromWishlist } = useWishlist();

  if (items.length === 0) {
    return (
      <div className="dashboard-page">
        <div className="dashboard-page-header"><div><h1 className="dashboard-title">{t('wishlist.title')}</h1></div></div>
        <EmptyState mood="idle" title={t('wishlist.empty')} text={t('wishlist.emptyDesc')} action={tx('Browse Marketplace')} to="/marketplace" />
      </div>
    );
  }

  return (
    <div className="container-2xl py-2xl">
      <h1 className="page-title mb-2xl">{t('wishlist.title')}</h1>
      
      <div className="products-grid-view">
        {items.map(product => (
          <ProductCard 
            key={product.id} 
            product={product} 
            onRemove={() => removeFromWishlist(product.id)}
          />
        ))}
      </div>
    </div>
  );
}
