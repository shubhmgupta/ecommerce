import React, { useEffect, useState, useRef } from 'react'
import api from '../../../api'
import LoadingSpinner from '../../common/LoadingSpinner'
import Button from '../../UI/Button'
import Input from '../../UI/Input'
import toast from 'react-hot-toast'

const ProductListTable = ({ onEdit, onDelete, initialItems = [], token = null, onAdd = null, onRefresh = null }) => {
  const [items, setItems] = useState(initialItems || [])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const mounted = useRef(false)
  const searchTimer = useRef(null)
  const clientMode = Array.isArray(initialItems) && initialItems.length > 0

  const highlight = (text) => {
    if (!searchQuery) return text
    const q = String(searchQuery).trim()
    if (!q) return text
    const regex = new RegExp(`(${q.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')})`, 'gi')
    return String(text).split(regex).map((part, i) => (
      regex.test(part)
        ? <mark key={`mark-${i}-${String(part)}`} className="bg-yellow-200 px-0.5 rounded">{part}</mark>
        : <span key={`text-${i}-${String(part)}`}>{part}</span>
    ))
  }

  const fetchPage = async (p = 1, q = '') => {
    setLoading(true)
    setError(null)
    try {
      const headers = {}
      const t = token || (localStorage.getItem('token') || '')
      if (t) headers['Authorization'] = 'Bearer ' + t
      let url = `/admin/products?page=${p}`
      if (q && String(q).trim() !== '') url += `&q=${encodeURIComponent(q)}`
      const res = await api.request(url, { headers })
      // If backend returned paginator
      if (res && res.data) {
        if (p === 1) setItems(res.data || [])
        else setItems(prev => [...prev, ...(res.data || [])])
        setPage(res.current_page || p)
        setLastPage(res.last_page || 1)
      } else if (Array.isArray(res)) {
        // fallback: non-paginated array
        if (p === 1) setItems(res)
        else setItems(prev => [...prev, ...res])
        setPage(p)
        setLastPage(1)
      } else if (Array.isArray(res)) {
        // fallback: non-paginated array
        if (p === 1) setItems(res)
        else setItems(prev => [...prev, ...res])
        setLastPage(1)
      } else {
        // unknown shape, try to append
        if (p === 1) setItems([res])
        else setItems(prev => [...prev, res])
        setLastPage(1)
      }
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(()=>{
    // load first page on mount
    if (!mounted.current) {
      if (clientMode) {
        // initialize client-side items
        setItems(initialItems || [])
        setPage(1)
        setLastPage(1)
      } else {
        fetchPage(1, searchQuery)
      }
      mounted.current = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // keep items in sync when parent provides new initialItems (client mode)
  useEffect(() => {
    if (!clientMode) return
    // if there's an active search query, reapply client-side filtering immediately
    const q = String(searchQuery || '').toLowerCase().trim()
    if (!q) {
      setItems(initialItems || [])
    } else {
      const filtered = (initialItems || []).filter(p => {
        return (p.name || '').toLowerCase().includes(q) || (p.slug || '').toLowerCase().includes(q)
      })
      setItems(filtered)
    }
    // keep paging info stable for client mode
    setPage(1)
    setLastPage(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialItems])

  // debounce searchQuery -> reload page 1
  useEffect(()=>{
    if (searchTimer.current) clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(()=>{
      setPage(1)
      if (clientMode) {
        // client-side filter
        const q = String(searchQuery || '').toLowerCase().trim()
        if (!q) setItems(initialItems || [])
        else {
          const filtered = (initialItems || []).filter(p => {
            return (p.name || '').toLowerCase().includes(q) || (p.slug || '').toLowerCase().includes(q)
          })
          setItems(filtered)
        }
      } else {
        // clear current items immediately so previous list hides while searching
        setItems([])
        fetchPage(1, searchQuery)
      }
    }, 350)
    return ()=> { if (searchTimer.current) clearTimeout(searchTimer.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery])

  const loadMore = () => {
    if (clientMode) return
    const next = page + 1
    if (lastPage && next > lastPage) return
    fetchPage(next, searchQuery)
  }

  const goToPage = (p) => {
    if (clientMode) return
    if (p < 1) return
    if (lastPage && p > lastPage) return
    setPage(p)
    fetchPage(p, searchQuery)
  }

  if (loading && items.length === 0) {
    return (
      <div className="bg-white rounded-lg overflow-hidden">
        <div className="flex justify-center items-center py-12">
          <LoadingSpinner size="large" text="Loading products..." />
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg overflow-hidden">
      <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between border-b py-4'>
        <div className="px-6 py-4">
          <h2 className="text-lg font-semibold">Products</h2>
          <p className="mt-1 text-sm text-gray-600">Manage your product catalog</p>
        </div>
        <div className="w-full sm:w-90 px-6 py-4">
          <div className="flex justify-end gap-2 mb-3">
            <button onClick={() => (onAdd ? onAdd() : null)} className="px-3 py-2 bg-green-600 text-white rounded">Add Product</button>
            <button onClick={async () => { fetchPage(1, searchQuery); if (onRefresh) await onRefresh(); }} className="px-3 py-2 bg-gray-100 rounded">Refresh</button>
          </div>
          <Input placeholder="Search products by name or slug" value={searchQuery} onChange={(e)=> setSearchQuery(e.target.value)} />
        </div>
      </div>

      {error && (()=>{ toast.error('Error loading products'); return null })()}

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Slug</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Price</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Variants</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {items.map(p => (
              <tr key={p.product_id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center">
                    {/* Show primary image if available, else fallback to first image */}
                    {p.images && p.images.length > 0 && (
                      (() => {
                        const primary = p.images.find(img => img.is_primary)
                        const imgObj = primary || p.images[0]
                        return imgObj && imgObj.image_url ? (
                          <img src={imgObj.image_url} alt={p.name} className="w-12 h-12 object-cover rounded-md mr-3" />
                        ) : null
                      })()
                    )}
                    <div>
                      <div className="text-sm font-medium text-gray-900">{highlight(p.name)}</div>
                      <div className="text-xs text-gray-500">{highlight(p.slug) || (p.brand || '')}</div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{highlight(p.slug)}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{p.base_price != null ? p.base_price : '-'}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{(p.variants && p.variants.length) || 0}</td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <div className="flex items-center justify-end space-x-2">
                    <Button variant="outline" size="sm" onClick={()=> onEdit && onEdit(p)}>Edit</Button>
                    <Button variant="danger" size="sm" onClick={()=> onDelete && onDelete(p.product_id)}>Delete</Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="px-6 py-4 flex items-center justify-between">
        <div className="text-sm text-gray-500">{`Showing ${items.length} item${items.length===1?'':'s'}`}</div>
        {!clientMode ? (
          <div className="flex items-center space-x-3">
            <div className="text-sm text-gray-500">{lastPage ? `Page ${page} of ${lastPage}` : `Page ${page}`}</div>
            <div className="flex items-center space-x-2">
              <Button onClick={()=> goToPage(page-1)} disabled={page<=1}>Prev</Button>
              <Button onClick={loadMore} disabled={lastPage && page >= lastPage}>Load more</Button>
              <Button onClick={()=> goToPage(page+1)} disabled={lastPage && page >= lastPage}>Next</Button>
            </div>
            <div>
              {loading ? (
                <LoadingSpinner size="small" text="Loading..." />
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {/* No results message when search yields nothing */}
      {(!loading && items.length === 0) && (
        <div className="p-6 text-center text-gray-500">
          {searchQuery ? `No products found for "${searchQuery}"` : 'No products found.'}
        </div>
      )}
    </div>
  )
}

export default ProductListTable
