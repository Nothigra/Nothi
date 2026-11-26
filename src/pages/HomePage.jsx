import Hero from '../components/home/Hero';
import TrustBar from '../components/home/TestimonialsSection';
import Categories from '../components/home/Categories';
import FeaturedProducts from '../components/home/FeaturedProducts';
import './HomePage.css';

export default function HomePage() {
  return (
    <div className="home-page">
      <Hero />
      <TrustBar />
      <Categories />
      <FeaturedProducts />
    </div>
  );
}
