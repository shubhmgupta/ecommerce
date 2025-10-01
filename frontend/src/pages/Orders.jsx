import { useEffect, useState } from 'react'
import Breadcrumb from '../components/Breadcrumb'
import * as api from '../api'
import { useAuth } from '../context/AuthContext'
import { Link } from 'react-router-dom'
import { 
  Package, 
  Truck, 
  CheckCircle, 
  Clock, 
  XCircle, 
  RotateCcw,
  Download,
  Calendar,
  ShoppingBag,
  ArrowRight,
  Loader
} from 'lucide-react'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import toast from 'react-hot-toast'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import OrderInvoice from './OrderInvoice'

const formatDate = (d) => {
  if (!d) return '—'
  try {
    const dt = new Date(d)
    return dt.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  } catch (e) {
    return String(d)
  }
}

const getStatusConfig = (status) => {
  const statusMap = {
    pending: { color: 'bg-yellow-100 text-yellow-800 border-yellow-200', icon: Clock, label: 'Pending' },
    confirmed: { color: 'bg-blue-100 text-blue-800 border-blue-200', icon: CheckCircle, label: 'Confirmed' },
    processing: { color: 'bg-indigo-100 text-indigo-800 border-indigo-200', icon: Package, label: 'Processing' },
    shipped: { color: 'bg-purple-100 text-purple-800 border-purple-200', icon: Truck, label: 'Shipped' },
    delivered: { color: 'bg-green-100 text-green-800 border-green-200', icon: CheckCircle, label: 'Delivered' },
    cancelled: { color: 'bg-red-100 text-red-800 border-red-200', icon: XCircle, label: 'Cancelled' },
    returned: { color: 'bg-gray-100 text-gray-800 border-gray-200', icon: RotateCcw, label: 'Returned' }
  }
  
  const defaultConfig = { color: 'bg-gray-100 text-gray-800 border-gray-200', icon: Package, label: status }
  return statusMap[status?.toLowerCase()] || defaultConfig
}

const StatusBadge = ({ status }) => {
  const config = getStatusConfig(status)
  const IconComponent = config.icon
  
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border ${config.color}`}>
      <IconComponent size={14} />
      {config.label}
    </span>
  )
}

const OrderItemCard = ({ item }) => {
  const getImageUrl = (item) => {
    try {
      if (item.product_image) return item.product_image
      if (item.image_url) return item.image_url
      if (item.product?.images?.[0]?.image_url) return item.product.images[0].image_url
      return ''
    } catch (e) {
      return ''
    }
  }

  const imageUrl = getImageUrl(item)
  const productName = item.product_name || item.name || 'Product'
  const quantity = item.qty || item.quantity || 1
  const price = item.unit_price || item.price || 0

  return (
    <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
      <div className="flex-shrink-0">
        <img 
          src={imageUrl || '/api/placeholder/60/60'} 
          alt={productName}
          className="w-12 h-12 sm:w-14 sm:h-14 object-cover rounded-lg border"
          onError={(e) => {
            e.target.src = '/api/placeholder/60/60'
          }}
        />
      </div>
      <div className="flex-grow min-w-0">
        <h4 className="font-medium text-gray-900 text-sm sm:text-base line-clamp-2">
          {productName}
        </h4>
        {item.sku && (
          <p className="text-xs text-gray-500 mt-1">SKU: {item.sku}</p>
        )}
      </div>
      <div className="flex-shrink-0 text-right">
        <div className="text-sm font-medium text-gray-900">
          ₹{price.toLocaleString()} × {quantity}
        </div>
        <div className="text-sm font-semibold text-gray-900 mt-1">
          ₹{(price * quantity).toLocaleString()}
        </div>
      </div>
    </div>
  )
}

const OrderCard = ({ order }) => {
  
  const id = order.id || order.order_id || order.order_number || (order.data && order.data.id)
  const placed = order.created_at || order.created || (order.data && order.data.created_at)
  const status = order.status || (order.data && order.data.status) || 'pending'
  const total = order.total || (order.data && order.data.total) || order.grand_total || order.total_amount || 0
  const items = order.items || (order.data && order.data.items) || []
  const displayNumber = order.order_number || id
  const shippingAddress = order.shipping_address || order.address

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow duration-200">
      {/* Order Header */}
      <div className="p-4 sm:p-6 border-b border-gray-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="hidden sm:flex p-3 bg-indigo-50 rounded-lg">
              <ShoppingBag size={20} className="text-indigo-600" />
            </div>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <Link to={`/orders/${id}`} className="text-lg font-semibold text-gray-900 hover:underline">
                  Order #{displayNumber}
                </Link>
                <StatusBadge status={status} />
              </div>
              <div className="flex items-center gap-4 mt-2 text-sm text-gray-600 flex-wrap">
                <div className="flex items-center gap-1">
                  <Calendar size={14} />
                  <span>{formatDate(placed)}</span>
                </div>
                <div>•</div>
                <div>{items.length} {items.length === 1 ? 'item' : 'items'}</div>
                <div>•</div>
                <div className="font-medium text-gray-900">
                  ₹{Number(total || 0).toLocaleString()}
                </div>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-3 self-stretch sm:self-auto">
            <Link to={`/orders/${id}`} className="inline-flex items-center gap-2 px-3 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium">
              View
            </Link>
            <button
                onClick={async (e) => {
                  e.preventDefault()
                  toast.loading('Preparing invoice...')
                  try {
                    const res = await api.getOrder(id)
                    const ord = (res && res.data) ? res.data : res

                    // Try to dynamically import html2canvas; if unavailable, fallback to jsPDF table approach
                    let html2canvas
                    try {
                      const mod = await import('html2canvas')
                      html2canvas = mod.default || mod
                    } catch (impErr) {
                      console.warn('html2canvas not available, falling back to jsPDF table', impErr)
                    }

                    if (html2canvas) {
                      const { default: jspdf } = await import('jspdf')
                      // create a hidden container to render the invoice React component
                      const container = document.createElement('div')
                      container.style.position = 'fixed'
                      container.style.left = '-10000px'
                      container.style.top = '0'
                      // use desktop-like width and font settings so mobile captures look like desktop
                      container.style.width = '1024px'
                      container.style.padding = '6px'
                      container.style.fontSize = '16px'
                      container.style.webkitTextSizeAdjust = '100%'
                      container.style.textSizeAdjust = '100%'
                      document.body.appendChild(container)

                      await new Promise((resolve, reject) => {
                        let root = null
                        try {
                          root = createRoot(container)
                          // Render inside a MemoryRouter so OrderInvoice's router hooks work when mounted offscreen
                          // mark this initialOrder so the offscreen invoice renders in desktop mode
                          const offscreenOrder = Object.assign({}, ord, { __forceDesktop: true })
                          // ensure minimal extra padding for capture
                          container.style.padding = '6px'
                          root.render(
                            <MemoryRouter>
                              <OrderInvoice initialOrder={offscreenOrder} />
                            </MemoryRouter>
                          )

                          // wait for images to load and for React to paint
                          const waitForImages = (el) => {
                            const imgs = Array.from(el.querySelectorAll('img'))
                            return Promise.all(imgs.map(img => new Promise((res) => {
                              if (!img) return res()
                              if (img.complete) return res()
                              const onFinish = () => { img.removeEventListener('load', onFinish); img.removeEventListener('error', onFinish); res() }
                              img.addEventListener('load', onFinish)
                              img.addEventListener('error', onFinish)
                            })))
                          }

                          (async () => {
                            try {
                              await waitForImages(container)
                              // wait two animation frames to allow layout/paint
                              await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
                              // ensure fonts have loaded (important for consistent typography)
                              try {
                                if (document && document.fonts && document.fonts.ready) {
                                  await document.fonts.ready
                                }
                              } catch (e) { /* ignore */ }
                              // extra small delay to stabilize layout
                              await new Promise(r => setTimeout(r, 900))

                              console.debug('Invoice container innerText length:', container.innerText?.length)

                              try {
                                const canvas = await html2canvas(container, { scale: 2, useCORS: true })
                                // basic canvas sanity: ensure non-empty by checking width/height
                                if (!canvas || !canvas.width || !canvas.height) throw new Error('Captured canvas is empty')

                                  const pdf = new jspdf('p', 'pt', 'a4')
                                  const imgData = canvas.toDataURL('image/png')
                                  const pdfWidth = pdf.internal.pageSize.getWidth()
                                  const pdfPageHeight = pdf.internal.pageSize.getHeight()

                                  // Calculate pixel ratio between canvas px and PDF points
                                  const pxPerPt = canvas.width / pdfWidth
                                  const pageHeightPx = Math.floor(pdfPageHeight * pxPerPt)

                                  // Slice the canvas vertically into page-sized chunks
                                  let renderedHeight = 0
                                  while (renderedHeight < canvas.height) {
                                    const sliceHeight = Math.min(pageHeightPx, canvas.height - renderedHeight)
                                    const sliceCanvas = document.createElement('canvas')
                                    sliceCanvas.width = canvas.width
                                    sliceCanvas.height = sliceHeight
                                    const ctx = sliceCanvas.getContext('2d')
                                    ctx.drawImage(canvas, 0, renderedHeight, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight)

                                    const sliceData = sliceCanvas.toDataURL('image/png')
                                    const sliceImgProps = pdf.getImageProperties(sliceData)
                                    const slicePdfHeight = (sliceImgProps.height * pdfWidth) / sliceImgProps.width
                                    pdf.addImage(sliceData, 'PNG', 0, 0, pdfWidth, slicePdfHeight)

                                    renderedHeight += sliceHeight
                                    if (renderedHeight < canvas.height) pdf.addPage()
                                  }

                                  const filename = `Invoice-${ord.order_number || ord.id || Date.now()}.pdf`
                                  pdf.save(filename)
                                try { if (root) root.unmount() } catch(_) {}
                                try { document.body.removeChild(container) } catch(_) {}
                                resolve()
                              } catch (err) {
                                console.warn('html2canvas produced empty or failed, falling back to jsPDF table', err)
                                try { if (root) root.unmount() } catch(_) {}
                                try { document.body.removeChild(container) } catch(_) {}
                                reject(err)
                              }
                            } catch (err) {
                              try { if (root) root.unmount() } catch(_) {}
                              try { document.body.removeChild(container) } catch(_) {}
                              console.error('html2canvas wrapper error', err)
                              reject(err)
                            }
                          })()
                        } catch (err) {
                          console.error('render invoice error', err)
                          try { if (root) root.unmount() } catch(_) {}
                          try { document.body.removeChild(container) } catch(_){ }
                          reject(err)
                        }
                      })
                    } else {
                      // fallback: create a simple PDF using jsPDF + autoTable
                      const ord = (res && res.data) ? res.data : res
                      const doc = new jsPDF({ unit: 'pt', format: 'a4' })
                      const items = ord.items || []
                      const tableBody = items.map(it => {
                        const unit = Number(it.unit_price || it.price || it.price_at_add || 0)
                        const qty = Number(it.qty || it.quantity || 1)
                        const amount = unit * qty
                        const tax = typeof it.tax_amount !== 'undefined' ? Number(it.tax_amount) : (typeof it.tax_rate !== 'undefined' ? Math.round(amount * (Number(it.tax_rate || 0)/100)) : 0)
                        // Variant column removed: keep Product, SKU, Qty, Unit, Amount, Tax
                        return [it.product_name || it.name || 'Product', it.sku || '', String(qty), `₹${unit.toLocaleString()}`, `₹${amount.toLocaleString()}`, tax ? `₹${tax.toLocaleString()}` : '-']
                      })
                      autoTable(doc, {
                        startY: 60,
                        head: [['Product', 'SKU', 'Qty', 'Unit', 'Amount', 'Tax']],
                        body: tableBody,
                        styles: { fontSize: 9 },
                        headStyles: { fillColor: [245,245,245], textColor: 20 }
                      })
                      const filename = `Invoice-${ord.order_number || ord.id || Date.now()}.pdf`
                      doc.save(filename)
                    }

                    toast.dismiss()
                    toast.success('Invoice downloaded')
                  } catch (err) {
                    toast.dismiss()
                    let msg = 'Failed to generate invoice PDF'
                    if (err && err.message) msg += `: ${err.message}`
                    toast.error(msg)
                    if (err && err.stack) {
                      console.error('PDF generation error stack:', err.stack)
                    } else {
                      console.error('Failed to generate invoice PDF', err)
                    }
                  }
                }}
                className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors text-sm font-medium"
              >
                <Download size={16} />
                Invoice
              </button>
          </div>
        </div>
      </div>

      {/* Actions (compact) */}
      <div className="p-4 sm:p-6 bg-gray-50 border-t border-gray-100">
        <div className="flex flex-wrap gap-3 mt-2">
          <Link 
            to={`/orders/${id}/track`}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
          >
            <Truck size={16} />
            Track Order
          </Link>
          {(status === 'delivered' || status === 'completed') && (
            <button className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium">
              <RotateCcw size={16} />
              Return Items
            </button>
          )}
          <Link 
            to={`/products`}
            className="flex items-center gap-2 px-4 py-2 border border-indigo-600 text-indigo-600 rounded-lg hover:bg-indigo-50 transition-colors text-sm font-medium"
          >
            Buy Again
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </div>
  )
}

const SkeletonOrderCard = () => {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden animate-pulse">
      <div className="p-6 border-b border-gray-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gray-200 rounded-lg"></div>
            <div className="space-y-2">
              <div className="h-4 bg-gray-200 rounded w-32"></div>
              <div className="h-3 bg-gray-200 rounded w-24"></div>
            </div>
          </div>
          <div className="space-y-2">
            <div className="h-4 bg-gray-200 rounded w-20"></div>
            <div className="h-3 bg-gray-200 rounded w-16"></div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Orders() {
  const { user } = useAuth()
  const [orders, setOrders] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    let mounted = true
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await api.getOrders()
        const list = (res && res.data) ? res.data : res
        if (mounted) setOrders(Array.isArray(list) ? list : [])
      } catch (e) {
        console.error('Failed to load orders', e)
        if (mounted) setError(e.message || 'Failed to load orders')
      } finally { 
        if (mounted) setLoading(false) 
      }
    }
    if (user) load()
    return () => { mounted = false }
  }, [user])

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-24 h-24 mx-auto mb-4 bg-gray-200 rounded-full flex items-center justify-center">
            <Package size={32} className="text-gray-400" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Please Login</h2>
          <p className="text-gray-600 mb-6">Sign in to view your order history</p>
          <Link 
            to="/login" 
            className="inline-flex items-center px-6 py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-colors"
          >
            Sign In
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'My Orders' }]} />

        {/* Header */}
        <div className="mt-8">
          <div className="bg-white rounded-xl shadow-sm p-6 mb-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">My Orders</h1>
                <p className="text-gray-600 mt-2">View and manage your order history</p>
              </div>
              <div className="flex items-center gap-4">
                {loading && (
                  <div className="flex items-center gap-2 text-gray-600">
                    <Loader size={16} className="animate-spin" />
                    Loading...
                  </div>
                )}
                {orders && (
                  <div className="text-lg font-semibold text-gray-900 bg-gray-100 px-4 py-2 rounded-lg">
                    {orders.length} {orders.length === 1 ? 'Order' : 'Orders'}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Error State */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 mb-6">
              <div className="flex items-center gap-3">
                <XCircle size={24} className="text-red-600" />
                <div>
                  <h3 className="text-red-800 font-semibold">Unable to load orders</h3>
                  <p className="text-red-700 mt-1">{error}</p>
                </div>
              </div>
              <button 
                onClick={() => window.location.reload()}
                className="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-medium"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Empty State */}
          {!loading && orders && orders.length === 0 && (
            <div className="text-center py-16">
              <div className="w-32 h-32 mx-auto mb-6 bg-gray-100 rounded-full flex items-center justify-center">
                <ShoppingBag size={48} className="text-gray-400" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-3">No Orders Yet</h3>
              <p className="text-gray-600 max-w-md mx-auto mb-8">
                You haven't placed any orders yet. Start shopping to discover amazing products!
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link 
                  to="/products" 
                  className="inline-flex items-center justify-center px-8 py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-colors"
                >
                  Start Shopping
                </Link>
                <Link 
                  to="/categories" 
                  className="inline-flex items-center justify-center px-8 py-3 border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Browse Categories
                </Link>
              </div>
            </div>
          )}

          {/* Orders List */}
          {orders && orders.length > 0 && (
            <div className="space-y-6">
              {orders.map((order) => (
                <OrderCard key={order.id || order.order_id} order={order} />
              ))}
            </div>
          )}

          {/* Loading Skeletons */}
          {loading && (
            <div className="space-y-6">
              {[1, 2, 3].map((i) => (
                <SkeletonOrderCard key={i} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}