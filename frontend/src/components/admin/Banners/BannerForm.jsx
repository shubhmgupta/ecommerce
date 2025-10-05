import React, { useEffect, useState, useRef } from 'react'
import * as api from '../../../api'

export default function BannerForm({ banner, onCancel, onSave, loading = false }){
  const defaultForm = { title: '', subtitle: '', image_url: '', link: '', button_text: '', show_button: true, is_active: true, sort_order: 0, show_title: true, show_subtitle: true }
  const [form, setForm] = useState(defaultForm)
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [linkMode, setLinkMode] = useState('manual') // 'manual' or 'pick'
  const [searchQ, setSearchQ] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [searching, setSearching] = useState(false)
  const [selectedLabel, setSelectedLabel] = useState('')
  const searchTimer = useRef(null)

  useEffect(() => {
    // debounce searchQ
    if (searchTimer.current) clearTimeout(searchTimer.current)
    if (!searchQ || searchQ.trim().length < 2) {
      setSuggestions([]); setSearching(false); return
    }
    setSearching(true)
    searchTimer.current = setTimeout(async () => {
      try {
        const q = encodeURIComponent(searchQ.trim())
        // search products by name/slug
        const prodRes = await api.request(`/products?search=${q}&per_page=10`)
        const prodList = (prodRes && prodRes.data) ? prodRes.data : prodRes
        // search categories by name/slug - we can fetch all and filter client-side if endpoint lacks search
        let catList = []
        try {
          const cRes = await api.request('/categories')
          catList = (cRes && cRes.data) ? cRes.data : cRes
        } catch(e) {
          // ignore
        }

        const products = Array.isArray(prodList) ? prodList : (prodList?.data || [])
        const prods = (products || []).map(p => ({
          label: p.name || p.title || p.product_name || p.slug || `Product ${p.id}`,
          url: p.slug ? `/products/${p.slug}` : `/products/${p.product_id || p.id}`
        }))

        const cats = (Array.isArray(catList) ? catList : (catList?.data || [])).filter(c => {
          const ql = searchQ.toLowerCase()
          return (c.name || '').toLowerCase().includes(ql) || (c.slug || '').toLowerCase().includes(ql)
        }).slice(0,10).map(c => ({
          label: c.name || c.title || c.slug || `Category ${c.id}`,
          url: c.slug ? `/categories/${c.slug}` : `/categories/${c.id}`
        }))

        const combined = [...prods, ...cats].slice(0,12)
        setSuggestions(combined)
      } catch (e) {
        console.error('Link picker search failed', e)
        setSuggestions([])
      } finally {
        setSearching(false)
      }
    }, 300)

    return () => { if (searchTimer.current) clearTimeout(searchTimer.current) }
  }, [searchQ])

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
    // when changing link manually, clear selection label
    if (name === 'link') setSelectedLabel('')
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
        <div className="flex gap-3 items-center mb-2">
          <label className="inline-flex items-center gap-2"><input type="radio" name="link_mode" value="manual" checked={linkMode==='manual'} onChange={() => setLinkMode('manual')} /> Manual</label>
          <label className="inline-flex items-center gap-2"><input type="radio" name="link_mode" value="pick" checked={linkMode==='pick'} onChange={() => setLinkMode('pick')} /> Pick from site</label>
        </div>
        {linkMode === 'manual' ? (
          <input name="link" value={form.link || ''} onChange={handleChange} className="w-full border rounded px-3 py-2" />
        ) : (
          <div>
            <input placeholder="Search products or categories by name or slug" value={searchQ} onChange={(e) => setSearchQ(e.target.value)} className="w-full border rounded px-3 py-2" />
            <div className="relative">
              {searching && <div className="text-sm text-gray-500 mt-2">Searching…</div>}
              {suggestions.length > 0 && (
                <ul className="absolute z-40 bg-white border rounded mt-2 w-full max-h-56 overflow-auto shadow">
                  {suggestions.map((s, idx) => (
                    <li key={idx} className="px-3 py-2 hover:bg-gray-100 cursor-pointer" onClick={() => {
                      // on select, set form.link to slug-based path and remember label
                      setForm(prev => ({ ...prev, link: s.url }))
                      setSelectedLabel(s.label)
                      setSuggestions([])
                    }}>
                      <div className="text-sm font-medium">{s.label}</div>
                      <div className="text-xs text-gray-500">{s.url}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {selectedLabel ? <div className="mt-2 text-sm">Selected: <span className="font-medium">{selectedLabel}</span></div> : null}
            <div className="mt-2 text-sm text-gray-500">You can still edit the final link manually after selection.</div>
          </div>
        )}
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
