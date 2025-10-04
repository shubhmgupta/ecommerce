import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import CategoryCard from '../components/CategoryCard';

const CategoryDetail = () => {
  const { slug, id } = useParams();
  const [category, setCategory] = useState(null);
  const [subcategories, setSubcategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sortBy, setSortBy] = useState('name');

  const baseUrl = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || 'http://localhost:8000';

  useEffect(() => {
    fetchCategoryDetails();
  }, [slug, id]);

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
      const response = await fetch(`${baseUrl}/api/categories/${categoryId}/products`);
      if (response.ok) {
        const data = await response.json();
        let productsArray = [];
        if (Array.isArray(data)) {
          productsArray = data;
        } else if (data.products && Array.isArray(data.products)) {
          productsArray = data.products;
        } else if (data.data && Array.isArray(data.data)) {
          productsArray = data.data;
        }
        setProducts(productsArray);
      }
    } catch (error) {
      console.error('Error fetching products:', error);
    }
  };

  const sortedProducts = () => {
    let sorted = [...products];
    
    switch (sortBy) {
      case 'name':
        sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        break;
      case 'price_low':
        sorted.sort((a, b) => (a.base_price || 0) - (b.base_price || 0));
        break;
      case 'price_high':
        sorted.sort((a, b) => (b.base_price || 0) - (a.base_price || 0));
        break;
      case 'newest':
        sorted.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
        break;
      default:
        break;
    }
    
    return sorted;
  };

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

        {/* Products Section */}
        {products.length > 0 && (
          <section>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Products</h2>
                <p className="text-gray-600 text-sm mt-1">{products.length} items available</p>
              </div>
              
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
              >
                <option value="name">Sort by Name</option>
                <option value="price_low">Price: Low to High</option>
                <option value="price_high">Price: High to Low</option>
                <option value="newest">Newest First</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {sortedProducts().map(product => (
                <ProductCard 
                  key={product.product_id || product.id} 
                  product={product}
                />
              ))}
            </div>
          </section>
        )}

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

export default CategoryDetail;