import React, { Suspense, useEffect, useState, lazy } from 'react'
import { Plus, RefreshCw, Loader } from 'lucide-react'
import toast from 'react-hot-toast'
import * as api from '../../api'
import { ProductSkeleton, FormSkeleton } from '../../components/admin/Common/Skeletons'

// Lazy load components
const ProductListTable = lazy(() => import('../../components/admin/Products/ProductListTable'))
const ProductForm = lazy(() => import('../../components/admin/Products/ProductForm'))

export default function AdminProducts() {
  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [showProductForm, setShowProductForm] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  // Load data
  const loadData = async () => {
    try {
      const token = localStorage.getItem('token') || ''
      const [catRes, prodRes] = await Promise.all([
        api.getCategories(),
        api.adminProducts(token)
      ])
      
      setCategories((catRes && catRes.data) ? catRes.data : catRes || [])
      setProducts((prodRes && prodRes.data) ? prodRes.data : prodRes || [])
    } catch (e) {
      console.error('Failed to load data:', e)
      toast.error('Failed to load data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Handle refresh
  const handleRefresh = async () => {
    setRefreshing(true)
    await loadData()
    setRefreshing(false)
    toast.success('Data refreshed')
  }

  // Handle edit product
  const handleEdit = async (product) => {
    try {
      const token = localStorage.getItem('token') || ''
      // Fetch fresh admin product detail to ensure attributes/values are loaded
      const detail = await api.request(`/admin/products/${product.product_id}`, { 
        headers: { 'Authorization': token ? 'Bearer ' + token : '' } 
      })
      setEditingProduct(detail)
    } catch (e) {
      console.error('Failed to load product detail, falling back to list item', e)
      setEditingProduct(product)
    }
    setShowProductForm(true)
  }

  // Handle delete product
  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this product? This action cannot be undone.')) {
      return
    }
    
    try {
      await api.request(`/admin/products/${id}`, { 
        method: 'DELETE', 
        headers: {'Authorization': localStorage.getItem('token') ? 'Bearer ' + localStorage.getItem('token') : ''} 
      })
      await loadData(false)
      toast.success('Product deleted successfully')
    } catch (e) { 
      console.error(e)
      toast.error('Failed to delete product')
    }
  }

  // Handle form save
  const handleFormSave = async () => {
    setShowProductForm(false)
    setEditingProduct(null)
    await loadData(false)
    toast.success(editingProduct ? 'Product updated successfully' : 'Product created successfully')
  }

  // Handle form cancel
  const handleFormCancel = () => {
    setShowProductForm(false)
    setEditingProduct(null)
  }





  // Loading state
  if (loading) {
    return (
      <div className="p-6">
        <ProductSkeleton />
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Products</h1>
          <p className="text-gray-600 mt-1">
            {products.length} products
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            onClick={() => { setEditingProduct(null); setShowProductForm(true) }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <Plus size={20} />
            Add Product
          </button>
        </div>
      </div>



      {/* Products List/Grid */}
      <div className="bg-white rounded-lg shadow">
        {products.length === 0 ? (
          <div className="p-8 text-center">
            <h3 className="text-lg font-medium text-gray-900 mb-2">No products yet</h3>
            <p className="text-gray-600 mb-4">Get started by adding your first product</p>
            <button
              onClick={() => { setEditingProduct(null); setShowProductForm(true) }}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Add Product
            </button>
          </div>
        ) : (
          <Suspense fallback={
            <div className="p-6 flex items-center justify-center">
              <Loader size={24} className="animate-spin mr-2" />
              <span>Loading products...</span>
            </div>
          }>
            <ProductListTable
              initialItems={products}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onAdd={() => { setEditingProduct(null); setShowProductForm(true) }}
              onRefresh={() => loadData()}
              categories={categories}
            />
          </Suspense>
        )}
      </div>

      {/* Product Form Modal */}
      {showProductForm && (
        <Suspense fallback={<FormSkeleton />}>
          <ProductForm
            product={editingProduct}
            categories={categories}
            onSave={handleFormSave}
            onCancel={handleFormCancel}
          />
        </Suspense>
      )}
    </div>
  )
}