import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import CategoryCard from '../components/common/CategoryCard';
import HomeBannerCrousel from '../components/common/HomeBannerCrousel';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, FreeMode } from 'swiper/modules';
import { 
  Truck, 
  Shield, 
  RotateCcw, 
  Headphones,
  Star,
  TrendingUp,
  Gift,
  Mail
} from 'lucide-react';
import 'swiper/css';
import 'swiper/css/free-mode';
import 'swiper/css/autoplay';
import * as api from '../api';

const Home = () => {
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch products and categories from API
        const [productsRes, categoriesRes] = await Promise.all([
          api.productsList('limit=12'),
          api.getCategories()
        ]);

        // Handle products response
        const productsData = productsRes?.data || productsRes;
        if (Array.isArray(productsData)) {
          setFeaturedProducts(productsData);
        } else if (productsData?.products) {
          setFeaturedProducts(productsData.products || []);
        } else {
          setFeaturedProducts([]);
        }

        // Handle categories response
        const categoriesData = categoriesRes?.data || categoriesRes;
        setCategories(Array.isArray(categoriesData) ? categoriesData : []);

        setLoading(false);
      } catch (error) {
        console.error('Error fetching data:', error);
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Banner Carousel */}
        <HomeBannerCrousel />
        
        {/* Categories Section */}
        {categories.length > 0 && (
          <section className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Shop by Category</h2>
            <div className="relative">
              <Swiper
                modules={[FreeMode, Autoplay]}
                spaceBetween={16}
                slidesPerView="auto"
                freeMode={true}
                loop={categories.length > 3}
                autoplay={{ 
                  delay: 2500, 
                  disableOnInteraction: false,
                  pauseOnMouseEnter: true 
                }}
                speed={600}
                className="pb-4 -mx-2 px-2"
                breakpoints={{
                  320: {
                    slidesPerView: 1.5,
                    spaceBetween: 12,
                  },
                  480: {
                    slidesPerView: 2.5,
                    spaceBetween: 16,
                  },
                  768: {
                    slidesPerView: 3.5,
                    spaceBetween: 16,
                  },
                  1024: {
                    slidesPerView: 4.5,
                    spaceBetween: 20,
                  },
                  1280: {
                    slidesPerView: 5.5,
                    spaceBetween: 24,
                  },
                }}
              >
                {categories.map(category => (
                  <SwiperSlide key={category.category_id || category.id} style={{ width: 192, flexShrink: 0 }}>
                    <CategoryCard category={category} />
                  </SwiperSlide>
                ))}
              </Swiper>
              {/* Gradient fade effect for scroll indication */}
              <div className="pointer-events-none absolute inset-y-0 right-0 w-20 bg-gradient-to-l from-gray-50"></div>
            </div>
          </section>
        )}

        {/* Featured Products Section */}
        <section className="mb-16">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-900">Featured Products</h2>
            <Link 
              to="/products" 
              className="text-indigo-600 hover:text-indigo-700 font-medium text-sm"
            >
              View all products →
            </Link>
          </div>
          
          {featuredProducts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
              {featuredProducts.map(product => (
                <ProductCard key={product.product_id || product.id} product={product} />
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="w-24 h-24 mx-auto mb-4 bg-gray-200 rounded-full flex items-center justify-center">
                <div className="text-4xl">📦</div>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No products available</h3>
              <p className="text-gray-600">Check back later for new products!</p>
            </div>
          )}
        </section>

      </div>
    </div>
  );
};

export default Home;