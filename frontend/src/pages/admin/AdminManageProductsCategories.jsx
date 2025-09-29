import React, { Suspense, useEffect, useState } from 'react'
import api from '../../api'
import LoadingSpinner from '../../components/common/LoadingSpinner'
const ProductForm = React.lazy(() => import('../../components/admin/Products/ProductForm'))
const ProductListTable = React.lazy(() => import('../../components/admin/Products/ProductListTable'))

export default function AdminManageProductsCategories(){
  const [categories,setCategories] = useState([])
  const [products,setProducts] = useState([])
  const [showProductForm, setShowProductForm] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)

  const load = async () => {
    // Fetch categories and products in parallel for faster load
    const token = localStorage.getItem('token') || ''
    try {
      const [catRes, prodRes] = await Promise.all([
        api.getCategories(),
        api.adminProducts(token)
      ])
      setCategories((catRes && catRes.data) ? catRes.data : catRes)
      setProducts((prodRes && prodRes.data) ? prodRes.data : prodRes)
    } catch (e) {
      // Optionally handle errors here
    }
  }

  useEffect(()=>{ load() }, [])

  const handleEdit = async (p) => {
    try{
      const token = localStorage.getItem('token') || ''
      // Fetch fresh admin product detail to ensure attributes/values are loaded
      const detail = await api.request(`/admin/products/${p.product_id}`, { headers: { 'Authorization': token? 'Bearer '+token : '' } })
      setEditingProduct(detail)
    }catch(e){
      console.error('Failed to load product detail, falling back to list item', e)
      setEditingProduct(p)
    }
    setShowProductForm(true)
  }
  const handleDelete = async (id) => {
    if (!confirm('Delete this product?')) return
    try{
      await api.request(`/admin/products/${id}`, { method: 'DELETE', headers: {'Authorization': localStorage.getItem('token') ? 'Bearer '+localStorage.getItem('token') : ''} })
      await load()
    }catch(e){ console.error(e); alert('Delete failed') }
  }

  return (
    <div className="bg-white p-4 rounded shadow">
      <Suspense fallback={<div className="p-6"><LoadingSpinner size="large" text="Loading products..."/></div>}>
        <ProductListTable
          initialItems={products}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onAdd={() => { setEditingProduct(null); setShowProductForm(true) }}
          onRefresh={load}
        />
      </Suspense>

      {showProductForm && (
        <Suspense fallback={<div className="p-6"><LoadingSpinner size="large" text="Loading form..."/></div>}>
          <ProductForm
            product={editingProduct}
            categories={categories}
            onSave={async ()=>{ setShowProductForm(false); setEditingProduct(null); await load() }}
            onCancel={()=>{ setShowProductForm(false); setEditingProduct(null) }}
          />
        </Suspense>
      )}
    </div>
  )
}
