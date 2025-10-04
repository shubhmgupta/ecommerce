import React, { useEffect, useState, Suspense, lazy, useCallback, useMemo,useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import Breadcrumb from '../components/Breadcrumb';
import { Search, Filter, X, ChevronDown } from 'lucide-react';
import * as api from '../api';

// Hook to track screen size for responsive variant display
const useScreenSize = () => {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const checkScreenSize = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  return isDesktop;
};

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
const VariantCard = lazy(() => import('../components/VariantCard'));


// Create a separate context for filter state to prevent product re-renders
const FilterContext = React.createContext();

// Filter Provider Component - manages all filter state separately
const FilterProvider = ({ children }) => {
  const [searchParams] = useSearchParams();
  
  // Filter states - isolated from product rendering
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || '');
  const [selectedDiscount, setSelectedDiscount] = useState(searchParams.get('discount') || '');
  const [selectedStock, setSelectedStock] = useState(searchParams.get('stock') || '');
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
    selectedStock,
    setSelectedStock,
    priceRange,
    setPriceRange,
    sortBy,
    setSortBy
  }), [searchQuery, selectedCategory, selectedDiscount, selectedStock, priceRange, sortBy]);

  return (
    <FilterContext.Provider value={contextValue}>
      {children}
    </FilterContext.Provider>
  );
};

// Component to handle product grid content with responsive variant display
const ProductGridContent = ({ products }) => {
  const isDesktop = useScreenSize();

  return (
    <>
      {products.flatMap((product, productIndex) => {
        // If product has filtered variants, show each variant as a separate card
        if (product.variants_filtered && product.variants && product.variants.length > 0) {
          // Show all variants but group them for better layout
          return product.variants.map((variant, variantIndex) => (
            <Suspense key={`${product.product_id}-${variant.variant_id || variant.id}`} fallback={<ProductCardSkeleton />}>
              <VariantCard product={product} variant={variant} />
            </Suspense>
          ));
        } else {
          // Show regular product card
          return (
            <Suspense key={product.product_id || product.id} fallback={<ProductCardSkeleton />}>
              <ProductCard product={product} />
            </Suspense>
          );
        }
      })}
    </>
  );
};

// Component with dynamic grid layout based on content type
const ProductGridWithDynamicLayout = ({ products, productsLoading }) => {
  const isDesktop = useScreenSize();
  
  // Check if any products have filtered variants
  const hasVariants = products.some(product => 
    product.variants_filtered && product.variants && product.variants.length > 0
  );

  // Count total variants being displayed
  const variantCount = products.reduce((count, product) => {
    if (product.variants_filtered && product.variants && product.variants.length > 0) {
      return count + product.variants.length;
    }
    return count;
  }, 0);
  
  // Get detailed variant filtering statistics
  const variantStats = hasVariants 
    ? products.reduce((stats, product) => {
        if (product.variants_filtered) {
          stats.totalProducts += 1;
          stats.totalFilteredVariants += product.variants?.length || 0;
          stats.originalVariantCount += product.total_variants || 0;
        }
        return stats;
      }, { totalProducts: 0, totalFilteredVariants: 0, originalVariantCount: 0 })
    : null;

  // Dynamic grid classes based on content type
  const getGridClasses = () => {
    if (hasVariants) {
      // When showing variants, limit to 2 per row
      return "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-2 gap-6";
    } else {
      // Regular product layout - 2 per row
      return "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-2 gap-6";
    }
  };

  return (
    <>
      {hasVariants && variantStats && (
        <div className="mb-4 text-sm text-gray-600 bg-blue-50 border border-blue-200 rounded-lg p-3">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
            <span>
              Showing <span className="font-semibold text-blue-700">{variantStats.totalFilteredVariants} variants</span> from <span className="font-semibold">{variantStats.totalProducts} product{variantStats.totalProducts !== 1 ? 's' : ''}</span>
              {variantStats.originalVariantCount > variantStats.totalFilteredVariants && (
                <span className="text-gray-500"> (filtered from {variantStats.originalVariantCount} total variants)</span>
              )}
            </span>
          </div>
        </div>
      )}
      
      <div className={getGridClasses()}>
        <ProductGridContent products={products} />
        
        {/* Show additional skeletons while filtering */}
        {productsLoading && [...Array(3)].map((_, index) => (
          <ProductCardSkeleton key={`skeleton-${index}`} />
        ))}
      </div>
    </>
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
        <div className="grid grid-cols-1 md:grid-cols-2  gap-4">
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
          <ProductGridWithDynamicLayout products={products} productsLoading={productsLoading} />
        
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
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [filters?.searchQuery]);

  // Debounce price range changes
  useEffect(() => {
    if (filters?.priceRange) {
      const timer = setTimeout(() => {
        setDebouncedPriceRange(filters.priceRange);
      }, 1000);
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
          ...(filters?.selectedCategory && { category_slug: filters.selectedCategory }),
          ...(filters?.selectedDiscount && { discount: filters.selectedDiscount }),
          ...(filters?.selectedStock && { stock: filters.selectedStock }),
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
  }, [page, debouncedSearchQuery, filters?.selectedCategory, filters?.selectedDiscount, filters?.selectedStock, debouncedPriceRange, filters?.sortBy]);

  // Update URL params when filters change
  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedSearchQuery) params.set('search', debouncedSearchQuery);
    if (filters?.selectedCategory) params.set('category', filters.selectedCategory);
    if (filters?.selectedDiscount) params.set('discount', filters.selectedDiscount);
    if (filters?.selectedStock) params.set('stock', filters.selectedStock);
    if (debouncedPriceRange?.min) params.set('min_price', debouncedPriceRange.min);
    if (debouncedPriceRange?.max) params.set('max_price', debouncedPriceRange.max);
    if (filters?.sortBy && filters.sortBy !== 'name') params.set('sort', filters.sortBy);
    if (page > 1) params.set('page', page.toString());
    
    setSearchParams(params);
  }, [debouncedSearchQuery, filters?.selectedCategory, filters?.selectedDiscount, filters?.selectedStock, debouncedPriceRange, filters?.sortBy, page, setSearchParams]);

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

  // Inject CSS styles for the unified dual range slider
  useEffect(() => {
    const styleId = 'unified-dual-range-styles';
    const existingStyle = document.getElementById(styleId);
    
    if (!existingStyle) {
      const styleElement = document.createElement('style');
      styleElement.id = styleId;
      styleElement.textContent = sliderStyles;
      document.head.appendChild(styleElement);
    }

    // Cleanup on unmount
    return () => {
      const styleElement = document.getElementById(styleId);
      if (styleElement) {
        styleElement.remove();
      }
    };
  }, []);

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
  const standardSkeletonCount = 6;
  const isDesktop = useScreenSize();
  
  // Check if any products have filtered variants
  const hasVariants = products.some(product => 
    product.variants_filtered && product.variants && product.variants.length > 0
  );

  // Dynamic grid classes based on content type
  const getGridCols = () => {
    if (hasVariants) {
      // When showing variants, limit to 2 per row
      return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-2";
    } else {
      // Regular product layout - 2 per row
      return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-2";
    }
  };

  const gridCols = getGridCols();

  // Memoize the product cards to prevent re-rendering individual cards
  const productCards = React.useMemo(() => {
    let cardIndex = 0;
    
    return products.flatMap((product) => {
      // If product has filtered variants, show each variant as a separate card
      if (product.variants_filtered && product.variants && product.variants.length > 0) {
        // Show all variants - layout will be controlled by CSS grid
        return product.variants.map((variant) => (
          <div 
            key={`${product.product_id}-${variant.variant_id || variant.id}`}
            className={`opacity-0 animate-fade-in ${loading ? 'animate-pulse' : ''}`}
            style={{ 
              animationDelay: `${cardIndex++ * 0.1}s`,
              animationFillMode: 'forwards'
            }}
          >
            <Suspense fallback={<ProductCardSkeleton />}>
              <VariantCard product={product} variant={variant} />
            </Suspense>
          </div>
        ));
      } else {
        // Show regular product card
        return (
          <div 
            key={product.product_id || product.id}
            className={`opacity-0 animate-fade-in ${loading ? 'animate-pulse' : ''}`}
            style={{ 
              animationDelay: `${cardIndex++ * 0.1}s`,
              animationFillMode: 'forwards'
            }}
          >
            <Suspense fallback={<ProductCardSkeleton />}>
              <ProductCard product={product} />
            </Suspense>
          </div>
        );
      }
    });
  }, [products, loading, isDesktop, hasVariants]);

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


// Unified Dual Range Slider - Looks like single input with two draggable handles
// Fixed Unified Dual Range Slider
// Fixed and Optimized Unified Dual Range Slider
const SingleLineRangeSlider = React.memo(({ min, max, step, minValue, maxValue, onChange }) => {
    // Convert string values to numbers with proper defaults
    const [minVal, setMinVal] = useState(minValue ? Number(minValue) : min);
    const [maxVal, setMaxVal] = useState(maxValue ? Number(maxValue) : max);
  const [activeSlider, setActiveSlider] = useState(null);
  const [hoveredSlider, setHoveredSlider] = useState(null);
    
    // Refs for direct DOM manipulation
  const minInputRef = useRef(null);
  const maxInputRef = useRef(null);
  const sliderContainerRef = useRef(null);

    // Update local state when props change
  useEffect(() => {
    if (activeSlider !== null) return;
    setMinVal(minValue ? Number(minValue) : min);
    setMaxVal(maxValue ? Number(maxValue) : max);
  }, [minValue, maxValue, min, max, activeSlider]);

  const handleMinChange = useCallback((e) => {
    const raw = Number(e.target.value);
    const newValue = Math.max(min, Math.min(raw, max));
    
    setMinVal(newValue);
    // Always use the actual min/max regardless of which is smaller
    onChange(Math.min(newValue, maxVal), Math.max(newValue, maxVal));
  }, [min, max, maxVal, onChange]);

  const handleMaxChange = useCallback((e) => {
    const raw = Number(e.target.value);
    const newValue = Math.max(min, Math.min(raw, max));
    
    setMaxVal(newValue);
    // Always use the actual min/max regardless of which is smaller
    onChange(Math.min(minVal, newValue), Math.max(minVal, newValue));
  }, [min, max, minVal, onChange]);

    // Handle mouse/touch events to manage z-index
    const handleMinPointerDown = useCallback(() => {
        setActiveSlider('min');
        if (minInputRef.current && maxInputRef.current) {
            minInputRef.current.style.zIndex = '20';
            maxInputRef.current.style.zIndex = '10';
        }
    }, []);

    const handleMaxPointerDown = useCallback(() => {
        setActiveSlider('max');
        if (maxInputRef.current && minInputRef.current) {
            maxInputRef.current.style.zIndex = '20';
            minInputRef.current.style.zIndex = '10';
        }
    }, []);

    const handlePointerUp = useCallback(() => {
        setTimeout(() => {
            setActiveSlider(null);
      setHoveredSlider(null);
            // Reset z-index after interaction
            if (minInputRef.current && maxInputRef.current) {
                minInputRef.current.style.zIndex = '';
                maxInputRef.current.style.zIndex = '';
            }
        }, 100);
    }, []);

    // Add global pointer up listener
    useEffect(() => {
        document.addEventListener('pointerup', handlePointerUp);
        document.addEventListener('mouseup', handlePointerUp);
        document.addEventListener('touchend', handlePointerUp);
        
        return () => {
            document.removeEventListener('pointerup', handlePointerUp);
            document.removeEventListener('mouseup', handlePointerUp);
            document.removeEventListener('touchend', handlePointerUp);
        };
    }, [handlePointerUp]);

  const minPercent = ((minVal - min) / (max - min)) * 100;
  const maxPercent = ((maxVal - min) / (max - min)) * 100;
  
  // Calculate actual range for visual fill (handles crossing)
  const actualMin = Math.min(minVal, maxVal);
  const actualMax = Math.max(minVal, maxVal);
  const actualMinPercent = ((actualMin - min) / (max - min)) * 100;
  const actualMaxPercent = ((actualMax - min) / (max - min)) * 100;

  // Container-level hover detection to decide which thumb should be on top before click
  const handleContainerPointerMove = useCallback((e) => {
    if (!sliderContainerRef.current) return;
    const rect = sliderContainerRef.current.getBoundingClientRect();
    // Handle both mouse and touch events
    const x = (e.clientX || (e.touches && e.touches[0]?.clientX)) - rect.left;
    const pct = Math.max(0, Math.min(100, (x / Math.max(1, rect.width)) * 100));
    const distMin = Math.abs(pct - minPercent);
    const distMax = Math.abs(pct - maxPercent);
    setHoveredSlider(distMin <= distMax ? 'min' : 'max');
  }, [minPercent, maxPercent]);

  const handleContainerPointerLeave = useCallback(() => setHoveredSlider(null), []);

  // Ensure nearest thumb is raised before the actual pointerdown reaches inputs (works for touch too)
  const handleContainerPointerDownCapture = useCallback((e) => {
    if (!sliderContainerRef.current) return;
    const rect = sliderContainerRef.current.getBoundingClientRect();
    // Handle both mouse and touch events
    const x = (e.clientX || (e.touches && e.touches[0]?.clientX)) - rect.left;
    const pct = Math.max(0, Math.min(100, (x / Math.max(1, rect.width)) * 100));
    const distMin = Math.abs(pct - minPercent);
    const distMax = Math.abs(pct - maxPercent);
    const winner = distMin <= distMax ? 'min' : 'max';
    setHoveredSlider(winner);
    setActiveSlider(winner);
    if (minInputRef.current && maxInputRef.current) {
      if (winner === 'min') {
        minInputRef.current.style.zIndex = '20';
        maxInputRef.current.style.zIndex = '10';
      } else {
        maxInputRef.current.style.zIndex = '20';
        minInputRef.current.style.zIndex = '10';
      }
    }
  }, [minPercent, maxPercent]);

    return (
        <div
          className="unified-dual-range"
          ref={sliderContainerRef}
          onPointerMove={handleContainerPointerMove}
          onPointerLeave={handleContainerPointerLeave}
          onPointerDownCapture={handleContainerPointerDownCapture}
          onTouchMove={handleContainerPointerMove}
          onTouchStart={handleContainerPointerDownCapture}
        >
            <div className="unified-track"></div>
            <div
                className="unified-fill"
                style={{
                    left: `${actualMinPercent}%`,
                    width: `${actualMaxPercent - actualMinPercent}%`
                }}
            ></div>
            <input
                ref={minInputRef}
                type="range"
                min={min}
                max={max}
                step={step}
                value={minVal}
                onChange={handleMinChange}
                onPointerDown={handleMinPointerDown}
                onMouseDown={handleMinPointerDown}
                onTouchStart={handleMinPointerDown}
                className="unified-input min-input"
                aria-label="Minimum price"
        style={{ 
      zIndex: activeSlider === 'min' || (!activeSlider && hoveredSlider === 'min') ? 30 : 15,
          left: 0,
          right: 0
        }}
            />
            <input
                ref={maxInputRef}
                type="range"
                min={min}
                max={max}
                step={step}
                value={maxVal}
                onChange={handleMaxChange}
                onPointerDown={handleMaxPointerDown}
                onMouseDown={handleMaxPointerDown}
                onTouchStart={handleMaxPointerDown}
                className="unified-input max-input"
                aria-label="Maximum price"
        style={{ 
      zIndex: activeSlider === 'max' || (!activeSlider && hoveredSlider === 'max') ? 30 : 15,
          left: 0,
          right: 0
        }}
            />
        </div>
    );
});

// Updated CSS for better thumb interaction
const sliderStyles = `
  /* Unified Dual Range Slider - OPTIMIZED */
  .unified-dual-range {
    position: relative;
    width: 100%;
    height: 40px;
    margin: 15px 0;
    display: flex;
    align-items: center;
    overflow: visible;
  }
  
  /* Main Track Background */
  .unified-track {
    position: absolute;
    width: 100%;
    height: 8px;
    background: #e2e8f0;
    border-radius: 4px;
    top: 50%;
    transform: translateY(-50%);
    box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.1);
  }
  
  /* Active Range Fill */
  .unified-fill {
    position: absolute;
    height: 8px;
    background: linear-gradient(90deg, #ea580c, #f97316);
    border-radius: 4px;
    top: 50%;
    transform: translateY(-50%);
    transition: all 0.15s ease;
    box-shadow: 0 1px 3px rgba(234, 88, 12, 0.2);
  }
  
  /* Range Input Base - CRITICAL FIX */
  .unified-input {
    position: absolute;
    width: 100%;
    height: 40px;
    top: 0;
    left: 0;
    -webkit-appearance: none;
    -moz-appearance: none;
    appearance: none;
    background: transparent;
    outline: none;
    pointer-events: all;
    cursor: pointer;
    margin: 0;
    padding: 0;
  }
  
  /* Remove default track styling */
  .unified-input::-webkit-slider-track {
    background: transparent;
    border: none;
    height: 8px;
  }
  
  .unified-input::-moz-range-track {
    background: transparent;
    border: none;
    height: 8px;
  }
  
  /* Custom Thumbs - WebKit */
  .unified-input::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #ffffff;
    border: 3px solid #ea580c;
    cursor: grab;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(234, 88, 12, 0.1);
    transition: all 0.15s ease;
    position: relative;
    z-index: inherit;
  }
  
  /* Custom Thumbs - Firefox */
  .unified-input::-moz-range-thumb {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #ffffff;
    border: 3px solid #ea580c;
    cursor: grab;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(234, 88, 12, 0.1);
    -moz-appearance: none;
    transition: all 0.15s ease;
    position: relative;
    z-index: inherit;
  }
  
  /* Hover Effects */
  .unified-input:hover::-webkit-slider-thumb {
    transform: scale(1.1);
    box-shadow: 0 3px 8px rgba(234, 88, 12, 0.25), 0 0 0 2px rgba(234, 88, 12, 0.15);
    border-color: #dc2626;
  }
  
  .unified-input:hover::-moz-range-thumb {
    transform: scale(1.1);
    box-shadow: 0 3px 8px rgba(234, 88, 12, 0.25), 0 0 0 2px rgba(234, 88, 12, 0.15);
    border-color: #dc2626;
  }
  
  /* Active/Dragging State */
  .unified-input:active::-webkit-slider-thumb {
    cursor: grabbing;
    transform: scale(1.15);
    box-shadow: 0 4px 12px rgba(234, 88, 12, 0.3), 0 0 0 3px rgba(234, 88, 12, 0.2);
    border-color: #b91c1c;
  }
  
  .unified-input:active::-moz-range-thumb {
    cursor: grabbing;
    transform: scale(1.15);
    box-shadow: 0 4px 12px rgba(234, 88, 12, 0.3), 0 0 0 3px rgba(234, 88, 12, 0.2);
    border-color: #b91c1c;
  }
  
  /* Z-index Management - Handled dynamically via React state inline styles */

  /* Ensure thumbs respond to hover for better UX */
  .unified-input:hover {
    cursor: grab;
  }
  
  .unified-input:active {
    cursor: grabbing;
  }

  /* Make sure both inputs are fully interactive - Enhanced for mobile */
  .unified-input {
    touch-action: manipulation;
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
  }
  
  /* Track should not block input events */
  .unified-track,
  .unified-fill {
    pointer-events: none;
    touch-action: none;
  }
  
  /* Mobile-specific touch optimizations */
  @media (max-width: 768px) {
    .unified-dual-range {
      -webkit-touch-callout: none;
      -webkit-user-select: none;
      user-select: none;
    }
    
    .unified-input {
      /* Increase touch target area on mobile */
      padding: 10px 0;
    }
  }
  
  /* Focus Styles */
  .unified-input:focus {
    outline: none;
  }
  
  .unified-input:focus::-webkit-slider-thumb {
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15), 0 0 0 3px rgba(234, 88, 12, 0.3);
  }
  
  .unified-input:focus::-moz-range-thumb {
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15), 0 0 0 3px rgba(234, 88, 12, 0.3);
  }
`;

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
          {totalProducts > 0 ? `${totalProducts} product${totalProducts !== 1 ? 's' : ''} found` : 'No products found'}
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
          <div className="hidden sm:flex items-center gap-3">
            <span className="text-sm text-gray-600 whitespace-nowrap">
              {activeFiltersCount} filter{activeFiltersCount !== 1 ? 's' : ''} active
            </span>
            <button
              onClick={clearAllFilters}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 hover:border-orange-300 transition-colors text-sm font-medium shadow-sm"
            >
              <X size={14} />
              <span>Clear all</span>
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
            className="sm:hidden inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-full border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 hover:border-orange-300 transition-colors text-sm font-medium shadow-sm"
          >
            <X size={14} />
            <span>Clear all</span>
            <span className="ml-1 inline-flex items-center justify-center w-5 h-5 rounded-full bg-white text-orange-700 border border-orange-300 text-[11px]">
              {activeFiltersCount}
            </span>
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
    filters?.selectedStock && filters.selectedStock !== 'all',
    filters?.priceRange?.min,
    filters?.priceRange?.max
  ].filter(Boolean).length > 0;

  const clearFilters = React.useCallback(() => {
    if (filters) {
      filters.setSearchQuery('');
      filters.setSelectedCategory('');
      filters.setSelectedDiscount('');
      filters.setSelectedStock('');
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
      {/* Mobile Filter Overlay with Animation */}
      {showMobileFilters && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden transition-opacity duration-300"
          onClick={onClose}
        />
      )}

      {/* Filter Sidebar - Bottom Sheet on Mobile */}
      <aside className={`
        bg-white shadow-sm border border-gray-100 h-fit
        lg:w-80 xl:w-96 lg:rounded-xl
        lg:sticky lg:top-4 lg:p-8
        ${showMobileFilters 
          ? 'fixed bottom-0 left-0 right-0 z-40 rounded-t-2xl max-h-[85vh] overflow-hidden flex flex-col shadow-2xl transform transition-transform duration-300 ease-out translate-y-0' 
          : 'hidden lg:block'
        }
      `}>
        {/* Mobile Header - Enhanced Bottom Sheet Style */}
        {showMobileFilters && (
          <div className="flex flex-col lg:hidden sticky top-0 bg-white z-10 rounded-t-2xl">
            {/* Drag Handle */}
            <div className="flex justify-center pt-3 pb-2">
              <div className="w-10 h-1 bg-gray-300 rounded-full"></div>
            </div>
            
            {/* Header with Actions */}
            <div className="flex items-center justify-between px-4 pb-4 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <Filter size={20} className="text-orange-600" />
                <h2 className="text-xl font-bold text-gray-900">Filters</h2>
                {hasActiveFilters && (
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-orange-100 text-orange-700 border border-orange-200 text-xs font-semibold">
                    {[
                      filters?.searchQuery,
                      filters?.selectedCategory,
                      filters?.selectedDiscount && filters.selectedDiscount !== 'all',
                      filters?.priceRange?.min,
                      filters?.priceRange?.max
                    ].filter(Boolean).length}
                  </span>
                )}
              </div>
              
              <div className="flex items-center gap-2">
                {hasActiveFilters && (
                  <button
                    onClick={clearFilters}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 hover:border-orange-300 transition-colors text-sm font-medium"
                  >
                    <X size={12} />
                    <span>Clear</span>
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
            </div>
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
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 hover:border-orange-300 transition-colors text-sm font-medium shadow-sm"
            >
              <X size={14} />
              <span>Clear all</span>
            </button>
          )}
        </div>
        
        {/* Scrollable Filter Content */}
        <div className={`${showMobileFilters ? 'flex-1 overflow-y-auto px-4 pb-4' : ''}`}>
          <FilterContent
            searchQuery={filters.searchQuery}
            setSearchQuery={filters.setSearchQuery}
            selectedCategory={filters.selectedCategory}
            setSelectedCategory={filters.setSelectedCategory}
            selectedDiscount={filters.selectedDiscount}
            setSelectedDiscount={filters.setSelectedDiscount}
            selectedStock={filters.selectedStock}
            setSelectedStock={filters.setSelectedStock}
            categories={categories}
            priceRange={filters.priceRange}
            setPriceRange={filters.setPriceRange}
            sortBy={filters.sortBy}
            setSortBy={filters.setSortBy}
            onSearch={handleSearch}
          />
        </div>

        {/* Mobile Apply Button */}
        {showMobileFilters && (
          <div className="sticky bottom-0 bg-white border-t border-gray-100 p-4 lg:hidden">
            <button
              onClick={onClose}
              className="w-full bg-orange-600 hover:bg-orange-700 text-white font-semibold py-3 px-4 rounded-xl transition-colors shadow-lg"
            >
              Apply Filters
            </button>
          </div>
        )}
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
          filters.selectedStock && filters.selectedStock !== 'all',
          filters.priceRange.min,
          filters.priceRange.max
        ].filter(Boolean).length;

        const clearAllFilters = () => {
          filters.setSearchQuery('');
          filters.setSelectedCategory('');
          filters.setSelectedDiscount('');
          filters.setSelectedStock('');
          filters.setPriceRange({ min: '', max: '' });
          filters.setSortBy('name');
          setPage(1);
        };

        return (
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 w-full max-w-none">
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
  selectedStock,
  setSelectedStock,
  categories,
  priceRange,
  setPriceRange,
  sortBy,
  setSortBy,
  onSearch
}) => {
  // Local, debounced search input to keep the `input` handler fast and avoid
  // updating shared filter context on every keystroke which can cause jank.
  const [localSearch, setLocalSearch] = useState(searchQuery || '');
  const lastSyncedSearch = useRef(searchQuery || '');

  // Keep local input in sync if external searchQuery changes (e.g. from URL)
  useEffect(() => {
    if (searchQuery !== lastSyncedSearch.current) {
      setLocalSearch(searchQuery || '');
      lastSyncedSearch.current = searchQuery || '';
    }
  }, [searchQuery]);

  // Debounce applying localSearch to the shared filter state
  useEffect(() => {
    const t = setTimeout(() => {
      if (localSearch !== lastSyncedSearch.current) {
        setSearchQuery(localSearch);
        lastSyncedSearch.current = localSearch;
      }
    }, 300);
    return () => clearTimeout(t);
  }, [localSearch, setSearchQuery]);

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
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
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
              <option key={category.category_id || category.id} value={category.slug || category.category_slug}>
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
            <option value="with_discount">With Discount</option>
            <option value="without_discount">Without Discount</option>
          </select>
        </div>
      </div>

      {/* Stock Filter */}
      <div className="flex flex-col">
        <label className="block text-sm font-medium text-gray-700 mb-3">Stock Status</label>
        <div className="flex">
          <select
            value={selectedStock}
            onChange={(e) => setSelectedStock(e.target.value)}
            className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
          >
            <option value="">All Products</option>
            <option value="in_stock">In Stock Only</option>
            <option value="out_of_stock">Out of Stock Only</option>
          </select>
        </div>
      </div>

      {/* Price Range */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-3">Price Range</label>
        <div className="flex flex-col space-y-4">
          {/* Single Line Dual Range Slider */}
         <SingleLineRangeSlider
          min={0}
          max={100000}
          step={500}
          minValue={priceRange.min ? Number(priceRange.min) : 0}
          maxValue={priceRange.max ? Number(priceRange.max) : 100000}
          onChange={(minVal, maxVal) => {
            setPriceRange({
              min: minVal === 0 ? '' : minVal.toString(),
              max: maxVal === 100000 ? '' : maxVal.toString()
            });
          }}
        />
          {/* Value Display - Shows Min and Max Values */}
          <div className="flex items-center justify-between text-sm text-gray-600 mb-3">
            <div className="flex items-center gap-2">
              <span className="font-medium text-orange-600">Min:</span>
              <span className="font-semibold">₹{priceRange.min ? Number(priceRange.min).toLocaleString() : '0'}</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-8 h-px bg-gradient-to-r from-orange-400 to-orange-600"></div>
              <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
              <div className="w-8 h-px bg-gradient-to-r from-orange-400 to-orange-600"></div>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-medium text-orange-600">Max:</span>
              <span className="font-semibold">₹{priceRange.max ? Number(priceRange.max).toLocaleString() : '100,000'}</span>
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

    </div>
  );
});

export default Products;
