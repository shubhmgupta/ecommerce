import React, { useEffect, useState, Suspense } from 'react'
import { Plus, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'
import * as api from '../../api'

export default function AdminBanners(){
  const [banners, setBanners] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  const load = async () => {
    setLoading(true)
    try{
      const res = await api.getBanners()
      const data = (res && res.data) ? res.data : res
      setBanners(data || [])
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

  if (loading) return <div className="p-6">Loading banners...</div>

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Banners</h1>
          <p className="text-gray-600 mt-1">{banners.length} banners</p>
        </div>
        <div className="flex gap-3">
          <button onClick={handleRefresh} disabled={refreshing} className="px-3 py-2 border rounded">Refresh</button>
          <button onClick={() => { setEditing(null); setShowForm(true) }} className="px-4 py-2 bg-blue-600 text-white rounded">Add Banner</button>
        </div>
      </div>

      <div className="bg-white rounded shadow p-4">
        {banners.length === 0 ? (
          <div>No banners yet</div>
        ) : (
          <table className="w-full text-left table-auto">
            <thead>
              <tr>
                <th className="p-2">#</th>
                <th className="p-2">Title</th>
                <th className="p-2">Image</th>
                <th className="p-2">Active</th>
                <th className="p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {banners.map((b, i) => (
                <tr key={b.id} className="border-t">
                  <td className="p-2 align-top">{i+1}</td>
                  <td className="p-2">{b.title}</td>
                  <td className="p-2"><img src={b.image_url} alt={b.title} className="h-12 object-cover" /></td>
                  <td className="p-2">{b.is_active ? 'Yes' : 'No'}</td>
                  <td className="p-2">
                    <button onClick={() => handleEdit(b)} className="mr-2 px-2 py-1 border rounded">Edit</button>
                    <button onClick={() => handleDelete(b)} className="px-2 py-1 border rounded">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">{editing ? 'Edit Banner' : 'Add Banner'}</h3>
            <BannerForm banner={editing} onCancel={() => { setShowForm(false); setEditing(null) }} onSave={handleSave} />
          </div>
        </div>
      )}
    </div>
  )
}

function BannerForm({ banner, onCancel, onSave }){
  const [form, setForm] = useState({ title: '', subtitle: '', image_url: '', link: '', is_active: true, sort_order: 0, show_title: true, show_subtitle: true })
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')

  useEffect(() => {
    if (banner) {
      setForm({ ...banner, show_title: banner.show_title ?? true, show_subtitle: banner.show_subtitle ?? true })
      setPreview(banner?.image_url || '')
    }
  }, [banner])

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setForm(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
  }

  const handleFile = (e) => {
    const f = e.target.files && e.target.files[0]
    if (f) {
      setFile(f)
      const reader = new FileReader()
      reader.onload = (ev) => setPreview(ev.target.result)
      reader.readAsDataURL(f)
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    // If there's a file, submit as FormData
    if (file) {
      const fd = new FormData()
      Object.keys(form).forEach(k => { if (typeof form[k] !== 'undefined') fd.append(k, form[k]) })
      fd.append('image', file)
      return onSave(fd)
    }
    return onSave(form)
  }

  return (
    <form onSubmit={submit} encType="multipart/form-data">
      <div className="mb-3">
        <label className="block text-sm font-medium mb-1">Title</label>
        <input name="title" value={form.title || ''} onChange={handleChange} className="w-full border rounded px-3 py-2" />
        <label className="inline-flex items-center gap-2 mt-2"><input type="checkbox" name="show_title" checked={!!form.show_title} onChange={handleChange} /> Display title</label>
      </div>
      <div className="mb-3">
        <label className="block text-sm font-medium mb-1">Subtitle</label>
        <input name="subtitle" value={form.subtitle || ''} onChange={handleChange} className="w-full border rounded px-3 py-2" />
        <label className="inline-flex items-center gap-2 mt-2"><input type="checkbox" name="show_subtitle" checked={!!form.show_subtitle} onChange={handleChange} /> Display subtitle</label>
      </div>
      <div className="mb-3">
        <label className="block text-sm font-medium mb-1">Image (upload from PC)</label>
        <input type="file" accept="image/*" onChange={handleFile} className="w-full" />
        <div className="mt-2">Or provide an external image URL</div>
        <input name="image_url" value={form.image_url || ''} onChange={handleChange} className="w-full border rounded px-3 py-2 mt-2" />
        {preview ? <img src={preview} alt="preview" className="mt-3 h-32 object-cover" /> : null}
      </div>
      <div className="mb-3">
        <label className="block text-sm font-medium mb-1">Link</label>
        <input name="link" value={form.link || ''} onChange={handleChange} className="w-full border rounded px-3 py-2" />
      </div>
      <div className="mb-3 flex items-center gap-3">
        <label className="flex items-center gap-2"><input type="checkbox" name="is_active" checked={!!form.is_active} onChange={handleChange} /> Active</label>
        <label className="flex items-center gap-2">Sort order: <input type="number" name="sort_order" value={form.sort_order || 0} onChange={handleChange} className="w-20 ml-2 border rounded px-2 py-1" /></label>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="px-4 py-2 border rounded">Cancel</button>
        <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded">Save</button>
      </div>
    </form>
  )
}
