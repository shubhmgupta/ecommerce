const RAW_API_URL = import.meta.env.VITE_API_URL || '';
// Normalize incoming VITE_API_URL so callers can provide either the host or a path.
// Accepts: https://api.sbngiem.com, https://api.sbngiem.com/, https://api.sbngiem.com/api, https://api.sbngiem.com/api/public
// Produces API_BASE like: https://api.sbngiem.com
const API_BASE = String(RAW_API_URL).replace(/\/+$/,'').replace(/\/api(\/public)?$/i, '')
// API_ROOT is the authoritative prefix used by request() when building URLs.
// On local development servers (localhost/127.0.0.1) Laravel's built-in server serves the public folder
// at the root so the API lives under '/api'. For most shared hosts the Laravel public folder may be
// exposed under a '/public' path, so we default to '/api/public' for non-local hosts.
const isLocalHost = /localhost|127\.0\.0\.1/.test(API_BASE)
const API_ROOT = API_BASE + '/public/api'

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
  // build request URL against the canonical API root (API_ROOT)
  // path is expected to start with '/'
  const url = (path && path.startsWith('/')) ? (API_ROOT + path) : (API_ROOT + '/' + path)
  opts = opts || {}
  opts.headers = opts.headers || {}
  // Send cookies/credentials to the API by default. Callers can override by passing opts.credentials.
  if (typeof opts.credentials === 'undefined') opts.credentials = 'include'
  // Ensure backend returns JSON for API errors (avoids HTML redirect pages from auth middleware)
  if (!opts.headers['Accept'] && !opts.headers['accept']) {
    opts.headers['Accept'] = 'application/json'
  }
  const silent = Boolean(opts.silent)
  // remove our custom flag so it doesn't get sent as a header accidentally
  if (opts.silent) delete opts.silent

  // If Authorization header is missing or empty, attach saved token (persisted login) or guest session id.
  // Some callers mistakenly set Authorization: '' which prevents us from attaching the real token; treat empty as missing.
  const existingAuth = opts.headers['Authorization'] || opts.headers['authorization']
  if (!existingAuth) {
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

  let res
  try {
    res = await fetch(url, opts)
  } catch (e) {
    // Network-level error (server down, CORS blocking, DNS, IPv6/IPv4 localhost mismatch, etc.)
    try{
      console.error('API request network error', { url, message: e && e.message, headers: opts.headers })
    }catch(_){ }

    // If the URL contains 'localhost', some environments (browser resolving to ::1) may fail while 127.0.0.1 works.
    // Try a single retry replacing 'localhost' with '127.0.0.1' unless we've already tried.
    try{
      if (url.includes('localhost') && !opts._tried_ipv4) {
        const altUrl = url.replace('localhost', '127.0.0.1')
        try {
          // mark tried to avoid loops
          opts._tried_ipv4 = true
          const altRes = await fetch(altUrl, opts)
          const altData = await altRes.json().catch(() => null)
          if (!altRes.ok) {
            // if alt fails, log and throw original network error
            console.error('API retry to 127.0.0.1 failed', { altUrl, status: altRes.status, body: altData })
            throw { network: true, message: e && e.message }
          }
          res = altRes
          // replace data for downstream handling
          Object.defineProperty(res, '_fetched_with_alt', { value: true })
          // continue normal processing below by falling through
        } catch (altErr) {
          // fallback: rethrow original network error if retry also fails
          throw { network: true, message: e && e.message }
        }
      } else {
        throw { network: true, message: e && e.message }
      }
    } catch (finalErr) {
      throw finalErr
    }
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    // Handle rate limiting with exponential backoff
    if (res.status === 429 && !opts._retry_count) {
      const retryAfter = res.headers.get('Retry-After') || '2';
      const delay = Math.min(parseInt(retryAfter) * 1000, 5000); // Max 5 seconds
      
      await new Promise(resolve => setTimeout(resolve, delay));
      
      // Retry once with exponential backoff
      opts._retry_count = 1;
      return request(path, opts);
    }
    
    try{
      if (!silent) {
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
        // Special handling for rate limiting
        if (res.status === 429) {
          console.warn('API rate limit exceeded - consider reducing request frequency', errObj);
        } else {
          // Log a stringified copy so it's easy to copy/paste from console
          console.error('API request failed', JSON.stringify(errObj, null, 2))
          // Also keep original object for interactive inspection
          console.error('API request failed (object)', errObj)
        }
      }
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

// Export API root constants so other modules can build full URLs reliably
export { API_BASE, API_ROOT }

export const productsList = async (queryString = '', opts = {}) => {
  const url = queryString ? `/products?${queryString}` : '/products'
  const cacheKey = `productsList_${queryString}`
  if (!opts.force) {
    const cached = cacheGet(cacheKey)
    if (cached) return cached
  }
  const res = await request(url)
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

export const getAttributes = async (opts = {}) => {
  const cacheKey = 'attributes'
  if (!opts.force) {
    const cached = cacheGet(cacheKey)
    if (cached) return cached
  }
  const res = await request('/attributes')
  cacheSet(cacheKey, res, opts.ttl || 300) // Cache for 5 minutes since attributes change rarely
  return res
}

export const getBanners = async (opts = {}) => {
  const cacheKey = 'banners'
  if (!opts.force) {
    const cached = cacheGet(cacheKey)
    if (cached) return cached
  }
  const res = await request('/banners')
  const payload = (res && res.data) ? res.data : res
  cacheSet(cacheKey, payload, opts.ttl || 60)
  return payload
}

export const productDetail = (id) => request(`/products/${id}`)

export const getCart = () => request('/cart')
export const addCartItem = (payload) => request('/cart/items', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
export const removeCartItem = (id) => request(`/cart/items/${id}`, { method: 'DELETE' })
export const updateCartItem = (id, payload) => request(`/cart/items/${id}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })

export const checkout = (payload, token) => request('/checkout', { method: 'POST', headers: {'Content-Type':'application/json', ...(token?{'Authorization':'Bearer '+token}:{})}, body: JSON.stringify(payload) })

export const getUserAddresses = async () => {
  try{
    // Use the correct endpoint directly - /addresses is the authenticated route
    const response = await request('/addresses')
    return response?.data || response || []
  }catch(e){
    console.warn('Failed to fetch user addresses:', e)
    // If endpoint doesn't exist or user is not authenticated, return empty addresses
    if (e && (e.status === 404 || e.status === 401)) return []
    // rethrow other errors (including network errors)
    throw e
  }
}

export const createAddress = async (payload) => {
  return request('/addresses', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
}

export const attachAddressToOrder = async (orderId, payload) => {
  return request(`/orders/${encodeURIComponent(orderId)}/addresses`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
}

// Fetch orders for the current user
export const getOrders = async () => {
  try{
    const response = await request('/orders')
    return response?.data || response || []
  }catch(e){
    console.warn('Failed to fetch user orders:', e)
    if (e && (e.status === 404 || e.status === 401)) return []
    throw e
  }
}

export const getOrder = async (id) => {
  if (!id) throw { status: 400, data: { message: 'Missing id' } }
  return request(`/orders/${encodeURIComponent(id)}`)
}

// Validate coupon code against backend and compute discount amount for UI preview.
// This fetches the coupon resource from the backend, then applies the same
// discount rules as the server to produce a `discount_amount` field using
// the provided `subtotal` so the frontend can show an estimate.
export const applyCoupon = async (code, cartId, subtotal = 0) => {
  if (!code) throw { status: 400, data: { message: 'Missing coupon code' } }

  // Fetch the coupon resource from the backend and normalize the payload
  // include auth token explicitly to ensure server returns per-user validation when user is logged in
  const headers = {}
  try {
    const t = localStorage.getItem('token')
    if (t) headers['Authorization'] = 'Bearer ' + t
  } catch (e) {}
  // Use the new authoritative validation endpoint so the server can include per-user info when Authorization present
  const qs = subtotal ? `?subtotal=${encodeURIComponent(subtotal)}` : ''
  const urlPath = `/coupons/${encodeURIComponent(code)}/validate${qs}`
  try { console.debug && console.debug('applyCoupon: request', { urlPath, headers }) } catch(e) {}
  const raw = await request(urlPath, { headers })
  const c = (raw && raw.data) ? raw.data : raw
  if (!c) throw { status: 404, data: { message: 'Coupon not found' } }

  // Small helper: robust parse -> ms (handles ISO and common MySQL DATETIME)
  const parseToMs = (v) => {
    if (!v && v !== 0) return NaN
    if (typeof v === 'number') return v
    const s = String(v).trim()
    // 1) direct parse
    let ms = Date.parse(s)
    if (!isNaN(ms)) return ms
    // 2) try replace space with T (YYYY-MM-DD HH:mm:ss -> YYYY-MM-DDTHH:mm:ss)
    const t = s.replace(' ', 'T')
    ms = Date.parse(t)
    if (!isNaN(ms)) return ms
    // 3) try append Z (assume UTC)
    ms = Date.parse(t + 'Z')
    return isNaN(ms) ? NaN : ms
  }

  const nowMs = Date.now()
  const fromMs = parseToMs(c.valid_from)
  const toMs = parseToMs(c.valid_to)

  // Prefer server-provided discount_amount (authoritative preview). Fall back to client-side calc when missing.
  let discount = null
  if (typeof c.discount_amount !== 'undefined' && c.discount_amount !== null) {
    discount = Number(c.discount_amount)
  } else if (typeof c.discount_amount === 'undefined' && c.discount_type) {
    // compute discount similar to server: percentage or flat, respecting max_discount_amount
    if (c.discount_type === 'percentage') {
      discount = Math.min(Number(c.max_discount_amount ?? Number.MAX_SAFE_INTEGER), (Number(subtotal || 0) * (Number(c.discount_value || 0) / 100)))
    } else {
      discount = Math.min(Number(c.max_discount_amount ?? Number.MAX_SAFE_INTEGER), Number(c.discount_value || 0))
    }
    discount = Math.round((discount + Number.EPSILON) * 100) / 100
  }

  // normalized coupon object for UI consumption
  const normalized = {
    ...c,
  // keep null when no server-provided preview and client couldn't compute one
  discount_amount: (typeof discount === 'number') ? discount : null,
    valid_from_ms: isNaN(fromMs) ? null : fromMs,
    valid_to_ms: isNaN(toMs) ? null : toMs,
    valid_from_iso: isNaN(fromMs) ? null : new Date(fromMs).toISOString(),
    valid_to_iso: isNaN(toMs) ? null : new Date(toMs).toISOString(),
    is_active: Boolean(c.is_active),
    min_order_amount: c.min_order_amount ? Number(c.min_order_amount) : 0,
    is_valid_now: (isNaN(fromMs) || nowMs >= fromMs) && (isNaN(toMs) || nowMs <= toMs) && (!c.min_order_amount || Number(subtotal || 0) >= Number(c.min_order_amount)),
    // include server-side validation payload when present (authoritative for user-specific checks)
    validation: c.validation || null,
    is_usable_by_user: c.validation ? Boolean(c.validation.ok) : ((isNaN(fromMs) || nowMs >= fromMs) && (isNaN(toMs) || nowMs <= toMs) && (!c.min_order_amount || Number(subtotal || 0) >= Number(c.min_order_amount)))
  }

    // whether the current authenticated user has already used this coupon (server-provided or derived)
    normalized.already_used_by_user = false
    try {
      // server-provided flag (validate endpoint) is authoritative
      if (typeof c.already_used_by_user !== 'undefined') normalized.already_used_by_user = Boolean(c.already_used_by_user)
      if (!normalized.already_used_by_user) {
        if (normalized.validation && normalized.validation.code === 'usage_per_user_reached') normalized.already_used_by_user = true
        if (typeof c.usage_per_user_remaining !== 'undefined' && c.usage_per_user_remaining === 0) normalized.already_used_by_user = true
      }
    } catch (e) {}

  // Developer-friendly, concise debug entry
  try { console.debug && console.debug('applyCoupon: normalized', { code: normalized.code, is_valid_now: normalized.is_valid_now, nowMs, valid_from_ms: normalized.valid_from_ms, valid_to_ms: normalized.valid_to_ms, min_order_amount: normalized.min_order_amount, discount_amount: normalized.discount_amount, already_used_by_user: normalized.already_used_by_user }) } catch(e) {}

  // If server validation failed or server indicates the current user already used the coupon,
  // throw an error so callers handle it uniformly and cannot accidentally apply a 0 discount.
  // Defensive retry: if we have a local token but server response didn't include per-user fields,
  // re-run the validate call forcing the Authorization header to ensure token got through.
  try {
    const localToken = (() => { try { return localStorage.getItem('token') } catch (e) { return null } })()
    if (localToken && typeof c.usage_per_user_remaining === 'undefined' && typeof c.already_used_by_user === 'undefined') {
      // attempt a retry with explicit header
      try {
        const retryRaw = await request(urlPath, { headers: { 'Authorization': 'Bearer ' + localToken } })
        const retryC = (retryRaw && retryRaw.data) ? retryRaw.data : retryRaw
        if (retryC) {
          if (typeof retryC.already_used_by_user !== 'undefined') normalized.already_used_by_user = Boolean(retryC.already_used_by_user)
          if (retryC.validation && retryC.validation.ok === false) normalized.validation = retryC.validation
          if (typeof retryC.discount_amount !== 'undefined') normalized.discount_amount = retryC.discount_amount
        }
      } catch (e) {
        // ignore retry failures; proceed to normal handling
        console.debug && console.debug('applyCoupon: retry failed', e)
      }
    }
  } catch (e) {}
  if (normalized.validation && normalized.validation.ok === false) {
    console.error && console.error('applyCoupon: server validation failed', normalized.validation)
    throw { status: 400, data: { message: normalized.validation_message || normalized.validation.message || 'Coupon cannot be applied', validation: normalized.validation, coupon: c } }
  }
  if (normalized.already_used_by_user) {
    console.error && console.error('applyCoupon: already used by user', { code: normalized.code, already_used_by_user: normalized.already_used_by_user })
    throw { status: 400, data: { message: normalized.validation_message || (normalized.validation && normalized.validation.message) || 'You have already used this coupon', validation: normalized.validation, coupon: c } }
  }

  return normalized
}

export const removeCoupon = async (cartId) => {
  // No server-side cart coupon endpoint exists; just resolve so frontend can clear UI state.
  return { message: 'ok' }
}

// Auth API endpoints
export const login = (payload) => request('/login', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
export const register = (payload) => request('/register', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
export const logout = () => request('/logout', { method: 'POST' })

// Email verification API endpoints
export const resendVerificationEmail = (payload) => request('/email/verification-notification', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
export const verifyEmail = (id, hash) => request(`/email/verify/${id}/${hash}`, { method: 'GET' })

// Password reset API endpoints
export const forgotPassword = (payload) => request('/forgot-password', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
export const resetPassword = (payload) => request('/reset-password', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })

// User profile API endpoints
export const getUserProfile = () => {
  const cached = cacheGet('user-profile')
  if (cached) return Promise.resolve(cached)
  
  return request('/profile').then(data => {
    cacheSet('user-profile', data, 300) // 5 minute cache
    return data
  })
}

export const updateUserProfile = (payload) => {
  // Clear profile cache when updating
  clearCache('user-profile')
  clearCache('user-stats')
  return request('/profile', { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
}

export const updateUserPassword = (payload) => request('/profile/password', { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })

export const getUserStats = async () => {
  try {
    const cached = cacheGet('user-stats')
    if (cached) return cached
    
    const data = await request('/profile/stats')
    cacheSet('user-stats', data, 300) // 5 minute cache
    return data
  } catch (error) {
    console.log('getUserStats failed:', error)
    throw error
  }
}
export const getAccountHealth = async () => {
  try {
    const cached = cacheGet('account-health')
    if (cached) return cached
    
    const data = await request('/profile/health')
    cacheSet('account-health', data, 300) // 5 minute cache
    return data
  } catch (error) {
    console.log('getAccountHealth failed:', error)
    throw error
  }
}

export const adminProducts = (token) => request('/admin/products', { headers: {'Authorization':'Bearer '+token} })

// Payment Methods API - User's saved payment methods
export const getPaymentMethods = () => request('/payment-methods')
export const addPaymentMethod = (payload) => request('/payment-methods', { 
  method: 'POST', 
  headers: {'Content-Type':'application/json'}, 
  body: JSON.stringify(payload) 
})
export const updatePaymentMethod = (id, payload) => request(`/payment-methods/${id}`, { 
  method: 'PUT', 
  headers: {'Content-Type':'application/json'}, 
  body: JSON.stringify(payload) 
})
export const deletePaymentMethod = (id) => request(`/payment-methods/${id}`, { method: 'DELETE' })
export const setDefaultPaymentMethod = (id) => request(`/payment-methods/${id}/default`, { method: 'PATCH' })

// Payment Options API - Available payment options for customers
export const getPaymentOptions = (amount = null) => {
  const params = amount ? `?amount=${amount}` : ''
  return request(`/payment-options${params}`)
}
export const getPaymentOptionsGrouped = (amount = null) => {
  const params = amount ? `?amount=${amount}` : ''
  return request(`/payment-options/grouped${params}`)
}
export const getPaymentOptionDetails = (id) => request(`/payment-options/${id}`)
export const calculatePaymentFees = (id, amount) => request(`/payment-options/${id}/calculate-fees`, {
  method: 'POST',
  headers: {'Content-Type':'application/json'},
  body: JSON.stringify({ amount })
})

// Transaction History API (for user's payment history)
export const getTransactionHistory = () => request('/my/payments')

// Alias for backward compatibility
export const getAvailablePaymentOptions = getPaymentOptions

// Admin Payment Options API (for admin panel)
export const adminGetPaymentOptions = () => request('/admin/payment-options')
export const adminCreatePaymentOption = (payload) => request('/admin/payment-options', {
  method: 'POST',
  headers: {'Content-Type':'application/json'},
  body: JSON.stringify(payload)
})
export const adminUpdatePaymentOption = (id, payload) => request(`/admin/payment-options/${id}`, {
  method: 'PUT',
  headers: {'Content-Type':'application/json'},
  body: JSON.stringify(payload)
})
export const adminTogglePaymentOption = (id) => request(`/admin/payment-options/${id}/toggle`, { method: 'PATCH' })
export const adminDeletePaymentOption = (id) => request(`/admin/payment-options/${id}`, { method: 'DELETE' })

// Admin Orders Management - Fetch ALL orders from ALL users across ALL time
export const adminGetAllOrders = async (page = 1, limit = 50, filters = {}) => {
  try {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
      // Ensure we get ALL orders without time restrictions
      include_all_time: 'true',
      include_all_users: 'true',
      include_historical: 'true',
      no_date_filter: 'true',
      ...filters
    })
    const response = await request(`/admin/orders?${params}`)
    return response?.data || response || { orders: [], total: 0, totalPages: 1 }
  } catch (e) {
    console.warn('Failed to fetch admin orders:', e)
    if (e && (e.status === 404 || e.status === 401)) return { orders: [], total: 0, totalPages: 1 }
    throw e
  }
}

export const adminGetOrderDetails = async (orderId) => {
  if (!orderId) throw { status: 400, data: { message: 'Missing order ID' } }
  return request(`/admin/orders/${encodeURIComponent(orderId)}`)
}

export const adminUpdateOrderStatus = async (orderId, status) => {
  if (!orderId || !status) throw { status: 400, data: { message: 'Missing order ID or status' } }
  return request(`/admin/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status })
  })
}

export const adminBulkUpdateOrderStatus = async (orderIds, status) => {
  if (!orderIds?.length || !status) throw { status: 400, data: { message: 'Missing order IDs or status' } }
  return request('/admin/orders/bulk-status', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ order_ids: orderIds, status })
  })
}

export const adminDeleteOrder = async (orderId) => {
  if (!orderId) throw { status: 400, data: { message: 'Missing order ID' } }
  return request(`/admin/orders/${encodeURIComponent(orderId)}`, { method: 'DELETE' })
}

export const adminGetOrderStats = async () => {
  try {
    const response = await request('/admin/orders/stats')
    return response?.data || response || {}
  } catch (e) {
    console.warn('Failed to fetch admin order stats:', e)
    return {}
  }
}

// Admin Dashboard APIs
export const adminGetDashboardStats = async () => {
  try {
    const response = await request('/admin/dashboard/stats')
    return response?.data || response || {}
  } catch (e) {
    console.warn('Failed to fetch admin dashboard stats:', e)
    return {}
  }
}

export const adminGetProfile = async () => {
  try {
    const response = await request('/admin/dashboard/profile')
    return response?.data || response || {}
  } catch (e) {
    console.warn('Failed to fetch admin profile:', e)
    return {}
  }
}

export const adminGetSystemOverview = async () => {
  try {
    const response = await request('/admin/dashboard/overview')
    return response?.data || response || {}
  } catch (e) {
    console.warn('Failed to fetch system overview:', e)
    return {}
  }
}

export default { 
  productsList, getCategories, productDetail, getCart, addCartItem, removeCartItem, checkout, 
  login, register, getUserProfile, updateUserProfile, updateUserPassword, getUserStats, getAccountHealth, 
  adminProducts, 
  getPaymentMethods, addPaymentMethod, updatePaymentMethod, deletePaymentMethod, setDefaultPaymentMethod,
  getPaymentOptions, getPaymentOptionsGrouped, getPaymentOptionDetails, calculatePaymentFees,
  getTransactionHistory, getAvailablePaymentOptions,
  adminGetPaymentOptions, adminCreatePaymentOption, adminUpdatePaymentOption, adminTogglePaymentOption, adminDeletePaymentOption,
  adminGetAllOrders, adminGetOrderDetails, adminUpdateOrderStatus, adminBulkUpdateOrderStatus, adminDeleteOrder, adminGetOrderStats,
  adminGetDashboardStats, adminGetProfile, adminGetSystemOverview,
  request 
}
