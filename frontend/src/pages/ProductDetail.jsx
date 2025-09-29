import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import * as api from '../api'
import Breadcrumb from '../components/Breadcrumb'
import { useCart } from '../context/CartContext'
import SingleProductCard from '../components/SingleProductCard'

export default function ProductDetail(){
  const { id } = useParams()
  const [p,setP] = useState(null)
  const navigate = useNavigate()
  const { refresh } = useCart()

  useEffect(()=>{ api.productDetail(id).then(d=>setP(d)).catch(()=>{}) },[id])

  if (!p) return <div>Loading...</div>

  return (
    <div>
      <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Products', to: '/' }, { label: p.name }]} />
      <SingleProductCard product={p} />
    </div>
  )
}
