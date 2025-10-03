import { useCart } from '../context/CartContext'
import * as api from '../api'
import { Link } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb'
import { useState, useEffect, useRef } from 'react'
import { Trash2, Plus, Minus, Truck, Shield, RotateCcw, Phone, Tag, ArrowLeft, Loader } from 'lucide-react'
import toast from 'react-hot-toast'

// Skeleton Components
const CartItemSkeleton = () => (
  <div className="animate-pulse bg-white rounded-lg p-6 border border-gray-200">
    <div className="flex flex-col sm:flex-row gap-4">
      {/* Image Skeleton */}
      <div className="w-full sm:w-24 h-24 bg-gray-200 rounded-lg flex-shrink-0"></div>
      
      {/* Content Skeleton */}
      <div className="flex-1 space-y-3">
        <div className="h-5 bg-gray-200 rounded w-3/4"></div>
        <div className="h-4 bg-gray-200 rounded w-1/2"></div>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="h-8 w-8 bg-gray-200 rounded"></div>
            <div className="h-6 w-8 bg-gray-200 rounded"></div>
            <div className="h-8 w-8 bg-gray-200 rounded"></div>
          </div>
          <div className="h-6 w-20 bg-gray-200 rounded"></div>
        </div>
      </div>
      
      {/* Delete Button Skeleton */}
      <div className="h-8 w-8 bg-gray-200 rounded"></div>
    </div>
  </div>
)

const CartSummarySkeleton = () => (
  <div className="animate-pulse bg-white rounded-lg p-6 border border-gray-200">
    {/* Header */}
    <div className="h-6 bg-gray-200 rounded w-1/2 mb-6"></div>
    
    {/* Coupon Section */}
    <div className="space-y-4 mb-6">
      <div className="h-10 bg-gray-200 rounded"></div>
      <div className="h-9 bg-gray-200 rounded w-24"></div>
    </div>
    
    {/* Totals */}
    <div className="space-y-4 border-t border-gray-200 pt-6">
      <div className="flex justify-between">
        <div className="h-4 bg-gray-200 rounded w-16"></div>
        <div className="h-4 bg-gray-200 rounded w-20"></div>
      </div>
      <div className="flex justify-between">
        <div className="h-4 bg-gray-200 rounded w-20"></div>
        <div className="h-4 bg-gray-200 rounded w-16"></div>
      </div>
      <div className="flex justify-between">
        <div className="h-4 bg-gray-200 rounded w-14"></div>
        <div className="h-4 bg-gray-200 rounded w-12"></div>
      </div>
      <div className="flex justify-between border-t border-gray-200 pt-4">
        <div className="h-5 bg-gray-200 rounded w-10"></div>
        <div className="h-5 bg-gray-200 rounded w-24"></div>
      </div>
    </div>
    
    {/* Checkout Button */}
    <div className="h-12 bg-gray-200 rounded-lg mt-6"></div>
  </div>
)

const CartPageSkeleton = () => (
  <div className="min-h-screen bg-gray-50 py-8">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Breadcrumb Skeleton */}
      <div className="animate-pulse mb-8">
        <div className="h-4 bg-gray-200 rounded w-48"></div>
      </div>
      
      {/* Header Skeleton */}
      <div className="animate-pulse mb-8">
        <div className="h-8 bg-gray-200 rounded w-64 mb-2"></div>
        <div className="h-4 bg-gray-200 rounded w-32"></div>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Cart Items Skeleton */}
        <div className="lg:col-span-2 space-y-4">
          <CartItemSkeleton />
          <CartItemSkeleton />
          <CartItemSkeleton />
        </div>
        
        {/* Cart Summary Skeleton */}
        <div className="lg:col-span-1">
          <CartSummarySkeleton />
        </div>
      </div>
    </div>
  </div>
)

export default function Cart() {
  const { cart, refresh, setCart, removeItemOptimistic } = useCart()
  const [isInitialLoading, setIsInitialLoading] = useState(true)
  const [qtyUpdatingItems, setQtyUpdatingItems] = useState(new Set())
  const [removingItems, setRemovingItems] = useState(new Set())
  // Timers for delayed spinners to avoid brief flicker for fast requests
  const spinnerTimersRef = useRef(new Map())
  const [couponCode, setCouponCode] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState(null)
  const [couponError, setCouponError] = useState('')
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false)

  // Calculate cart totals (treat price_at_add as tax-inclusive)
  const discount = appliedCoupon?.discount_amount || 0

  // helper: normalize tax percent (0.18 -> 18)
  const getTaxPercent = (item) => {
    const raw = (item?.variant?.tax_rate ?? item?.product?.tax_rate ?? item?.tax_rate ?? item?.tax_percent ?? item?.tax) ?? null
    if (raw === null || typeof raw === 'undefined') return 0
    const num = Number(raw)
    if (Number.isNaN(num)) return 0
    return (num > 0 && num < 1) ? num * 100 : num
  }

  // For tax-inclusive price: base = round((price * qty) / (1 + r/100)), tax = amount - base
  const totals = (cart.items || []).reduce((acc, item) => {
    const qty = Number(item.qty || 0)
    const price = Number(item.price_at_add || 0)
    const amount = price * qty
    const rate = getTaxPercent(item)
    const base = rate ? Math.round(amount / (1 + (rate/100))) : Math.round(amount)
    const taxAmt = amount - base
    acc.subtotal += base
    acc.tax += taxAmt
    acc.total += amount
    return acc
  }, { subtotal: 0, tax: 0, total: 0 })

  const subtotal = totals.subtotal
  const tax = totals.tax
  // shipping policy: free over 500 (on subtotal)
  const freeShippingThreshold = 500
  const shippingAmount = subtotal > freeShippingThreshold ? 0 : 50
  const shippingDisplay = shippingAmount
  const shipping = shippingAmount
  const total = subtotal - discount + shipping + tax
  const progressToFreeShipping = Math.min((subtotal / freeShippingThreshold) * 100, 100)


  // Helper: group cart items by variant id when present, otherwise by product id
  const groupedItems = (function buildGroups(){
    const groups = new Map()
    for (const it of (cart.items || [])){
      // determine variant id from nested shape or top-level fields (guest items may only have variant_id)
      const v = it.variant || it.product_variant || null
      const vid = (it.variant_id ?? it.variantId ?? it.value_id) ?? (v ? (v.variant_id ?? v.id ?? v.variantId ?? null) : null)
      const pid = it.product_id ?? (it.product && (it.product.product_id || it.product.id))
      const key = vid ? `v:${vid}` : `p:${pid}`
      if (!groups.has(key)) groups.set(key, { key, items: [], qty: 0 })
      const g = groups.get(key)
      g.items.push(it)
      g.qty += Number(it.qty || 0)
    }
    return Array.from(groups.values())
  })()

    // Helper: get product title/slug (used by render and tax lines)
    const getProductTitle = (item) => {
      try {
        const prod = item.product || item.product_data || null
        if (prod) return prod.name || prod.title || prod.product_name || prod.product_title || prod.slug || prod.handle || item.product_name
        return item.product_name || item.name || item.product_title || ''
      } catch (e) { return item.product_name || '' }
    }

    const getProductSlug = (item) => {
      try {
        const prod = item.product || item.product_data || null
        if (prod) return prod.slug || prod.handle || item.product_slug || prod.product_slug || prod.url || prod.path || item.product_id
        return item.product_slug || item.product_id
      } catch (e) { return item.product_slug || item.product_id }
    }

    // Build per-product tax lines for transparency in order summary
  const productTaxLines = groupedItems.map(g => {
    const item = g.items[0]
    const qty = Number(g.qty || 0)
    const rate = Number(item.variant?.tax_rate ?? item.product?.tax_rate ?? item.tax_rate ?? 0)
    const ratePercent = (rate > 0 && rate < 1) ? rate * 100 : rate
    const amount = Number(item.price_at_add || 0) * qty
    const base = ratePercent ? Math.round(amount / (1 + (ratePercent/100))) : Math.round(amount)
    const amt = amount - base
    // include variant label when available
    let label = getProductTitle(item)
    try{
      const variantLabel = (item.variant && (item.variant.title || item.variant.name || item.variant.label || item.variant.variant_name))
      if (variantLabel) label = `${label} — ${variantLabel}`
    }catch(e){}
    return { key: g.key, label, qty, rate, amt }
  })

  // Build a tax breakdown keyed by normalized rate percent -> amount
  const taxBreakdown = groupedItems.reduce((acc, g) => {
    const item = g.items[0]
    const qty = Number(g.qty || 0)
    const rate = getTaxPercent(item)
    const amount = Number(item.price_at_add || 0) * qty
    const base = rate ? Math.round(amount / (1 + (rate/100))) : Math.round(amount)
    const taxAmt = amount - base
    const key = String(rate || 0)
    acc[key] = (acc[key] || 0) + taxAmt
    return acc
  }, {})

  // Helper: derive a sensible stock number for an item from multiple possible fields
  const getItemStock = (item) => {
    try {
      const cand = (v => {
        if (!v) return undefined
        return v.stock ?? v.qty ?? v.quantity ?? v.inventory ?? v.inventory_qty ?? v.stock_quantity ?? undefined
      })
      // prefer explicit top-level stock_quantity
      if (typeof item.stock_quantity !== 'undefined') return Number(item.stock_quantity)
      // check nested variant snapshot
      if (item.variant) {
        const v = cand(item.variant)
        if (typeof v !== 'undefined') return Number(v)
      }
      // check nested product-level stock
      if (item.product) {
        const p = cand(item.product)
        if (typeof p !== 'undefined') return Number(p)
      }
      return undefined
    } catch (e) { return undefined }
  }


  const removeItem = async (id) => {
    setRemovingItems(prev => new Set(prev).add(String(id)))
    try {
      await removeItemOptimistic(id)
      await refresh()
      toast.success('Item removed from cart')
    } catch (e) {
      toast.error('Failed to remove item')
    } finally {
      setRemovingItems(prev => {
        const newSet = new Set(prev)
        newSet.delete(String(id))
        return newSet
      })
    }
  }

  // Remove a grouped entry: remove all underlying cart_item ids
  const removeGroup = async (group) => {
    const ids = (group.items || []).map(i => i.cart_item_id)
    // mark group as removing
    setRemovingItems(prev => {
      const s = new Set(prev)
      s.add(group.key)
      return s
    })
    try {
      // Optimistically remove all underlying items locally
      setCart(prev => {
        if (!prev || !prev.items) return prev
        const remaining = (prev.items || []).filter(i => !ids.includes(i.cart_item_id))
        return { ...(prev||{}), items: remaining }
      })
      // Send removals to backend for authenticated users, or update guest storage
      const storedToken = (() => { try { return localStorage.getItem('token') } catch(e){ return null } })()
      if (storedToken) {
        await Promise.all(ids.map(id => api.removeCartItem(id).catch(()=>{})))
      } else {
        try{
          const raw = localStorage.getItem('guest_cart_v1')
          const parsed = raw ? JSON.parse(raw) : { items: [] }
          parsed.items = (parsed.items || []).filter(i => !ids.includes(i.cart_item_id))
          localStorage.setItem('guest_cart_v1', JSON.stringify(parsed))
        }catch(e){ console.error('guest remove group failed', e) }
      }
      await refresh()
      toast.success('Items removed from cart')
    } catch (e) {
      console.error('removeGroup failed', e)
      toast.error('Failed to remove items')
    } finally {
      setRemovingItems(prev => {
        const newSet = new Set(prev)
        newSet.delete(group.key)
        return newSet
      })
    }
  }

  const updateQuantity = async (id, newQty) => {
    if (newQty < 1) return

    const prevCart = cart
    setCart(prev => {
      const items = (prev.items || []).map(i => i.cart_item_id === id ? { ...i, qty: newQty } : i)
      return { ...(prev||{}), items }
    })

  // only show the spinner after a longer delay so optimistic updates don't immediately show a loader
  const spinnerDelay = 800 // ms
    const timer = setTimeout(() => {
      setQtyUpdatingItems(prev => new Set(prev).add(id))
    }, spinnerDelay)
    spinnerTimersRef.current.set(id, timer)

    try {
      const storedToken = (() => { try { return localStorage.getItem('token') } catch(e){ return null } })()
      if (storedToken) {
        const res = await api.updateCartItem(id, { qty: newQty })
        setCart(prev => {
          const items = (prev.items || []).map(i => i.cart_item_id === id ? ({ ...i, qty: res.qty, price_at_add: res.price_at_add ?? i.price_at_add, stock_quantity: res.stock_quantity ?? i.stock_quantity, product_image: res.product_image ?? i.product_image }) : i)
          return { ...(prev||{}), items }
        })
      } else {
        try{
          const raw = localStorage.getItem('guest_cart_v1')
          const parsed = raw ? JSON.parse(raw) : { items: [] }
          parsed.items = (parsed.items || []).map(i => i.cart_item_id === id ? { ...i, qty: newQty } : i)
          localStorage.setItem('guest_cart_v1', JSON.stringify(parsed))
        }catch(e){ console.error('guest update failed', e) }
      }
    } catch (e) {
      setCart(prevCart)
      console.error('updateQuantity failed', e)
      toast.error('Failed to update quantity')
    } finally {
      // clear any pending spinner timer
      const t = spinnerTimersRef.current.get(id)
      if (t) {
        clearTimeout(t)
        spinnerTimersRef.current.delete(id)
      }
      // ensure item is removed from the updating set
      setQtyUpdatingItems(prev => {
        const newSet = new Set(prev)
        newSet.delete(id)
        return newSet
      })
    }
  }

  // Update a grouped entry quantity: set first underlying cart_item to newQty and remove others
  const updateGroupQuantity = async (group, newQty) => {
    if (newQty < 1) return
    const ids = (group.items || []).map(i => i.cart_item_id)
    const firstId = ids[0]
    // optimistic UI update
    const prevCart = cart
    setCart(prev => {
      if (!prev || !prev.items) return prev
      const items = (prev.items || []).map(i => {
        // for items in this group, collapse to a single entry on UI: we'll keep firstId with newQty
        if (ids.includes(i.cart_item_id)) {
          if (i.cart_item_id === firstId) return { ...i, qty: newQty }
          return null
        }
        return i
      }).filter(Boolean)
      return { ...(prev||{}), items }
    })

    // show spinner for group
    const spinnerDelay = 800
    const timer = setTimeout(() => {
      setQtyUpdatingItems(prev => new Set(prev).add(group.key))
    }, spinnerDelay)
    spinnerTimersRef.current.set(group.key, timer)

    try {
      const storedToken = (() => { try { return localStorage.getItem('token') } catch(e){ return null } })()
      if (storedToken) {
        // Update first item to newQty
        await api.updateCartItem(firstId, { qty: newQty })
        // Remove other underlying items
        if (ids.length > 1) {
          await Promise.all(ids.slice(1).map(id => api.removeCartItem(id).catch(()=>{})))
        }
      } else {
        try{
          const raw = localStorage.getItem('guest_cart_v1')
          const parsed = raw ? JSON.parse(raw) : { items: [] }
          // keep first item with newQty, remove others
          parsed.items = (parsed.items || []).map(i => {
            if (i.cart_item_id === firstId) return { ...i, qty: newQty }
            if (ids.includes(i.cart_item_id)) return null
            return i
          }).filter(Boolean)
          localStorage.setItem('guest_cart_v1', JSON.stringify(parsed))
        }catch(e){ console.error('guest update group failed', e) }
      }
      await refresh()
    } catch (e) {
      console.error('updateGroupQuantity failed', e)
      setCart(prevCart)
      toast.error('Failed to update quantity')
    } finally {
      const t = spinnerTimersRef.current.get(group.key)
      if (t) { clearTimeout(t); spinnerTimersRef.current.delete(group.key) }
      setQtyUpdatingItems(prev => { const s = new Set(prev); s.delete(group.key); return s })
    }
  }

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
          const found = prod.variants.find(x => (x.variant_id ?? x.id ?? x.id) == (v.variant_id ?? v.id ?? v.variant_id))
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


  useEffect(() => {
    let mounted = true
    const productCache = new Map()

    const needsFetch = (item) => {
      const v = item.variant || item.product_variant || null
      if (!v) return false
      const vid = v.variant_id ?? v.id ?? v.variantId ?? null
      if (!vid) return false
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

          setCart(prev => {
            if (!prev || !prev.items) return prev
            const items = (prev.items || []).map(it => {
              if (it.cart_item_id !== item.cart_item_id) return it
              return { ...it, variant: { ...(it.variant||{}), ...(found || {}) }, product: (it.product || prod) }
            })
            return { ...(prev||{}), items }
          })
        } catch (e) {
          console.error('Failed to fetch variant/product for cart item', item.cart_item_id, e)
        }
        if (!mounted) return
      }
    }

    fetchMissingVariants()
    return () => { mounted = false }
  }, [cart.items, setCart])

  // Handle initial loading state - stop loading when cart items array is ready
  useEffect(() => {
    if (cart && Array.isArray(cart.items)) {
      // Cart is properly loaded with items array (even if empty)
      setIsInitialLoading(false)
    }
  }, [cart])

  // Fallback: stop loading after reasonable time to prevent infinite skeleton
  useEffect(() => {
    const fallbackTimer = setTimeout(() => {
      setIsInitialLoading(false)
    }, 2000) // 2 seconds max loading time
    return () => clearTimeout(fallbackTimer)
  }, [])

  // cleanup any pending spinner timers when component unmounts
  useEffect(() => {
    return () => {
      try {
        for (const t of spinnerTimersRef.current.values()) {
          clearTimeout(t)
        }
        spinnerTimersRef.current.clear()
      } catch (e) {}
    }
  }, [])

  // Load any persisted applied coupon and revalidate it against the server
  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        const raw = localStorage.getItem('applied_coupon_v1')
        if (!raw) return
        const parsed = JSON.parse(raw)
        if (!parsed || !parsed.code) return
        // show persisted preview immediately while we revalidate
        setAppliedCoupon(parsed)

        // revalidate with server using current subtotal so per-user and min-order checks are enforced
        try {
          const normalized = await api.applyCoupon(parsed.code, cart.cart_id, subtotal)
          if (!mounted) return
          setAppliedCoupon(normalized)
          try { localStorage.setItem('applied_coupon_v1', JSON.stringify(normalized)) } catch (e) {}
        } catch (e) {
          // server rejected the stored coupon (already used, expired, min order not met, etc.)
          try { localStorage.removeItem('applied_coupon_v1') } catch (ee) {}
          if (!mounted) return
          setAppliedCoupon(null)
          const msg = (e && e.data && (e.data.message || e.data.validation?.message || e.data.validation_message)) ? (e.data.message || e.data.validation?.message || e.data.validation_message) : (e && e.message) ? e.message : 'Stored coupon is no longer valid'
          setCouponError(msg)
          toast.error(msg)
        }
      } catch (err) {
        // ignore parse errors
      }
    })()
    return () => { mounted = false }
  }, [cart.cart_id, subtotal])

  const applyCoupon = async () => {
    if (!couponCode.trim()) return
    
    setCouponError('')
    setIsApplyingCoupon(true)
    try {
      let result = null
      // If logged-in, perform an explicit authenticated validate so the server
      // gets the Authorization header and can return per-user validations.
      const localToken = (() => { try { return localStorage.getItem('token') } catch(e){ return null } })()
      if (localToken) {
        try {
          const qs = subtotal ? `?subtotal=${encodeURIComponent(subtotal)}` : ''
          const path = `/coupons/${encodeURIComponent(couponCode)}/validate${qs}`
          const authRes = await api.request(path, { headers: { 'Authorization': 'Bearer ' + localToken } })
          result = (authRes && authRes.data) ? authRes.data : authRes
          try { console.debug && console.debug('Cart.applyCoupon: auth-validate result', result) } catch(e) {}
        } catch (authErr) {
          const msg = (authErr && authErr.data && (authErr.data.message || authErr.data.validation?.message || authErr.data.validation_message)) ? (authErr.data.message || authErr.data.validation?.message || authErr.data.validation_message) : (authErr && authErr.message) ? authErr.message : 'Coupon cannot be applied'
          setCouponError(msg)
          toast.error(msg)
          setIsApplyingCoupon(false)
          return
        }
      } else {
        result = await api.applyCoupon(couponCode, cart.cart_id, subtotal)
        try { console.debug && console.debug('Cart.applyCoupon: result', result) } catch(e) {}
      }
      // If server provided validation and it failed, show message and do not apply
      if (result && result.validation && result.validation.ok === false) {
        const msg = result.validation_message || result.validation.message || 'Coupon cannot be applied'
        setCouponError(msg)
        toast.error(msg)
        setIsApplyingCoupon(false)
        return
      }
      // If server indicates the current user already used this coupon and server didn't provide a discount preview (null) or discount is 0, treat as already used and do not apply
      if (result && result.already_used_by_user && (result.discount_amount === null || Number(result.discount_amount || 0) === 0)) {
        const msg = result.validation_message || (result.validation && result.validation.message) || 'You have already used this coupon'
        setCouponError(msg)
        toast.error(msg)
        setIsApplyingCoupon(false)
        return
      }
      // server indicates the current user already used this coupon
      if (result && result.already_used_by_user) {
        const msg = result.validation_message || (result.validation && result.validation.message) || 'You have already used this coupon'
        setCouponError(msg)
        toast.error(msg)
        setIsApplyingCoupon(false)
        return
      }
      // Also respect usage_per_user_remaining when server didn't provide full validation
      if (result && typeof result.usage_per_user_remaining !== 'undefined' && result.usage_per_user_remaining === 0) {
        const msg = 'You have already used this coupon the maximum allowed times'
        setCouponError(msg)
        toast.error(msg)
        setIsApplyingCoupon(false)
        return
      }
      // Only apply coupons that have a positive discount preview from the server
      if (result.discount_amount === null || Number(result.discount_amount || 0) <= 0) {
        const msg = result.validation_message || (result.validation && result.validation.message) || 'Coupon not applicable'
        setCouponError(msg)
        toast.error(msg)
        setIsApplyingCoupon(false)
        return
      }
      setAppliedCoupon(result)
      try{ localStorage.setItem('applied_coupon_v1', JSON.stringify(result)) }catch(e){}
      refresh()
      toast.success('Coupon applied successfully!')
    } catch (error) {
      // Log full error for debugging
      console.error('applyCoupon failed', error)
      try { console.debug && console.debug('Cart.applyCoupon: caught error', error) } catch(e) {}
      // If server included coupon metadata (valid_from/valid_to) or validation message, show friendly message
      let msg = (error && (error.data && (error.data.message || error.data.validation?.message || error.data.validation_message))) ? (error.data.message || error.data.validation?.message || error.data.validation_message) : (error && error.message) ? error.message : 'Invalid coupon code'
      try {
        const c = error && error.data && error.data.coupon
        if (c && msg === 'Coupon not yet valid' && c.valid_from) {
          // convert server ISO timestamp to local string
          const dt = new Date(c.valid_from)
          const local = isNaN(dt.getTime()) ? c.valid_from : dt.toLocaleString()
          msg = `Coupon not yet valid — starts at ${local}`
        }
        if (c && msg === 'Coupon expired' && c.valid_to) {
          const dt2 = new Date(c.valid_to)
          const local2 = isNaN(dt2.getTime()) ? c.valid_to : dt2.toLocaleString()
          msg = `Coupon expired on ${local2}`
        }
      } catch (e) {
        // ignore
      }

      setCouponError(msg)
      toast.error(msg)
    } finally {
      setIsApplyingCoupon(false)
    }
  }

  const removeCoupon = async () => {
    try {
      await api.removeCoupon(cart.cart_id)
      setAppliedCoupon(null)
      setCouponCode('')
      try{ localStorage.removeItem('applied_coupon_v1') }catch(e){}
      refresh()
      toast.success('Coupon removed')
    } catch (error) {
      console.error('Failed to remove coupon', error)
      toast.error('Failed to remove coupon')
    }
  }

  // Debug cart state - check what we're actually getting
  console.log('Cart debug:', { 
    cart, 
    isInitialLoading, 
    cartItems: cart?.items, 
    itemsLength: cart?.items?.length,
    cartKeys: cart ? Object.keys(cart) : 'no cart',
    itemsArray: Array.isArray(cart?.items),
    itemsUndefined: typeof cart?.items === 'undefined',
    itemsEmpty: cart?.items?.length === 0
  })

  // Simple logic: loading vs loaded
  const isCartLoading = isInitialLoading || !cart || !Array.isArray(cart.items)
  const hasItems = cart && Array.isArray(cart.items) && cart.items.length > 0

  // Show loading skeleton if still loading OR if cart items is not properly loaded
  if (isCartLoading) {
    return <CartPageSkeleton />
  }

  // If we have items, continue to render them below
  // Only show empty state if cart is definitely loaded and has zero items
  if (!hasItems && cart && Array.isArray(cart.items) && cart.items.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Shopping Cart' }]} />
          
          <div className="text-center py-16">
            <div className="w-32 h-32 mx-auto mb-6 bg-gray-200 rounded-full flex items-center justify-center">
              <div className="text-4xl">🛒</div>
            </div>
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Your cart is empty</h2>
            <p className="text-lg text-gray-600 mb-8 max-w-md mx-auto">
              Looks like you haven't added anything to your cart yet. Start shopping to discover amazing products!
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link 
                to="/products" 
                className="inline-flex items-center justify-center px-8 py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
              >
                <ArrowLeft size={20} className="mr-2" />
                Continue Shopping
              </Link>
              <Link 
                to="/categories" 
                className="inline-flex items-center justify-center px-8 py-3 border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition-colors"
              >
                Browse Categories
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Shopping Cart' }]} />
        
        {/* Mobile Header */}
        <div className="lg:hidden mb-6">
          <div className="bg-white rounded-xl shadow-sm p-6">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              Shopping Cart ({(cart?.items?.length || 0)} {(cart?.items?.length || 0) === 1 ? 'item' : 'items'})
            </h1>
            <div className="flex items-center text-sm text-gray-600">
              <Truck size={16} className="mr-1" />
              <span>Free shipping on orders over ₹500</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
          {/* Cart Items - Main Content */}
          <div className="lg:w-2/3">
            {/* Desktop Header */}
            <div className="hidden lg:block bg-white rounded-xl shadow-sm p-6 mb-6">
              <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-gray-900">
                  Shopping Cart ({(cart?.items?.length || 0)} {(cart?.items?.length || 0) === 1 ? 'item' : 'items'})
                </h1>
                <Link 
                  to="/products" 
                  className="inline-flex items-center text-indigo-600 hover:text-indigo-700 font-medium"
                >
                  <ArrowLeft size={18} className="mr-2" />
                  Continue Shopping
                </Link>
              </div>
            </div>

            {/* Cart Items List */}
            <div className="space-y-4">
              {(groupedItems || []).map(group => {
                const item = group.items[0]
                const displayQty = group.qty
                const key = group.key
                return (
                  <div key={key} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="p-4 sm:p-6">
                    <div className="flex flex-col sm:flex-row gap-4">
                      {/* Product Image */}
                      <div className="flex-shrink-0 relative">
                        <div className="relative">
                          {typeof getItemStock(item) !== 'undefined' && Number(getItemStock(item)) <= 0 && (
                            <div className="absolute inset-0 bg-black bg-opacity-60 z-10 flex items-center justify-center">
                              <span className="text-white text-sm font-medium bg-red-600 px-2 py-1 rounded">Out of stock</span>
                            </div>
                          )}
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
                            className="w-20 h-20 sm:w-24 sm:h-24 object-cover rounded-lg border border-gray-200"
                            onError={(e) => {
                              try{ 
                                const baseUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
                                e.target.src = `${baseUrl}/uploads/products/placeholder_100.jpg` 
                              }catch(_){}
                            }}
                          />
                        </div>
                      </div>

                      {/* Product Details */}
                      <div className="flex-grow min-w-0">
                        <Link 
                          to={`/products/${getProductSlug(item)}`}
                          className="block font-semibold text-lg text-gray-900 hover:text-indigo-600 transition-colors mb-1 line-clamp-2"
                        >
                          {getProductTitle(item)}
                        </Link>

                        {/* Variant Attributes */}
                        {(() => {
                          const label = getAttributeSummary(item)
                          return label ? (
                            <div className="text-sm text-gray-600 mb-2">
                              <span className="bg-gray-100 px-2 py-1 rounded-md">{label}</span>
                            </div>
                          ) : null
                        })()}

                        {/* Price - Mobile */}
                        <div className="sm:hidden mb-3">
                          {(() => {
                            const itemRateRaw = item.variant?.tax_rate ?? item.product?.tax_rate ?? item.tax_rate ?? item.tax_percent ?? 0
                            const itemRateNum = Number(itemRateRaw)
                            const itemRate = (itemRateNum > 0 && itemRateNum < 1) ? itemRateNum * 100 : itemRateNum
                            const amount = Number(item.price_at_add || 0) * displayQty
                            const baseTotal = itemRate ? Math.round(amount / (1 + (itemRate/100))) : Math.round(amount)
                            const itemTaxAmount = amount - baseTotal
                            const unitExcl = displayQty ? Math.round(baseTotal / displayQty) : Math.round(baseTotal)
                            return (
                              <div>
                                <div className="text-xl font-bold text-gray-900">₹{amount.toLocaleString()}</div>
                                <div className="text-sm text-gray-600">₹{unitExcl.toLocaleString()} each</div>
                                {itemTaxAmount > 0 && (
                                  <div className="text-sm text-gray-600 mt-1">Tax: ₹{itemTaxAmount.toFixed(0)} ({itemRate}%)</div>
                                )}
                              </div>
                            )
                          })()}
                        </div>

                        {/* Stock Status */}
                        <div className={`inline-flex items-center text-sm px-2 py-1 rounded-full ${
                          (typeof getItemStock(item) === 'undefined') ? 'bg-gray-100 text-gray-800' : (getItemStock(item) > 10 ? 'bg-green-100 text-green-800' : (getItemStock(item) > 0 ? 'bg-orange-100 text-orange-800' : 'bg-red-100 text-red-800'))
                        }`}>
                          <div className="w-2 h-2 rounded-full mr-2 bg-current"></div>
                          {(typeof getItemStock(item) === 'undefined') ? 'Availability unknown' : (getItemStock(item) > 10 ? 'In Stock' : (getItemStock(item) > 0 ? `Only ${getItemStock(item)} left` : 'Out of Stock'))}
                        </div>
                      </div>

                      {/* Price & Actions - Desktop */}
                      <div className="hidden sm:flex flex-col items-end justify-between min-w-[140px]">
                          <div className="text-right">
                          {(() => {
                            const itemRateRaw = item.variant?.tax_rate ?? item.product?.tax_rate ?? item.tax_rate ?? item.tax_percent ?? 0
                            const itemRateNum = Number(itemRateRaw)
                            const itemRate = (itemRateNum > 0 && itemRateNum < 1) ? itemRateNum * 100 : itemRateNum
                            const amount = Number(item.price_at_add || 0) * displayQty
                            const baseTotal = itemRate ? Math.round(amount / (1 + (itemRate/100))) : Math.round(amount)
                            const itemTaxAmount = amount - baseTotal
                            const unitExcl = displayQty ? Math.round(baseTotal / displayQty) : Math.round(baseTotal)
                            return (
                              <div>
                                <div className="text-xl font-bold text-gray-900 mb-1">₹{amount.toLocaleString()}</div>
                                <div className="text-sm text-gray-600">₹{unitExcl.toLocaleString()} each</div>
                                {itemTaxAmount > 0 && (
                                  <div className="text-sm text-gray-600 mt-1">Tax: ₹{itemTaxAmount.toFixed(0)} ({itemRate}%)</div>
                                )}
                              </div>
                            )
                          })()}
                        </div>

                        {/* Remove Button - Desktop */}
                         <button
                           onClick={() => removeGroup(group)}
                           disabled={removingItems.has(group.key)}
                           title="Remove items"
                           aria-busy={removingItems.has(group.key)}
                           className="inline-flex items-center px-3 py-2 border border-red-200 text-red-600 hover:bg-red-50 rounded-md text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                         >
                           {removingItems.has(group.key) ? (
                             <Loader size={16} className="mr-2 animate-spin" />
                           ) : (
                             <Trash2 size={16} className="mr-2" />
                           )}
                           <span className="whitespace-nowrap">{removingItems.has(group.key) ? 'Removing' : 'Remove'}</span>
                         </button>
                      </div>
                    </div>

                    {/* Quantity Controls & Remove - Bottom Row */}
                    <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
                      {/* Quantity Controls */}
                          <div className="flex items-center gap-3">
                        <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden">
                          <button
                            onClick={() => updateGroupQuantity(group, displayQty - 1)}
                            disabled={qtyUpdatingItems.has(group.key) || displayQty <= 1}
                            aria-label="Decrease quantity"
                            title="Decrease quantity"
                            className="w-10 h-10 flex items-center justify-center bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
                          >
                            <Minus size={16} />
                          </button>

                          <span className="w-12 min-w-[48px] text-center font-medium text-gray-900">
                            {qtyUpdatingItems.has(group.key) ? (
                              <Loader size={16} className="mx-auto animate-spin" />
                            ) : (
                              displayQty
                            )}
                          </span>

                            <button
                            onClick={() => updateGroupQuantity(group, displayQty + 1)}
                            disabled={qtyUpdatingItems.has(group.key) || (typeof getItemStock(item) !== 'undefined' && getItemStock(item) <= displayQty)}
                            aria-label="Increase quantity"
                            title="Increase quantity"
                            className="w-10 h-10 flex items-center justify-center bg-white text-indigo-600 hover:bg-indigo-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
                          >
                            <Plus size={16} />
                          </button>
                        </div>
                      </div>

                      {/* Remove Button - Mobile */}
                        <button
                          onClick={() => removeGroup(group)}
                          disabled={removingItems.has(group.key)}
                          title="Remove item(s)"
                          aria-busy={removingItems.has(group.key)}
                          className="sm:hidden w-full inline-flex items-center justify-center px-3 py-3 border border-red-200 text-red-600 hover:bg-red-50 rounded-md text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          {removingItems.has(group.key) ? (
                            <Loader size={16} className="mr-2 animate-spin" />
                          ) : (
                            <Trash2 size={16} className="mr-2" />
                          )}
                          <span className="whitespace-nowrap">Remove</span>
                        </button>
                    </div>
                  </div>
                </div>
              )
            })}
            </div>

            {/* Trust Badges - Mobile */}
            <div className="lg:hidden mt-6 bg-white rounded-xl shadow-sm p-6">
              <div className="grid grid-cols-2 gap-4 text-center">
                <div className="flex flex-col items-center">
                  <Truck size={24} className="text-green-600 mb-2" />
                  <div className="text-sm font-medium text-gray-900">Free Shipping</div>
                  <div className="text-xs text-gray-600">Over ₹500</div>
                </div>
                <div className="flex flex-col items-center">
                  <RotateCcw size={24} className="text-blue-600 mb-2" />
                  <div className="text-sm font-medium text-gray-900">Easy Returns</div>
                  <div className="text-xs text-gray-600">30 Days</div>
                </div>
                <div className="flex flex-col items-center">
                  <Shield size={24} className="text-purple-600 mb-2" />
                  <div className="text-sm font-medium text-gray-900">Secure Payment</div>
                  <div className="text-xs text-gray-600">100% Safe</div>
                </div>
                <div className="flex flex-col items-center">
                  <Phone size={24} className="text-orange-600 mb-2" />
                  <div className="text-sm font-medium text-gray-900">24/7 Support</div>
                  <div className="text-xs text-gray-600">Always Here</div>
                </div>
              </div>
            </div>
          </div>

          {/* Order Summary */}
          <div className="lg:w-1/3">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 sticky top-6">
              {/* Order Summary Header */}
              <div className="p-6 border-b border-gray-200">
                <h3 className="text-xl font-bold text-gray-900">Order Summary</h3>
              </div>

              {/* Free Shipping Progress */}
              {subtotal < freeShippingThreshold && (
                <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-200">
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="font-medium text-gray-700">Free shipping</span>
                    <span className="text-gray-600">₹{(freeShippingThreshold - subtotal).toLocaleString()} away</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-gradient-to-r from-green-400 to-green-500 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${progressToFreeShipping}%` }}
                    ></div>
                  </div>
                </div>
              )}

              {/* Price Breakdown */}
              <div className="p-6 space-y-4">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal ({cart.items.length} items)</span>
                  <span className="font-medium">₹{subtotal.toLocaleString()}</span>
                </div>
                
                {appliedCoupon && (
                  <div className="flex justify-between text-green-600">
                    <span className="flex items-center">
                      <Tag size={14} className="mr-1" />
                      Discount ({appliedCoupon.code})
                    </span>
                    <span className="font-medium">-₹{discount.toLocaleString()}</span>
                  </div>
                )}

                <div className="flex justify-between text-gray-600">
                  <span>Shipping</span>
                  <span className="font-medium">
                    {shipping === 0 ? (
                      <span className="text-green-600">FREE</span>
                    ) : (
                      `₹${shipping}`
                    )}
                  </span>
                </div>

                {productTaxLines && productTaxLines.length > 0 && (
                  <div className="mb-2">
                    <div className="text-sm text-gray-700 font-medium mb-1">Tax by product</div>
                    <div className="space-y-1">
                      {productTaxLines.map(line => (
                        <div key={line.key} className="flex justify-between text-gray-600 text-sm">
                          <span>{line.label} {line.qty > 1 ? `(${line.qty})` : ''}</span>
                          <span>₹{Number(line.amt || 0).toFixed(2)} {line.rate ? `(${line.rate}%)` : ''}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {Object.keys(taxBreakdown).length > 0 ? (
                  <div className="space-y-2">
                    <div className="text-sm text-gray-700 font-medium mb-1">Tax totals by rate</div>
                    {Object.entries(taxBreakdown).map(([rate, amt]) => (
                      <div key={rate} className="flex justify-between text-gray-600">
                        <span>Tax ({rate}%)</span>
                        <span className="font-medium">₹{Number(amt || 0).toFixed(2)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between text-gray-600 font-medium border-t pt-2">
                      <span>Total Tax</span>
                      <span>₹{tax.toFixed(2)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-between text-gray-600">
                    <span>Tax</span>
                    <span className="font-medium">₹{tax.toFixed(2)}</span>
                  </div>
                )}

                <div className="border-t border-gray-200 pt-4">
                  <div className="flex justify-between text-lg font-bold text-gray-900">
                    <span>Total</span>
                    <span>₹{total.toLocaleString()}</span>
                  </div>
                  <div className="text-sm text-gray-500 mt-1">Inclusive of all taxes</div>
                </div>
              </div>

              {/* Coupon Section */}
              <div className="px-6 pb-6">
                {!appliedCoupon ? (
                  <div>
                    <div className="flex flex-col sm:flex-row gap-2 mb-3">
                      <input
                        type="text"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        placeholder="Enter coupon code"
                        className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      />
                      <button
                        onClick={applyCoupon}
                        disabled={!couponCode.trim() || isApplyingCoupon}
                        className="w-full sm:w-auto px-6 py-3 bg-gray-800 text-white font-medium rounded-lg hover:bg-gray-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-center"
                      >
                        {isApplyingCoupon ? (
                          <Loader size={18} className="animate-spin mx-auto" />
                        ) : (
                          'Apply'
                        )}
                      </button>
                    </div>
                    {couponError && (
                      <div className="text-red-600 text-sm bg-red-50 p-2 rounded">{couponError}</div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-between bg-green-50 p-4 rounded-lg border border-green-200">
                    <div className="flex items-center">
                      <Tag size={16} className="text-green-600 mr-2" />
                      <div>
                        <div className="text-green-800 font-medium">{appliedCoupon.code}</div>
                        <div className="text-green-700 text-sm">{appliedCoupon.description}</div>
                      </div>
                    </div>
                    <button
                      onClick={removeCoupon}
                      className="text-green-800 hover:text-green-900 text-sm font-medium"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              {/* Checkout Button */}
              <div className="px-6 pb-6">
                <Link 
                  to="/checkout" 
                  className="block w-full text-center px-8 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-lg hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
                >
                  Proceed to Checkout
                </Link>
              </div>

              {/* Security & Trust - Desktop */}
              <div className="hidden lg:block px-6 pb-6">
                <div className="border-t border-gray-200 pt-6">
                  <div className="flex items-center justify-center gap-6 text-sm text-gray-600 mb-3">
                    <div className="flex items-center">
                      <Shield size={16} className="mr-1" />
                      <span>Secure Checkout</span>
                    </div>
                    <div className="flex items-center">
                      <Truck size={16} className="mr-1" />
                      <span>Free Returns</span>
                    </div>
                  </div>
                  <div className="text-center text-xs text-gray-500">
                    🔒 Your payment information is encrypted and secure
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}