import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Tag, Package } from 'lucide-react';

const CategoryCard = ({ category }) => {
  const [imageError, setImageError] = useState(false);
  const baseUrl = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || 'http://localhost:8000';
  
  const handleImageError = () => {
    setImageError(true);
  };

  // Handle category image URL
  const getCategoryImageUrl = () => {
    if (!category.image || imageError) return null;
    
    // If URL is already absolute, return as-is
    if (/^https?:\/\//i.test(category.image)) {
      return category.image;
    }
    
    // If URL starts with '/', combine with baseUrl
    if (category.image.startsWith('/')) {
      return `${baseUrl}${category.image}`;
    }
    
    // Otherwise, add baseUrl with slash
    return `${baseUrl}/${category.image}`;
  };

  const imageUrl = getCategoryImageUrl();
  const productCount = category.products_count || category.productCount || 0;
  
  // Use category slug for routing, fallback to ID if slug not available
  const categorySlug = category.slug || category.category_slug;
  const categoryId = category.category_id || category.id;
  const categoryPath = categorySlug ? `/categories/${categorySlug}` : `/categories/${categoryId}`;

  return (
    <div className="group bg-white rounded-xl shadow-sm hover:shadow-lg transition-all duration-300 border border-gray-200 hover:border-indigo-200 overflow-hidden h-full">
      <Link 
        to={categoryPath}
        className="block h-full flex flex-col"
      >
        {/* Image Container */}
        <div className="relative overflow-hidden aspect-[4/3] bg-gradient-to-br from-indigo-50 to-blue-50">
          {imageUrl ? (
            <img 
              src={imageUrl}
              alt={category.name}
              onError={handleImageError}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            // Fallback Icon
            <div className="w-full h-full flex items-center justify-center">
              <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center group-hover:bg-indigo-200 transition-colors">
                <Tag className="w-8 h-8 text-indigo-600" />
              </div>
            </div>
          )}

          {/* Product Count Badge */}
          {productCount > 0 && (
            <div className="absolute top-3 right-3">
              <div className="bg-white/90 backdrop-blur-sm rounded-full px-3 py-1.5 flex items-center space-x-1 shadow-sm">
                <Package className="w-3 h-3 text-gray-600" />
                <span className="text-xs font-semibold text-gray-700">
                  {productCount}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Content Section */}
        <div className="p-4 flex-1 flex flex-col justify-between">
          <div>
            <h3 className="font-semibold text-gray-900 group-hover:text-indigo-900 transition-colors duration-200 mb-1">
              {category.name}
            </h3>
            
            {category.description && (
              <p className="text-sm text-gray-600 line-clamp-2 mb-2">
                {category.description}
              </p>
            )}
          </div>
          
          {/* Bottom Section */}
          <div className="flex items-center justify-between mt-auto">
            <span className="text-sm text-gray-500">
              {productCount === 1 ? '1 product' : `${productCount} products`}
            </span>
            
            <div className="text-indigo-600 group-hover:text-indigo-700 transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </div>
          </div>
        </div>
      </Link>
    </div>
  );
};

export default CategoryCard;