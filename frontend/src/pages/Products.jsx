import { useEffect, useState } from 'react'
import ProductCard from '../components/ProductCard'
import Breadcrumb from '../components/Breadcrumb'
import { useLocation } from 'react-router-dom'
import * as api from '../api'

export default function Products(){
  const [items,setItems] = useState([])
  const location = useLocation()
  useEffect(()=>{ api.productsList().then(d=>setItems(d)).catch(()=>{}) },[])
  return (
    <div>
      {location.pathname !== '/' && (
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Products' }]} />
      )}
      <h2 className="text-2xl font-semibold mb-4">Products</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {items.map(product=> <ProductCard key={product.product_id} product={product} />)}
      </div>
    </div>
  )
}
