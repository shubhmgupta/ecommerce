import React, { useEffect, useState } from 'react'
import CategoryCard from '../components/CategoryCard'
import Breadcrumb from '../components/Breadcrumb'
import api from '../api'

export default function Categories(){
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let mounted = true
    api.getCategories()
      .then(res => {
        // backend may return paginator or array
        const data = (res && res.data) ? res.data : res
        if (mounted) setCategories(data || [])
      })
      .catch(err => {
        console.error(err)
        if (mounted) setError(err)
      })
      .finally(() => mounted && setLoading(false))

    return () => { mounted = false }
  }, [])

  if (loading) return <div className="py-8 text-center">Loading categories...</div>
  if (error) return <div className="py-8 text-center text-red-600">Failed to load categories</div>

  return (
    <div className="py-6">
      <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Categories' }]} />
      <h2 className="text-2xl font-semibold mb-4">Categories</h2>

      {categories.length === 0 ? (
        <div className="text-center text-gray-500">No categories found.</div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {categories.map(cat => (
            <CategoryCard key={cat.id || cat.slug} category={cat} />
          ))}
        </div>
      )}
    </div>
  )
}
