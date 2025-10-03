import React, { useState, useEffect } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Search, Package, Tag } from 'lucide-react'
import { request } from '../api'
import ProductCard from '../components/ProductCard'

export default function SearchPage() {
  const [searchParams] = useSearchParams()
  const [results, setResults] = useState({ products: [], categories: [] })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const query = searchParams.get('search') || ''

  useEffect(() => {
    if (query) {
      performSearch(query)
    }
  }, [query])

  const performSearch = async (searchQuery) => {
    if (!searchQuery.trim()) return

    setLoading(true)
    setError('')

    try {
      // Search for products
      const productsResponse = await request(`/products?search=${encodeURIComponent(searchQuery)}`)
      
      // Search for categories
      const categoriesResponse = await request(`/categories?search=${encodeURIComponent(searchQuery)}`)

      setResults({
        products: productsResponse.data || productsResponse || [],
        categories: categoriesResponse.data || categoriesResponse || []
      })
    } catch (err) {
      console.error('Search error:', err)
      setError('Failed to search. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const totalResults = results.products.length + results.categories.length

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">


        {/* Search Results */}
        {query && (
          <div>
            {/* Results Header */}
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                Search Results for "{query}"
              </h2>
              <p className="text-gray-600">
                {loading ? 'Searching...' : `${totalResults} results found`}
              </p>
            </div>

            {/* Loading State */}
            {loading && (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
                <p className="mt-4 text-gray-600">Searching...</p>
              </div>
            )}

            {/* Error State */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                <p className="text-red-600">{error}</p>
              </div>
            )}

            {/* Results */}
            {!loading && !error && (
              <div className="space-y-8">
                {/* Categories Section */}
                {results.categories.length > 0 && (
                  <div className="bg-white rounded-xl shadow-sm p-6">
                    <h3 className="text-xl font-semibold text-gray-900 mb-6 flex items-center">
                      <Tag className="w-6 h-6 mr-3 text-indigo-600" />
                      Categories ({results.categories.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {results.categories.map((category) => (
                        <Link
                          key={category.id}
                          to={`/categories/${category.id}`}
                          className="group p-4 rounded-lg border border-gray-200 hover:border-indigo-200 hover:bg-indigo-50 transition-all"
                        >
                          <div className="flex items-center space-x-4">
                            <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center group-hover:bg-indigo-200 transition-colors">
                              <Tag className="w-6 h-6 text-indigo-600" />
                            </div>
                            <div>
                              <h4 className="font-semibold text-gray-900 group-hover:text-indigo-900">{category.name}</h4>
                              <p className="text-sm text-gray-500">
                                {category.products_count || 0} products
                              </p>
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* Products Section */}
                {results.products.length > 0 && (
                  <div className="bg-white rounded-xl shadow-sm p-6">
                    <h3 className="text-xl font-semibold text-gray-900 mb-6 flex items-center">
                      <Package className="w-6 h-6 mr-3 text-indigo-600" />
                      Products ({results.products.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                      {results.products.map((product) => (
                        <ProductCard key={product.id} product={product} />
                      ))}
                    </div>
                  </div>
                )}

                {/* No Results */}
                {totalResults === 0 && query && (
                  <div className="bg-white rounded-xl shadow-sm p-12 text-center">
                    <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
                      <Search className="w-10 h-10 text-gray-400" />
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">No results found</h3>
                    <p className="text-gray-600 mb-6">
                      We couldn't find anything matching "{query}". Try different keywords or check your spelling.
                    </p>
                    <Link
                      to="/search"
                      className="inline-block px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                    >
                      Start New Search
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Initial State */}
        {!query && (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <div className="w-20 h-20 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <Search className="w-10 h-10 text-indigo-600" />
            </div>
            <h2 className="text-2xl font-semibold text-gray-900 mb-3">Find What You're Looking For</h2>
            <p className="text-gray-600 mb-8">Search through our products and categories to discover exactly what you need</p>
            <div className="flex flex-wrap justify-center gap-2 text-sm">
              <span className="px-3 py-1 bg-gray-100 text-gray-600 rounded-full">Electronics</span>
              <span className="px-3 py-1 bg-gray-100 text-gray-600 rounded-full">Fashion</span>
              <span className="px-3 py-1 bg-gray-100 text-gray-600 rounded-full">Home & Garden</span>
              <span className="px-3 py-1 bg-gray-100 text-gray-600 rounded-full">Sports</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}