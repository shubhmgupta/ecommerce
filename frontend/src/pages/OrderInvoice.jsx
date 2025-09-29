import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import * as api from '../api'

export default function OrderInvoice(){
  const { id } = useParams()
  const [order, setOrder] = useState(null)

  useEffect(()=>{
    let mounted = true
    const load = async () => {
      try{
        const res = await api.getOrder(id)
        if (mounted) setOrder(res)
      }catch(e){ console.error('failed to load order for invoice', e) }
    }
    load()
    return ()=> mounted = false
  },[id])

  useEffect(()=>{
    // auto-print when loaded
    if (order) setTimeout(()=> window.print(), 300)
  },[order])

  if (!order) return <div className="min-h-screen flex items-center justify-center">Loading...</div>

  return (
    <div className="p-6 max-w-3xl mx-auto text-sm">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-lg font-semibold">Invoice — Order #{order.id}</h1>
        <div>{order.created_at}</div>
      </div>

      <table className="w-full text-left border-collapse">
        <thead>
          <tr>
            <th className="pb-2">Item</th>
            <th className="pb-2">Qty</th>
            <th className="pb-2">Unit</th>
            <th className="pb-2">Total</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((it, idx) => (
            <tr key={idx}>
              <td className="py-2">{it.product_name}{it.variant_label ? ` — ${Array.isArray(it.variant_label)? it.variant_label.join(' | '): it.variant_label}` : ''}</td>
              <td className="py-2">{it.qty}</td>
              <td className="py-2">₹{(it.price||0).toLocaleString()}</td>
              <td className="py-2">₹{((it.price||0)*(it.qty||1)).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6 text-sm">
        <div className="flex justify-between"><span>Subtotal</span><span>₹{Number(order.subtotal||0).toLocaleString()}</span></div>
        <div className="flex justify-between"><span>Tax</span><span>₹{Number(order.tax||0).toLocaleString()}</span></div>
        <div className="flex justify-between"><span>Shipping</span><span>₹{Number(order.shipping||0).toLocaleString()}</span></div>
        <div className="flex justify-between"><span>Discount</span><span>-₹{Number(order.discount||0).toLocaleString()}</span></div>
        <div className="flex justify-between font-semibold"><span>Total</span><span>₹{Number(order.total||0).toLocaleString()}</span></div>
      </div>
    </div>
  )
}
