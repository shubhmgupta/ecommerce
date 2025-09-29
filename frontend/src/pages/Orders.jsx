import { useEffect, useState } from 'react'
import Breadcrumb from '../components/Breadcrumb'
import * as api from '../api'
import { useAuth } from '../context/AuthContext'
import { Link } from 'react-router-dom'

const formatDate = (d) => {
  if (!d) return '—'
  try {
    const dt = new Date(d)
    return dt.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  } catch (e) {
    return String(d)
  }
}

export default function Orders(){
  const { user } = useAuth()
  const [orders, setOrders] = useState(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState(null)
  const [expanded, setExpanded] = useState({})

  useEffect(()=>{
    let mounted = true
    const load = async () => {
      setLoading(true)
      try{
        const res = await api.getOrders()
        const list = (res && res.data) ? res.data : res
        if (mounted) setOrders(Array.isArray(list) ? list : [])
      }catch(e){
        console.error('Failed to load orders', e)
        if (mounted) setErr(e)
      }finally{ if (mounted) setLoading(false) }
    }
    if (user) load()
    return ()=> mounted = false
  },[user])

  if (!user) return <div className="min-h-screen flex items-center justify-center">Please login to view your orders.</div>

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumb items={[{ label: 'Home', to:'/' }, { label: 'My Orders' }]} />

        <div className="mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">My Orders</h2>
                <div className="text-sm text-gray-600">{loading ? 'Loading…' : (orders ? `${orders.length} orders` : '')}</div>
              </div>

              {err ? <div className="mt-4 text-sm text-red-600">Failed to load orders</div> : null}

              {!loading && orders && orders.length === 0 ? (
                <div className="mt-6 text-center py-12 text-gray-600">
                  <div className="text-lg font-medium">No orders yet</div>
                  <div className="mt-2">Once you place an order, you will see it here.</div>
                  <div className="mt-4"><Link to="/" className="text-indigo-600">Continue shopping</Link></div>
                </div>
              ) : null}

              <div className="mt-4 space-y-4">
                {orders && orders.map(o => {
                  const id = o.id || o.order_id || o.order_number || (o.data && o.data.id)
                  const placed = o.created_at || o.created || (o.data && o.data.created_at)
                  const status = o.status || (o.data && o.data.status) || 'received'
                  const total = o.total || (o.data && o.data.total) || o.grand_total || o.total_amount || 0
                  const items = o.items || (o.data && o.data.items) || []
                    const isOpen = Boolean(expanded[id])
                    return (
                      <div key={id} className="border rounded-lg overflow-hidden">
                        <button onClick={() => setExpanded(e => ({ ...e, [id]: !e[id] }))} className="w-full text-left p-4 flex items-center justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="text-sm font-medium">Order #{id}</div>
                                <div className="text-xs text-gray-500">Placed: {placed ? formatDate(placed) : '—'}</div>
                              </div>
                              <div className="ml-4 text-sm font-semibold">₹{Number(total || 0).toLocaleString()}</div>
                            </div>
                            <div className="mt-2 text-xs text-gray-600">{items.length} item(s)</div>
                          </div>
                          <div className="text-xs text-gray-500">{isOpen ? 'Hide' : 'View'}</div>
                        </button>

                        {isOpen ? (
                          <div className="p-4 border-t bg-gray-50">
                            <div className="space-y-3">
                              {items && items.length ? items.map((it, idx) => (
                                <div key={idx} className="flex items-start gap-3">
                                  <div className="w-14 h-14 bg-white rounded overflow-hidden border">
                                    {it.image ? <img src={it.image} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">No image</div>}
                                  </div>
                                  <div className="flex-1">
                                    <div className="text-sm font-medium">{it.product_name}</div>
                                    {it.variant_label ? <div className="text-xs text-gray-600">{Array.isArray(it.variant_label) ? it.variant_label.join(' | ') : String(it.variant_label)}</div> : null}
                                    <div className="mt-1 text-sm text-gray-700">Price: ₹{(it.price || 0).toLocaleString()} × {it.qty}</div>
                                  </div>
                                  <div className="text-sm font-semibold">₹{((it.price || 0) * (it.qty || 1)).toLocaleString()}</div>
                                </div>
                              )) : <div className="text-sm text-gray-600">No items</div>}

                              <div className="pt-3 border-t">
                                <div className="text-sm flex justify-between"><span>Subtotal</span><span>₹{Number(o.subtotal || o.subtotal_amount || 0).toLocaleString()}</span></div>
                                <div className="text-sm flex justify-between mt-1"><span>Tax</span><span>₹{Number(o.tax || 0).toLocaleString()}</span></div>
                                <div className="text-sm flex justify-between mt-1"><span>Shipping</span><span>₹{Number(o.shipping || 0).toLocaleString()}</span></div>
                                <div className="text-sm flex justify-between mt-1"><span>Discount</span><span>-₹{Number(o.discount || 0).toLocaleString()}</span></div>
                                <div className="text-sm font-semibold flex justify-between mt-2"><span>Total</span><span>₹{Number(o.total || 0).toLocaleString()}</span></div>
                              </div>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    )
                })}
              </div>
            </div>

            <aside className="bg-white rounded-xl shadow-sm p-6">
              <h3 className="text-lg font-medium mb-4">Orders summary</h3>
              <div className="text-sm text-gray-700">
                <div className="flex justify-between"><span>Total orders</span><span className="font-semibold">{orders ? orders.length : '—'}</span></div>
                <div className="flex justify-between mt-2"><span>Recent</span><span className="font-semibold">{orders && orders[0] ? (orders[0].created_at || orders[0].created || '—') : '—'}</span></div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </div>
  )
}
