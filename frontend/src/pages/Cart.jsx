import { useCart } from '../context/CartContext'
import * as api from '../api'
import { Link } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb'
import { useState, useEffect } from 'react'
import { Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'

export default function Cart() {
  const { cart, refresh, setCart } = useCart()
  // separate sets for quantity-updates and removals so their loading states don't collide
  const [qtyUpdatingItems, setQtyUpdatingItems] = useState(new Set())
  const [removingItems, setRemovingItems] = useState(new Set())
  const [couponCode, setCouponCode] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState(null)
  const [couponError, setCouponError] = useState('')

  // Calculate cart totals
  const subtotal = cart.items?.reduce((sum, item) => sum + (Number(item.price_at_add || 0) * Number(item.qty || 0)), 0) || 0
  const discount = appliedCoupon?.discount_amount || 0
  const shipping = subtotal > 500 ? 0 : 50 // Free shipping above ₹500
  const tax = subtotal * 0.18 // 18% GST
  const total = subtotal - discount + shipping + tax

  const { removeItemOptimistic } = useCart()

  const removeItem = async (id) => {
    setRemovingItems(prev => new Set(prev).add(id))
    try {
      await removeItemOptimistic(id)
      await refresh()
    } catch (e) {
      // error handled in context
    } finally {
      setRemovingItems(prev => {
        const newSet = new Set(prev)
        newSet.delete(id)
        return newSet
      })
    }
  }

  const updateQuantity = async (id, newQty) => {
    if (newQty < 1) return

    // optimistic UI update
    const prevCart = cart
    setCart(prev => {
      const items = (prev.items || []).map(i => i.cart_item_id === id ? { ...i, qty: newQty } : i)
      return { ...(prev||{}), items }
    })

  setQtyUpdatingItems(prev => new Set(prev).add(id))
    try {
      const storedToken = (() => { try { return localStorage.getItem('token') } catch(e){ return null } })()
        if (storedToken) {
          const res = await api.updateCartItem(id, { qty: newQty })
          setCart(prev => {
            const items = (prev.items || []).map(i => i.cart_item_id === id ? ({ ...i, qty: res.qty, price_at_add: res.price_at_add ?? i.price_at_add, stock_quantity: res.stock_quantity ?? i.stock_quantity, product_image: res.product_image ?? i.product_image }) : i)
            return { ...(prev||{}), items }
          })
      } else {
        // guest: persist optimistic change
        try{
          const raw = localStorage.getItem('guest_cart_v1')
          const parsed = raw ? JSON.parse(raw) : { items: [] }
          parsed.items = (parsed.items || []).map(i => i.cart_item_id === id ? { ...i, qty: newQty } : i)
          localStorage.setItem('guest_cart_v1', JSON.stringify(parsed))
        }catch(e){ console.error('guest update failed', e) }
      }
    } catch (e) {
      // rollback to previous cart state
      setCart(prevCart)
      console.error('updateQuantity failed', e)
      toast.error('Failed to update quantity')
    } finally {
      setQtyUpdatingItems(prev => {
        const newSet = new Set(prev)
        newSet.delete(id)
        return newSet
      })
    }
  }

  // Resolve an image URL for a cart item: prefer item.product_image, then product.images[0].image_url, then other common fields
  const resolveImageUrl = (item) => {
    try{
      if (item.product_image) return item.product_image
      const prod = item.product || item.product_data || null
      if (prod) {
        if (Array.isArray(prod.images) && prod.images.length) {
          const img = prod.images[0]
          return img.image_url || img.url || img.image_url_full || img.path || ''
        }
        if (prod.image_url) return prod.image_url
        if (prod.image) return prod.image
      }
    }catch(e){ }
    return ''
  }

  // Build a compact attribute summary for a cart item, covering multiple shapes
  const getAttributeSummary = (item) => {
    const prettyKey = (k) => {
      if (!k && k !== 0) return ''
      try{ return String(k).replace(/_/g,' ').split(/\s+/).map(w=> w ? (w.charAt(0).toUpperCase()+w.slice(1)) : '').filter(Boolean).join(' ') }catch(e){ return String(k) }
    }

    // Quick path: some payloads include a human-friendly title/name on the variant
    try {
      const vQuick = item.variant || item.product_variant || null
      if (vQuick) {
        const tv = vQuick.title || vQuick.name || vQuick.variant_name || vQuick.label || vQuick.display_name || vQuick.variant_title
        if (tv && String(tv).trim()) return String(tv).trim()
      }
    } catch (e) { /* ignore */ }

    const entriesFromAttributesJson = () => {
      if (item.attributes_json && Object.keys(item.attributes_json || {}).length) return Object.entries(item.attributes_json)
      return null
    }

    const entriesFromVariant = () => {
      const v = item.variant || item.product_variant || null
      // try direct attributes on variant
      let raw = v && v.attributes ? v.attributes : null

      // fallback: sometimes product payload contains full variant list with attributes
      if ((!raw || (Array.isArray(raw) && raw.length === 0)) && (item.product || item.product_data)) {
        const prod = item.product || item.product_data
        if (prod && Array.isArray(prod.variants) && v && (v.variant_id || v.id)) {
          const found = prod.variants.find(x => (x.variant_id ?? x.id ?? x.id) == (v.variant_id ?? v.id ?? v.variant_id))
          if (found && found.attributes) raw = found.attributes
          else if (found && found.attributes_json) raw = found.attributes_json
        }
      }

      // fallback: attributes stored directly on item under common keys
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

    // Try multiple sources in order of preference
    const rawEntries = entriesFromAttributesJson() || entriesFromVariant() || null
    if (!rawEntries || !rawEntries.length) return null
    const parts = rawEntries.map(([k,v]) => {
      const val = (v === null || v === undefined) ? '' : String(v)
      return val === '' ? null : `${prettyKey(k)}: ${val}`
    }).filter(Boolean)
    return parts.length ? parts.join(' | ') : null
  }

  // Get product title from available payload shapes
  const getProductTitle = (item) => {
    try {
      const prod = item.product || item.product_data || null
      if (prod) return prod.name || prod.title || prod.product_name || prod.product_title || prod.slug || prod.handle || item.product_name
      return item.product_name || item.name || item.product_title || ''
    } catch (e) { return item.product_name || '' }
  }

  // Get product slug for linking (prefer slug fields)
  const getProductSlug = (item) => {
    try {
      const prod = item.product || item.product_data || null
      if (prod) return prod.slug || prod.handle || item.product_slug || prod.product_slug || prod.url || prod.path || item.product_id
      return item.product_slug || item.product_id
    } catch (e) { return item.product_slug || item.product_id }
  }

  // Build debug entries for UI + console logging
  

  // If a cart item only contains a variant id but not full variant attributes/title,
  // fetch the product detail (which usually contains the variant list), find the
  // matching variant and merge it into the cart item so labels and debug info show up.
  useEffect(() => {
    let mounted = true
    const productCache = new Map()

    const needsFetch = (item) => {
      const v = item.variant || item.product_variant || null
      if (!v) return false
      const vid = v.variant_id ?? v.id ?? v.variantId ?? null
      if (!vid) return false
      // if getAttributeSummary already returns something, skip
      if (getAttributeSummary(item)) return false
      return true
    }

    const fetchMissingVariants = async () => {
      const targets = (cart.items || []).filter(needsFetch)
      if (!targets.length) return

      for (const item of targets) {
        try {
          const v = item.variant || item.product_variant || {}
          const vid = v.variant_id ?? v.id ?? v.variantId
          const prodId = v.product_id ?? item.product_id ?? (item.product && (item.product.id || item.product.product_id))
          if (!prodId || !vid) continue

          let prod = productCache.get(prodId)
          if (!prod) {
            const res = await api.productDetail(prodId)
            prod = (res && res.data) ? res.data : res
            productCache.set(prodId, prod)
          }

          if (!prod) continue
          const found = Array.isArray(prod.variants) ? prod.variants.find(x => (x.variant_id ?? x.id ?? x.variantId) == vid) : null
          if (!found) continue

          // merge found variant and product into cart item
          setCart(prev => {
            if (!prev || !prev.items) return prev
            const items = (prev.items || []).map(it => {
              if (it.cart_item_id !== item.cart_item_id) return it
              // merge without losing existing keys
              return { ...it, variant: { ...(it.variant||{}), ...(found || {}) }, product: (it.product || prod) }
            })
            return { ...(prev||{}), items }
          })
        } catch (e) {
          // don't break the loop on single failures
          console.error('Failed to fetch variant/product for cart item', item.cart_item_id, e)
        }
        if (!mounted) return
      }
    }

    fetchMissingVariants()
    return () => { mounted = false }
  }, [cart.items, setCart])

  const applyCoupon = async () => {
    if (!couponCode.trim()) return
    
    setCouponError('')
    try {
      const result = await api.applyCoupon(couponCode, cart.cart_id)
      setAppliedCoupon(result)
      refresh() // Refresh cart to get updated totals
    } catch (error) {
      const msg = (error && (error.data && error.data.message)) ? error.data.message : (error && error.message) ? error.message : 'Invalid coupon code'
      setCouponError(msg)
    }
  }

  const removeCoupon = async () => {
    try {
      await api.removeCoupon(cart.cart_id)
      setAppliedCoupon(null)
      setCouponCode('')
      refresh()
    } catch (error) {
      console.error('Failed to remove coupon', error)
    }
  }

  if (!cart.items || cart.items.length === 0) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Shopping Cart' }]} />
        <div className="text-center py-12">
          <div className="text-6xl mb-4">🛒</div>
          <h2 className="text-2xl font-semibold mb-4">Your cart is empty</h2>
          <p className="text-gray-600 mb-8">Looks like you haven't added anything to your cart yet.</p>
          <Link 
            to="/products" 
            className="inline-block px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Shopping Cart' }]} />
      
      <div className="flex flex-col lg:flex-row gap-8">
        {/* Cart Items */}
        <div className="lg:w-2/3">
          <div className="bg-white rounded-lg shadow-sm border">
            <div className="p-6 border-b">
              <div className="flex items-center justify-between">
                <h1 className="text-2xl font-semibold">Shopping Cart ({cart.items.length} items)</h1>
              </div>
            </div>

            <div className="divide-y">
              {cart.items.map(item => (
                <div key={item.cart_item_id} className="p-6">
                  <div className="flex gap-4">
                    {/* Product Image */}
                    <div className="flex-shrink-0 relative">
                      { (Number(item.stock_quantity || 0) <= 0) && (
                        <div className="absolute inset-0 bg-black bg-opacity-50 z-10 flex items-center justify-center text-white font-bold">Out of stock</div>
                      ) }
                      <img 
                        src={(function(){
                          const baseUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
                          const url = resolveImageUrl(item) || ''
                          if (!url) return `${baseUrl}/uploads/products/placeholder_100.jpg`
                          if (/^https?:\/\//i.test(url)) return url
                          if (url.startsWith('/')) return `${baseUrl}${url}`
                          return `${baseUrl}/${url}`
                        })()} 
                        alt={item.product_name}
                        className="w-20 h-20 object-cover rounded border"
                        onError={(e) => {
                          try{ const baseUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'; e.target.src = `${baseUrl}/uploads/products/placeholder_100.jpg` }catch(_){}
                        }}
                      />
                    </div>

                    {/* Product Details */}
                    <div className="flex-grow">
                      <Link 
                        to={`/products/${getProductSlug(item)}`}
                        className="font-medium text-lg hover:text-indigo-600 transition-colors"
                      >
                        {getProductTitle(item)}
                      </Link>

                      {/* Variant label (from variant attributes) */}
                      {(() => {
                        const label = getAttributeSummary(item)
                        return label ? (<div className="mt-1 text-sm text-gray-600"><span className="font-medium">{label}</span></div>) : null
                      })()}

                      {/* Brand */}
                      {item.brand && (
                        <div className="text-sm text-gray-500">Brand: {item.brand}</div>
                      )}

                      {/* Stock Status */}
                      <div className={`text-sm mt-1 ${
                        item.stock_quantity > 10 ? 'text-green-600' : 
                        item.stock_quantity > 0 ? 'text-orange-600' : 'text-red-600'
                      }`}>
                        {item.stock_quantity > 10 ? 'In Stock' : 
                         item.stock_quantity > 0 ? `Only ${item.stock_quantity} left` : 'Out of Stock'}
                      </div>
                    </div>

                    {/* Price & Actions */}
                    <div className="flex-shrink-0 text-right">
                      <div className="text-lg font-semibold mb-2">
                        ₹{(item.price_at_add * item.qty).toLocaleString()}
                      </div>
                      <div className="text-sm text-gray-600 mb-3">
                        ₹{item.price_at_add.toLocaleString()} each
                      </div>

                      {/* Quantity Controls */}
                      <div className="flex items-center gap-2 justify-end mb-3">
                        <button
                          onClick={() => updateQuantity(item.cart_item_id, item.qty - 1)}
                            disabled={qtyUpdatingItems.has(item.cart_item_id) || item.qty <= 1}
                          className="w-8 h-8 flex items-center justify-center border rounded hover:bg-gray-50 disabled:opacity-50"
                        >
                          −
                        </button>
                        <span className="w-8 text-center font-medium">
                          {qtyUpdatingItems.has(item.cart_item_id) ? '...' : item.qty}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.cart_item_id, item.qty + 1)}
                            disabled={qtyUpdatingItems.has(item.cart_item_id) || item.stock_quantity <= item.qty}
                          className="w-8 h-8 flex items-center justify-center border rounded hover:bg-gray-50 disabled:opacity-50"
                        >
                          +
                        </button>
                      </div>

                      {/* Remove Button */}
                      <button
                        onClick={() => removeItem(item.cart_item_id)}
                        disabled={removingItems.has(item.cart_item_id)}
                        title="Remove item"
                        className={`inline-flex items-center gap-2 px-3 py-1 border rounded text-sm disabled:opacity-50 disabled:cursor-not-allowed ${removingItems.has(item.cart_item_id) ? 'border-red-200 bg-red-50 text-red-700' : 'border-transparent text-red-600 hover:bg-red-50 hover:border-red-100 hover:text-red-700'}`}
                      >
                        <Trash2 size={16} />
                        <span>{removingItems.has(item.cart_item_id) ? 'Removing...' : 'Remove'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Continue Shopping */}
          <div className="mt-4">
            <Link 
              to="/products" 
              className="inline-flex items-center gap-2 text-indigo-600 hover:text-indigo-700 transition-colors"
            >
              ← Continue Shopping
            </Link>
          </div>
        </div>

        {/* Order Summary */}
        <div className="lg:w-1/3">
          <div className="bg-white rounded-lg shadow-sm border p-6 sticky top-4">
            <h3 className="text-lg font-semibold mb-4">Order Summary</h3>

            {/* Price Breakdown */}
            <div className="space-y-3 mb-6">
              <div className="flex justify-between">
                <span>Subtotal ({cart.items.length} items)</span>
                <span>₹{subtotal.toLocaleString()}</span>
              </div>
              
              {appliedCoupon && (
                <div className="flex justify-between text-green-600">
                  <span>Discount ({appliedCoupon.code})</span>
                  <span>-₹{discount.toLocaleString()}</span>
                </div>
              )}

              <div className="flex justify-between">
                <span>Shipping</span>
                <span>{shipping === 0 ? 'FREE' : `₹${shipping}`}</span>
              </div>

              <div className="flex justify-between">
                <span>Tax (GST 18%)</span>
                <span>₹{tax.toFixed(2)}</span>
              </div>

              <div className="border-t pt-3 flex justify-between text-lg font-semibold">
                <span>Total</span>
                <span>₹{total.toLocaleString()}</span>
              </div>

              {subtotal < 500 && (
                <div className="text-sm text-green-600 bg-green-50 p-2 rounded">
                  Add ₹{(500 - subtotal).toLocaleString()} more for FREE shipping!
                </div>
              )}
            </div>

            {/* Coupon Code */}
            <div className="mb-6">
              {!appliedCoupon ? (
                <div>
                  <label className="block text-sm font-medium mb-2">Coupon Code</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="Enter coupon code"
                      className="flex-1 px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      onClick={applyCoupon}
                      disabled={!couponCode.trim()}
                      className="px-4 py-2 bg-gray-800 text-white rounded hover:bg-gray-900 disabled:opacity-50"
                    >
                      Apply
                    </button>
                  </div>
                  {couponError && (
                    <div className="text-red-600 text-sm mt-2">{couponError}</div>
                  )}
                </div>
              ) : (
                <div className="flex justify-between items-center bg-green-50 p-3 rounded">
                  <div>
                    <div className="text-green-800 font-medium">{appliedCoupon.code}</div>
                    <div className="text-green-600 text-sm">{appliedCoupon.description}</div>
                  </div>
                  <button
                    onClick={removeCoupon}
                    className="text-green-800 hover:text-green-900"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            {/* Checkout Button */}
            <Link 
              to="/checkout" 
              className="block w-full text-center px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
            >
              Proceed to Checkout
            </Link>

            {/* Security Badges */}
            <div className="mt-4 text-center text-xs text-gray-500">
              <div className="flex justify-center gap-4 mb-2">
                <span>🔒 Secure Checkout</span>
                <span>🛡️ Buyer Protection</span>
              </div>
              <div>Free returns • 24/7 support</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
