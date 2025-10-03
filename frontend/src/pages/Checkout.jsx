import { useCart } from '../context/CartContext'
import * as api from '../api'
import Breadcrumb from '../components/Breadcrumb'
import { Link, useNavigate } from 'react-router-dom'
import { useState, useMemo, useEffect } from 'react'
import { Truck, Loader, ArrowLeft } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'

export default function Checkout(){
  const { cart, refresh } = useCart()
  const { user, token } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [networkError, setNetworkError] = useState(null)
  const [addresses, setAddresses] = useState([])
  const [selectedAddressId, setSelectedAddressId] = useState(null)
  const [address, setAddress] = useState({
    name: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postcode: '',
    country: 'IN',
    phone: ''
  })
  const [errors, setErrors] = useState({})
  const [paymentMethod, setPaymentMethod] = useState('cod')
  const [paymentOptions, setPaymentOptions] = useState([])
  const [loadingPaymentOptions, setLoadingPaymentOptions] = useState(true)
  const [agree, setAgree] = useState(true)
  const [appliedCoupon, setAppliedCoupon] = useState(null)

  const discount = appliedCoupon?.discount_amount || 0

  const getTaxPercent = (item) => {
    const raw = (item?.variant?.tax_rate ?? item?.product?.tax_rate ?? item?.tax_rate ?? item?.tax_percent ?? item?.tax) ?? 0
    const num = Number(raw)
    if (Number.isNaN(num)) return 0
    return (num > 0 && num < 1) ? num * 100 : num
  }

  const { subtotal, tax, shipping, total } = useMemo(() => {
    const t = (cart.items || []).reduce((acc, i) => {
      const qty = Number(i.qty || 0)
      const price = Number(i.price_at_add || 0)
      const amount = price * qty
      const rate = getTaxPercent(i)
      const base = rate ? Math.round(amount / (1 + (rate/100))) : Math.round(amount)
      const taxAmt = amount - base
      acc.subtotal += base
      acc.tax += taxAmt
      acc.total += amount
      return acc
    }, { subtotal: 0, tax: 0, total: 0 })
    const shipping = t.subtotal > 500 ? 0 : 50
    const grand = t.subtotal - (appliedCoupon?.discount_amount || 0) + shipping + t.tax
    return { subtotal: t.subtotal, tax: t.tax, shipping, total: grand }
  }, [cart.items, appliedCoupon])

  // Small helper: resolve image url (prefix API base if relative)
  const resolveImageUrl = (item) => {
    try{
      const baseUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
      const img = (item.product && item.product.images && item.product.images[0] && (item.product.images[0].image_url || item.product.images[0].url)) || item.product_image || item.image || ''
      if (!img) return ''
      if (/^https?:\/\//i.test(img)) return img
      if (img.startsWith('/')) return `${baseUrl}${img}`
      return `${baseUrl}/${img}`
    }catch(e){ return '' }
  }

  // Copy exact attribute summary logic from Cart for parity
  const getAttributeSummary = (item) => {
    const prettyKey = (k) => {
      if (!k && k !== 0) return ''
      try{ return String(k).replace(/_/g,' ').split(/\s+/).map(w=> w ? (w.charAt(0).toUpperCase()+w.slice(1)) : '').filter(Boolean).join(' ') }catch(e){ return String(k) }
    }

    try {
      const vQuick = item.variant || item.product_variant || null
      if (vQuick) {
        const tv = vQuick.title || vQuick.name || vQuick.variant_name || vQuick.label || vQuick.display_name || vQuick.variant_title
        if (tv && String(tv).trim()) return String(tv).trim()
      }
    } catch (e) { }

    const entriesFromAttributesJson = () => {
      if (item.attributes_json && Object.keys(item.attributes_json || {}).length) return Object.entries(item.attributes_json)
      return null
    }

    const entriesFromVariant = () => {
      const v = item.variant || item.product_variant || null
      let raw = v && v.attributes ? v.attributes : null

      if ((!raw || (Array.isArray(raw) && raw.length === 0)) && (item.product || item.product_data)) {
        const prod = item.product || item.product_data
        if (prod && Array.isArray(prod.variants) && v && (v.variant_id || v.id)) {
          const found = prod.variants.find(x => (x.variant_id ?? x.id ?? x.variantId) == (v.variant_id ?? v.id ?? v.variant_id))
          if (found && found.attributes) raw = found.attributes
          else if (found && found.attributes_json) raw = found.attributes_json
        }
      }

      if (!raw) {
        if (item.attributes && Object.keys(item.attributes || {}).length) raw = item.attributes
        else if (item.attribute_values && Object.keys(item.attribute_values || {}).length) raw = item.attribute_values
      }

      if (!raw) return null

      if (Array.isArray(raw)) {
        return raw.map(av => {
          const key = av.name || av.key || (av.attribute && (av.attribute.name || av.attribute)) || av.attribute_name || av.attribute_id || null
          const val = (av.value !== undefined && av.value !== null) ? av.value : (av.attribute && av.attribute.value) ? av.attribute.value : null
          return key ? [key, val] : null
        }).filter(Boolean)
      }
      if (typeof raw === 'object') return Object.entries(raw)
      return null
    }

    const rawEntries = entriesFromAttributesJson() || entriesFromVariant() || null
    if (!rawEntries || !rawEntries.length) return null
    const parts = rawEntries.map(([k,v]) => {
      const val = (v === null || v === undefined) ? '' : String(v)
      return val === '' ? null : `${prettyKey(k)}: ${val}`
    }).filter(Boolean)
    return parts.length ? parts.join(' | ') : null
  }

  const handleChange = (k,v) => setAddress(a => ({ ...a, [k]: v }))


  useEffect(()=>{
    let mounted = true
    const load = async () => {
      // Load saved addresses only for authenticated users
      if (token) {
        try{
          const res = await api.getUserAddresses()
          const list = (res && res.data) ? res.data : res
          if (mounted) {
            const arr = Array.isArray(list) ? list : []
            setAddresses(arr)
            if (arr.length) {
              const first = arr[0]
              const firstId = first?.id ?? first?.address_id ?? first?.addressId ?? null
              if (firstId) setSelectedAddressId(firstId)
            }
          }
        }catch(e){
          console.error('Failed to load addresses', e)
        }
      }

      // load applied coupon from localStorage (if applied in cart)
      try{
        const raw = localStorage.getItem('applied_coupon_v1')
        if (raw) {
          try{
            const parsed = JSON.parse(raw)
            // re-fetch/normalize coupon from API so we have reliable date fields and discount_amount
            try{
              const norm = await api.applyCoupon(parsed.code, null, subtotal)
              // If server-side validation indicates coupon not usable for this user or already used, don't pre-apply
              if (norm && ((norm.validation && norm.validation.ok === false) || norm.already_used_by_user)) {
                // If server says user already used the coupon and there's no discount preview (null) or discount is zero, clear it
                if (norm.already_used_by_user && (norm.discount_amount === null || Number(norm.discount_amount || 0) === 0)) {
                  console.warn('Applied coupon already used by user; clearing', norm)
                  if (mounted) setAppliedCoupon(null)
                  try{ localStorage.removeItem('applied_coupon_v1') }catch(_){ }
                  toast.error(norm.validation && norm.validation.message ? norm.validation.message : 'You have already used this coupon')
                } else if (norm.validation && norm.validation.ok === false) {
                  console.warn('Applied coupon invalid for checkout; clearing', norm.validation)
                  if (mounted) setAppliedCoupon(null)
                  try{ localStorage.removeItem('applied_coupon_v1') }catch(_){ }
                  toast.error(norm.validation && norm.validation.message ? norm.validation.message : 'Coupon cannot be applied')
                } else {
                  if (mounted) setAppliedCoupon(norm)
                }
              } else {
                if (mounted) setAppliedCoupon(norm)
              }
            }catch(e){
              // if coupon fetch fails (not found, etc.), still keep the raw entry so user can see it
              console.warn('Failed to normalize applied coupon on checkout', e)
              if (mounted) setAppliedCoupon(parsed)
            }
          }catch(e){ if (mounted) setAppliedCoupon(null) }
        }
      }catch(e){}
    }
    load()
    return ()=> mounted = false
  },[token, subtotal])

  useEffect(()=>{
    if (selectedAddressId && addresses && addresses.length){
      const a = addresses.find(x => {
        const id = x?.id ?? x?.address_id ?? x?.addressId
        return String(id) === String(selectedAddressId)
      })
      if (a) setAddress({
        name: a.name || a.recipient_name || '',
        line1: a.line1 || a.address_line1 || '',
        line2: a.line2 || a.address_line2 || '',
        city: a.city || '',
        state: a.state || '',
        postcode: a.postcode || a.zip || a.postal_code || '',
        country: a.country || 'IN',
        phone: a.phone || a.mobile || a.phone_number || ''
      })
    }
  },[selectedAddressId, addresses])

  // Load payment options from admin configuration
  useEffect(() => {
    let mounted = true
    const loadPaymentOptions = async () => {
      try {
        setLoadingPaymentOptions(true)
        console.log('Loading payment options for total:', total)
        const options = await api.getPaymentOptions(total)
        console.log('Payment options received:', options)
        
        if (mounted) {
          const optionsArray = options.data || options || []
          console.log('Processing options array:', optionsArray)
          setPaymentOptions(optionsArray)
          
          // Set default payment method to first available option
          if (optionsArray.length > 0) {
            const firstOption = optionsArray[0]
            const defaultMethod = firstOption.code || firstOption.gateway || firstOption.method_type || firstOption.id || 'cod'
            console.log('Setting default payment method:', defaultMethod)
            setPaymentMethod(defaultMethod)
          } else {
            console.log('No payment options available, setting COD as default')
            setPaymentMethod('cod')
          }
        }
      } catch (error) {
        console.error('Failed to load payment options:', error)
        // Fallback to COD if API fails
        if (mounted) {
          console.log('Falling back to COD option')
          setPaymentOptions([{ 
            id: 'cod', 
            gateway: 'cod', 
            method_type: 'cod',
            display_name: 'Cash on Delivery', 
            description: 'Pay when you receive your order',
            is_enabled: true 
          }])
          setPaymentMethod('cod')
        }
      } finally {
        if (mounted) setLoadingPaymentOptions(false)
      }
    }
    
    loadPaymentOptions()
    return () => { mounted = false }
  }, [total])

  // Handle Razorpay payment
  const handleRazorpayPayment = (checkoutResponse) => {
    const { razorpay, order } = checkoutResponse
    
    console.log('Razorpay payment data:', razorpay)
    console.log('Window Razorpay available:', typeof window.Razorpay)
    
    // Check if Razorpay is loaded
    if (typeof window.Razorpay === 'undefined') {
      toast.error('Razorpay SDK not loaded. Please refresh the page and try again.')
      return
    }
    
    // Validate required data
    if (!razorpay || !razorpay.key || !razorpay.order_id) {
      toast.error('Invalid payment configuration. Please try again.')
      console.error('Missing Razorpay data:', razorpay)
      return
    }
    
    const options = {
      key: razorpay.key,
      amount: razorpay.amount,
      currency: razorpay.currency,
      name: razorpay.name,
      description: razorpay.description,
      order_id: razorpay.order_id,
      prefill: razorpay.prefill,
      theme: {
        color: '#3B82F6'
      },
      handler: async function (response) {
        try {
          // Payment successful, verify on backend
          const verifyResponse = await fetch('http://localhost:8000/api/payment/verify/razorpay', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
              order_id: order.order_id
            })
          })
          
          if (verifyResponse.ok) {
            toast.success('Payment successful!')
            await refresh() // Clear cart
            navigate('/order-confirmation', { state: { order: checkoutResponse } })
          } else {
            toast.error('Payment verification failed')
          }
        } catch (error) {
          console.error('Payment verification error:', error)
          toast.error('Payment verification failed')
        }
      },
      modal: {
        ondismiss: function() {
          toast.error('Payment cancelled')
        }
      }
    }

    console.log('Creating Razorpay instance with options:', options)
    
    // Check if this is a mock payment
    if (razorpay.mock) {
      console.log('Mock Razorpay payment detected, showing test interface')
      // For mock payments, show a simple confirmation dialog
      const proceed = window.confirm('Mock Razorpay Payment\n\nAmount: ₹' + (razorpay.amount / 100) + '\nOrder: ' + razorpay.order_id + '\n\nProceed with test payment?')
      
      if (proceed) {
        // Simulate successful payment
        const mockResponse = {
          razorpay_payment_id: 'pay_mock_' + Date.now(),
          razorpay_order_id: razorpay.order_id,
          razorpay_signature: 'mock_signature_' + Date.now()
        }
        
        // Call the success handler
        options.handler(mockResponse)
      } else {
        toast.error('Payment cancelled')
      }
      return
    }
    
    try {
      const rzp = new window.Razorpay(options)
      console.log('Razorpay instance created successfully')
      rzp.open()
    } catch (error) {
      console.error('Error creating Razorpay instance:', error)
      toast.error('Error opening Razorpay checkout: ' + error.message)
    }
  }

  const placeOrder = async () => {
    if (!agree) return toast.error('Please agree to terms')
    
    // Check if payment options are available
    if (!loadingPaymentOptions && paymentOptions.length === 0) {
      return toast.error('No payment options available. Please contact support.')
    }
    
    // Check if a payment method is selected
    if (!paymentMethod) {
      return toast.error('Please select a payment method')
    }
    
    // Only validate manual address fields if no saved address is selected
    if (!selectedAddressId) {
      if (!address.name || !address.line1 || !address.city || !address.postcode) {
        return toast.error('Please fill required address fields')
      }
    }
    
    // Prevent placing order when an applied coupon is not yet valid according to the normalized data
    if (appliedCoupon && appliedCoupon.is_valid_now === false) {
      const startsAt = appliedCoupon.valid_from_iso ? new Date(appliedCoupon.valid_from_iso).toLocaleString() : (appliedCoupon.valid_from || 'unknown')
      return toast.error(`Coupon ${appliedCoupon.code} not valid yet — starts at ${startsAt}`)
    }
    setLoading(true)
    setNetworkError(null)
    try{
      // Debug: Check cart state before checkout
      console.log('Cart before checkout:', cart)
      console.log('Cart items:', cart?.items || 'No items')
      
      // Validate cart with backend before proceeding
      console.log('Validating cart with backend...')
      const currentCart = await api.getCart()
      console.log('Backend cart:', currentCart)
      
      if (!currentCart || !currentCart.items || currentCart.items.length === 0) {
        toast.error('Your cart appears to be empty. This may have happened if items were removed in another tab or session. Please add items to your cart before checkout.')
        await refresh() // Refresh the frontend cart to match backend
        return
      }
      
      // Build items for debugging (not sent to backend)
      const items = (cart.items||[]).map(i => ({ product_id: i.product_id, variant_id: i.variant_id, qty: i.qty, price_at_add: i.price_at_add }))

      // Helper: map frontend address shape to backend expected field names
      const mapToServerAddress = (a) => ({
        recipient_name: a.name || '',
        address_line1: a.line1 || a.address_line1 || '',
        address_line2: a.line2 || a.address_line2 || '',
        city: a.city || '',
        state: a.state || '',
        postal_code: a.postcode || a.zip || '',
        country: a.country || 'IN',
        phone: a.phone || a.mobile || ''
      })

      // For logged-in users, the backend expects a shipping_address_id. If the user selected a saved address, use it.
      // If they entered a new address (no selectedAddressId), create it first and use the returned id.
      let shipping_address_id = null
      let shipping_address_payload = null
      if (user && token) {
        if (selectedAddressId) {
          shipping_address_id = selectedAddressId
        } else {
          // create address and read id from response (use server-mapped fields)
          const serverAddr = mapToServerAddress(address)
          let created
          try {
            created = await api.createAddress(serverAddr)
          } catch (err) {
            // surface validation errors from backend (422) so user can correct fields
            if (err && err.status === 422 && err.data && err.data.errors) {
              const msgs = Object.values(err.data.errors).flat().join(' ')
              toast.error(msgs)
              throw err
            }
            throw err
          }
          // created may be wrapped in data or returned directly
          const createdObj = (created && created.data) ? created.data : created
          shipping_address_id = createdObj && (createdObj.id || createdObj.address_id || createdObj.addressId)
          if (!shipping_address_id && createdObj && typeof createdObj === 'number') shipping_address_id = createdObj
          // as a fallback, keep the server-mapped address payload to send
          shipping_address_payload = serverAddr
        }
      } else {
        // guest: send the full shipping address object
        shipping_address_payload = mapToServerAddress(address)
      }

      const payload = {
        payment_method: paymentMethod,
        ...(appliedCoupon && appliedCoupon.code ? { coupon_code: appliedCoupon.code } : {}),
        ...(shipping_address_id ? { shipping_address_id } : { shipping_address: shipping_address_payload })
      }

      const res = await api.checkout(payload, token)
      
      console.log('Checkout API response:', res)
      
      // Handle different payment scenarios
      if (res.requires_payment) {
        // Payment gateway required
        console.log('Payment required. Gateway:', res.payment_gateway)
        
        if (res.payment_gateway === 'razorpay' && res.razorpay) {
          console.log('Initializing Razorpay payment with data:', res.razorpay)
          // Initialize Razorpay payment
          handleRazorpayPayment(res)
          return // Don't proceed to confirmation yet
        } else if (res.payment_gateway === 'phonepe' && res.payment_url) {
          // Redirect to PhonePe
          window.location.href = res.payment_url
          return // Don't proceed to confirmation yet
        } else {
          console.error('Payment gateway issue:', {
            gateway: res.payment_gateway,
            has_razorpay_data: !!res.razorpay,
            has_payment_url: !!res.payment_url,
            full_response: res
          })
          toast.error('Payment gateway not available. Please try again.')
          return
        }
      } else {
        // COD order - completed successfully
        toast.success('Order placed successfully!')
        // Clear cart by refreshing (server will return empty cart for logged-in)
        await refresh()
        // Navigate to confirmation page
        navigate('/order-confirmation', { state: { order: res } })
      }
    }catch(e){
      console.error('checkout failed', e)
      // network-level failure (our request throws a special object)
      if (e && e.network) {
        setNetworkError(e.message || 'Network error')
        toast.error('Network error: cannot reach backend. Please ensure the server is running and CORS allows requests from this origin.')
      } else {
        // If validation errors (422), show them inline
        if (e && e.status === 422 && e.data && e.data.errors) {
          setErrors(e.data.errors)
          const msgs = Object.values(e.data.errors).flat().join(' ')
          toast.error(msgs)
        } else {
          const msg = (e && e.data && e.data.message) ? e.data.message : 'Failed to place order'
          toast.error(msg)
        }
      }
    }finally{ setLoading(false) }
  }

  if (!cart || !Array.isArray(cart.items)) return <div className="min-h-screen flex items-center justify-center">Loading...</div>

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumb items={[{ label: 'Home', to:'/' }, { label: 'Cart', to: '/cart' }, { label: 'Checkout' }]} />

  <div className="mt-6 grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Left: Form */}
          <div className="lg:col-span-2 bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Shipping & Payment</h2>
              <Link to="/cart" className="text-indigo-600 hover:underline flex items-center"><ArrowLeft size={16} className="mr-2"/> Back to cart</Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {addresses && addresses.length ? (
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700">Select saved address</label>
                  <select value={selectedAddressId || ''} onChange={e=>setSelectedAddressId(e.target.value)} className="mt-1 block w-full rounded-md border-gray-200 shadow-sm">
                    {addresses.map(a=> {
                      const id = a?.id ?? a?.address_id ?? a?.addressId
                      const line1 = a?.line1 ?? a?.address_line1 ?? ''
                      const pcode = a?.postcode ?? a?.zip ?? a?.postal_code ?? ''
                      return (<option key={id||Math.random()} value={id}>{a.name || a.recipient_name} — {line1} {a.city ? `, ${a.city}` : ''} {pcode ? ` - ${pcode}` : ''}</option>)
                    })}
                    <option value="">Use new address</option>
                  </select>
                </div>
              ) : null}
              
              {/* Show address form only when no saved address is selected OR when "Use new address" is selected */}
              {!selectedAddressId && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Full name</label>
                    <input value={address.name} onChange={e => { handleChange('name', e.target.value); setErrors(err => ({ ...err, recipient_name: undefined })) }} className="mt-1 block w-full rounded-md border-gray-200 shadow-sm" />
                    {errors && errors.recipient_name ? <div className="text-xs text-red-600 mt-1">{errors.recipient_name.join(' ')}</div> : null}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Phone</label>
                    <input value={address.phone} onChange={e => { handleChange('phone', e.target.value); setErrors(err => ({ ...err, phone: undefined })) }} className="mt-1 block w-full rounded-md border-gray-200 shadow-sm" />
                    {errors && errors.phone ? <div className="text-xs text-red-600 mt-1">{errors.phone.join(' ')}</div> : null}
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700">Address line 1</label>
                    <input value={address.line1} onChange={e => { handleChange('line1', e.target.value); setErrors(err => ({ ...err, address_line1: undefined })) }} className="mt-1 block w-full rounded-md border-gray-200 shadow-sm" />
                    {errors && errors.address_line1 ? <div className="text-xs text-red-600 mt-1">{errors.address_line1.join(' ')}</div> : null}
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700">Address line 2</label>
                    <input value={address.line2} onChange={e => handleChange('line2', e.target.value)} className="mt-1 block w-full rounded-md border-gray-200 shadow-sm" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">City</label>
                    <input value={address.city} onChange={e => { handleChange('city', e.target.value); setErrors(err => ({ ...err, city: undefined })) }} className="mt-1 block w-full rounded-md border-gray-200 shadow-sm" />
                    {errors && errors.city ? <div className="text-xs text-red-600 mt-1">{errors.city.join(' ')}</div> : null}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">State</label>
                    <input value={address.state} onChange={e => { handleChange('state', e.target.value); setErrors(err => ({ ...err, state: undefined })) }} className="mt-1 block w-full rounded-md border-gray-200 shadow-sm" />
                    {errors && errors.state ? <div className="text-xs text-red-600 mt-1">{errors.state.join(' ')}</div> : null}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Postcode</label>
                    <input value={address.postcode} onChange={e => { handleChange('postcode', e.target.value); setErrors(err => ({ ...err, postal_code: undefined })) }} className="mt-1 block w-full rounded-md border-gray-200 shadow-sm" />
                    {errors && errors.postal_code ? <div className="text-xs text-red-600 mt-1">{errors.postal_code.join(' ')}</div> : null}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Country</label>
                    <input value={address.country} onChange={e => handleChange('country', e.target.value)} className="mt-1 block w-full rounded-md border-gray-200 shadow-sm" />
                  </div>
                </>
              )}
            </div>

            <div className="mt-6">
              <h3 className="text-lg font-medium mb-2">Payment method</h3>
              <div className="space-y-3">
                {loadingPaymentOptions ? (
                  <div className="flex items-center gap-3 text-gray-500">
                    <Loader size={16} className="animate-spin" />
                    <span>Loading payment options...</span>
                  </div>
                ) : paymentOptions.length > 0 ? (
                  paymentOptions
                    .filter(option => {
                      // Only show COD, PhonePe, and Razorpay
                      const allowedGateways = ['cod', 'phonepe', 'razorpay'];
                      const allowedMethods = ['cod', 'phonepe', 'razorpay'];
                      return option.is_enabled !== false && 
                             (allowedGateways.includes(option.gateway) || allowedMethods.includes(option.method_type));
                    })
                    .map((option) => {
                      const optionId = option.code || option.gateway || option.method_type || option.id
                      const optionName = option.name || option.display_name || option.title || option.label
                      const optionDesc = option.description || option.subtitle
                      
                      return (
                        <label key={option.id} className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                          <input 
                            type="radio" 
                            name="pm" 
                            value={optionId}
                            checked={paymentMethod === optionId} 
                            onChange={() => setPaymentMethod(optionId)}
                          />
                          <div className="flex-1">
                            <div className="font-medium text-gray-900">{optionName}</div>
                            {optionDesc && (
                              <div className="text-sm text-gray-600 mt-1">{optionDesc}</div>
                            )}
                          </div>
                        </label>
                      )
                    })
                ) : (
                  <div className="space-y-3">
                    <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                      <input 
                        type="radio" 
                        name="pm" 
                        value="cod"
                        checked={paymentMethod === 'cod'} 
                        onChange={() => setPaymentMethod('cod')}
                      />
                      <div className="flex-1">
                        <div className="font-medium text-gray-900">Cash on Delivery</div>
                        <div className="text-sm text-gray-600 mt-1">Pay when you receive your order</div>
                      </div>
                    </label>
                    <div className="text-sm text-amber-600 bg-amber-50 p-3 rounded-lg border border-amber-200">
                      <strong>Note:</strong> Other payment options are being configured. COD is available for now.
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)} />
              <div className="text-sm text-gray-600">I agree to the terms and conditions</div>
            </div>

            <div className="mt-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button 
                  onClick={placeOrder} 
                  disabled={loading || loadingPaymentOptions || (!loadingPaymentOptions && paymentOptions.length === 0)} 
                  className={`flex items-center gap-3 px-6 py-3 rounded-md font-semibold text-white ${
                    loading || loadingPaymentOptions || (!loadingPaymentOptions && paymentOptions.length === 0) 
                      ? 'bg-gray-400 cursor-not-allowed' 
                      : 'bg-orange-600 hover:bg-orange-700'
                  }`}
                >
                {loading ? <Loader size={16} className="animate-spin" /> : null}
                {loadingPaymentOptions ? 'Loading...' : 'Place Order'}
                </button>
                {networkError ? (
                  <button onClick={placeOrder} className="px-4 py-2 rounded-md border text-sm">Retry</button>
                ) : null}
              </div>
              <div className="text-sm text-gray-600">Need help? <a href="/" className="text-indigo-600">Contact us</a></div>
            </div>

            {networkError ? (
              <div className="mt-4 p-4 rounded-md bg-red-50 border border-red-200">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-sm font-semibold text-red-800">Network error: cannot reach backend</div>
                    <div className="text-xs text-red-700 mt-1">{networkError}</div>
                    <div className="mt-2 text-xs text-gray-700">Common fixes:</div>
                    <ul className="mt-1 text-xs text-gray-700 list-disc list-inside">
                      <li>Start the backend server (example):</li>
                    </ul>
                    <pre className="mt-2 p-2 bg-gray-100 rounded text-xs text-gray-800">php backend/artisan serve --host=127.0.0.1 --port=8000</pre>
                  </div>
                  <div className="ml-4">
                    <button onClick={()=>{ setNetworkError(null); }} className="px-3 py-1 border rounded text-sm">Dismiss</button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Right: Order Summary */}
          <aside className="bg-white rounded-xl shadow-sm p-4 sm:p-6 lg:col-span-2 lg:sticky lg:top-6">
            <h3 className="text-lg font-medium mb-4">Order Summary</h3>
            <div className="space-y-3">
              {cart.items && cart.items.map(it=> (
                <div key={it.cart_item_id} className="flex items-start gap-3">
                  <div className="w-14 h-14 bg-white rounded overflow-hidden border">
                    {resolveImageUrl(it) ? <img src={resolveImageUrl(it)} className="w-full h-full object-cover" alt={it.product?.name || it.product_name} /> : <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">No image</div>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{it.product?.name || it.product_name}</div>
                    {(() => {
                      const label = getAttributeSummary(it)
                      return label ? <div className="text-xs text-gray-600">{label}</div> : null
                    })()}
                    {(() => {
                      const qty = Number(it.qty || 0)
                      const price = Number(it.price_at_add || 0)
                      const amount = price * qty
                      const rateRaw = Number(it.variant?.tax_rate ?? it.product?.tax_rate ?? it.tax_rate ?? it.tax_percent ?? 0)
                      const rate = (rateRaw > 0 && rateRaw < 1) ? rateRaw * 100 : rateRaw
                      const baseTotal = rate ? Math.round(amount / (1 + (rate/100))) : Math.round(amount)
                      const taxAmt = amount - baseTotal
                      const unitExcl = qty ? Math.round(baseTotal / qty) : Math.round(baseTotal)
                      return (
                        <div>
                          <div className="mt-1 text-sm text-gray-700 flex items-center gap-2">
                            <span className="text-xs text-gray-600">Qty: {qty}</span>
                            <span>Price: ₹{unitExcl.toLocaleString()} each</span>
                            <span className="text-sm text-gray-600">×{qty} = ₹{amount.toLocaleString()}</span>
                          </div>
                          {taxAmt > 0 && (() => {
                            const perUnitTax = qty ? Math.round(taxAmt / qty) : 0
                            return (
                              <div className="text-xs text-gray-600 mt-1">Tax: ₹{perUnitTax.toLocaleString()} each (₹{taxAmt.toLocaleString()} total) ({rate}%)</div>
                            )
                          })()}
                        </div>
                      )
                    })()}
                  </div>
                  <div className="text-sm font-semibold">₹{((it.price_at_add||0)* (it.qty||1)).toLocaleString()}</div>
                </div>
              ))}
            </div>

            <div className="mt-4 border-t pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-gray-600"> <span>Subtotal</span><span>₹{subtotal.toLocaleString()}</span></div>
              {discount > 0 ? (
                <div className="flex justify-between text-gray-600"> 
                  <span>Discount {appliedCoupon?.code ? `(${appliedCoupon.code})` : ''}</span>
                  <span className="text-green-600">-₹{Number(discount).toLocaleString()}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-gray-600"> <span>Shipping</span><span>{(subtotal > 500) ? 'FREE' : '₹50'}</span></div>
              <div className="flex justify-between text-gray-600"> <span>Tax</span><span>₹{tax.toLocaleString()}</span></div>
              <div className="flex justify-between font-semibold text-gray-900 pt-2 border-t"> <span>Total</span><span>₹{total.toLocaleString()}</span></div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
