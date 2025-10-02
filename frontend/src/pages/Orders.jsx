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
  Loader,
  Filter,
  Search,
  RefreshCw,
  Eye,
  Star,
  MapPin,
  CreditCard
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
    pending: { 
      color: 'bg-amber-50 text-amber-700 border-amber-200', 
      icon: Clock, 
      label: 'Pending',
      gradient: 'from-amber-500 to-orange-500'
    },
    confirmed: { 
      color: 'bg-blue-50 text-blue-700 border-blue-200', 
      icon: CheckCircle, 
      label: 'Confirmed',
      gradient: 'from-blue-500 to-indigo-500'
    },
    processing: { 
      color: 'bg-indigo-50 text-indigo-700 border-indigo-200', 
      icon: Package, 
      label: 'Processing',
      gradient: 'from-indigo-500 to-purple-500'
    },
    shipped: { 
      color: 'bg-purple-50 text-purple-700 border-purple-200', 
      icon: Truck, 
      label: 'Shipped',
      gradient: 'from-purple-500 to-pink-500'
    },
    delivered: { 
      color: 'bg-emerald-50 text-emerald-700 border-emerald-200', 
      icon: CheckCircle, 
      label: 'Delivered',
      gradient: 'from-emerald-500 to-green-500'
    },
    cancelled: { 
      color: 'bg-red-50 text-red-700 border-red-200', 
      icon: XCircle, 
      label: 'Cancelled',
      gradient: 'from-red-500 to-rose-500'
    },
    returned: { 
      color: 'bg-gray-50 text-gray-700 border-gray-200', 
      icon: RotateCcw, 
      label: 'Returned',
      gradient: 'from-gray-500 to-slate-500'
    }
  }
  
  const defaultConfig = { 
    color: 'bg-gray-50 text-gray-700 border-gray-200', 
    icon: Package, 
    label: status,
    gradient: 'from-gray-500 to-slate-500'
  }
  return statusMap[status?.toLowerCase()] || defaultConfig
}

const StatusBadge = ({ status, showProgress = false }) => {
  const config = getStatusConfig(status)
  const IconComponent = config.icon
  
  return (
    <div className="relative">
      <span className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-semibold border ${config.color} shadow-sm hover:shadow-md transition-shadow`}>
        <IconComponent size={14} className="flex-shrink-0" />
        {config.label}
      </span>
      {showProgress && (
        <div className={`absolute -bottom-1 left-0 right-0 h-0.5 bg-gradient-to-r ${config.gradient} rounded-full opacity-60`}></div>
      )}
    </div>
  )
}

const OrderItemCard = ({ item, isPreview = false }) => {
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
    <div className={`flex items-center gap-3 p-3 ${isPreview ? 'bg-white border border-gray-100' : 'bg-gray-50'} rounded-xl hover:shadow-sm transition-shadow`}>
      <div className="flex-shrink-0 relative">
        <img 
          src={imageUrl || '/api/placeholder/60/60'} 
          alt={productName}
          className="w-12 h-12 sm:w-16 sm:h-16 object-cover rounded-xl border border-gray-200 shadow-sm"
          onError={(e) => {
            e.target.src = '/api/placeholder/60/60'
          }}
        />
        <div className="absolute -top-1 -right-1 bg-indigo-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
          {quantity}
        </div>
      </div>
      <div className="flex-grow min-w-0">
        <h4 className="font-semibold text-gray-900 text-sm sm:text-base line-clamp-2 mb-1">
          {productName}
        </h4>
        {item.sku && (
          <p className="text-xs text-gray-500 font-mono bg-gray-100 px-2 py-1 rounded inline-block">
            {item.sku}
          </p>
        )}
        {item.variant_info && (
          <p className="text-xs text-gray-600 mt-1">{item.variant_info}</p>
        )}
      </div>
      <div className="flex-shrink-0 text-right">
        <div className="text-sm text-gray-600 mb-1">
          ₹{price.toLocaleString()} × {quantity}
        </div>
        <div className="text-base font-bold text-gray-900">
          ₹{(price * quantity).toLocaleString()}
        </div>
      </div>
    </div>
  )
}

const OrderCard = ({ order }) => {
  const [showItems, setShowItems] = useState(false)
  
  const id = order.id || order.order_id || order.order_number || (order.data && order.data.id)
  const placed = order.created_at || order.created || (order.data && order.data.created_at)
  const status = order.status || (order.data && order.data.status) || 'pending'
  const total = order.total || (order.data && order.data.total) || order.grand_total || order.total_amount || 0
  const items = order.items || (order.data && order.data.items) || []
  const displayNumber = order.order_number || id
  const shippingAddress = order.shipping_address || order.address
  const paymentMethod = order.payment_method || 'Card'

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
      {/* Status Progress Bar */}
      <div className={`h-1 bg-gradient-to-r ${getStatusConfig(status).gradient}`}></div>
      
      {/* Order Header */}
      <div className="p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex p-3 bg-gradient-to-br from-indigo-50 to-purple-50 rounded-2xl shadow-sm">
              <ShoppingBag size={24} className="text-indigo-600" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-3 flex-wrap mb-3">
                <Link to={`/orders/${id}`} className="text-xl font-bold text-gray-900 hover:text-indigo-600 transition-colors">
                  #{displayNumber}
                </Link>
                <StatusBadge status={status} showProgress={true} />
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                <div className="flex items-center gap-2 text-gray-600">
                  <Calendar size={16} className="text-indigo-500" />
                  <span className="font-medium">{formatDate(placed)}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <Package size={16} className="text-green-500" />
                  <span className="font-medium">{items.length} item{items.length !== 1 ? 's' : ''}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <CreditCard size={16} className="text-blue-500" />
                  <span className="font-medium">{paymentMethod}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-bold text-gray-900">
                    ₹{Number(total || 0).toLocaleString()}
                  </span>
                </div>
              </div>
              
              {shippingAddress && (
                <div className="flex items-center gap-2 text-sm text-gray-600 mt-3">
                  <MapPin size={16} className="text-red-500 flex-shrink-0" />
                  <span className="line-clamp-1">{shippingAddress.city}, {shippingAddress.state}</span>
                </div>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-3 sm:gap-2 flex-wrap lg:flex-col lg:items-end">
            <Link 
              to={`/orders/${id}`} 
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all text-sm font-semibold shadow-md hover:shadow-lg"
            >
              <Eye size={16} />
              <span className="hidden sm:inline">View Details</span>
              <span className="sm:hidden">View</span>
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
                className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-xl hover:bg-gray-800 transition-all text-sm font-semibold shadow-md hover:shadow-lg"
              >
                <Download size={16} />
                <span className="hidden sm:inline">Invoice</span>
                <span className="sm:hidden">PDF</span>
              </button>
          </div>
        </div>
        
        {/* Items Preview */}
        {items && items.length > 0 && (
          <div className="mt-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">
                Order Items ({items.length})
              </h3>
              <button
                onClick={() => setShowItems(!showItems)}
                className="text-indigo-600 hover:text-indigo-700 font-medium text-sm transition-colors"
              >
                {showItems ? 'Hide Items' : 'Show Items'}
              </button>
            </div>
            
            {/* First few items preview */}
            <div className="space-y-3">
              {items.slice(0, showItems ? items.length : 2).map((item, index) => (
                <OrderItemCard key={index} item={item} isPreview={true} />
              ))}
              
              {!showItems && items.length > 2 && (
                <div className="text-center py-3">
                  <button
                    onClick={() => setShowItems(true)}
                    className="text-indigo-600 hover:text-indigo-700 font-medium text-sm bg-indigo-50 px-4 py-2 rounded-lg transition-colors"
                  >
                    +{items.length - 2} more items
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="px-4 sm:px-6 pb-4 sm:pb-6">
        <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-100">
          <Link 
            to={`/orders/${id}/track`}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 text-blue-700 rounded-xl hover:from-blue-100 hover:to-indigo-100 transition-all text-sm font-semibold shadow-sm hover:shadow-md"
          >
            <Truck size={16} />
            <span className="hidden sm:inline">Track Order</span>
            <span className="sm:hidden">Track</span>
          </Link>
          
          {(status === 'delivered' || status === 'completed') && (
            <button className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-orange-50 to-red-50 border border-orange-200 text-orange-700 rounded-xl hover:from-orange-100 hover:to-red-100 transition-all text-sm font-semibold shadow-sm hover:shadow-md">
              <RotateCcw size={16} />
              <span className="hidden sm:inline">Return Items</span>
              <span className="sm:hidden">Return</span>
            </button>
          )}
          
          <Link 
            to={`/products`}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 text-green-700 rounded-xl hover:from-green-100 hover:to-emerald-100 transition-all text-sm font-semibold shadow-sm hover:shadow-md ml-auto"
          >
            <span className="hidden sm:inline">Buy Again</span>
            <span className="sm:hidden">Reorder</span>
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </div>
  )
}

const SkeletonOrderCard = () => {
  return (
    <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden animate-pulse">
      {/* Status bar */}
      <div className="h-1 bg-gray-200"></div>
      
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-gray-200 rounded-2xl"></div>
            <div className="space-y-3">
              <div className="h-5 bg-gray-200 rounded w-32"></div>
              <div className="h-4 bg-gray-200 rounded w-24"></div>
            </div>
          </div>
          <div className="space-y-2">
            <div className="h-10 bg-gray-200 rounded-xl w-24"></div>
            <div className="h-10 bg-gray-200 rounded-xl w-20"></div>
          </div>
        </div>
        
        {/* Info grid skeleton */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="space-y-2">
              <div className="h-4 bg-gray-200 rounded w-20"></div>
              <div className="h-3 bg-gray-200 rounded w-16"></div>
            </div>
          ))}
        </div>
        
        {/* Items skeleton */}
        <div className="space-y-3">
          {[1, 2].map(i => (
            <div key={i} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
              <div className="w-16 h-16 bg-gray-200 rounded-xl"></div>
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                <div className="h-3 bg-gray-200 rounded w-1/2"></div>
              </div>
              <div className="space-y-2 text-right">
                <div className="h-4 bg-gray-200 rounded w-16"></div>
                <div className="h-4 bg-gray-200 rounded w-12"></div>
              </div>
            </div>
          ))}
        </div>
        
        {/* Actions skeleton */}
        <div className="flex gap-3 pt-4 mt-4 border-t border-gray-100">
          <div className="h-10 bg-gray-200 rounded-xl w-24"></div>
          <div className="h-10 bg-gray-200 rounded-xl w-20"></div>
          <div className="h-10 bg-gray-200 rounded-xl w-24 ml-auto"></div>
        </div>
      </div>
    </div>
  )
}

export default function Orders() {
  const { user } = useAuth()
  const [orders, setOrders] = useState(null)
  const [filteredOrders, setFilteredOrders] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortBy, setSortBy] = useState('newest')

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

  // Filter and search orders
  useEffect(() => {
    if (!orders) return

    let filtered = [...orders]

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(order => {
        const orderNumber = (order.order_number || order.id || '').toString().toLowerCase()
        const items = order.items || []
        const productNames = items.map(item => (item.product_name || '').toLowerCase()).join(' ')
        return orderNumber.includes(searchTerm.toLowerCase()) || 
               productNames.includes(searchTerm.toLowerCase())
      })
    }

    // Apply status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(order => {
        const status = (order.status || '').toLowerCase()
        return status === statusFilter
      })
    }

    // Apply sorting
    filtered.sort((a, b) => {
      const dateA = new Date(a.created_at || a.created || 0)
      const dateB = new Date(b.created_at || b.created || 0)
      const totalA = Number(a.total || a.grand_total || a.total_amount || 0)
      const totalB = Number(b.total || b.grand_total || b.total_amount || 0)

      switch (sortBy) {
        case 'oldest':
          return dateA - dateB
        case 'amount-high':
          return totalB - totalA
        case 'amount-low':
          return totalA - totalB
        case 'newest':
        default:
          return dateB - dateA
      }
    })

    setFilteredOrders(filtered)
  }, [orders, searchTerm, statusFilter, sortBy])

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
          <div className="bg-white rounded-2xl shadow-lg p-6 mb-8 border border-gray-100">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div>
                <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent">
                  My Orders
                </h1>
                <p className="text-gray-600 mt-2 text-lg">Track and manage your order history</p>
                {orders && (
                  <div className="flex items-center gap-2 mt-3">
                    <div className="text-sm font-semibold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-full">
                      {filteredOrders.length} of {orders.length} orders
                    </div>
                    {loading && (
                      <div className="flex items-center gap-2 text-gray-600 text-sm">
                        <Loader size={14} className="animate-spin" />
                        Refreshing...
                      </div>
                    )}
                  </div>
                )}
              </div>
              
              <div className="flex items-center gap-4">
                <button
                  onClick={() => window.location.reload()}
                  className="p-3 bg-gray-50 hover:bg-gray-100 text-gray-600 rounded-xl transition-colors border border-gray-200"
                  title="Refresh orders"
                >
                  <RefreshCw size={20} />
                </button>
              </div>
            </div>

            {/* Search and Filters */}
            {orders && orders.length > 0 && (
              <div className="mt-6 pt-6 border-t border-gray-100">
                <div className="flex flex-col lg:flex-row gap-4">
                  {/* Search */}
                  <div className="flex-1">
                    <div className="relative">
                      <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search by order number or product..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
                      />
                    </div>
                  </div>

                  {/* Status Filter */}
                  <div className="flex items-center gap-2">
                    <Filter size={20} className="text-gray-500" />
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
                    >
                      <option value="all">All Status</option>
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="processing">Processing</option>
                      <option value="shipped">Shipped</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>

                  {/* Sort */}
                  <div>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
                    >
                      <option value="newest">Newest First</option>
                      <option value="oldest">Oldest First</option>
                      <option value="amount-high">Highest Amount</option>
                      <option value="amount-low">Lowest Amount</option>
                    </select>
                  </div>
                </div>
              </div>
            )}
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
            <div className="text-center py-20">
              <div className="w-32 h-32 mx-auto mb-8 bg-gradient-to-br from-indigo-50 to-blue-50 rounded-full flex items-center justify-center shadow-lg">
                <ShoppingBag size={48} className="text-indigo-500" />
              </div>
              <h3 className="text-3xl font-bold text-gray-900 mb-4">No Orders Yet</h3>
              <p className="text-gray-600 max-w-md mx-auto mb-10 text-lg">
                You haven't placed any orders yet. Start shopping to discover amazing products!
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link 
                  to="/products" 
                  className="inline-flex items-center justify-center px-8 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold rounded-xl hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-1"
                >
                  <ShoppingBag size={20} className="mr-2" />
                  Start Shopping
                </Link>
                <Link 
                  to="/categories" 
                  className="inline-flex items-center justify-center px-8 py-4 border-2 border-gray-300 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition-all hover:border-gray-400"
                >
                  Browse Categories
                </Link>
              </div>
            </div>
          )}

          {/* No Results State */}
          {!loading && orders && orders.length > 0 && filteredOrders.length === 0 && (
            <div className="text-center py-16">
              <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-gray-50 to-gray-100 rounded-full flex items-center justify-center">
                <Search size={32} className="text-gray-400" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">No Orders Found</h3>
              <p className="text-gray-600 max-w-md mx-auto mb-6">
                No orders match your current search and filter criteria.
              </p>
              <button
                onClick={() => {
                  setSearchTerm('')
                  setStatusFilter('all')
                  setSortBy('newest')
                }}
                className="inline-flex items-center justify-center px-6 py-3 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition-colors"
              >
                Clear Filters
              </button>
            </div>
          )}

          {/* Orders List */}
          {filteredOrders && filteredOrders.length > 0 && (
            <div className="space-y-8">
              {filteredOrders.map((order) => (
                <OrderCard key={order.id || order.order_id} order={order} />
              ))}
            </div>
          )}

          {/* Loading Skeletons */}
          {loading && (
            <div className="space-y-8">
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