import { useState } from 'react'
import { useCart } from '../context/CartContext'
import * as api from '../api'
import { useAuth } from '../context/AuthContext'
import Breadcrumb from '../components/Breadcrumb'

export default function Checkout(){
  const { cart } = useCart()
  const { token } = useAuth()
  const [loading,setLoading] = useState(false)
  const [message,setMessage] = useState(null)

  const place = async () => {
    setLoading(true)
    try{
      const payload = { items: cart.items }
      const res = await api.checkout(payload, token)
      setMessage('Order placed: '+ (res.order_number || res.order_id))
    }catch(e){
      setMessage('Error placing order')
    }
    setLoading(false)
  }

  return (
    <div>
      <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Checkout' }]} />
      <div className="bg-white p-6 rounded-lg shadow-sm">
        <h2 className="text-2xl font-semibold">Checkout</h2>
        <div className="mt-4">Items: {cart.items?.length || 0}</div>
        <div className="mt-4">
          <button onClick={place} disabled={loading} className="px-4 py-2 bg-indigo-600 text-white rounded">Place order</button>
        </div>
        {message && <div className="mt-3 text-sm text-green-600">{message}</div>}
      </div>
    </div>
  )
}
