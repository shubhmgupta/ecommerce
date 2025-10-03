import React from 'react'
import { Edit, Trash2, Eye, Package, Tag, DollarSign } from 'lucide-react'

export default function ProductGrid({ products, onEdit, onDelete, categories, searchQuery }) {
  
  const highlight = (text) => {
    if (!searchQuery || !text) return text
    const q = String(searchQuery).trim()
    if (!q) return text
    const regex = new RegExp(`(${q.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')})`, 'gi')
    return String(text).split(regex).map((part, i) => (
      regex.test(part)
        ? <mark key={`mark-${i}-${String(part)}`} className="bg-yellow-200 px-0.5 rounded">{part}</mark>
        : <span key={`text-${i}-${String(part)}`}>{part}</span>
    ))
  }

  const getCategoryName = (categoryId) => {
    const category = categories.find(cat => (cat.category_id || cat.id) === categoryId)
    return category ? category.name : 'Unknown'
  }

  const getStatusColor = (product) => {
    // You can customize this based on your product status logic
    if (product.is_active === false) return 'bg-red-100 text-red-800'
    if (product.stock_quantity <= 0) return 'bg-orange-100 text-orange-800'
    return 'bg-green-100 text-green-800'
  }

  const getStatusText = (product) => {
    if (product.is_active === false) return 'Inactive'
    if (product.stock_quantity <= 0) return 'Out of Stock'
    return 'Active'
  }

  return (
    <div className="p-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {products.map((product) => (
          <div
            key={product.product_id || product.id}
            className="bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200"
          >
            {/* Product Image */}
            <div className="aspect-square bg-gray-100 rounded-t-lg flex items-center justify-center overflow-hidden">
              {product.image_url || product.images?.[0] ? (
                <img
                  src={product.image_url || product.images[0]}
                  alt={product.name}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.target.style.display = 'none'
                    e.target.nextSibling.style.display = 'flex'
                  }}
                />
              ) : null}
              <div className="w-full h-full flex items-center justify-center text-gray-400">
                <Package size={48} />
              </div>
            </div>

            {/* Product Info */}
            <div className="p-4">
              {/* Status Badge */}
              <div className="flex justify-between items-start mb-2">
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(product)}`}>
                  {getStatusText(product)}
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() => onEdit(product)}
                    className="p-1 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded"
                    title="Edit Product"
                  >
                    <Edit size={14} />
                  </button>
                  <button
                    onClick={() => onDelete(product.product_id || product.id)}
                    className="p-1 text-red-600 hover:text-red-800 hover:bg-red-50 rounded"
                    title="Delete Product"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* Product Name */}
              <h3 className="font-medium text-gray-900 mb-1 line-clamp-2">
                {highlight(product.name)}
              </h3>

              {/* Brand */}
              {product.brand && (
                <p className="text-sm text-gray-600 mb-2">
                  {highlight(product.brand)}
                </p>
              )}

              {/* Category */}
              <div className="flex items-center text-sm text-gray-500 mb-2">
                <Tag size={14} className="mr-1" />
                {getCategoryName(product.category_id)}
              </div>

              {/* Price */}
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center text-lg font-semibold text-gray-900">
                  <DollarSign size={16} className="mr-1" />
                  ₹{product.base_price || product.price || '0'}
                </div>
                {product.stock_quantity !== undefined && (
                  <div className="text-sm text-gray-600">
                    Stock: {product.stock_quantity}
                  </div>
                )}
              </div>

              {/* SKU */}
              {product.sku && (
                <div className="text-xs text-gray-500 font-mono bg-gray-50 px-2 py-1 rounded">
                  SKU: {highlight(product.sku)}
                </div>
              )}

              {/* Description Preview */}
              {product.description && (
                <p className="text-sm text-gray-600 mt-2 line-clamp-2">
                  {product.description.length > 100 
                    ? `${product.description.substring(0, 100)}...`
                    : product.description
                  }
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Empty State */}
      {products.length === 0 && (
        <div className="text-center py-12">
          <Package size={48} className="mx-auto text-gray-400 mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No products found</h3>
          <p className="text-gray-600">Try adjusting your search or filter criteria</p>
        </div>
      )}
    </div>
  )
}