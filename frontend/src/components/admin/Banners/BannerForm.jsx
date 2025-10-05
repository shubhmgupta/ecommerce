import React, { useEffect, useState } from 'react'

export default function BannerForm({ banner, onCancel, onSave, loading = false }){
  const defaultForm = { title: '', subtitle: '', image_url: '', link: '', button_text: '', show_button: true, is_active: true, sort_order: 0, show_title: true, show_subtitle: true }
  const [form, setForm] = useState(defaultForm)
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')

  useEffect(() => {
    if (banner) {
      // Only copy allowed fields into the form so created_at / updated_at (and other metadata)
      // are not accidentally displayed or submitted from this form.
      const newForm = { ...defaultForm }
      Object.keys(defaultForm).forEach(k => {
        if (typeof banner[k] !== 'undefined') newForm[k] = banner[k]
      })
  // also accept snake_case/from-backend camelCase fields
  if (!newForm.button_text && banner.buttonText) newForm.button_text = banner.buttonText
  if (typeof banner.show_button !== 'undefined') newForm.show_button = banner.show_button
  else if (typeof banner.showButton !== 'undefined') newForm.show_button = banner.showButton
      newForm.show_title = banner.show_title ?? true
      newForm.show_subtitle = banner.show_subtitle ?? true
      setForm(newForm)
      setPreview(banner?.image_url || '')
    } else {
      setForm(defaultForm)
      setPreview('')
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
    if (file) {
      const fd = new FormData()
      Object.keys(form).forEach(k => { if (typeof form[k] !== 'undefined') fd.append(k, form[k]) })
      fd.append('image', file)
      return onSave(fd)
    }
    return onSave(form)
  }

  // Loading skeleton: if loading prop is true, show skeleton instead of form inputs
  if (loading) {
    return (
      <div className="space-y-4">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-1/3 mb-3" />
          <div className="h-10 bg-gray-200 rounded w-full mb-2" />
        </div>
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-1/4 mb-3" />
          <div className="h-10 bg-gray-200 rounded w-full mb-2" />
        </div>
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-1/3 mb-3" />
          <div className="h-32 bg-gray-200 rounded w-full mb-2" />
        </div>
        <div className="flex gap-2">
          <div className="h-10 bg-gray-200 rounded w-24" />
          <div className="h-10 bg-gray-200 rounded w-24" />
        </div>
      </div>
    )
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
      <div className="mb-3">
        <label className="block text-sm font-medium mb-1">Button text (CTA)</label>
        <input name="button_text" value={form.button_text || ''} onChange={handleChange} className="w-full border rounded px-3 py-2" placeholder="e.g. Shop now" />
      </div>
      <div className="mb-3">
        <label className="inline-flex items-center gap-2"><input type="checkbox" name="show_button" checked={!!form.show_button} onChange={handleChange} /> Display button (show/hide CTA)</label>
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
