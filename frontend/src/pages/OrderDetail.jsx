import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb'
import * as api from '../api'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'

export default function OrderDetail(){
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(()=>{
    let mounted = true
    const load = async () => {
      setLoading(true)
      try{
        const res = await api.getOrder(id)
        if (mounted) setOrder(res)
      }catch(e){
        console.error('failed to load order', e)
        toast.error('Failed to load order')
        navigate('/orders')
      }finally{ if (mounted) setLoading(false) }
    }
    if (user) load()
    return ()=> mounted = false
  },[id, user])

  if (!user) return <div className="min-h-screen flex items-center justify-center">Please login</div>

  const displayNumber = order ? (order.order_number || order.id) : id

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumb items={[{ label: 'Home', to:'/' }, { label: 'My Orders', to:'/orders' }, { label: `Order ${displayNumber}` }]} />

        <div className="mt-6 bg-white rounded-xl shadow-sm p-6">
          {loading ? <div>Loading...</div> : null}
          {order ? (
            <div>
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xl font-semibold">Order #{displayNumber}</div>
                  {order && order.order_number ? <div className="text-sm text-gray-600">Internal ID: {order.id}</div> : null}
                  <div className="text-sm text-gray-600">Placed: {order.created_at}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold">₹{Number(order.total||0).toLocaleString()}</div>
                  {order.status === 'delivered' || order.status === 'Delivered' ? (
                    <div className="inline-flex gap-2 mt-2">
                      <a href={`/orders/${order.id}/invoice`} target="_blank" rel="noopener" className="inline-block px-3 py-2 bg-indigo-600 text-white rounded">Download invoice</a>
                      <a href={`/orders/${order.id}/invoice?detailed=1`} target="_blank" rel="noopener" className="inline-block px-3 py-2 bg-gray-800 text-white rounded">Download detailed invoice</a>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="mt-6 space-y-4">
                {order.items && order.items.map((it, idx) => (
                  <div key={idx} className="flex items-start gap-3">
                    <div className="w-20 h-20 bg-gray-100 rounded overflow-hidden border">
                      {it.image ? <img src={it.image} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">No image</div>}
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-medium">{it.product_name}</div>
                      {it.variant_label ? <div className="text-xs text-gray-600">{Array.isArray(it.variant_label) ? it.variant_label.join(' | ') : String(it.variant_label)}</div> : null}
                      <div className="mt-2 text-sm text-gray-700">Price: ₹{(it.price||0).toLocaleString()} × {it.qty}</div>
                      {it.tax_rate !== undefined && it.tax_rate !== null ? (
                        <div className="text-xs text-gray-600 mt-1">Tax: {Number(it.tax_rate).toFixed(2)}% — ₹{Number(it.tax_amount||0).toLocaleString()}</div>
                      ) : null}
                    </div>
                    <div className="text-sm font-semibold">₹{((it.price||0)*(it.qty||1)).toLocaleString()}</div>
                  </div>
                ))}

                <div className="pt-4 border-t text-sm space-y-1">
                  <div className="flex justify-between"><span>Subtotal</span><span>₹{Number(order.subtotal||0).toLocaleString()}</span></div>
                  <div className="flex justify-between"><span>Tax</span><span>₹{Number(order.tax||0).toLocaleString()}</span></div>
                  <div className="flex justify-between"><span>Shipping</span><span>₹{Number(order.shipping||0).toLocaleString()}</span></div>
                  <div className="flex justify-between"><span>Discount</span><span>-₹{Number(order.discount||0).toLocaleString()}</span></div>
                  <div className="flex justify-between font-semibold"><span>Total</span><span>₹{Number(order.total||0).toLocaleString()}</span></div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
