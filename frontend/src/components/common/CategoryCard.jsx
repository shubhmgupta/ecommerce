import React from 'react';
import { Link } from 'react-router-dom';

const CategoryCard = ({ category }) => {
  const categoryId = category.category_id || category.id;
  const categoryName = category.name || category.category_name;
  const categoryImage = category.image || category.image_url;
  const productCount = category.product_count || category.products_count || 0;

  const imageUrl = categoryImage 
    ? (categoryImage.startsWith('http') 
        ? categoryImage 
        : `${import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'}${categoryImage.startsWith('/') ? categoryImage : `/${categoryImage}`}`)
    : null;

  return (
    <Link 
      to={`/products?category=${categoryId}`}
      className="group block bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow duration-300"
    >
      <div className="aspect-square relative overflow-hidden bg-gray-100">
        {imageUrl ? (
          <img 
            src={imageUrl}
            alt={categoryName}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            onError={(e) => {
              e.target.style.display = 'none';
              e.target.nextSibling.style.display = 'flex';
            }}
          />
        ) : null}
        <div 
          className={`w-full h-full flex items-center justify-center text-gray-400 ${imageUrl ? 'hidden' : 'flex'}`}
          style={imageUrl ? { display: 'none' } : {}}
        >
          <div className="text-center">
            <div className="text-4xl mb-2">📦</div>
            <div className="text-sm">No Image</div>
          </div>
        </div>
      </div>
      <div className="p-4">
        <h3 className="font-semibold text-gray-900 group-hover:text-indigo-600 transition-colors truncate">
          {categoryName}
        </h3>
        {productCount > 0 && (
          <p className="text-sm text-gray-600 mt-1">
            {productCount} product{productCount !== 1 ? 's' : ''}
          </p>
        )}
      </div>
    </Link>
  );
};

export default CategoryCard;