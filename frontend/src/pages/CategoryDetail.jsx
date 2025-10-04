import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { ChevronRight, Filter, X, Search } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import CategoryCard from '../components/CategoryCard';
const VariantCard = React.lazy(() => import('../components/VariantCard'));
import * as api from '../api';

// ProductCardSkeleton component for loading states
const ProductCardSkeleton = () => (
  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 animate-pulse">
    <div className="aspect-[4/3] bg-gray-200 rounded-lg mb-3"></div>
    <div className="h-4 bg-gray-200 rounded mb-2"></div>
    <div className="h-3 bg-gray-200 rounded w-2/3 mb-2"></div>
    <div className="flex items-center gap-2 mb-2">
      <div className="h-4 bg-gray-200 rounded w-16"></div>
      <div className="h-3 bg-gray-200 rounded w-12"></div>
    </div>
    <div className="h-8 bg-gray-200 rounded"></div>
  </div>
);

// Unified Dual Range Slider - copied from Products.jsx (robust pointer/z-index handling)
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

// Updated CSS for better thumb interaction (identical to Products.jsx)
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

const CategoryDetail = () => {
  const { slug, id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  
  // Category and basic data
  const [category, setCategory] = useState(null);
  const [subcategories, setSubcategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [attributes, setAttributes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Filter states
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [selectedDiscount, setSelectedDiscount] = useState(searchParams.get('discount') || '');
  const [selectedStock, setSelectedStock] = useState(searchParams.get('stock') || '');
  const [priceRange, setPriceRange] = useState({
    min: searchParams.get('min_price') || '',
    max: searchParams.get('max_price') || ''
  });
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'name');
  const [attributeFilters, setAttributeFilters] = useState(() => {
    const filters = {};
    for (const [key, value] of searchParams.entries()) {
      if (key.startsWith('attr_')) {
        const attrId = key.substring(5);
        filters[attrId] = value;
      }
    }
    return filters;
  });
  
  // UI states
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  
  // Debounced filter values
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState(searchQuery);
  const [debouncedPriceRange, setDebouncedPriceRange] = useState(priceRange);
  const [productsLoading, setProductsLoading] = useState(false);

  const baseUrl = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || 'http://localhost:8000';

  // Inject CSS styles for the unified dual range slider
  useEffect(() => {
    const styleId = 'unified-dual-range-styles-category';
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

  useEffect(() => {
    fetchCategoryDetails();
    fetchAttributes();
  }, [slug, id]);

  // Debounce search query changes
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 800);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Debounce price range changes
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedPriceRange(priceRange);
    }, 1000);
    return () => clearTimeout(timer);
  }, [priceRange]);

  // Refetch products when filters change (using debounced values)
  useEffect(() => {
    if (category) {
      fetchCategoryProducts(category.id || category.category_id);
    }
  }, [category, debouncedSearchQuery, selectedDiscount, selectedStock, debouncedPriceRange, sortBy, attributeFilters]);

  // Update URL params when filters change (using debounced values)
  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedSearchQuery) params.set('search', debouncedSearchQuery);
    if (selectedDiscount) params.set('discount', selectedDiscount);
    if (selectedStock) params.set('stock', selectedStock);
    if (debouncedPriceRange.min) params.set('min_price', debouncedPriceRange.min);
    if (debouncedPriceRange.max) params.set('max_price', debouncedPriceRange.max);
    if (sortBy && sortBy !== 'name') params.set('sort', sortBy);
    
    // Add attribute filters to URL
    Object.entries(attributeFilters).forEach(([attrId, value]) => {
      if (value) {
        params.set(`attr_${attrId}`, value);
      }
    });
    
    setSearchParams(params);
  }, [debouncedSearchQuery, selectedDiscount, selectedStock, debouncedPriceRange, sortBy, attributeFilters, setSearchParams]);

  const fetchAttributes = async () => {
    try {
      const res = await api.getAttributes();
      setAttributes(Array.isArray(res) ? res : res?.data || []);
    } catch (error) {
      console.error('Error fetching attributes:', error);
    }
  };

  const fetchCategoryDetails = async () => {
    try {
      setLoading(true);
      
      // Determine which endpoint to use based on available parameters
      const endpoint = id ? `/api/categories/${id}` : `/api/categories/slug/${slug}`;
      
      const response = await fetch(`${baseUrl}${endpoint}`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      // Handle different response structures
      const categoryData = data.category || data;
      setCategory(categoryData);
      
      // Fetch subcategories for this category
      await fetchSubcategories(categoryData.id || categoryData.category_id);
      
      // Fetch products for this category
      await fetchCategoryProducts(categoryData.id || categoryData.category_id);
      
    } catch (error) {
      console.error('Error fetching category details:', error);
      setError('Failed to load category details');
    } finally {
      setLoading(false);
    }
  };

  const fetchSubcategories = async (categoryId) => {
    try {
      const response = await fetch(`${baseUrl}/api/categories/${categoryId}/subcategories`);
      if (response.ok) {
        const data = await response.json();
        let subcategoriesArray = [];
        if (Array.isArray(data)) {
          subcategoriesArray = data;
        } else if (data.subcategories && Array.isArray(data.subcategories)) {
          subcategoriesArray = data.subcategories;
        } else if (data.data && Array.isArray(data.data)) {
          subcategoriesArray = data.data;
        }
        setSubcategories(subcategoriesArray);
      }
    } catch (error) {
      console.error('Error fetching subcategories:', error);
    }
  };

  const fetchCategoryProducts = async (categoryId) => {
    try {
      setProductsLoading(true);
      
      // Build filter parameters
      const attributeParams = {};
      Object.entries(attributeFilters).forEach(([attrId, value]) => {
        if (value) {
          attributeParams[`attr_${attrId}`] = value;
        }
      });

      const params = new URLSearchParams({
        category_id: categoryId.toString(),
        limit: '20',
        ...(debouncedSearchQuery && { search: debouncedSearchQuery }),
        ...(selectedDiscount && { discount: selectedDiscount }),
        ...(selectedStock && { stock: selectedStock }),
        ...(debouncedPriceRange.min && { min_price: debouncedPriceRange.min }),
        ...(debouncedPriceRange.max && { max_price: debouncedPriceRange.max }),
        ...(sortBy && sortBy !== 'name' && { sort: sortBy }),
        ...attributeParams
      });

      const res = await api.productsList(params.toString());
      const data = res?.data || res;
      
      setProducts(Array.isArray(data) ? data : data?.products || data || []);
    } catch (error) {
      console.error('Error fetching products:', error);
      setProducts([]);
    } finally {
      setProductsLoading(false);
    }
  };

  // Clear all filters
  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedDiscount('');
    setSelectedStock('');
    setPriceRange({ min: '', max: '' });
    setSortBy('name');
    setAttributeFilters({});
  };

  // Count active filters
  const activeFiltersCount = [
    searchQuery,
    selectedDiscount,
    selectedStock,
    priceRange.min,
    priceRange.max,
    ...Object.values(attributeFilters).filter(Boolean)
  ].filter(Boolean).length;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-6">
          <div className="animate-pulse space-y-4">
            <div className="h-6 bg-gray-200 rounded w-1/3"></div>
            <div className="h-20 bg-gray-200 rounded-lg"></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="bg-white rounded-lg shadow-sm border border-gray-100 p-4">
                  <div className="aspect-square bg-gray-200 rounded-lg mb-3"></div>
                  <div className="h-4 bg-gray-200 rounded mb-2"></div>
                  <div className="h-3 bg-gray-200 rounded w-2/3"></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 bg-red-100 rounded-full flex items-center justify-center">
            <div className="text-2xl">⚠️</div>
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Category not found</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <Link 
            to="/categories" 
            className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
          >
            Browse All Categories
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-6">
        {/* Breadcrumb */}
        <nav className="flex items-center space-x-2 text-sm text-gray-600 mb-4">
          <Link to="/" className="hover:text-indigo-600 transition-colors">Home</Link>
          <ChevronRight className="w-4 h-4" />
          <Link to="/categories" className="hover:text-indigo-600 transition-colors">Categories</Link>
          <ChevronRight className="w-4 h-4" />
          <span className="text-gray-900 font-medium">{category?.name}</span>
        </nav>

        {/* Category Header */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-gray-900 mb-1">{category?.name}</h1>
              {category?.description && (
                <p className="text-gray-600">{category.description}</p>
              )}
              <div className="flex items-center space-x-4 mt-3 text-sm text-gray-500">
                {subcategories.length > 0 && (
                  <span>{subcategories.length} subcategories</span>
                )}
                {products.length > 0 && (
                  <span>{products.length} products</span>
                )}
              </div>
            </div>
            {category?.image && (
              <div className="w-16 h-16 rounded-lg overflow-hidden ml-4">
                <img 
                  src={category.image} 
                  alt={category.name}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        </div>

        {/* Subcategories Section */}
        {subcategories.length > 0 && (
          <section className="mb-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Subcategories</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {subcategories.map(subcategory => (
                <CategoryCard key={subcategory.category_id || subcategory.id} category={subcategory} />
              ))}
            </div>
          </section>
        )}

        {/* Products Section with Filters */}
        <section className="flex flex-col lg:flex-row gap-6">
          {/* Filter Sidebar */}
          <div className="lg:w-80 xl:w-96">
            {/* Mobile Filter Toggle */}
            <div className="lg:hidden mb-4">
              <button
                onClick={() => setShowMobileFilters(true)}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors"
              >
                <Filter size={20} />
                <span>Filters</span>
                {activeFiltersCount > 0 && (
                  <span className="ml-1 px-2 py-0.5 bg-orange-800 text-xs rounded-full">
                    {activeFiltersCount}
                  </span>
                )}
              </button>
            </div>

            {/* Desktop Filter Sidebar */}
            <div className="hidden lg:block bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-gray-900">Filters</h3>
                {activeFiltersCount > 0 && (
                  <button
                    onClick={clearAllFilters}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 hover:border-orange-300 transition-colors text-sm font-medium shadow-sm"
                  >
                    <X size={14} />
                    <span>Clear all ({activeFiltersCount})</span>
                  </button>
                )}
              </div>
              
              <FilterContent 
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                selectedDiscount={selectedDiscount}
                setSelectedDiscount={setSelectedDiscount}
                selectedStock={selectedStock}
                setSelectedStock={setSelectedStock}
                attributes={attributes}
                attributeFilters={attributeFilters}
                setAttributeFilters={setAttributeFilters}
                priceRange={priceRange}
                setPriceRange={setPriceRange}
                sortBy={sortBy}
                setSortBy={setSortBy}
              />
            </div>

            {/* Mobile Filter Modal */}
            {showMobileFilters && (
              <div className="fixed inset-0 z-50 lg:hidden">
                <div className="fixed inset-0 bg-black bg-opacity-50" onClick={() => setShowMobileFilters(false)} />
                <div className="fixed left-0 right-0 bottom-0 w-full max-w-full bg-white shadow-2xl rounded-t-2xl animate-slide-up" style={{ minHeight: '60vh', maxHeight: '85vh', overflow: 'hidden' }}>
                  <div className="flex items-center justify-between p-4 border-b border-gray-100 rounded-t-2xl">
                    <div className="flex items-center gap-3">
                      <Filter size={20} className="text-orange-600" />
                      <h3 className="text-lg font-semibold text-gray-900">Filters</h3>
                      {activeFiltersCount > 0 && (
                        <button
                          onClick={clearAllFilters}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 hover:border-orange-300 transition-colors text-sm font-medium"
                        >
                          <X size={12} />
                          <span>Clear</span>
                        </button>
                      )}
                    </div>
                    <button
                      onClick={() => setShowMobileFilters(false)}
                      className="p-2 text-gray-400 hover:text-gray-600"
                    >
                      <X size={20} />
                    </button>
                  </div>
                  <div className="p-4 overflow-y-auto pb-24" style={{ maxHeight: 'calc(85vh - 64px)' }}>
                    <FilterContent 
                      searchQuery={searchQuery}
                      setSearchQuery={setSearchQuery}
                      selectedDiscount={selectedDiscount}
                      setSelectedDiscount={setSelectedDiscount}
                      selectedStock={selectedStock}
                      setSelectedStock={setSelectedStock}
                      attributes={attributes}
                      attributeFilters={attributeFilters}
                      setAttributeFilters={setAttributeFilters}
                      priceRange={priceRange}
                      setPriceRange={setPriceRange}
                      sortBy={sortBy}
                      setSortBy={setSortBy}
                    />
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 p-4 bg-white border-t border-gray-100 rounded-b-2xl">
                    <button
                      onClick={() => setShowMobileFilters(false)}
                      className="w-full bg-orange-600 text-white py-3 rounded-xl hover:bg-orange-700 transition-colors"
                    >
                      Apply Filters
                    </button>
                  </div>
                </div>
                <style>{`.animate-slide-up { animation: slideUpSheet 0.3s cubic-bezier(.4,0,.2,1); } @keyframes slideUpSheet { from { transform: translateY(100%); opacity: 0; } to { transform: translateY(0); opacity: 1; } }`}</style>
              </div>
            )}
          </div>

          {/* Products Grid */}
          <div className="flex-1">
            {/* Products Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Products</h2>
                <p className="text-gray-600 text-sm mt-1">
                  {products.length} item{products.length !== 1 ? 's' : ''} available
                  {activeFiltersCount > 0 && ` (filtered)`}
                </p>
              </div>
              
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
              >
                <option value="name">Sort by Name</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="newest">Newest First</option>
              </select>
            </div>

            {/* Products Grid - Enhanced with Variant Support */}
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                        <ProductCard 
                          key={product.product_id || product.id} 
                          product={product}
                        />
                      );
                    }
                  })}
                </div>
              ) : (
              <div className="text-center py-12 bg-white rounded-lg border border-gray-100">
                <div className="w-12 h-12 mx-auto mb-3 bg-gray-100 rounded-full flex items-center justify-center">
                  <Filter className="w-6 h-6 text-gray-400" />
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No products found</h3>
                <p className="text-gray-600 mb-4">
                  {activeFiltersCount > 0 
                    ? 'Try adjusting your filters to see more products' 
                    : 'This category doesn\'t have any products yet'
                  }
                </p>
                {activeFiltersCount > 0 && (
                  <button
                    onClick={clearAllFilters}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 hover:border-orange-300 transition-colors text-sm font-medium shadow-sm"
                  >
                    <X size={14} />
                    <span>Clear all filters</span>
                  </button>
                )}
              </div>
            )}
            </div>
          </div>
        </section>

        {/* Empty State */}
        {!loading && subcategories.length === 0 && products.length === 0 && (
          <div className="text-center py-12 bg-white rounded-lg border border-gray-100">
            <div className="w-12 h-12 mx-auto mb-3 bg-gray-100 rounded-full flex items-center justify-center">
              <div className="text-xl">📂</div>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No content available</h3>
            <p className="text-gray-600 mb-4 text-sm">This category doesn't have any subcategories or products yet.</p>
            <Link 
              to="/categories" 
              className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm"
            >
              Browse Other Categories
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

// FilterContent Component for Category Detail
const FilterContent = ({ 
  searchQuery, 
  setSearchQuery,
  selectedDiscount,
  setSelectedDiscount,
  selectedStock,
  setSelectedStock,
  attributes,
  attributeFilters,
  setAttributeFilters,
  priceRange,
  setPriceRange,
  sortBy,
  setSortBy
}) => {
  return (
    <div className="flex flex-col space-y-6">
      {/* Search */}
      <div className="flex flex-col">
        <label className="block text-sm font-medium text-gray-700 mb-3">Search Products</label>
        <div className="relative">
          <input
            type="text"
            placeholder="Search products..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
          />
          <Search size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        </div>
      </div>

      {/* Discount Filter */}
      <div className="flex flex-col">
        <label className="block text-sm font-medium text-gray-700 mb-3">Discount</label>
        <select
          value={selectedDiscount}
          onChange={(e) => setSelectedDiscount(e.target.value)}
          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
        >
          <option value="">All Products</option>
          <option value="with_discount">With Discount</option>
          <option value="without_discount">Without Discount</option>
        </select>
      </div>

      {/* Stock Filter */}
      <div className="flex flex-col">
        <label className="block text-sm font-medium text-gray-700 mb-3">Stock Status</label>
        <select
          value={selectedStock}
          onChange={(e) => setSelectedStock(e.target.value)}
          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
        >
          <option value="">All Products</option>
          <option value="in_stock">In Stock Only</option>
          <option value="out_of_stock">Out of Stock Only</option>
        </select>
      </div>

      {/* Attribute Filters */}
      {attributes && attributes.length > 0 && attributes.map((attribute) => (
        <div key={attribute.attribute_id} className="flex flex-col">
          <label className="block text-sm font-medium text-gray-700 mb-3">
            {attribute.display_name || attribute.name}
          </label>
          <select
            value={attributeFilters[attribute.attribute_id] || ''}
            onChange={(e) => {
              const newFilters = { ...attributeFilters };
              if (e.target.value) {
                newFilters[attribute.attribute_id] = e.target.value;
              } else {
                delete newFilters[attribute.attribute_id];
              }
              setAttributeFilters(newFilters);
            }}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
          >
            <option value="">All {attribute.display_name || attribute.name}</option>
            {attribute.values && attribute.values.map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </div>
      ))}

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
};

export default CategoryDetail;