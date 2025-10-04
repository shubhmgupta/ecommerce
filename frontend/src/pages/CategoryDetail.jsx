import React, { useState, useEffect } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { ChevronRight, Filter, X, Search } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import CategoryCard from '../components/CategoryCard';
import * as api from '../api';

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

  const baseUrl = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || 'http://localhost:8000';

  useEffect(() => {
    fetchCategoryDetails();
    fetchAttributes();
  }, [slug, id]);

  // Refetch products when filters change
  useEffect(() => {
    if (category) {
      fetchCategoryProducts(category.id || category.category_id);
    }
  }, [category, searchQuery, selectedDiscount, selectedStock, priceRange, sortBy, attributeFilters]);

  // Update URL params when filters change
  useEffect(() => {
    const params = new URLSearchParams();
    if (searchQuery) params.set('search', searchQuery);
    if (selectedDiscount) params.set('discount', selectedDiscount);
    if (selectedStock) params.set('stock', selectedStock);
    if (priceRange.min) params.set('min_price', priceRange.min);
    if (priceRange.max) params.set('max_price', priceRange.max);
    if (sortBy && sortBy !== 'name') params.set('sort', sortBy);
    
    // Add attribute filters to URL
    Object.entries(attributeFilters).forEach(([attrId, value]) => {
      if (value) {
        params.set(`attr_${attrId}`, value);
      }
    });
    
    setSearchParams(params);
  }, [searchQuery, selectedDiscount, selectedStock, priceRange, sortBy, attributeFilters, setSearchParams]);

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
        ...(searchQuery && { search: searchQuery }),
        ...(selectedDiscount && { discount: selectedDiscount }),
        ...(selectedStock && { stock: selectedStock }),
        ...(priceRange.min && { min_price: priceRange.min }),
        ...(priceRange.max && { max_price: priceRange.max }),
        ...(sortBy && sortBy !== 'name' && { sort: sortBy }),
        ...attributeParams
      });

      const res = await api.productsList(params.toString());
      const data = res?.data || res;
      
      setProducts(Array.isArray(data) ? data : data?.products || data || []);
    } catch (error) {
      console.error('Error fetching products:', error);
      setProducts([]);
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
                    className="text-sm text-orange-600 hover:text-orange-700 font-medium"
                  >
                    Clear all ({activeFiltersCount})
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
                <div className="fixed right-0 top-0 h-full w-full max-w-sm bg-white shadow-xl">
                  <div className="flex items-center justify-between p-4 border-b border-gray-100">
                    <h3 className="text-lg font-semibold text-gray-900">Filters</h3>
                    <button
                      onClick={() => setShowMobileFilters(false)}
                      className="p-2 text-gray-400 hover:text-gray-600"
                    >
                      <X size={20} />
                    </button>
                  </div>
                  <div className="p-4 h-full overflow-y-auto pb-20">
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
                  <div className="absolute bottom-0 left-0 right-0 p-4 bg-white border-t border-gray-100">
                    <button
                      onClick={() => setShowMobileFilters(false)}
                      className="w-full bg-orange-600 text-white py-3 rounded-lg hover:bg-orange-700 transition-colors"
                    >
                      Apply Filters
                    </button>
                  </div>
                </div>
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

            {/* Products Grid */}
            {products.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                {products.map(product => (
                  <ProductCard 
                    key={product.product_id || product.id} 
                    product={product}
                  />
                ))}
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
                    className="text-orange-600 hover:text-orange-700 font-medium"
                  >
                    Clear all filters
                  </button>
                )}
              </div>
            )}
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
      <div className="flex flex-col">
        <label className="block text-sm font-medium text-gray-700 mb-3">Price Range</label>
        <div className="flex gap-3">
          <input
            type="number"
            placeholder="Min"
            value={priceRange.min}
            onChange={(e) => setPriceRange(prev => ({ ...prev, min: e.target.value }))}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
          />
          <input
            type="number"
            placeholder="Max"
            value={priceRange.max}
            onChange={(e) => setPriceRange(prev => ({ ...prev, max: e.target.value }))}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
          />
        </div>
      </div>
    </div>
  );
};

export default CategoryDetail;