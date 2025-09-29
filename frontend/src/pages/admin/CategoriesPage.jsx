import React, { useEffect, useState } from 'react'
import CategoryList from '../../components/admin/Categories/CategoryList'
import CategoryForm from '../../components/admin/Categories/CategoryForm'
import api from '../../api'
import toast from 'react-hot-toast'
import ConfirmDialog from '../../components/admin/Common/ConfirmDialog'

export default function CategoriesPage(){
  const [categories,setCategories] = useState([])
  const [loading,setLoading] = useState(false)
  const [error,setError] = useState(null)
  const [showForm,setShowForm] = useState(false)
  const [editing,setEditing] = useState(null)
  const [searchQuery,setSearchQuery] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [confirmTarget, setConfirmTarget] = useState(null)
  const [confirmLoading, setConfirmLoading] = useState(false)

  const load = async (force = false) =>{
    setLoading(true)
    setError(null)
    try{
      const r = await api.getCategories({ force })
      const data = (r && r.data) ? r.data : r
      setCategories(data || [])
    }catch(e){
      console.error(e)
      setError(e && e.message ? e.message : 'Failed to load categories')
    }
    setLoading(false)
  }

  useEffect(()=>{ load() }, [])

  const handleSave = async (payload)=>{
    try{
      if (editing){
        await api.request(`/admin/categories/${editing.category_id}`, { method: 'PUT', headers: {'Content-Type':'application/json','Authorization': localStorage.getItem('token') ? 'Bearer '+localStorage.getItem('token') : ''}, body: JSON.stringify(payload) })
        toast.success('Category updated')
      } else {
        await api.request('/admin/categories', { method: 'POST', headers: {'Content-Type':'application/json','Authorization': localStorage.getItem('token') ? 'Bearer '+localStorage.getItem('token') : ''}, body: JSON.stringify(payload) })
        toast.success('Category created')
      }
      setShowForm(false)
      setEditing(null)
      // force refresh categories after create/update so cached list doesn't hide new items
      await load(true)
    }catch(e){
      console.error(e)
      toast.error((e && e.data && e.data.message) ? e.data.message : 'Save failed')
    }
  }

  const handleEdit = (cat) => { setEditing(cat); setShowForm(true) }
  const handleDelete = async (id) => {
    // show confirm dialog; let user proceed from dialog
    const cat = categories.find(c => c.category_id === id)
    setConfirmTarget(cat)
    setConfirmOpen(true)
  }

  const doDelete = async () => {
    if (!confirmTarget) return
    setConfirmLoading(true)
    try{
      // if category has products, request force deletion so backend can handle cascade
      const hasProducts = confirmTarget && Array.isArray(confirmTarget.products) && confirmTarget.products.length > 0
      const url = `/admin/categories/${confirmTarget.category_id}` + (hasProducts ? '?force=1' : '')
      await api.request(url, { method: 'DELETE', headers: {'Authorization': localStorage.getItem('token') ? 'Bearer '+localStorage.getItem('token') : ''} })
      toast.success('Category deleted')
      setConfirmOpen(false)
      setConfirmTarget(null)
      // ensure we bypass cache and fetch latest list after deletion
      await load(true)
    }catch(e){
      toast.error('Delete failed')
    }
    setConfirmLoading(false)
  }

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-semibold">Categories</h1>
        <div>
          <button className="px-3 py-2 bg-indigo-600 text-white rounded" onClick={()=>{ setEditing(null); setShowForm(true) }}>Add Category</button>
        </div>
      </div>

        <ConfirmDialog
          isOpen={confirmOpen}
          title={confirmTarget && confirmTarget.name ? `Delete "${confirmTarget.name}"?` : 'Delete category?'}
          message={
            confirmTarget ? (
              (Array.isArray(confirmTarget.products) && confirmTarget.products.length > 0)
                ? `This category contains ${confirmTarget.products.length} product(s). Deleting it will also delete those products. Are you sure you want to proceed?` 
                : 'Are you sure you want to delete this category?'
            ) : 'Are you sure?'
          }
          onConfirm={doDelete}
          onCancel={()=>{ setConfirmOpen(false); setConfirmTarget(null) }}
          confirmText="Delete"
          cancelText="Cancel"
          variant="danger"
          loading={confirmLoading}
        />

      <CategoryList
        categories={categories}
        onEdit={handleEdit}
        onDelete={handleDelete}
        loading={loading}
        error={error}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
      />

      {showForm && (
        <CategoryForm
          category={editing}
          onSave={handleSave}
          onCancel={()=>{ setShowForm(false); setEditing(null) }}
          categories={categories}
        />
      )}
    </div>
  )
}
