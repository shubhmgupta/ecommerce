import React, { useEffect, useState, Suspense, lazy, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import Breadcrumb from '../components/Breadcrumb';
import { Search, Filter, X, ChevronDown } from 'lucide-react';
import * as api from '../api';

// Lazy load ProductCard for better performance
const ProductCard = lazy(() => import('../components/ProductCard'));

// Custom styles for the dual range slider
const sliderStyles = `
  .dual-range-slider {
    position: relative;
    width: 100%;
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
            />
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />ght: 8px;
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

const Products = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  
  // Filter states
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState(searchParams.get('search') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || '');
  const [selectedDiscount, setSelectedDiscount] = useState(searchParams.get('discount') || '');
  const [priceRange, setPriceRange] = useState({
    min: searchParams.get('min_price') || '',
    max: searchParams.get('max_price') || ''
  });
  const [debouncedPriceRange, setDebouncedPriceRange] = useState({
    min: searchParams.get('min_price') || '',
    max: searchParams.get('max_price') || ''
  });
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'name');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Debounce search query changes
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Debounce price range changes
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedPriceRange(priceRange);
    }, 500); // 500ms delay

    return () => clearTimeout(timer);
  }, [priceRange]);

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
          ...(selectedCategory && { category: selectedCategory }),
          ...(selectedDiscount && { discount: selectedDiscount }),
          ...(debouncedPriceRange.min && { min_price: debouncedPriceRange.min }),
          ...(debouncedPriceRange.max && { max_price: debouncedPriceRange.max }),
          ...(sortBy && { sort: sortBy })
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
  }, [page, debouncedSearchQuery, selectedCategory, selectedDiscount, debouncedPriceRange, sortBy]);

  // Update URL params when filters change
  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedSearchQuery) params.set('search', debouncedSearchQuery);
    if (selectedCategory) params.set('category', selectedCategory);
    if (selectedDiscount) params.set('discount', selectedDiscount);
    if (debouncedPriceRange.min) params.set('min_price', debouncedPriceRange.min);
    if (debouncedPriceRange.max) params.set('max_price', debouncedPriceRange.max);
    if (sortBy && sortBy !== 'name') params.set('sort', sortBy);
    if (page > 1) params.set('page', page.toString());
    
    setSearchParams(params);
  }, [debouncedSearchQuery, selectedCategory, selectedDiscount, debouncedPriceRange, sortBy, page, setSearchParams]);

  // Memoized callback functions to prevent unnecessary re-renders
  const handleSearch = useCallback((e) => {
    e.preventDefault();
    setPage(1); // Reset to first page when searching
  }, []);

  const clearFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedCategory('');
    setSelectedDiscount('');
    setPriceRange({ min: '', max: '' });
    setSortBy('name');
    setPage(1);
  }, []);

  // Memoized computed values
  const hasActiveFilters = useMemo(() => 
    Boolean(searchQuery || selectedCategory || selectedDiscount || priceRange.min || priceRange.max || sortBy !== 'name'),
    [searchQuery, selectedCategory, selectedDiscount, priceRange.min, priceRange.max, sortBy]
  );

  if (loading && page === 1) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Products' }]} />
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Suspense 
      fallback={
        <div className="min-h-screen bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="h-8 bg-gray-200 rounded w-48 mb-6 animate-pulse"></div>
            <div className="bg-white rounded-xl shadow-sm p-6 mb-6 border border-gray-100">
              <div className="h-8 bg-gray-200 rounded w-64 mb-2 animate-pulse"></div>
              <div className="h-4 bg-gray-200 rounded w-48 animate-pulse"></div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-6">
              {[...Array(6)].map((_, index) => (
                <ProductCardSkeleton key={index} />
              ))}
            </div>
          </div>
        </div>
      }
    >
      <style>{sliderStyles}</style>
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Products' }]} />
        
        {/* Header - Memoized to prevent unnecessary re-renders */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6 border border-gray-100">
          <ProductsHeader
            totalProducts={totalProducts}
            sortBy={sortBy}
            setSortBy={setSortBy}
            showMobileFilters={showMobileFilters}
            setShowMobileFilters={setShowMobileFilters}
            hasActiveFilters={hasActiveFilters}
          />
          
          {/* Active Filters Display - Memoized to prevent unnecessary re-renders */}
          <ActiveFilters
            hasActiveFilters={hasActiveFilters}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            categories={categories}
            selectedDiscount={selectedDiscount}
            setSelectedDiscount={setSelectedDiscount}
            priceRange={priceRange}
            setPriceRange={setPriceRange}
            debouncedPriceRange={debouncedPriceRange}
            clearFilters={clearFilters}
          />
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Responsive Sidebar Filters - Collapsible on mobile/tablet */}
          <div className="w-full lg:w-72 lg:flex-shrink-0">
            <div className="lg:sticky lg:top-6 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
              {/* Mobile/Tablet Filter Toggle */}
              <div className="lg:hidden mb-4">
                <button
                  onClick={() => setShowMobileFilters(!showMobileFilters)}
                  className="w-full flex items-center justify-between p-4 bg-white rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center gap-2">
                    <Filter size={20} className="text-orange-600" />
                    <span className="font-semibold text-gray-900">Filters</span>
                    {hasActiveFilters && (
                      <span className="bg-orange-100 text-orange-600 px-2 py-1 rounded-full text-xs font-medium">
                        Active
                      </span>
                    )}
                  </div>
                  <ChevronDown 
                    size={20} 
                    className={`text-gray-500 transition-transform ${showMobileFilters ? 'rotate-180' : ''}`} 
                  />
                </button>
              </div>

              {/* Desktop Filter Sidebar */}
              <div className="hidden lg:block">
                <FilterSidebar
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                  selectedCategory={selectedCategory}
                  setSelectedCategory={setSelectedCategory}
                  selectedDiscount={selectedDiscount}
                  setSelectedDiscount={setSelectedDiscount}
                  categories={categories}
                  priceRange={priceRange}
                  setPriceRange={setPriceRange}
                  sortBy={sortBy}
                  setSortBy={setSortBy}
                  onSearch={handleSearch}
                  hasActiveFilters={hasActiveFilters}
                  clearFilters={clearFilters}
                />
              </div>

              {/* Tablet Collapsible Filters */}
              {showMobileFilters && (
                <div className="lg:hidden bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
                  <FilterContent
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    selectedCategory={selectedCategory}
                    setSelectedCategory={setSelectedCategory}
                    selectedDiscount={selectedDiscount}
                    setSelectedDiscount={setSelectedDiscount}
                    categories={categories}
                    priceRange={priceRange}
                    setPriceRange={setPriceRange}
                    sortBy={sortBy}
                    setSortBy={setSortBy}
                    onSearch={handleSearch}
                  />
                  
                  {hasActiveFilters && (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <button
                        onClick={() => {
                          clearFilters();
                          setShowMobileFilters(false);
                        }}
                        className="w-full px-4 py-2 text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
                      >
                        Clear All Filters
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Main Content - Memoized to prevent unnecessary re-renders */}
          <main className="flex-1 min-w-0">
            <MainProductsContent
              loading={loading}
              productsLoading={productsLoading}
              products={products}
              page={page}
              totalPages={totalPages}
              totalProducts={totalProducts}
              setPage={setPage}
            />
          </main>
        </div>
      </div>

      {/* Mobile Filter Modal - Only render when needed */}
      <div className="sm:hidden">
        <MobileFilterModal
          showMobileFilters={showMobileFilters}
          setShowMobileFilters={setShowMobileFilters}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
          selectedDiscount={selectedDiscount}
          setSelectedDiscount={setSelectedDiscount}
          categories={categories}
          priceRange={priceRange}
          setPriceRange={setPriceRange}
          sortBy={sortBy}
          setSortBy={setSortBy}
          onSearch={handleSearch}
          hasActiveFilters={hasActiveFilters}
          clearFilters={clearFilters}
        />
      </div>
    </div>
    </Suspense>
  );
};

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
    <div className="space-y-6">
      {/* Search */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Search Products</label>
        <form onSubmit={onSearch}>
          <div className="relative">
            <input
              type="text"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          </div>
        </form>
      </div>

      {/* Categories */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
        >
          <option value="">All Categories</option>
          {categories.map(category => (
            <option key={category.category_id || category.id} value={category.category_id || category.id}>
              {category.name || category.category_name}
            </option>
          ))}
        </select>
      </div>

      {/* Discount Filter */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Discount</label>
        <select
          value={selectedDiscount}
          onChange={(e) => setSelectedDiscount(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
        >
          <option value="">All Products</option>
          <option value="has_discount">On Sale Only</option>
          <option value="10">10% Off or More</option>
          <option value="25">25% Off or More</option>
          <option value="50">50% Off or More</option>
        </select>
      </div>

      {/* Price Range */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-3">Price Range</label>
        <div className="space-y-4">
          {/* Dual Range Slider */}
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
          
          {/* Min/Max Inputs */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-gray-600 mb-1">Min Price</label>
              <input
                type="number"
                placeholder="0"
                value={priceRange.min}
                onChange={(e) => setPriceRange(prev => ({ ...prev, min: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">Max Price</label>
              <input
                type="number"
                placeholder="100000"
                value={priceRange.max}
                onChange={(e) => setPriceRange(prev => ({ ...prev, max: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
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
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Sort By</label>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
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
  );
});

// Enhanced Skeleton Loading Component
const ProductCardSkeleton = () => (
  <div className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-100 flex flex-col h-full">
    <div className="relative overflow-hidden aspect-square">
      <div className="w-full h-full bg-gray-200 animate-pulse"></div>
      {/* Skeleton for discount badge */}
      <div className="absolute top-3 left-3 bg-gray-300 animate-pulse rounded-full w-16 h-6"></div>
      {/* Skeleton for wishlist button */}
      <div className="absolute top-3 right-3 bg-gray-300 animate-pulse rounded-full w-10 h-10"></div>
      {/* Skeleton for image indicators */}
      <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="w-2 h-2 rounded-full bg-gray-300 animate-pulse"></div>
        ))}
      </div>
    </div>
    <div className="p-3 sm:p-4 flex flex-col h-full">
      {/* Product name skeleton */}
      <div className="h-4 bg-gray-200 rounded w-3/4 mb-2 animate-pulse"></div>
      
      {/* Rating skeleton */}
      <div className="flex items-center mb-2">
        <div className="flex items-center gap-1">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="w-3 h-3 bg-gray-200 rounded animate-pulse"></div>
          ))}
        </div>
        <div className="h-3 bg-gray-200 rounded w-20 ml-2 animate-pulse"></div>
      </div>
      
      {/* Description skeleton */}
      <div className="space-y-1 mb-3 flex-grow">
        <div className="h-3 bg-gray-200 rounded w-full animate-pulse"></div>
        <div className="h-3 bg-gray-200 rounded w-2/3 animate-pulse"></div>
      </div>
      
      {/* Price and stock skeleton */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-end gap-2">
          <div className="h-5 bg-gray-200 rounded w-16 animate-pulse"></div>
          <div className="h-4 bg-gray-200 rounded w-12 animate-pulse"></div>
        </div>
        <div className="h-6 bg-gray-200 rounded-full w-16 animate-pulse"></div>
      </div>
      
      {/* Buttons skeleton */}
      <div className="space-y-2 mt-auto">
        <div className="h-10 bg-gray-200 rounded-lg w-full animate-pulse"></div>
        <div className="h-10 bg-gray-200 rounded-lg w-full animate-pulse"></div>
      </div>
    </div>
  </div>
);

// Memoized Filter Sidebar Component - prevents re-render of entire page when only products change
const FilterSidebar = React.memo(({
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
  onSearch,
  hasActiveFilters,
  clearFilters
}) => {
  return (
    <aside className="lg:w-80 bg-white rounded-xl shadow-sm border border-gray-100 p-6 h-fit">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <Filter size={20} className="text-orange-600" />
          Filters
        </h2>
        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="text-sm text-orange-600 hover:text-orange-700 font-medium"
          >
            Clear all
          </button>
        )}
      </div>
      
      <FilterContent
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        selectedDiscount={selectedDiscount}
        setSelectedDiscount={setSelectedDiscount}
        categories={categories}
        priceRange={priceRange}
        setPriceRange={setPriceRange}
        sortBy={sortBy}
        setSortBy={setSortBy}
        onSearch={onSearch}
      />
    </aside>
  );
});

// Memoized Products Header Component - prevents re-render when only products change
const ProductsHeader = React.memo(({ 
  totalProducts, 
  sortBy, 
  setSortBy, 
  showMobileFilters, 
  setShowMobileFilters,
  hasActiveFilters 
}) => {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">All Products</h1>
        <p className="text-gray-600 mt-1">
          {totalProducts > 0 ? `${totalProducts} product${totalProducts !== 1 ? 's' : ''} found` : 'No products found'}
        </p>
      </div>
      
      <div className="flex items-center gap-3">
        {/* Sort Dropdown */}
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-gray-700">Sort by:</label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
          >
            <option value="name">Name</option>
            <option value="price_low_to_high">Price: Low to High</option>
            <option value="price_high_to_low">Price: High to Low</option>
            <option value="newest">Newest First</option>
            <option value="rating">Customer Rating</option>
          </select>
        </div>

        {/* Mobile Filter Toggle */}
        <button
          onClick={() => setShowMobileFilters(true)}
          className="lg:hidden flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors shadow-sm"
        >
          <Filter size={20} />
          Filters
          {hasActiveFilters && (
            <span className="w-2 h-2 bg-white rounded-full ml-1"></span>
          )}
        </button>
      </div>
    </div>
  );
});

// Memoized Active Filters Component - prevents re-render when products change
const ActiveFilters = React.memo(({
  hasActiveFilters,
  searchQuery,
  setSearchQuery,
  selectedCategory,
  setSelectedCategory,
  categories,
  selectedDiscount,
  setSelectedDiscount,
  priceRange,
  setPriceRange,
  debouncedPriceRange,
  clearFilters
}) => {
  if (!hasActiveFilters) return null;

  return (
    <div className="mt-4 pt-4 border-t border-gray-200">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-gray-600">Active filters:</span>
        {searchQuery && (
          <span className="inline-flex items-center gap-1 px-3 py-1 bg-orange-100 text-orange-800 text-sm rounded-full">
            Search: "{searchQuery}"
            <button onClick={() => setSearchQuery('')} className="text-orange-600 hover:text-orange-800">
              <X size={14} />
            </button>
          </span>
        )}
        {selectedCategory && (
          <span className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-800 text-sm rounded-full">
            Category: {categories.find(c => String(c.category_id || c.id) === String(selectedCategory))?.name || categories.find(c => String(c.category_id || c.id) === String(selectedCategory))?.category_name || 'Unknown Category'}
            <button onClick={() => setSelectedCategory('')} className="text-blue-600 hover:text-blue-800">
              <X size={14} />
            </button>
          </span>
        )}
        {selectedDiscount && (
          <span className="inline-flex items-center gap-1 px-3 py-1 bg-purple-100 text-purple-800 text-sm rounded-full">
            Discount: {selectedDiscount === 'has_discount' ? 'On Sale' : selectedDiscount}
            <button onClick={() => setSelectedDiscount('')} className="text-purple-600 hover:text-purple-800">
              <X size={14} />
            </button>
          </span>
        )}
        {(priceRange.min || priceRange.max) && (
          <span className={`inline-flex items-center gap-1 px-3 py-1 text-sm rounded-full ${
            (priceRange.min !== debouncedPriceRange.min || priceRange.max !== debouncedPriceRange.max)
              ? 'bg-orange-100 text-orange-800 animate-pulse' 
              : 'bg-green-100 text-green-800'
          }`}>
            Price: {priceRange.min && priceRange.max 
              ? `₹${Number(priceRange.min).toLocaleString()} - ₹${Number(priceRange.max).toLocaleString()}`
              : priceRange.min 
              ? `Above ₹${Number(priceRange.min).toLocaleString()}`
              : `Below ₹${Number(priceRange.max).toLocaleString()}`
            }
            <button onClick={() => setPriceRange({ min: '', max: '' })} className="text-current hover:opacity-80">
              <X size={14} />
            </button>
          </span>
        )}
        <button
          onClick={clearFilters}
          className="text-sm text-red-600 hover:text-red-800 underline ml-2"
        >
          Clear all
        </button>
      </div>
    </div>
  );
});

// Memoized Main Content Area Component - isolates product rendering from filter UI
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
      <div className="flex flex-col items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600 mb-3"></div>
        <p className="text-gray-600 text-sm">Loading products...</p>
      </div>
    );
  }

  return (
    <>
      {products.length > 0 ? (
        <>
          <ProductGrid products={products} loading={productsLoading} />
          
          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row justify-center items-center gap-4 mt-8">
              <button
                className="px-4 py-2 rounded-lg bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
              >
                Previous
              </button>

              <div className="flex gap-1 flex-wrap justify-center">
                {[...Array(Math.min(totalPages, 5))].map((_, index) => {
                  const pageNum = Math.max(1, Math.min(totalPages - 4, page - 2)) + index;
                  if (pageNum > totalPages) return null;
                  
                  return (
                    <button
                      key={pageNum}
                      className={`px-3 py-2 rounded-lg transition-colors ${
                        pageNum === page
                          ? 'bg-orange-600 text-white'
                          : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
                      }`}
                      onClick={() => setPage(pageNum)}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>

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
      ) : !productsLoading ? (
        <div className="text-center py-12">
          <div className="w-24 h-24 mx-auto mb-4 bg-gray-200 rounded-full flex items-center justify-center">
            <Search size={32} className="text-gray-400" />
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">No products found</h3>
          <p className="text-gray-600 mb-4">Try adjusting your search or filter criteria</p>
        </div>
      ) : (
        // Show skeleton grid when filtering with no existing products
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {[...Array(6)].map((_, index) => (
            <ProductCardSkeleton key={index} />
          ))}
        </div>
      )}
    </>
  );
});

// Memoized Mobile Filter Modal Component - prevents re-render when only products change
const MobileFilterModal = React.memo(({
  showMobileFilters,
  setShowMobileFilters,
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
  onSearch,
  hasActiveFilters,
  clearFilters
}) => {
  if (!showMobileFilters) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div className="fixed inset-0 bg-black bg-opacity-50 transition-opacity" onClick={() => setShowMobileFilters(false)}></div>
      <div className="fixed inset-y-0 right-0 w-full max-w-sm bg-white shadow-xl transform transition-transform">
        <div className="h-full flex flex-col">
          <div className="flex items-center justify-between p-4 border-b bg-gray-50">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Filter size={20} className="text-orange-600" />
              Filters
            </h3>
            <button
              onClick={() => setShowMobileFilters(false)}
              className="p-2 -mr-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors"
            >
              <X size={22} />
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 bg-gray-50">
            <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-100">
              <FilterContent
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                selectedCategory={selectedCategory}
                setSelectedCategory={setSelectedCategory}
                selectedDiscount={selectedDiscount}
                setSelectedDiscount={setSelectedDiscount}
                categories={categories}
                priceRange={priceRange}
                setPriceRange={setPriceRange}
                sortBy={sortBy}
                setSortBy={setSortBy}
                onSearch={onSearch}
              />
            </div>
          </div>
          
          <div className="p-4 border-t bg-white flex flex-col gap-3">
            {hasActiveFilters && (
              <button
                onClick={() => {
                  clearFilters();
                  setShowMobileFilters(false);
                }}
                className="w-full px-4 py-3 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 transition-colors font-medium"
              >
                Clear All Filters
              </button>
            )}
            <button
              onClick={() => setShowMobileFilters(false)}
              className="w-full px-4 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 shadow-sm transition-colors font-medium"
            >
              Apply Filters
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

// Optimized Product Grid Component with smart skeleton loading
const ProductGrid = React.memo(({ products, loading }) => {
  const gridCols = "grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3";
  const standardSkeletonCount = 6;

  return (
    <div className="relative">
      {/* Filtering loading indicator */}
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
          {/* Existing products */}
          {products.map((product, index) => (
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
          ))}
          
          {/* Smart skeleton loading - only show additional skeletons when filtering */}
          {loading && products.length > 0 && (
            [...Array(Math.min(3, Math.max(0, standardSkeletonCount - products.length)))].map((_, index) => (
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
            ))
          )}
        </div>
      </Suspense>

      {/* Loading overlay for existing products when filtering */}
      {loading && products.length > 0 && (
        <div className="absolute inset-0 bg-white bg-opacity-40 rounded-lg pointer-events-none" />
      )}
    </div>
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

export default Products;
