import Hero from '../components/home/Hero';
import TrustBar from '../components/home/TestimonialsSection';
import Categories from '../components/home/Categories';
import FeaturedProducts from '../components/home/FeaturedProducts';

/**
 * "Sell on Nothi": the presentation page (it used to be the home page).
 * The home page itself is now the shop.
 */
export default function SellPage() {
  return (
    <div className="home-page">
      <Hero />
      <TrustBar />
      <FeaturedProducts sort="popular" compact />
      <Categories />
    </div>
  );
}
