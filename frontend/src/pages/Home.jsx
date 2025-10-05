import React, { useState, useEffect, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, Star, ShoppingBag, Users, Award, Truck } from 'lucide-react';
// Lazy-load ProductCard for faster initial render
const ProductCard = React.lazy(() => import('../components/ProductCard'));
import Button from '../components/common/Button';
import CategoryCard from '../components/CategoryCard';
import HomeBannerCrousel from '../components/common/HomeBannerCrousel';
import { API_BASE, productsList, getCategories } from '../api'
// Use native overflow-x scrolling for a simple, responsive category row
import ProductCardSkeleton from '../components/common/ProductCardSkeleton'
import CategoryCardSkeleton from '../components/common/CategoryCardSkeleton'

const Home = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [error, setError] = useState(null);
  
  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, []);

  const fetchProducts = async () => {
    try {
      const data = await productsList('limit=8')
      // productsList normalizes payloads and returns the array
      const productsArray = Array.isArray(data) ? data : (data?.products || data?.data || [])
      setProducts(productsArray)
      setFeaturedProducts(productsArray.slice(0, 8))
    } catch (error) {
      console.error('Error fetching products:', error)
      setError('Failed to fetch products')
    } finally {
      setLoadingProducts(false)
    }
  }

  const fetchCategories = async () => {
    try {
      const data = await getCategories()
      const categoriesArray = Array.isArray(data) ? data : (data?.categories || data?.data || [])
      setCategories(categoriesArray)
    } catch (error) {
      console.error('Error fetching categories:', error)
      setError('Failed to fetch categories')
    } finally {
      setLoadingCategories(false)
    }
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 bg-red-100 rounded-full flex items-center justify-center">
            <div className="text-2xl">⚠️</div>
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Something went wrong</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <Button onClick={() => window.location.reload()} className="px-4 py-2">Try Again</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 pt-6">
        <HomeBannerCrousel />
      </div>

      <div className="container mx-auto px-4 py-8 space-y-12">
        {(!loadingCategories && categories.length > 0) ? (
          <section>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Shop by Category</h2>
                <p className="text-gray-600 text-sm mt-1">Discover our curated collections</p>
              </div>
              <Link 
                to="/categories" 
                className="text-orange-600 hover:text-orange-700 font-medium text-sm flex items-center space-x-1"
              >
                <span>View all</span>
                <span>→</span>
              </Link>
            </div>
            
            <div className="relative">
              {/* Native horizontal scroll with snap for a clean, responsive layout */}
              <div className="overflow-x-auto no-scrollbar -mx-2 px-2" style={{ WebkitOverflowScrolling: 'touch' }}>
                <div className="flex gap-4 items-start snap-x snap-mandatory">
                  {categories.map(category => (
                    <div key={category.category_id || category.id} className="snap-start flex-shrink-0 w-44 sm:w-48 md:w-56">
                      <CategoryCard category={category} />
                    </div>
                  ))}
                </div>
              </div>

              {/* subtle gradient to indicate more items on the right */}
              <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-gray-50"></div>

              {/* hide scrollbar for WebKit and set sensible defaults for others */}
              <style>{`.no-scrollbar::-webkit-scrollbar{display:none}.no-scrollbar{-ms-overflow-style:none;scrollbar-width:none;}`}</style>
            </div>
          </section>
        ) : (
          // show skeletons while loading categories
          loadingCategories && (
            <section>
              <div className="relative">
                <div className="overflow-x-auto no-scrollbar -mx-2 px-2" style={{ WebkitOverflowScrolling: 'touch' }}>
                  <div className="flex gap-4 items-start snap-x snap-mandatory">
                    {[...Array(6)].map((_, i) => (
                      <div key={i} className="snap-start flex-shrink-0 w-44 sm:w-48 md:w-56">
                        <CategoryCardSkeleton />
                      </div>
                    ))}
                  </div>
                </div>
                <style>{`.no-scrollbar::-webkit-scrollbar{display:none}.no-scrollbar{-ms-overflow-style:none;scrollbar-width:none;}`}</style>
              </div>
            </section>
          )
        )}

        <section>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6 gap-4">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mt-2 flex items-center space-x-2">
                <TrendingUp className="w-6 h-6 text-orange-600" />
                <span>Featured Products</span>
              </h2>
              <p className="text-gray-600 text-sm mt-1">Handpicked favorites just for you</p>
            </div>
            <Link 
              to="/products" 
              className="text-orange-600 hover:text-orange-700 font-medium text-sm flex items-center space-x-1"
            >
              <span>View all</span>
              <span>→</span>
            </Link>
          </div>
          
          {loadingProducts ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {[...Array(8)].map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : featuredProducts.length > 0 ? (
            <>
              {/* Desktop / tablet grid (md and up) */}
              <div className="hidden md:grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                <Suspense fallback={<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">{[...Array(8)].map((_, i) => (<ProductCardSkeleton key={i}/>))}</div>}>
                  {featuredProducts.map(product => (
                    <ProductCard key={product.product_id || product.id} product={product} />
                  ))}
                </Suspense>
              </div>

              {/* Mobile: horizontal scroll list */}
              <div className="md:hidden -mx-4 px-4 overflow-x-auto no-scrollbar" style={{ WebkitOverflowScrolling: 'touch' }}>
                <Suspense fallback={<div className="flex gap-4 pb-2">{[...Array(4)].map((_,i)=>(<div key={i} className="w-64 flex-shrink-0"><ProductCardSkeleton/></div>))}</div>}>
                  <div className="flex gap-4 pb-2">
                    {featuredProducts.map(product => (
                      <div key={product.product_id || product.id} className="w-64 flex-shrink-0">
                        <ProductCard product={product} />
                      </div>
                    ))}
                  </div>
                </Suspense>
                <style>{`.no-scrollbar::-webkit-scrollbar{display:none}.no-scrollbar{-ms-overflow-style:none;scrollbar-width:none;}`}</style>
              </div>
            </>
          ) : (
            <div className="text-center py-16 bg-white rounded-xl border border-gray-100">
              <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                <ShoppingBag className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No products available</h3>
              <p className="text-gray-600 mb-4">Check back later for new products!</p>
              <Button href="/products" className="inline-flex items-center px-4 py-2">Browse all products</Button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default Home;