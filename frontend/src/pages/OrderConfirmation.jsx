import { useLocation, Link } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb'
import { useEffect } from 'react'

export default function OrderConfirmation(){
  const { state } = useLocation()
  const order = state && state.order

  useEffect(()=>{
    // optional: could clear local guest cart here if needed
  },[])

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumb items={[{ label: 'Home', to:'/' }, { label: 'Order Confirmation' }]} />
        <div className="mt-6 bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-2xl font-semibold">Thank you — your order is placed</h2>
          <p className="mt-3 text-gray-600">We've received your order and will send updates to your email / phone.</p>

          {order ? (
            <div className="mt-6 border-t pt-4 text-sm space-y-2">
              <div><strong>Order ID:</strong> {order.id || order.order_id || order.data?.id || '—'}</div>
              <div><strong>Status:</strong> {order.status || order.data?.status || 'received'}</div>
              <div><strong>Total:</strong> {order.total ? `₹${order.total}` : (order.data && order.data.total) ? `₹${order.data.total}` : '—'}</div>
            </div>
          ) : (
            <div className="mt-6 text-sm text-gray-600">Order details not available. If you see this unexpectedly, check your orders page later.</div>
          )}

          <div className="mt-6">
            <Link to="/" className="text-indigo-600 hover:underline">Continue shopping</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
