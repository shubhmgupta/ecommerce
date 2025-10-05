import React, { useEffect, useState, Suspense } from 'react'
import { Plus, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'
import * as api from '../../api'
import Button from '../../components/common/Button'

const BannerList = React.lazy(() => import('../../components/admin/Banners/BannerList'))
const BannerForm = React.lazy(() => import('../../components/admin/Banners/BannerForm'))

function ListSkeleton(){
  return (
    <div className="bg-white rounded shadow p-4">
      <div className="h-6 bg-gray-200 rounded mb-2 animate-pulse" />
      <div className="h-6 bg-gray-200 rounded mb-2 animate-pulse" />
      <div className="h-6 bg-gray-200 rounded mb-2 animate-pulse" />
    </div>
  )
}

export default function AdminBanners(){
  const [banners, setBanners] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  const load = async () => {
    setLoading(true)
    try{
      // Force a fresh fetch to avoid cached results so changes (button text/show_button) appear immediately
      const res = await api.getBanners({ force: true })
      const data = (res && res.data) ? res.data : res
      const list = Array.isArray(data) ? data : (data || [])
      const normalized = list.map(b => ({
        ...b,
        button_text: b.button_text || b.buttonText || '',
        show_button: typeof b.show_button !== 'undefined' ? b.show_button : (typeof b.showButton !== 'undefined' ? b.showButton : true),
      }))
      setBanners(normalized)
    }catch(e){
      console.error('Failed to load banners', e)
      toast.error('Failed to load banners')
    }finally{
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); toast.success('Banners refreshed') }

  const handleDelete = async (banner) => {
    if (!confirm(`Delete banner "${banner.title}"?`)) return
    try{
      const token = localStorage.getItem('token')
      await api.request(`/admin/banners/${banner.id}`, { method: 'DELETE', headers: { 'Authorization': token ? 'Bearer '+token : '' } })
      toast.success('Deleted')
      await load()
    }catch(e){ console.error(e); toast.error('Delete failed') }
  }

  const handleEdit = (b) => { setEditing(b); setShowForm(true) }

  const handleSave = async (payload) => {
    try{
      const token = localStorage.getItem('token')
      const isFormData = payload instanceof FormData
      const headers = isFormData ? { 'Authorization': token ? 'Bearer '+token : '' } : { 'Content-Type':'application/json', 'Authorization': token ? 'Bearer '+token : '' }
      if (editing) {
        await api.request(`/admin/banners/${editing.id}`, { method: 'PUT', headers, body: isFormData ? payload : JSON.stringify(payload) })
        toast.success('Updated')
      } else {
        await api.request('/admin/banners', { method: 'POST', headers, body: isFormData ? payload : JSON.stringify(payload) })
        toast.success('Created')
      }
      setShowForm(false); setEditing(null); await load()
    }catch(e){ console.error(e); toast.error('Save failed') }
  }

  if (loading) return <div className="p-6"><ListSkeleton /></div>

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Banners</h1>
          <p className="text-gray-600 mt-1">{banners.length} banners</p>
        </div>
        <div className="flex gap-3">
          <Button onClick={handleRefresh} className="px-3 py-2" disabled={refreshing} variant="secondary">Refresh</Button>
          <Button onClick={() => { setEditing(null); setShowForm(true) }} variant="primary">Add Banner</Button>
        </div>
      </div>

      <Suspense fallback={<ListSkeleton />}>
        <BannerList banners={banners} onEdit={handleEdit} onDelete={handleDelete} />
      </Suspense>

      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">{editing ? 'Edit Banner' : 'Add Banner'}</h3>
            <Suspense fallback={<div>Loading form...</div>}>
              <BannerForm banner={editing} onCancel={() => { setShowForm(false); setEditing(null) }} onSave={handleSave} />
            </Suspense>
          </div>
        </div>
      )}
    </div>
  )
}

// BannerForm is lazy-loaded from components/admin/Banners/BannerForm
