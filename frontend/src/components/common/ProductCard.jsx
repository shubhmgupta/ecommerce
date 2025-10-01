import React from 'react';
import { Link } from 'react-router-dom';

const ProductCard = ({ product, viewMode = 'grid' }) => {
  const productId = product.product_id || product.id;
  const productName = product.name || product.product_name || product.title;
  const productPrice = product.price || product.unit_price || 0;
  const productImage = product.image || product.image_url || (product.images && product.images[0]?.image_url);
  const productSlug = product.slug || product.product_slug || productId;
  const productDescription = product.description || product.short_description || '';
  const isInStock = product.stock_quantity > 0 || product.in_stock !== false;

  const imageUrl = productImage 
    ? (productImage.startsWith('http') 
        ? productImage 
        : `${import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'}${productImage.startsWith('/') ? productImage : `/${productImage}`}`)
    : null;

  // Grid view (default)
  if (viewMode === 'grid') {
    return (
      <div className="group bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow duration-300">
        <Link to={`/products/${productSlug}`} className="block">
          <div className="aspect-square relative overflow-hidden bg-gray-100">
            {!isInStock && (
              <div className="absolute inset-0 bg-black bg-opacity-50 z-10 flex items-center justify-center">
                <span className="text-white text-sm font-medium bg-red-600 px-2 py-1 rounded">Out of Stock</span>
              </div>
            )}
            {imageUrl ? (
              <img 
                src={imageUrl}
                alt={productName}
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
        </Link>
        
        <div className="p-4">
          <Link to={`/products/${productSlug}`}>
            <h3 className="font-semibold text-gray-900 group-hover:text-indigo-600 transition-colors mb-2 line-clamp-2">
              {productName}
            </h3>
          </Link>
          
          <div className="flex items-center justify-between">
            <div className="text-lg font-bold text-gray-900">
              ₹{Number(productPrice).toLocaleString()}
            </div>
            
            <button
              className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                isInStock 
                  ? 'bg-indigo-600 text-white hover:bg-indigo-700' 
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
              disabled={!isInStock}
            >
              {isInStock ? 'Add to Cart' : 'Out of Stock'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // List view
  return (
    <div className="group bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow duration-300">
      <div className="flex flex-col sm:flex-row">
        <Link to={`/products/${productSlug}`} className="block sm:w-48 flex-shrink-0">
          <div className="aspect-square sm:aspect-[4/3] relative overflow-hidden bg-gray-100">
            {!isInStock && (
              <div className="absolute inset-0 bg-black bg-opacity-50 z-10 flex items-center justify-center">
                <span className="text-white text-sm font-medium bg-red-600 px-2 py-1 rounded">Out of Stock</span>
              </div>
            )}
            {imageUrl ? (
              <img 
                src={imageUrl}
                alt={productName}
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
                <div className="text-2xl mb-1">📦</div>
                <div className="text-xs">No Image</div>
              </div>
            </div>
          </div>
        </Link>
        
        <div className="flex-1 p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between h-full">
            <div className="flex-1">
              <Link to={`/products/${productSlug}`}>
                <h3 className="text-lg font-semibold text-gray-900 group-hover:text-indigo-600 transition-colors mb-2">
                  {productName}
                </h3>
              </Link>
              
              {productDescription && (
                <p className="text-gray-600 text-sm mb-3 line-clamp-2">
                  {productDescription}
                </p>
              )}
              
              <div className="text-xl font-bold text-gray-900 mb-4 sm:mb-0">
                ₹{Number(productPrice).toLocaleString()}
              </div>
            </div>
            
            <div className="flex items-center gap-3 sm:flex-col sm:items-end">
              <button
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  isInStock 
                    ? 'bg-indigo-600 text-white hover:bg-indigo-700' 
                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }`}
                disabled={!isInStock}
              >
                {isInStock ? 'Add to Cart' : 'Out of Stock'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;