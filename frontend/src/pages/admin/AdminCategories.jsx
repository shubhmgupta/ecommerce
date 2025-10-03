import React, { useEffect, useState, Suspense, lazy } from 'react'
import { Plus, RefreshCw, Loader } from 'lucide-react'
import toast from 'react-hot-toast'
import * as api from '../../api'
import { CategorySkeleton, FormSkeleton } from '../../components/admin/Common/Skeletons'

// Lazy load components
const CategoryList = lazy(() => import('../../components/admin/Categories/CategoryList'))
const CategoryForm = lazy(() => import('../../components/admin/Categories/CategoryForm'))
const ConfirmDialog = lazy(() => import('../../components/admin/Common/ConfirmDialog'))

export default function AdminCategories() {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [confirmTarget, setConfirmTarget] = useState(null)
  const [confirmLoading, setConfirmLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  // Load categories
  const loadCategories = async () => {    
    try {
      const response = await api.getCategories()
      const data = (response && response.data) ? response.data : response
      setCategories(data || [])
    } catch (e) {
      console.error('Failed to load categories:', e)
      toast.error('Failed to load categories')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCategories()
  }, [])

  // Handle refresh
  const handleRefresh = async () => {
    setRefreshing(true)
    await loadCategories()
    setRefreshing(false)
    toast.success('Categories refreshed')
  }

  // Handle save category
  const handleSave = async (payload) => {
    try {
      const token = localStorage.getItem('token')
      const headers = {
        'Content-Type': 'application/json',
        'Authorization': token ? 'Bearer ' + token : ''
      }

      if (editing) {
        await api.request(`/admin/categories/${editing.category_id}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify(payload)
        })
        toast.success('Category updated successfully')
      } else {
        await api.request('/admin/categories', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload)
        })
        toast.success('Category created successfully')
      }
      
      setShowForm(false)
      setEditing(null)
      // Force refresh categories after create/update
      await loadCategories(true, false)
    } catch (e) {
      console.error('Save failed:', e)
      toast.error((e && e.data && e.data.message) ? e.data.message : 'Save failed')
    }
  }

  // Handle edit category
  const handleEdit = (category) => {
    setEditing(category)
    setShowForm(true)
  }

  // Handle delete confirmation
  const handleDeleteConfirm = (category) => {
    setConfirmTarget(category)
    setConfirmOpen(true)
  }

  // Handle delete category
  const handleDelete = async () => {
    if (!confirmTarget) return
    
    setConfirmLoading(true)
    try {
      const token = localStorage.getItem('token')
      await api.request(`/admin/categories/${confirmTarget.category_id}`, {
        method: 'DELETE',
        headers: { 'Authorization': token ? 'Bearer ' + token : '' }
      })
      
      toast.success('Category deleted successfully')
      setConfirmOpen(false)
      setConfirmTarget(null)
      await loadCategories()
    } catch (e) {
      console.error('Delete failed:', e)
      toast.error((e && e.data && e.data.message) ? e.data.message : 'Delete failed')
    } finally {
      setConfirmLoading(false)
    }
  }





  // Loading state
  if (loading) {
    return (
      <div className="p-6">
        <CategorySkeleton />
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Categories</h1>
          <p className="text-gray-600 mt-1">{categories.length} categories</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button
            onClick={() => { setEditing(null); setShowForm(true) }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <Plus size={20} />
            Add Category
          </button>
        </div>
      </div>



      {/* Categories Display */}
      {categories.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-8 text-center">
          <h3 className="text-lg font-medium text-gray-900 mb-2">No categories yet</h3>
          <p className="text-gray-600 mb-4">Get started by adding your first category</p>
          <button
            onClick={() => { setEditing(null); setShowForm(true) }}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Add Category
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow">
          <Suspense fallback={<div className="p-6">Loading categories...</div>}>
            <CategoryList
              categories={categories}
              onEdit={handleEdit}
              onDelete={handleDeleteConfirm}
            />
          </Suspense>
        </div>
      )}

      {/* Category Form Modal */}
      {showForm && (
        <Suspense fallback={<FormSkeleton />}>
          <CategoryForm
            category={editing}
            onSave={handleSave}
            onCancel={() => { setShowForm(false); setEditing(null) }}
          />
        </Suspense>
      )}

      {/* Confirm Delete Dialog */}
      {confirmOpen && (
        <Suspense fallback={
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6">
              <Loader size={24} className="animate-spin mx-auto" />
            </div>
          </div>
        }>
          <ConfirmDialog
            isOpen={confirmOpen}
            title="Delete Category"
            message={`Are you sure you want to delete "${confirmTarget?.name}"? This action cannot be undone.`}
            confirmLabel="Delete"
            confirmVariant="danger"
            onConfirm={handleDelete}
            onCancel={() => { setConfirmOpen(false); setConfirmTarget(null) }}
            loading={confirmLoading}
          />
        </Suspense>
      )}
    </div>
  )
}