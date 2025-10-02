import React, { useState } from 'react';
import { Link } from 'react-router-dom';

const CategoryCard = ({ category }) => {
  const [imageError, setImageError] = useState(false);
  
  const handleImageError = () => {
    setImageError(true);
  };

  const fallbackImage = '/placeholder-category.png';

  return (
    <div className="group bg-white rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 overflow-hidden hover:-translate-y-1 h-full flex flex-col">
      <Link 
        to={`/category/${category.slug}`}
        className="block flex-1 flex flex-col"
      >
        {/* Image Container */}
        <div className="relative overflow-hidden aspect-square bg-gradient-to-br from-gray-50 to-gray-100">
          <img 
            src={imageError ? fallbackImage : (category.image || fallbackImage)} 
            alt={category.name}
            onError={handleImageError}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          
          {/* Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          
          {/* Hover Effect Overlay */}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300" />
        </div>

        {/* Content Section */}
        <div className="p-4 flex-1 flex flex-col">
          <h3 className="font-semibold text-gray-900 text-center group-hover:text-blue-600 transition-colors duration-200 line-clamp-2">
            {category.name}
          </h3>
          
          {/* Optional: Product Count */}
          {category.productCount && (
            <p className="mt-2 text-sm text-gray-500 text-center">
              {category.productCount} products
            </p>
          )}
          
          {/* View More CTA */}
          <div className="mt-3 flex justify-center">
            <span className="inline-flex items-center text-sm font-medium text-blue-600 group-hover:text-blue-700 transition-colors duration-200">
              Explore
              <svg 
                className="ml-1 w-4 h-4 transform group-hover:translate-x-1 transition-transform duration-200" 
                fill="none" 
                viewBox="0 0 24 24" 
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </span>
          </div>
        </div>
      </Link>
    </div>
  );
};

export default CategoryCard;