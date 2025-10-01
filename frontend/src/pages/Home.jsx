import React, { useEffect, useState } from 'react';
import ProductCard from '../components/ProductCard';
import CategoryCard from '../components/common/CategoryCard';
import HomeBannerCrousel from '../components/common/HomeBannerCrousel';
import Breadcrumb from '../components/Breadcrumb';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, FreeMode } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/free-mode';
import 'swiper/css/autoplay';
import * as api from '../api';

const Home = () => {
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch products and categories from API
        const [productsRes, categoriesRes] = await Promise.all([
          api.productsList(`limit=12&page=${page}`),
          api.getCategories()
        ]);

        // Handle products response
        const productsData = productsRes?.data || productsRes;
        if (Array.isArray(productsData)) {
          setFeaturedProducts(productsData);
          setTotalPages(Math.ceil(productsData.length / 12));
        } else if (productsData?.products) {
          setFeaturedProducts(productsData.products || []);
          setTotalPages(productsData.pagination?.total_pages || Math.ceil((productsData.total || 0) / 12));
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
  }, [page]);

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
        
        {/* Categories Section with Swiper */}
        {categories.length > 0 && (
          <section className="mb-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-6 mt-2">Shop by Category</h2>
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
        <section>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-900">Featured Products</h2>
            <a 
              href="/products" 
              className="text-indigo-600 hover:text-indigo-700 font-medium text-sm"
            >
              View all products →
            </a>
          </div>
          
          {featuredProducts.length > 0 ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
                {featuredProducts.map(product => (
                  <ProductCard key={product.product_id || product.id} product={product} />
                ))}
              </div>
              
              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex justify-center mt-8 gap-2">
                  <button
                    className="px-4 py-2 rounded-lg bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    onClick={() => setPage(page - 1)}
                    disabled={page === 1}
                  >
                    Previous
                  </button>
                  <span className="px-4 py-2 text-gray-700 flex items-center">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    className="px-4 py-2 rounded-lg bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    onClick={() => setPage(page + 1)}
                    disabled={page === totalPages}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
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

        {/* Additional Sections - You can add more as needed */}
        <section className="mt-16 bg-white rounded-xl p-8 shadow-sm">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Why Choose Anpurna Vision?</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-8">
              <div className="text-center">
                <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl">🚚</span>
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Free Shipping</h3>
                <p className="text-gray-600 text-sm">Free shipping on orders over ₹500</p>
              </div>
              <div className="text-center">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl">🔒</span>
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Secure Payment</h3>
                <p className="text-gray-600 text-sm">Your payment information is encrypted and secure</p>
              </div>
              <div className="text-center">
                <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl">⭐</span>
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Quality Products</h3>
                <p className="text-gray-600 text-sm">Carefully curated products for the best experience</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Home;