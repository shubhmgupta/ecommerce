import { useEffect, useState } from 'react'
import * as api from '../api'
import { useAuth } from '../context/AuthContext'

export default function AdminProducts(){
  const { token } = useAuth()
  const [items,setItems] = useState([])

  useEffect(()=>{
    if (!token) return
    api.adminProducts(token).then(d=>setItems(d.data || d)).catch(()=>{})
  },[token])

  if (!token) return <div className="text-gray-600">Please login as admin</div>

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">Admin Products</h2>
      <ul className="space-y-2">
        {items.map(p=> <li key={p.product_id} className="p-3 border rounded bg-white">{p.name}</li>)}
      </ul>
    </div>
  )
}
