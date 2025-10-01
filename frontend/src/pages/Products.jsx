import React, { useEffect, useState, Suspense, lazy, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import Breadcrumb from '../components/Breadcrumb';
import { Search, Filter, X, ChevronDown } from 'lucide-react';
import * as api from '../api';

// Error Boundary Component
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({
      error: error,
      errorInfo: errorInfo
    });
    console.error('React Error Boundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="max-w-md w-full bg-white rounded-lg shadow-md p-6">
            <div className="text-red-500 mb-4">
              <h2 className="text-xl font-bold">Something went wrong</h2>
              <p className="text-sm text-gray-600 mt-2">
                An error occurred while loading the products page.
              </p>
            </div>
            {this.state.error && (
              <details className="text-xs text-gray-500 mt-4">
                <summary className="cursor-pointer font-medium">Error Details</summary>
                <pre className="mt-2 p-2 bg-gray-100 rounded text-xs overflow-auto">
                  {this.state.error.toString()}
                  {this.state.errorInfo.componentStack}
                </pre>
              </details>
            )}
            <button
              onClick={() => window.location.reload()}
              className="mt-4 w-full px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Lazy load ProductCard for better performance
const ProductCard = lazy(() => import('../components/ProductCard'));

// Custom styles for the dual range slider
const sliderStyles = `
  .dual-range-slider {
    position: relative;
    width: 100%;
    height: 8px;
    background: #E5E7EB;
    border-radius: 4px;
    outline: none;
  }
  
  .dual-range-slider .slider-track {
    position: absolute;
    height: 8px;
    background: #EA580C;
    border-radius: 4px;
  }
  
  .dual-range-slider input[type="range"] {
    position: absolute;
    top: -6px;
    width: 100%;
    height: 20px;
    background: none;
    pointer-events: none;
    -webkit-appearance: none;
    -moz-appearance: none;
  }
  
  .dual-range-slider input[type="range"]::-webkit-slider-thumb {
    pointer-events: all;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #EA580C;
    cursor: pointer;
    border: 3px solid #ffffff;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
    -webkit-appearance: none;
  }
  
  .dual-range-slider input[type="range"]::-moz-range-thumb {
    pointer-events: all;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #EA580C;
    cursor: pointer;
    border: 3px solid #ffffff;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
    -moz-appearance: none;
  }
  
  @keyframes fade-in {
    from {
      opacity: 0;
      transform: translateY(20px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  
  .animate-fade-in {
    animation: fade-in 0.6s ease-out;
  }
`;

// Create a separate context for filter state to prevent product re-renders
const FilterContext = React.createContext();

// Filter Provider Component - manages all filter state separately
const FilterProvider = ({ children }) => {
  const [searchParams] = useSearchParams();
  
  // Filter states - isolated from product rendering
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || '');
  const [selectedDiscount, setSelectedDiscount] = useState(searchParams.get('discount') || '');
  const [priceRange, setPriceRange] = useState({
    min: searchParams.get('min_price') || '',
    max: searchParams.get('max_price') || ''
  });
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'name');
  
  // Memoized context value to prevent unnecessary re-renders
  const contextValue = React.useMemo(() => ({
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    selectedDiscount,
    setSelectedDiscount,
    priceRange,
    setPriceRange,
    sortBy,
    setSortBy
  }), [searchQuery, selectedCategory, selectedDiscount, priceRange, sortBy]);

  return (
    <FilterContext.Provider value={contextValue}>
      {children}
    </FilterContext.Provider>
  );
};

// Custom hook to use filter context
const useFilters = () => {
  const context = React.useContext(FilterContext);
  if (!context) {
    throw new Error('useFilters must be used within FilterProvider');
  }
  return context;
};

// Completely isolated Products Container - only re-renders when products change
const ProductsContainer = React.memo(({ 
  products, 
  loading, 
  productsLoading, 
  page, 
  totalPages, 
  totalProducts, 
  setPage 
}) => {
  return (
    <MainProductsContent
      loading={loading}
      productsLoading={productsLoading}
      products={products}
      page={page}
      totalPages={totalPages}
      totalProducts={totalProducts}
      setPage={setPage}
    />
  );
}, (prevProps, nextProps) => {
  // Ultra-strict comparison to prevent any unnecessary re-renders
  return (
    prevProps.loading === nextProps.loading &&
    prevProps.productsLoading === nextProps.productsLoading &&
    prevProps.page === nextProps.page &&
    prevProps.totalPages === nextProps.totalPages &&
    prevProps.totalProducts === nextProps.totalProducts &&
    prevProps.products === nextProps.products // Reference equality check
  );
});

// Main Products Content Component - handles product display and pagination
const MainProductsContent = React.memo(({ 
  loading, 
  productsLoading, 
  products, 
  page, 
  totalPages, 
  totalProducts, 
  setPage 
}) => {
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, index) => (
            <ProductCardSkeleton key={index} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Products Grid */}
      <div className="relative">
        {productsLoading && (
          <div className="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center z-10">
            <div className="flex items-center gap-2 text-orange-600">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-orange-600"></div>
              <span className="text-sm font-medium">Filtering...</span>
            </div>
          </div>
        )}
        
        {products.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product, index) => (
              <Suspense key={product.product_id || product.id} fallback={<ProductCardSkeleton />}>
                <ProductCard product={product} />
              </Suspense>
            ))}
            
            {/* Show additional skeletons while filtering */}
            {productsLoading && [...Array(3)].map((_, index) => (
              <ProductCardSkeleton key={`skeleton-${index}`} />
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <div className="text-gray-400 mb-4">
              <Search size={48} className="mx-auto" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No products found</h3>
            <p className="text-gray-600">Try adjusting your search or filter criteria</p>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-2 mt-8">
          <button
            onClick={() => setPage(page - 1)}
            disabled={page === 1}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          
          <div className="flex gap-1">
            {[...Array(Math.min(totalPages, 5))].map((_, index) => {
              const pageNum = Math.max(1, Math.min(totalPages - 4, page - 2)) + index;
              return (
                <button
                  key={pageNum}
                  onClick={() => setPage(pageNum)}
                  className={`px-3 py-2 text-sm font-medium rounded-lg ${
                    page === pageNum
                      ? 'bg-orange-600 text-white'
                      : 'text-gray-700 bg-white border border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}
          </div>
          
          <button
            onClick={() => setPage(page + 1)}
            disabled={page === totalPages}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
});

// API Handler Component - manages data fetching separately from UI
const ProductsDataManager = React.memo(({ children }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useFilters();
  
  // Product states - isolated from filter states
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  
  // Debounced filter values - separate from UI state with safe defaults
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState(filters?.searchQuery || '');
  const [debouncedPriceRange, setDebouncedPriceRange] = useState(filters?.priceRange || { min: '', max: '' });

  // Debounce search query changes
  useEffect(() => {
    if (filters?.searchQuery !== undefined) {
      const timer = setTimeout(() => {
        setDebouncedSearchQuery(filters.searchQuery);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [filters?.searchQuery]);

  // Debounce price range changes
  useEffect(() => {
    if (filters?.priceRange) {
      const timer = setTimeout(() => {
        setDebouncedPriceRange(filters.priceRange);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [filters?.priceRange]);

  // Fetch categories on component mount
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await api.getCategories();
        setCategories(Array.isArray(res) ? res : res?.data || []);
      } catch (error) {
        console.error('Error fetching categories:', error);
      }
    };
    fetchCategories();
  }, []);

  // Fetch products when filters or page changes
  useEffect(() => {
    const fetchProducts = async () => {
      // Use different loading states for initial load vs filtering
      if (products.length === 0) {
        setLoading(true);
      } else {
        setProductsLoading(true);
      }
      try {
        const params = new URLSearchParams({
          page: page.toString(),
          limit: '12',
          ...(debouncedSearchQuery && { search: debouncedSearchQuery }),
          ...(filters?.selectedCategory && { category: filters.selectedCategory }),
          ...(filters?.selectedDiscount && { discount: filters.selectedDiscount }),
          ...(debouncedPriceRange?.min && { min_price: debouncedPriceRange.min }),
          ...(debouncedPriceRange?.max && { max_price: debouncedPriceRange.max }),
          ...(filters?.sortBy && { sort: filters.sortBy })
        });

        const res = await api.productsList(params.toString());
        const data = res?.data || res;
        
        setProducts(Array.isArray(data) ? data : data?.products || data || []);
        setTotalPages(data?.pagination?.total_pages || Math.ceil((data?.total || 0) / 12));
        setTotalProducts(data?.total || (Array.isArray(data) ? data.length : data?.products?.length || 0));
      } catch (error) {
        console.error('Error fetching products:', error);
        setProducts([]);
      } finally {
        setLoading(false);
        setProductsLoading(false);
      }
    };

    fetchProducts();
  }, [page, debouncedSearchQuery, filters?.selectedCategory, filters?.selectedDiscount, debouncedPriceRange, filters?.sortBy]);

  // Update URL params when filters change
  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedSearchQuery) params.set('search', debouncedSearchQuery);
    if (filters?.selectedCategory) params.set('category', filters.selectedCategory);
    if (filters?.selectedDiscount) params.set('discount', filters.selectedDiscount);
    if (debouncedPriceRange?.min) params.set('min_price', debouncedPriceRange.min);
    if (debouncedPriceRange?.max) params.set('max_price', debouncedPriceRange.max);
    if (filters?.sortBy && filters.sortBy !== 'name') params.set('sort', filters.sortBy);
    if (page > 1) params.set('page', page.toString());
    
    setSearchParams(params);
  }, [debouncedSearchQuery, filters?.selectedCategory, filters?.selectedDiscount, debouncedPriceRange, filters?.sortBy, page, setSearchParams]);

  // Memoized product data to prevent unnecessary re-renders
  const productData = React.useMemo(() => ({
    products,
    loading,
    productsLoading,
    page,
    totalPages,
    totalProducts,
    setPage,
    categories,
    debouncedPriceRange
  }), [products, loading, productsLoading, page, totalPages, totalProducts, setPage, categories, debouncedPriceRange]);

  return children(productData);
});

const Products = () => {
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Memoized mobile filter handlers
  const handleMobileFiltersToggle = React.useCallback(() => {
    setShowMobileFilters(prev => !prev);
  }, []);

  const handleMobileFiltersClose = React.useCallback(() => {
    setShowMobileFilters(false);
  }, []);

  return (
    <ErrorBoundary>
      <FilterProvider>
        <ProductsContent 
          showMobileFilters={showMobileFilters}
          onMobileFiltersToggle={handleMobileFiltersToggle}
          onMobileFiltersClose={handleMobileFiltersClose}
        />
      </FilterProvider>
    </ErrorBoundary>
  );
}


// Enhanced Skeleton Loading Component
const ProductCardSkeleton = () => (
  <div className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-100 flex flex-col h-full">
    <div className="relative overflow-hidden aspect-square">
      <div className="w-full h-full bg-gray-200 animate-pulse"></div>
      <div className="absolute top-3 left-3 bg-gray-300 animate-pulse rounded-full w-16 h-6"></div>
      <div className="absolute top-3 right-3 bg-gray-300 animate-pulse rounded-full w-10 h-10"></div>
      <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="w-2 h-2 rounded-full bg-gray-300 animate-pulse"></div>
        ))}
      </div>
    </div>
    <div className="p-3 sm:p-4 flex flex-col h-full">
      <div className="h-4 bg-gray-200 rounded w-3/4 mb-2 animate-pulse"></div>
      <div className="flex items-center mb-2">
        <div className="flex items-center gap-1">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="w-3 h-3 bg-gray-200 rounded animate-pulse"></div>
          ))}
        </div>
        <div className="h-3 bg-gray-200 rounded w-20 ml-2 animate-pulse"></div>
      </div>
      <div className="space-y-1 mb-3 flex-grow">
        <div className="h-3 bg-gray-200 rounded w-full animate-pulse"></div>
        <div className="h-3 bg-gray-200 rounded w-2/3 animate-pulse"></div>
      </div>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-end gap-2">
          <div className="h-5 bg-gray-200 rounded w-16 animate-pulse"></div>
          <div className="h-4 bg-gray-200 rounded w-12 animate-pulse"></div>
        </div>
        <div className="h-6 bg-gray-200 rounded-full w-16 animate-pulse"></div>
      </div>
      <div className="space-y-2 mt-auto">
        <div className="h-10 bg-gray-200 rounded-lg w-full animate-pulse"></div>
        <div className="h-10 bg-gray-200 rounded-lg w-full animate-pulse"></div>
      </div>
    </div>
  </div>
);

// Highly Optimized Product Grid Component - only re-renders when products array changes
const ProductGrid = React.memo(({ products, loading }) => {
  const gridCols = "grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3";
  const standardSkeletonCount = 6;

  // Memoize the product cards to prevent re-rendering individual cards
  const productCards = React.useMemo(() => {
    return products.map((product, index) => (
      <div 
        key={product.product_id || product.id}
        className={`opacity-0 animate-fade-in ${loading ? 'animate-pulse' : ''}`}
        style={{ 
          animationDelay: `${index * 0.1}s`,
          animationFillMode: 'forwards'
        }}
      >
        <ProductCard product={product} />
      </div>
    ));
  }, [products, loading]);

  // Memoize skeleton cards to prevent unnecessary re-renders
  const skeletonCards = React.useMemo(() => {
    if (!loading || products.length === 0) return null;
    
    const skeletonCount = Math.min(3, Math.max(0, standardSkeletonCount - products.length));
    return [...Array(skeletonCount)].map((_, index) => (
      <div 
        key={`skeleton-${index}`}
        className="opacity-0 animate-fade-in"
        style={{ 
          animationDelay: `${(products.length + index) * 0.1}s`,
          animationFillMode: 'forwards'
        }}
      >
        <ProductCardSkeleton />
      </div>
    ));
  }, [loading, products.length, standardSkeletonCount]);

  return (
    <div className="relative">
      {/* Filtering loading indicator - only show when filtering existing products */}
      {loading && products.length > 0 && (
        <div className="flex items-center justify-center py-3 mb-4 bg-orange-50 border border-orange-200 rounded-lg">
          <div className="flex items-center gap-3 text-orange-600">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-orange-600"></div>
            <span className="text-sm font-medium">Filtering products...</span>
            <div className="flex gap-1">
              <div className="w-1 h-1 bg-orange-600 rounded-full animate-bounce"></div>
              <div className="w-1 h-1 bg-orange-600 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
              <div className="w-1 h-1 bg-orange-600 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
            </div>
          </div>
        </div>
      )}

      <Suspense
        fallback={
          <div className={`grid ${gridCols} gap-6 mb-8`}>
            {[...Array(standardSkeletonCount)].map((_, index) => (
              <ProductCardSkeleton key={index} />
            ))}
          </div>
        }
      >
        <div className={`grid ${gridCols} gap-6 mb-8`}>
          {productCards}
          {skeletonCards}
        </div>
      </Suspense>

      {/* Light loading overlay for existing products when filtering */}
      {loading && products.length > 0 && (
        <div className="absolute inset-0 bg-white bg-opacity-30 rounded-lg pointer-events-none" />
      )}
    </div>
  );
}, (prevProps, nextProps) => {
  // Custom comparison function to prevent unnecessary re-renders
  return (
    prevProps.loading === nextProps.loading &&
    prevProps.products.length === nextProps.products.length &&
    prevProps.products.every((product, index) => 
      product.product_id === nextProps.products[index]?.product_id
    )
  );
});


// Dual Range Slider Component
const DualRangeSlider = React.memo(({ min, max, step, minValue, maxValue, onChange }) => {
  const [minVal, setMinVal] = useState(minValue);
  const [maxVal, setMaxVal] = useState(maxValue);
  const [isDragging, setIsDragging] = useState(false);

  // Update local state when props change (from outside)
  useEffect(() => {
    setMinVal(minValue);
    setMaxVal(maxValue);
  }, [minValue, maxValue]);

  const handleMinChange = (e) => {
    const value = Math.min(Number(e.target.value), maxVal - step);
    setMinVal(value);
    setIsDragging(true);
    onChange(value, maxVal);
  };

  const handleMaxChange = (e) => {
    const value = Math.max(Number(e.target.value), minVal + step);
    setMaxVal(value);
    setIsDragging(true);
    onChange(minVal, value);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const getPercent = (value) => Math.round(((value - min) / (max - min)) * 100);

  const minPercent = getPercent(minVal);
  const maxPercent = getPercent(maxVal);

  return (
    <div className="px-2">
      <div className="dual-range-slider">
        <div
          className="slider-track"
          style={{
            left: `${minPercent}%`,
            width: `${maxPercent - minPercent}%`
          }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={minVal}
          onChange={handleMinChange}
          onMouseUp={handleMouseUp}
          onTouchEnd={handleMouseUp}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={maxVal}
          onChange={handleMaxChange}
          onMouseUp={handleMouseUp}
          onTouchEnd={handleMouseUp}
        />
      </div>
      <div className="flex justify-between text-xs text-gray-500 mt-2">
        <span>₹{minVal.toLocaleString()}</span>
        <span>₹{maxVal.toLocaleString()}</span>
      </div>
      {isDragging && (
        <div className="text-center mt-1">
          <span className="inline-block bg-orange-100 text-orange-600 px-2 py-1 rounded text-xs">
            Filtering...
          </span>
        </div>
      )}
    </div>
  );
});

// Memoized Products Header Component - prevents re-render when only products change
const ProductsHeader = React.memo(({ 
  totalProducts, 
  loading,
  onMobileFiltersToggle,
  activeFiltersCount,
  clearAllFilters
}) => {
  const filters = useFilters();

  if (!filters) {
    return (
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-8">
        <div>
          <div className="h-8 bg-gray-200 rounded w-48 mb-2 animate-pulse"></div>
          <div className="h-4 bg-gray-200 rounded w-32 animate-pulse"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 sm:mb-8">
      <div className="flex-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">All Products</h1>
        <p className="text-gray-600 mt-1 text-sm sm:text-base">
          {loading ? 'Loading...' : totalProducts > 0 ? `${totalProducts} product${totalProducts !== 1 ? 's' : ''} found` : 'No products found'}
        </p>
      </div>
      
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        {/* Sort Dropdown */}
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-gray-700 whitespace-nowrap">Sort by:</label>
          <select
            value={filters.sortBy}
            onChange={(e) => filters.setSortBy(e.target.value)}
            className="flex-1 sm:flex-none px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
          >
            <option value="name">Name (A-Z)</option>
            <option value="name_desc">Name (Z-A)</option>
            <option value="price_asc">Price (Low to High)</option>
            <option value="price_desc">Price (High to Low)</option>
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>
        </div>

        {/* Active Filters Count & Clear Button (Desktop) */}
        {activeFiltersCount > 0 && (
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-sm text-gray-600 whitespace-nowrap">
              {activeFiltersCount} filter{activeFiltersCount !== 1 ? 's' : ''} active
            </span>
            <button
              onClick={clearAllFilters}
              className="text-sm text-orange-600 hover:text-orange-700 font-medium whitespace-nowrap"
            >
              Clear all
            </button>
          </div>
        )}

        {/* Mobile Filter Toggle */}
        <button
          onClick={onMobileFiltersToggle}
          className="sm:hidden flex items-center justify-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors shadow-sm"
        >
          <Filter size={20} />
          <span>Filters</span>
          {activeFiltersCount > 0 && (
            <span className="w-2 h-2 bg-white rounded-full"></span>
          )}
        </button>

        {/* Mobile Clear Filters */}
        {activeFiltersCount > 0 && (
          <button
            onClick={clearAllFilters}
            className="sm:hidden text-sm text-orange-600 hover:text-orange-700 font-medium text-center py-1"
          >
            Clear all {activeFiltersCount} filter{activeFiltersCount !== 1 ? 's' : ''}
          </button>
        )}
      </div>
    </div>
  );
});

// Memoized Filter Sidebar Component - prevents re-render of entire page when only products change
const FilterSidebar = React.memo(({ showMobileFilters, onClose, categories, debouncedPriceRange }) => {
  const filters = useFilters();

  const handleSearch = React.useCallback((e) => {
    e.preventDefault();
  }, []);

  const hasActiveFilters = [
    filters?.searchQuery,
    filters?.selectedCategory,
    filters?.selectedDiscount && filters.selectedDiscount !== 'all',
    filters?.priceRange?.min,
    filters?.priceRange?.max
  ].filter(Boolean).length > 0;

  const clearFilters = React.useCallback(() => {
    if (filters) {
      filters.setSearchQuery('');
      filters.setSelectedCategory('');
      filters.setSelectedDiscount('');
      filters.setPriceRange({ min: '', max: '' });
      filters.setSortBy('name');
    }
  }, [filters]);

  if (!filters) {
    return (
      <aside className="lg:w-80 xl:w-96">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8 h-64 animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-24 mb-4"></div>
          <div className="space-y-4">
            <div className="h-4 bg-gray-200 rounded w-full"></div>
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <>
      {/* Mobile Filter Overlay */}
      {showMobileFilters && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-50 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Filter Sidebar */}
      <aside className={`
        bg-white rounded-xl shadow-sm border border-gray-100 h-fit
        lg:w-80 xl:w-96
        lg:sticky lg:top-4 lg:p-8
        ${showMobileFilters 
          ? 'fixed top-0 left-0 right-0 sm:right-auto sm:w-80 md:w-96 h-full z-50 overflow-y-auto p-4 sm:p-6 lg:relative lg:h-fit lg:p-8' 
          : 'hidden lg:block'
        }
      `}>
        {/* Mobile Header */}
        {showMobileFilters && (
          <div className="flex items-center justify-between mb-6 lg:hidden sticky top-0 bg-white z-10 pb-4 border-b border-gray-100">
            <h2 className="text-xl font-bold text-gray-900">Filters</h2>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        )}

        {/* Desktop Header */}
        <div className="hidden lg:flex items-center justify-between mb-8">
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Filter size={20} className="text-orange-600" />
            Filters
          </h2>
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-sm text-orange-600 hover:text-orange-700 font-medium transition-colors"
            >
              Clear all
            </button>
          )}
        </div>
        
        <FilterContent
          searchQuery={filters.searchQuery}
          setSearchQuery={filters.setSearchQuery}
          selectedCategory={filters.selectedCategory}
          setSelectedCategory={filters.setSelectedCategory}
          selectedDiscount={filters.selectedDiscount}
          setSelectedDiscount={filters.setSelectedDiscount}
          categories={categories}
          priceRange={filters.priceRange}
          setPriceRange={filters.setPriceRange}
          sortBy={filters.sortBy}
          setSortBy={filters.setSortBy}
          onSearch={handleSearch}
        />
      </aside>
    </>
  );
});

// Products Content Component - Inside FilterProvider context
const ProductsContent = React.memo(({ showMobileFilters, onMobileFiltersToggle, onMobileFiltersClose }) => {
  const filters = useFilters();

  if (!filters) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600"></div>
      </div>
    );
  }

  return (
    <ProductsDataManager>
      {({ products, loading, productsLoading, page, totalPages, totalProducts, setPage, categories, debouncedPriceRange }) => {
        const activeFiltersCount = [
          filters.searchQuery,
          filters.selectedCategory,
          filters.selectedDiscount && filters.selectedDiscount !== 'all',
          filters.priceRange.min,
          filters.priceRange.max
        ].filter(Boolean).length;

        const clearAllFilters = () => {
          filters.setSearchQuery('');
          filters.setSelectedCategory('');
          filters.setSelectedDiscount('');
          filters.setPriceRange({ min: '', max: '' });
          filters.setSortBy('name');
          setPage(1);
        };

        return (
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl">
            <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
              {/* Filter Sidebar */}
              <FilterSidebar 
                showMobileFilters={showMobileFilters}
                onClose={onMobileFiltersClose}
                categories={categories}
                debouncedPriceRange={debouncedPriceRange}
              />

              {/* Main Content */}
              <div className="flex-1 min-w-0 flex flex-col">
                {/* Header Section */}
                <ProductsHeader
                  totalProducts={totalProducts}
                  loading={loading}
                  onMobileFiltersToggle={onMobileFiltersToggle}
                  activeFiltersCount={activeFiltersCount}
                  clearAllFilters={clearAllFilters}
                />

                {/* Products Container - completely isolated */}
                <ProductsContainer
                  products={products}
                  loading={loading}
                  productsLoading={productsLoading}
                  page={page}
                  totalPages={totalPages}
                  totalProducts={totalProducts}
                  setPage={setPage}
                />
              </div>
            </div>
          </div>
        );
      }}
    </ProductsDataManager>
  );
});

// Memoized Filter Content Component (shared between desktop and mobile)
const FilterContent = React.memo(({
  searchQuery,
  setSearchQuery,
  selectedCategory,
  setSelectedCategory,
  selectedDiscount,
  setSelectedDiscount,
  categories,
  priceRange,
  setPriceRange,
  sortBy,
  setSortBy,
  onSearch
}) => {
  return (
    <div className="flex flex-col space-y-6 sm:space-y-7">
      {/* Search */}
      <div className="flex flex-col">
        <label className="block text-sm font-medium text-gray-700 mb-3">Search Products</label>
        <form onSubmit={onSearch} className="w-full">
          <div className="relative flex">
            <input
              type="text"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
            />
            <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          </div>
        </form>
      </div>

      {/* Categories */}
      <div className="flex flex-col">
        <label className="block text-sm font-medium text-gray-700 mb-3">Category</label>
        <div className="flex">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
          >
            <option value="">All Categories</option>
            {categories.map(category => (
              <option key={category.category_id || category.id} value={category.category_id || category.id}>
                {category.name || category.category_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Discount Filter */}
      <div className="flex flex-col">
        <label className="block text-sm font-medium text-gray-700 mb-3">Discount</label>
        <div className="flex">
          <select
            value={selectedDiscount}
            onChange={(e) => setSelectedDiscount(e.target.value)}
            className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
          >
            <option value="">All Products</option>
            <option value="has_discount">On Sale Only</option>
            <option value="10">10% Off or More</option>
            <option value="25">25% Off or More</option>
            <option value="50">50% Off or More</option>
          </select>
        </div>
      </div>

      {/* Price Range */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-3">Price Range</label>
        <div className="flex flex-col space-y-4">
          {/* Dual Range Slider */}
          <div className="w-full">
            <DualRangeSlider
              min={0}
              max={100000}
              step={500}
              minValue={priceRange.min ? Number(priceRange.min) : 0}
              maxValue={priceRange.max ? Number(priceRange.max) : 100000}
              onChange={(min, max) => setPriceRange({ 
                min: min > 0 ? min.toString() : '', 
                max: max < 100000 ? max.toString() : '' 
              })}
            />
          </div>
          
          {/* Min/Max Inputs - Responsive Flex Layout */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <label className="block text-xs text-gray-600 mb-2">Min Price</label>
              <input
                type="number"
                placeholder="0"
                value={priceRange.min}
                onChange={(e) => setPriceRange(prev => ({ ...prev, min: e.target.value }))}
                className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
              />
            </div>
            <div className="flex-1">
              <label className="block text-xs text-gray-600 mb-2">Max Price</label>
              <input
                type="number"
                placeholder="100000"
                value={priceRange.max}
                onChange={(e) => setPriceRange(prev => ({ ...prev, max: e.target.value }))}
                className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
              />
            </div>
          </div>
          
          {/* Price Display */}
          {(priceRange.min || priceRange.max) && (
            <div className="text-sm text-orange-600 bg-orange-50 px-3 py-2 rounded-lg">
              {priceRange.min && priceRange.max 
                ? `₹${Number(priceRange.min).toLocaleString()} - ₹${Number(priceRange.max).toLocaleString()}`
                : priceRange.min 
                ? `Above ₹${Number(priceRange.min).toLocaleString()}`
                : `Below ₹${Number(priceRange.max).toLocaleString()}`
              }
            </div>
          )}
        </div>
      </div>

      {/* Sort By */}
      <div className="flex flex-col">
        <label className="block text-sm font-medium text-gray-700 mb-3">Sort By</label>
        <div className="flex">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
          >
            <option value="name">Name (A-Z)</option>
            <option value="name_desc">Name (Z-A)</option>
            <option value="price_asc">Price (Low to High)</option>
            <option value="price_desc">Price (High to Low)</option>
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>
        </div>
      </div>
    </div>
  );
});

export default Products;
