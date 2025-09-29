import { createContext, useContext, useEffect, useState } from 'react'
import * as api from '../api'
import toast from 'react-hot-toast'
import { useAuth } from './AuthContext'

const CartContext = createContext()

export function CartProvider({children}){
  const { token, user } = useAuth()
  const [cart, setCart] = useState({items:[]})

  const GUEST_CART_KEY = 'guest_cart_v1'

  // Load initial cart depending on auth state
  useEffect(()=>{
    let cancelled = false
    const load = async () => {
      if (token) {
        try{
          // if a guest cart exists, merge it into the server cart
          const raw = localStorage.getItem(GUEST_CART_KEY)
          if (raw) {
            try{
              const guest = JSON.parse(raw)
              if (guest && Array.isArray(guest.items) && guest.items.length) {
                // sequentially add guest items to server cart
                for (const gi of guest.items) {
                  try{
                    // map guest item shape to API payload
                    const payload = { product_id: gi.product_id, variant_id: gi.variant_id, qty: gi.qty || 1, price_at_add: gi.price_at_add }
                    await api.addCartItem(payload)
                  }catch(e){ /* continue merging others even if one fails */ }
                }
                // clear guest cart after attempting merge
                try{ localStorage.removeItem(GUEST_CART_KEY) }catch(e){}
              }
            }catch(e){ /* ignore parse errors */ }
          }
          const d = await api.getCart()
          if (!cancelled) setCart(d)
        }catch(e){ if (!cancelled) setCart({items:[]}) }
      } else {
        try{
          const raw = localStorage.getItem(GUEST_CART_KEY)
          const parsed = raw ? JSON.parse(raw) : {items:[]}
          if (!cancelled) setCart(parsed)
        }catch(e){ if (!cancelled) setCart({items:[]}) }
      }
    }
    load()
    return ()=>{ cancelled = true }
  },[token])

  const refresh = async () => {
    try{
      const storedToken = (() => { try { return localStorage.getItem('token') } catch(e){ return null } })()
      if (storedToken) {
        try{
          const d = await api.getCart()
          // normalize shape
          const normalized = (d && d.items) ? d : (d && d.data) ? d.data : { items: (Array.isArray(d) ? d : []) }
          setCart(normalized)
          return normalized
        }catch(e){ console.error('refresh: getCart failed', e); return null }
      }
      const raw = localStorage.getItem(GUEST_CART_KEY)
      const parsed = raw ? JSON.parse(raw) : {items:[]}
      setCart(parsed)
      return parsed
    }catch(e){ console.error('refresh failed', e); setCart({items:[]}); return null }
  }

  // Persist guest cart helper
  const persistGuestCart = (c) => {
    try{ localStorage.setItem(GUEST_CART_KEY, JSON.stringify(c)) }catch(e){}
  }

  // Optimistic add: update local cart state immediately and then call API for authenticated users.
  // Guest users will have their cart persisted to localStorage only.
  const addItemOptimistic = async (payload) => {
    // create a temporary cart item id for UI
    const tempId = 'temp-' + Date.now().toString(36)
    // normalize guest item shape to mirror server cart item shape as much as possible
    const newItem = {
      cart_item_id: tempId,
      product_id: payload.product_id,
      variant_id: payload.variant_id,
      qty: payload.qty || payload.quantity || 1,
      price_at_add: payload.price_at_add || payload.price || 0,
      product_name: payload.product_name || payload.product_name || '',
      // include a minimal nested variant object so other code that expects item.variant works
      variant: payload.variant || (payload.variant_id ? { variant_id: payload.variant_id } : undefined),
      // include a minimal product object when available to keep UI consistent
      product: payload.product || (payload.product_id ? { product_id: payload.product_id, name: payload.product_name || '' } : undefined),
      // do not set stock_quantity for guest items (leave undefined) to avoid treating missing data as out-of-stock
    }

    // optimistic UI update
    setCart(c => {
      // for guests, try to merge with existing same product+variant
      const items = Array.isArray(c?.items) ? [...c.items] : []
      if (!token && newItem.variant_id) {
        const existingIndex = items.findIndex(i => String(i.product_id) === String(newItem.product_id) && String(i.variant_id ?? '') === String(newItem.variant_id ?? ''))
        if (existingIndex >= 0) {
          items[existingIndex] = { ...items[existingIndex], qty: Number(items[existingIndex].qty || 0) + Number(newItem.qty || 1) }
        } else {
          items.push(newItem)
        }
      } else {
        items.push(newItem)
      }
      const nc = { ...(c||{}), items }
      // persist for guests
      if (!token) persistGuestCart(nc)
      return nc
    })

    // re-read token from storage to avoid stale closure values
    const storedToken = (() => { try { return localStorage.getItem('token') } catch(e){ return null } })()
    if (storedToken) {
                    try{
                      const res = await api.addCartItem(payload)
                      console.debug('addItemOptimistic: api.addCartItem response', res)
                      // after success, refresh to get authoritative cart from server
                      await refresh()
                      toast.success('Added to cart')
                      return res
                    }catch(e){
                      console.error('addItemOptimistic: api.addCartItem failed', e)
                      const msg = (e && e.data && (e.data.message || (e.data.errors && JSON.stringify(e.data.errors)))) ? (e.data.message || JSON.stringify(e.data.errors)) : 'Failed to add to cart'
                      toast.error(msg)
                      // rollback by refreshing
                      await refresh()
                      throw e
                    }
    }

    // Guest path: resolve immediately with local item
    return Promise.resolve({ local: true, item: newItem })
  }

  const removeItemOptimistic = async (cartItemId) => {
    // remove from UI immediately
    setCart(c => {
      const nc = ({ ...(c||{}), items: (c.items||[]).filter(i => i.cart_item_id !== cartItemId) })
      if (!token) persistGuestCart(nc)
      return nc
    })

    const storedToken2 = (() => { try { return localStorage.getItem('token') } catch(e){ return null } })()
    if (storedToken2) {
      try{
        await api.removeCartItem(cartItemId)
        toast.success('Removed from cart')
      }catch(e){
        console.error('removeItemOptimistic: api.removeCartItem failed', e)
        const msg = (e && e.data && (e.data.message || (e.data.errors && JSON.stringify(e.data.errors)))) ? (e.data.message || JSON.stringify(e.data.errors)) : 'Failed to remove from cart'
        toast.error(msg)
        // rollback by refreshing authoritative cart
        await refresh()
        throw e
      }
      return
    }

    return Promise.resolve({ local: true })
  }

  return <CartContext.Provider value={{cart,refresh,setCart,addItemOptimistic,removeItemOptimistic}}>{children}</CartContext.Provider>
}

export const useCart = () => useContext(CartContext)
