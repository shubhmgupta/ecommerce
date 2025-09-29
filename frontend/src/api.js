const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api'

// Simple in-memory cache with TTL to avoid repeated network roundtrips
const _cache = new Map()
function cacheSet(key, value, ttlSeconds = 30){
  const expiresAt = Date.now() + (ttlSeconds * 1000)
  _cache.set(key, { value, expiresAt })
}
function cacheGet(key){
  const e = _cache.get(key)
  if (!e) return null
  if (Date.now() > e.expiresAt){
    _cache.delete(key)
    return null
  }
  return e.value
}
export function clearCache(key){ if (key) _cache.delete(key); else _cache.clear() }

function getSessionId(){
  try{
    let s = localStorage.getItem('session_id')
    if (!s){
      s = Date.now().toString(36) + Math.random().toString(36).slice(2,10)
      localStorage.setItem('session_id', s)
    }
    return s
  }catch(e){
    return null
  }
}

async function request(path, opts = {}) {
  const url = API_BASE + path
  opts = opts || {}
  opts.headers = opts.headers || {}

  // If there's no Authorization header, ensure guest session id is sent for session-based endpoints
  // If there's no Authorization header, try to attach saved token (persisted login)
  if (!opts.headers['Authorization'] && !opts.headers['authorization']) {
    try {
      const t = localStorage.getItem('token')
      if (t) {
        opts.headers['Authorization'] = 'Bearer ' + t
      } else {
        const sid = getSessionId()
        if (sid) opts.headers['X-Session-Id'] = sid
      }
    } catch (e) {
      const sid = getSessionId()
      if (sid) opts.headers['X-Session-Id'] = sid
    }
  }

  const res = await fetch(url, opts)
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    try{
      // convert headers to plain object (some headers may be a Headers instance)
      let loggedHeaders = opts.headers || {}
      try {
        // if it's a Headers instance, convert to plain object
        if (typeof Headers !== 'undefined' && loggedHeaders instanceof Headers) {
          const tmp = {}
          for (const [k,v] of loggedHeaders.entries()) tmp[k] = v
          loggedHeaders = tmp
        }
      } catch(e) {
        // ignore
      }
      const errObj = { url, status: res.status, body: data, headers: loggedHeaders }
      // Log a stringified copy so it's easy to copy/paste from console
      console.error('API request failed', JSON.stringify(errObj, null, 2))
      // Also keep original object for interactive inspection
      console.error('API request failed (object)', errObj)
    }catch(e){}
    throw { status: res.status, data }
  }
  // If this was a mutating request that touched categories, invalidate the categories cache
  try {
    const method = (opts.method || 'GET').toUpperCase()
    if (['POST','PUT','DELETE'].includes(method) && path && path.toLowerCase().includes('/categories')) {
      try { clearCache('categories') } catch(e) { /* ignore */ }
    }
  } catch(e) {}

  return data
}

// export request so other modules can call it directly for admin actions
export { request }

export const productsList = async (opts = {}) => {
  const cacheKey = 'productsList'
  if (!opts.force) {
    const cached = cacheGet(cacheKey)
    if (cached) return cached
  }
  const res = await request('/products')
  const payload = (res && res.data) ? res.data : res
  cacheSet(cacheKey, payload, opts.ttl || 30)
  return payload
}

export const getCategories = async (opts = {}) => {
  const cacheKey = 'categories'
  if (!opts.force) {
    const cached = cacheGet(cacheKey)
    if (cached) return cached
  }
  const res = await request('/categories')
  cacheSet(cacheKey, res, opts.ttl || 60)
  return res
}

export const productDetail = (id) => request(`/products/${id}`)

export const getCart = () => request('/cart')
export const addCartItem = (payload) => request('/cart/items', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
export const removeCartItem = (id) => request(`/cart/items/${id}`, { method: 'DELETE' })
export const updateCartItem = (id, payload) => request(`/cart/items/${id}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })

export const checkout = (payload, token) => request('/checkout', { method: 'POST', headers: {'Content-Type':'application/json', ...(token?{'Authorization':'Bearer '+token}:{})}, body: JSON.stringify(payload) })

// Validate coupon code against backend and compute discount amount for UI preview.
// This fetches the coupon resource from the backend, then applies the same
// discount rules as the server to produce a `discount_amount` field using
// the provided `subtotal` so the frontend can show an estimate.
export const applyCoupon = async (code, cartId, subtotal = 0) => {
  if (!code) throw { status: 400, data: { message: 'Missing coupon code' } }
  // backend exposes a public GET /coupons/{code} which returns coupon data
  const coupon = await request(`/coupons/${encodeURIComponent(code)}`)
  // coupon may be returned directly or wrapped in data; normalize
  const c = (coupon && coupon.data) ? coupon.data : coupon

  if (!c) throw { status: 404, data: { message: 'Coupon not found' } }

  // Basic validation mirrors server-side checks (valid_from/valid_to/min_order_amount)
  try {
    const now = new Date()
    if (c.valid_from && new Date(c.valid_from) > now) throw { status: 400, data: { message: 'Coupon not yet valid' } }
    if (c.valid_to && new Date(c.valid_to) < now) throw { status: 400, data: { message: 'Coupon expired' } }
    if (c.min_order_amount && Number(subtotal || 0) < Number(c.min_order_amount)) throw { status: 400, data: { message: 'Order does not meet coupon minimum' } }
  } catch (e) {
    // rethrow structured errors
    if (e && e.status) throw e
    throw { status: 400, data: { message: 'Coupon validation failed' } }
  }

  // compute discount similar to server: percentage or flat, respecting max_discount_amount
  let discount = 0
  if (c.discount_type === 'percentage') {
    discount = Math.min(Number(c.max_discount_amount ?? Number.MAX_SAFE_INTEGER), (Number(subtotal || 0) * (Number(c.discount_value || 0) / 100)))
  } else {
    discount = Math.min(Number(c.max_discount_amount ?? Number.MAX_SAFE_INTEGER), Number(c.discount_value || 0))
  }
  discount = Math.round((discount + Number.EPSILON) * 100) / 100

  return { ...c, discount_amount: discount }
}

export const removeCoupon = async (cartId) => {
  // No server-side cart coupon endpoint exists; just resolve so frontend can clear UI state.
  return { message: 'ok' }
}

export const login = (payload) => request('/login', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
export const register = (payload) => request('/register', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })

export const adminProducts = (token) => request('/admin/products', { headers: {'Authorization':'Bearer '+token} })

export default { productsList, getCategories, productDetail, getCart, addCartItem, removeCartItem, checkout, login, register, adminProducts, request }
