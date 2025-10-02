import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb'
import { 
  Heart, 
  ShoppingCart, 
  X, 
  Star,
  ArrowRight,
  Filter,
  Search,
  Grid3X3,
  List,
  Package,
  Clock
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import * as api from '../api'
import toast from 'react-hot-toast'

export default function Wishlist() {
  const { user } = useAuth()
  const { addToCart } = useCart()
  const [wishlistItems, setWishlistItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState('grid')
  const [searchTerm, setSearchTerm] = useState('')
  const [sortBy, setSortBy] = useState('newest')

  useEffect(() => {
    fetchWishlist()
  }, [])

  const fetchWishlist = async () => {
    try {
      setLoading(true)
      const response = await api.getWishlist().catch(() => ({ data: [] }))
      
      // Mock data if API doesn't exist
      const mockWishlist = [
        {
          id: 1,
          product_id: 1,
          product: {
            id: 1,
            name: 'Premium Headphones',
            price: 2999,
            original_price: 3999,
            image_url: '/api/placeholder/300/300',
            rating: 4.5,
            reviews_count: 128,
            availability: 'in_stock',
            category: 'Electronics'
          },
          added_date: '2024-09-20'
        },
        {
          id: 2,
          product_id: 2,
          product: {
            id: 2,
            name: 'Wireless Mouse',
            price: 1299,
            original_price: 1599,
            image_url: '/api/placeholder/300/300',
            rating: 4.2,
            reviews_count: 89,
            availability: 'in_stock',
            category: 'Accessories'
          },
          added_date: '2024-09-18'
        },
        {
          id: 3,
          product_id: 3,
          product: {
            id: 3,
            name: 'Smart Watch',
            price: 8999,
            original_price: 12999,
            image_url: '/api/placeholder/300/300',
            rating: 4.7,
            reviews_count: 245,
            availability: 'out_of_stock',
            category: 'Wearables'
          },
          added_date: '2024-09-15'
        }
      ]

      setWishlistItems(response.data || mockWishlist)
    } catch (error) {
      console.error('Error fetching wishlist:', error)
      toast.error('Failed to load wishlist')
    } finally {
      setLoading(false)
    }
  }

  const removeFromWishlist = async (itemId) => {
    try {
      await api.removeFromWishlist(itemId).catch(() => {})
      setWishlistItems(prev => prev.filter(item => item.id !== itemId))
      toast.success('Removed from wishlist')
    } catch (error) {
      toast.error('Failed to remove from wishlist')
    }
  }

  const handleAddToCart = async (product) => {
    try {
      await addToCart(product, 1)
      toast.success('Added to cart')
    } catch (error) {
      toast.error('Failed to add to cart')
    }
  }

  const filteredItems = wishlistItems.filter(item =>
    item.product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.product.category.toLowerCase().includes(searchTerm.toLowerCase())
  ).sort((a, b) => {
    switch (sortBy) {
      case 'name':
        return a.product.name.localeCompare(b.product.name)
      case 'price-low':
        return a.product.price - b.product.price
      case 'price-high':
        return b.product.price - a.product.price
      case 'newest':
        return new Date(b.added_date) - new Date(a.added_date)
      default:
        return 0
    }
  })

  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    { label: 'Account', href: '/profile' },
    { label: 'Wishlist', href: '/wishlist' }
  ]

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Breadcrumb items={breadcrumbItems} />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map(i => (
                <div key={i} className="h-80 bg-gray-200 rounded-xl"></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Breadcrumb items={breadcrumbItems} />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center">
              <Heart className="h-8 w-8 text-red-500 mr-3" />
              My Wishlist
            </h1>
            <p className="text-gray-600 mt-2">{wishlistItems.length} items saved for later</p>
          </div>
          <div className="mt-4 sm:mt-0 flex items-center space-x-4">
            <div className="flex items-center bg-white rounded-lg border border-gray-300">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 ${viewMode === 'grid' ? 'bg-indigo-50 text-indigo-600' : 'text-gray-400'}`}
              >
                <Grid3X3 className="h-4 w-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 ${viewMode === 'list' ? 'bg-indigo-50 text-indigo-600' : 'text-gray-400'}`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Search and Filter */}
        <div className="bg-white rounded-xl shadow-sm p-4 mb-8">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <input
                type="text"
                placeholder="Search wishlist..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            >
              <option value="newest">Newest First</option>
              <option value="name">Name A-Z</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Wishlist Items */}
        {filteredItems.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <Heart className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-medium text-gray-900 mb-2">
              {searchTerm ? 'No items found' : 'Your wishlist is empty'}
            </h3>
            <p className="text-gray-500 mb-6">
              {searchTerm 
                ? 'Try adjusting your search criteria'
                : 'Start adding items to your wishlist and they will appear here'
              }
            </p>
            <Link
              to="/products"
              className="inline-flex items-center px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
            >
              Browse Products
              <ArrowRight className="h-4 w-4 ml-2" />
            </Link>
          </div>
        ) : (
          <div className={`grid gap-6 ${
            viewMode === 'grid' 
              ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3' 
              : 'grid-cols-1'
          }`}>
            {filteredItems.map((item) => (
              <div key={item.id} className="bg-white rounded-xl shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                {viewMode === 'grid' ? (
                  <>
                    <div className="relative">
                      <img
                        src={item.product.image_url}
                        alt={item.product.name}
                        className="w-full h-48 object-cover"
                        onError={(e) => {
                          e.target.src = 'https://via.placeholder.com/300x200/f3f4f6/9ca3af?text=No+Image'
                        }}
                      />
                      <button
                        onClick={() => removeFromWishlist(item.id)}
                        className="absolute top-3 right-3 p-2 bg-white/90 backdrop-blur-sm rounded-full text-red-500 hover:bg-white hover:text-red-600 transition-colors"
                      >
                        <X className="h-4 w-4" />
                      </button>
                      {item.product.availability === 'out_of_stock' && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                          <span className="bg-white px-3 py-1 rounded-full text-sm font-medium text-gray-900">
                            Out of Stock
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="font-medium text-gray-900 line-clamp-2">{item.product.name}</h3>
                      </div>
                      <p className="text-sm text-gray-500 mb-3">{item.product.category}</p>
                      <div className="flex items-center mb-3">
                        <div className="flex items-center">
                          {[...Array(5)].map((_, i) => (
                            <Star
                              key={i}
                              className={`h-4 w-4 ${
                                i < Math.floor(item.product.rating)
                                  ? 'text-yellow-400 fill-current'
                                  : 'text-gray-300'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-sm text-gray-500 ml-2">
                          ({item.product.reviews_count})
                        </span>
                      </div>
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center space-x-2">
                          <span className="text-lg font-bold text-gray-900">
                            ₹{item.product.price.toLocaleString()}
                          </span>
                          {item.product.original_price > item.product.price && (
                            <span className="text-sm text-gray-500 line-through">
                              ₹{item.product.original_price.toLocaleString()}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-gray-400">
                          Added {new Date(item.added_date).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleAddToCart(item.product)}
                          disabled={item.product.availability === 'out_of_stock'}
                          className="flex-1 bg-indigo-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors text-sm font-medium flex items-center justify-center"
                        >
                          <ShoppingCart className="h-4 w-4 mr-2" />
                          Add to Cart
                        </button>
                        <Link
                          to={`/products/${item.product.id}`}
                          className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
                        >
                          View
                        </Link>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex p-4">
                    <div className="relative flex-shrink-0 w-24 h-24 mr-4">
                      <img
                        src={item.product.image_url}
                        alt={item.product.name}
                        className="w-full h-full object-cover rounded-lg"
                        onError={(e) => {
                          e.target.src = 'https://via.placeholder.com/100x100/f3f4f6/9ca3af?text=No+Image'
                        }}
                      />
                      {item.product.availability === 'out_of_stock' && (
                        <div className="absolute inset-0 bg-black/50 rounded-lg flex items-center justify-center">
                          <Package className="h-4 w-4 text-white" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0 mr-4">
                          <h3 className="font-medium text-gray-900 truncate">{item.product.name}</h3>
                          <p className="text-sm text-gray-500">{item.product.category}</p>
                          <div className="flex items-center mt-1">
                            <div className="flex items-center">
                              {[...Array(5)].map((_, i) => (
                                <Star
                                  key={i}
                                  className={`h-3 w-3 ${
                                    i < Math.floor(item.product.rating)
                                      ? 'text-yellow-400 fill-current'
                                      : 'text-gray-300'
                                  }`}
                                />
                              ))}
                            </div>
                            <span className="text-xs text-gray-500 ml-1">
                              ({item.product.reviews_count})
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={() => removeFromWishlist(item.id)}
                          className="p-1 text-red-500 hover:text-red-600 transition-colors"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center space-x-2">
                          <span className="text-lg font-bold text-gray-900">
                            ₹{item.product.price.toLocaleString()}
                          </span>
                          {item.product.original_price > item.product.price && (
                            <span className="text-sm text-gray-500 line-through">
                              ₹{item.product.original_price.toLocaleString()}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => handleAddToCart(item.product)}
                            disabled={item.product.availability === 'out_of_stock'}
                            className="bg-indigo-600 text-white py-1 px-3 rounded-md hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors text-sm font-medium flex items-center"
                          >
                            <ShoppingCart className="h-3 w-3 mr-1" />
                            Add to Cart
                          </button>
                          <Link
                            to={`/products/${item.product.id}`}
                            className="px-3 py-1 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors text-sm font-medium"
                          >
                            View
                          </Link>
                        </div>
                      </div>
                      <div className="flex items-center text-xs text-gray-400 mt-1">
                        <Clock className="h-3 w-3 mr-1" />
                        Added {new Date(item.added_date).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Quick Actions */}
        {filteredItems.length > 0 && (
          <div className="mt-8 bg-white rounded-xl shadow-sm p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
            <div className="flex flex-wrap gap-4">
              <button
                onClick={() => {
                  const inStockItems = filteredItems.filter(item => item.product.availability === 'in_stock')
                  if (inStockItems.length === 0) {
                    toast.error('No items in stock to add to cart')
                    return
                  }
                  
                  inStockItems.forEach(item => {
                    handleAddToCart(item.product)
                  })
                  toast.success(`Added ${inStockItems.length} items to cart`)
                }}
                className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
              >
                <ShoppingCart className="h-4 w-4 mr-2" />
                Add All to Cart
              </button>
              <button
                onClick={() => {
                  if (window.confirm('Are you sure you want to clear your entire wishlist?')) {
                    setWishlistItems([])
                    toast.success('Wishlist cleared')
                  }
                }}
                className="inline-flex items-center px-4 py-2 border border-red-300 text-red-600 rounded-lg hover:bg-red-50 transition-colors"
              >
                <X className="h-4 w-4 mr-2" />
                Clear Wishlist
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}