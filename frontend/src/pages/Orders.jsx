import React, { useEffect, useState } from 'react'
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
import toast from 'react-hot-toast'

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
      // Try multiple image sources
      const imageSources = [
        item.product_image,
        item.image_url,
        item.product?.image_url,
        item.product?.images?.[0]?.image_url,
        item.product?.images?.[0]?.url,
        `/storage/products/${item.product?.id}_1.jpg`,
        `/storage/products/${item.product?.id}.jpg`
      ]
      
      for (const source of imageSources) {
        if (source && typeof source === 'string' && source.trim() !== '') {
          // Handle relative URLs by adding the base URL
          if (source.startsWith('/')) {
            return `${window.location.origin}${source}`
          }
          // Return absolute URLs as is
          if (source.startsWith('http')) {
            return source
          }
          // Handle other relative paths
          return `${window.location.origin}/${source}`
        }
      }
      
      return null // Return null if no valid image source found
    } catch (e) {
      return null
    }
  }

  const imageUrl = getImageUrl(item)
  const productName = item.product_name || item.name || 'Product'
  const quantity = item.qty || item.quantity || 1
  const price = item.unit_price || item.price || 0

  return (
    <div className={`flex items-center gap-3 p-3 ${isPreview ? 'bg-white border border-gray-100' : 'bg-gray-50'} rounded-xl hover:shadow-sm transition-shadow`}>
      {imageUrl && (
        <div className="flex-shrink-0 relative">
          <img 
            src={imageUrl} 
            alt={productName}
            className="w-12 h-12 sm:w-16 sm:h-16 object-cover rounded-xl border border-gray-200 shadow-sm"
            onError={(e) => {
              // Hide the image container if it fails to load
              e.target.parentElement.style.display = 'none'
            }}
          />
          <div className="absolute -top-1 -right-1 bg-indigo-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
            {quantity}
          </div>
        </div>
      )}
      {!imageUrl && (
        <div className="flex-shrink-0 relative">
          <div className="w-12 h-12 sm:w-16 sm:h-16 bg-indigo-100 rounded-xl border border-indigo-200 flex items-center justify-center">
            <div className="bg-indigo-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
              {quantity}
            </div>
          </div>
        </div>
      )}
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
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-all duration-200">
      {/* Status Progress Bar */}
      <div className={`h-1 bg-gradient-to-r ${getStatusConfig(status).gradient}`}></div>
      
      {/* Mobile Layout */}
      <div className="sm:hidden p-3">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <Package className="text-white" size={14} />
            </div>
            <div className="min-w-0 flex-1">
              <Link 
                to={`/orders/${id}`}
                className="text-base font-bold text-gray-900 hover:text-indigo-600 transition-colors block truncate"
              >
                #{displayNumber}
              </Link>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs text-gray-600">
                  {new Date(placed).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </span>
                <span className="text-xs text-gray-400">•</span>
                <span className="text-xs text-gray-600">{items.length} items</span>
              </div>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 flex-shrink-0">
            <div className="text-sm font-bold text-gray-900">
              ₹{Number(total || 0).toLocaleString()}
            </div>
            <StatusBadge status={status} showProgress={false} />
          </div>
        </div>
        
        {/* Mobile Details Grid */}
        <div className="grid grid-cols-2 gap-2 mb-3">
          <div className="bg-gray-50 rounded px-2 py-1.5">
            <div className="flex items-center gap-1 text-gray-600 text-xs">
              <CreditCard size={10} className="flex-shrink-0" />
              <span>Payment</span>
            </div>
            <div className="text-xs font-medium text-gray-800 mt-0.5 truncate">
              {paymentMethod}
            </div>
          </div>
          
          {shippingAddress && (
            <div className="bg-gray-50 rounded px-2 py-1.5">
              <div className="flex items-center gap-1 text-gray-600 text-xs">
                <MapPin size={10} className="flex-shrink-0" />
                <span>Ship to</span>
              </div>
              <div className="text-xs font-medium text-gray-800 mt-0.5 truncate">
                {shippingAddress.city}
              </div>
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-2">
          <Link 
            to={`/orders/${id}`} 
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all text-xs font-medium flex-1 justify-center"
          >
            <Eye size={12} />
            View Details
          </Link>
          {(status === 'delivered' || status === 'completed') && (
            <button 
              onClick={() => downloadInvoice(order)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-all text-xs font-medium"
            >
              <Download size={12} />
              Invoice
            </button>
          )}
        </div>
      </div>

      {/* Desktop Layout */}
      <div className="hidden sm:block p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <Package className="text-white" size={18} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-2">
                <Link 
                  to={`/orders/${id}`} 
                  className="text-lg font-bold text-gray-900 hover:text-indigo-600 transition-colors"
                >
                  #{displayNumber}
                </Link>
                <StatusBadge status={status} showProgress={true} />
              </div>
              
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                <div className="flex items-center gap-2 text-gray-600">
                  <Calendar size={14} className="text-indigo-500 flex-shrink-0" />
                  <span className="font-medium truncate">{formatDate(placed)}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <Package size={14} className="text-green-500 flex-shrink-0" />
                  <span className="font-medium">{items.length} items</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <CreditCard size={14} className="text-blue-500 flex-shrink-0" />
                  <span className="font-medium truncate">{paymentMethod}</span>
                </div>
                {shippingAddress && (
                  <div className="flex items-center gap-2 text-gray-600">
                    <MapPin size={14} className="text-red-500 flex-shrink-0" />
                    <span className="font-medium truncate">{shippingAddress.city}, {shippingAddress.state}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-3 flex-shrink-0">
            <div className="text-right">
              <div className="text-xl font-bold text-gray-900">
                ₹{Number(total || 0).toLocaleString()}
              </div>
              <div className="text-xs text-gray-600">Total Amount</div>
            </div>
            
            <div className="flex items-center gap-2">
              <Link 
                to={`/orders/${id}`} 
                className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all text-sm font-medium"
              >
                <Eye size={14} />
                View Details
              </Link>
              {(status === 'delivered' || status === 'completed') && (
                <button 
                  onClick={() => downloadInvoice(order)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-all text-sm font-medium"
                >
                  <Download size={14} />
                  Invoice
                </button>
              )}
            </div>
          </div>
        </div>
        
        {/* Items Preview for Desktop */}
        {items && items.length > 0 && (
          <div className="mt-4 pt-4 border-t border-gray-100">
            <div className="flex items-center justify-between mb-3 gap-2">
              <h3 className="text-sm font-semibold text-gray-900 flex-shrink-0">
                Order Items ({items.length})
              </h3>
              <button
                onClick={() => setShowItems(!showItems)}
                className="inline-flex items-center gap-1 px-2 sm:px-3 py-1.5 text-xs sm:text-sm font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 hover:text-indigo-700 border border-indigo-200 rounded-lg transition-all duration-200 shadow-sm hover:shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
              >
                <svg 
                  className={`w-3 h-3 sm:w-4 sm:h-4 transition-transform duration-200 ${showItems ? 'rotate-180' : ''}`} 
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
                <span className="hidden xs:inline">{showItems ? 'Hide' : 'Show'}</span>
                <span className="xs:hidden">{showItems ? '↑' : '↓'}</span>
              </button>
            </div>
            
            {showItems && (
              <div className="space-y-2">
                {items.slice(0, 3).map((item, index) => (
                  <OrderItemCard key={index} item={item} isPreview={true} />
                ))}
                {items.length > 3 && (
                  <div className="text-center py-2">
                    <span className="text-sm text-gray-500">
                      +{items.length - 3} more items
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

const SkeletonOrderCard = () => {
  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden animate-pulse">
      {/* Status bar */}
      <div className="h-1 bg-gray-200"></div>
      
      {/* Mobile Skeleton */}
      <div className="sm:hidden p-3">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2 flex-1">
            <div className="w-8 h-8 bg-gray-200 rounded-lg"></div>
            <div className="space-y-1 flex-1">
              <div className="h-4 bg-gray-200 rounded w-24"></div>
              <div className="h-3 bg-gray-200 rounded w-20"></div>
            </div>
          </div>
          <div className="space-y-1">
            <div className="h-4 bg-gray-200 rounded w-16"></div>
            <div className="h-5 bg-gray-200 rounded-full w-20"></div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 mb-3">
          <div className="bg-gray-50 rounded p-2">
            <div className="h-3 bg-gray-200 rounded w-12 mb-1"></div>
            <div className="h-3 bg-gray-200 rounded w-16"></div>
          </div>
          <div className="bg-gray-50 rounded p-2">
            <div className="h-3 bg-gray-200 rounded w-10 mb-1"></div>
            <div className="h-3 bg-gray-200 rounded w-14"></div>
          </div>
        </div>
        <div className="flex gap-2">
          <div className="h-8 bg-gray-200 rounded-lg flex-1"></div>
          <div className="h-8 bg-gray-200 rounded-lg w-20"></div>
        </div>
      </div>

      {/* Desktop Skeleton */}
      <div className="hidden sm:block p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1">
            <div className="w-10 h-10 bg-gray-200 rounded-lg"></div>
            <div className="space-y-2 flex-1">
              <div className="flex items-center gap-3">
                <div className="h-5 bg-gray-200 rounded w-32"></div>
                <div className="h-5 bg-gray-200 rounded-full w-20"></div>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="h-4 bg-gray-200 rounded w-24"></div>
                <div className="h-4 bg-gray-200 rounded w-20"></div>
                <div className="h-4 bg-gray-200 rounded w-16"></div>
                <div className="h-4 bg-gray-200 rounded w-28"></div>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right space-y-1">
              <div className="h-5 bg-gray-200 rounded w-20"></div>
              <div className="h-3 bg-gray-200 rounded w-16"></div>
            </div>
            <div className="flex gap-2">
              <div className="h-9 bg-gray-200 rounded-lg w-28"></div>
              <div className="h-9 bg-gray-200 rounded-lg w-20"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// Invoice download function - renders OrderInvoice component in memory and downloads PDF
const downloadInvoice = async (order) => {
  try {
    toast.loading('Generating invoice...', { id: 'invoice-download' })
    
    const orderId = order.id || order.order_id
    if (!orderId) {
      toast.error('Order ID not found', { id: 'invoice-download' })
      return
    }
    
    // Fetch full order details with items and addresses
    let fullOrder
    try {
      const response = await api.getOrder(orderId)
      fullOrder = response
    } catch (error) {
      console.error('Failed to fetch order details:', error)
      toast.error('Failed to fetch order details', { id: 'invoice-download' })
      return
    }
    
    // Dynamically import OrderInvoice and related dependencies
    const [
      { default: OrderInvoiceComponent },
      { createRoot },
      { default: html2canvas },
      { default: jsPDF }
    ] = await Promise.all([
      import('./OrderInvoice'),
      import('react-dom/client'),
      import('html2canvas'),
      import('jspdf')
    ])
    
    // Create a temporary container
    const tempDiv = document.createElement('div')
    tempDiv.style.position = 'absolute'
    tempDiv.style.left = '-9999px'
    tempDiv.style.width = '794px' // A4 width in pixels at 96 DPI
    tempDiv.style.height = 'auto'
    tempDiv.style.overflow = 'hidden'
    document.body.appendChild(tempDiv)
    
    // Create React root and render OrderInvoice
    const root = createRoot(tempDiv)
    
    return new Promise((resolve, reject) => {
      const handleRenderComplete = async () => {
        try {
          // Wait a bit for rendering to complete
          await new Promise(resolve => setTimeout(resolve, 2000))
          
          // Hide any buttons or non-printable elements
          const nonPrintElements = tempDiv.querySelectorAll('.no-print, button:not(.print-only)')
          nonPrintElements.forEach(el => el.style.display = 'none')
          
          // Generate canvas from the invoice content
          const canvas = await html2canvas(tempDiv, {
            scale: 2,
            useCORS: true,
            allowTaint: true,
            backgroundColor: '#ffffff',
            width: 794,
            height: tempDiv.scrollHeight,
            onclone: (clonedDoc) => {
              const clonedElement = clonedDoc.querySelector('div')
              if (clonedElement) {
                clonedElement.style.fontFamily = 'system-ui, -apple-system, sans-serif'
              }
            }
          })
          
          // Create PDF
          const imgData = canvas.toDataURL('image/png')
          const pdf = new jsPDF('p', 'mm', 'a4')
          
          const imgWidth = 210 // A4 width in mm
          const pageHeight = 295 // A4 height in mm
          const imgHeight = (canvas.height * imgWidth) / canvas.width
          let heightLeft = imgHeight
          let position = 0
          
          // Add first page
          pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
          heightLeft -= pageHeight
          
          // Add additional pages if needed
          while (heightLeft >= 0) {
            position = heightLeft - imgHeight
            pdf.addPage()
            pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
            heightLeft -= pageHeight
          }
          
          // Download the PDF
          const fileName = `invoice-${fullOrder.order_number || fullOrder.id || 'order'}.pdf`
          pdf.save(fileName)
          
          // Cleanup
          root.unmount()
          document.body.removeChild(tempDiv)
          
          toast.success('Invoice downloaded successfully!', { id: 'invoice-download' })
          resolve()
          
        } catch (error) {
          console.error('PDF generation error:', error)
          
          // Cleanup on error
          try {
            root.unmount()
            document.body.removeChild(tempDiv)
          } catch (e) {}
          
          toast.error('Failed to generate invoice', { id: 'invoice-download' })
          reject(error)
        }
      }
      
      // Render the OrderInvoice component with the full order data
      root.render(
        React.createElement(OrderInvoiceComponent, {
          initialOrder: fullOrder,
          onRenderComplete: handleRenderComplete
        })
      )
    })
    
  } catch (error) {
    console.error('Invoice download error:', error)
    toast.error('Failed to download invoice', { id: 'invoice-download' })
  }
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
    <div className="min-h-screen bg-white py-3 sm:py-6">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="mb-3 sm:mb-4">
          <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'My Orders' }]} />
        </div>

        {/* Compact Header */}
        <div className="bg-white rounded-xl shadow-sm p-3 sm:p-4 mb-4 sm:mb-6 border border-gray-100">
          <div className="flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-lg flex items-center justify-center flex-shrink-0">
                  <ShoppingBag className="text-white" size={16} />
                </div>
                <div className="min-w-0">
                  <h1 className="text-lg sm:text-2xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent">
                    My Orders
                  </h1>
                  <p className="text-gray-600 text-xs sm:text-sm">Track and manage your orders</p>
                </div>
              </div>
              {orders && (
                <div className="flex items-center gap-2 mt-2">
                  <div className="text-xs sm:text-sm font-semibold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-full">
                    {filteredOrders.length} of {orders.length}
                  </div>
                  {loading && (
                    <div className="flex items-center gap-1 text-gray-600 text-xs">
                      <Loader size={12} className="animate-spin" />
                      <span className="hidden sm:inline">Refreshing...</span>
                    </div>
                  )}
                </div>
              )}
            </div>
            
            <button
              onClick={() => window.location.reload()}
              className="p-2 sm:p-3 bg-gray-50 hover:bg-gray-100 text-gray-600 rounded-lg transition-colors border border-gray-200 flex-shrink-0"
              title="Refresh orders"
            >
              <RefreshCw size={16} />
            </button>
          </div>

          {/* Compact Search and Filters */}
          {orders && orders.length > 0 && (
            <div className="mt-3 pt-3 border-t border-gray-100">
              <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                {/* Search */}
                <div className="flex-1">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search orders..."
                      value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-gray-900 placeholder-gray-500 text-sm"
                    />
                  </div>
                </div>
                
                {/* Status Filter */}
                <div className="sm:w-36">
                  <div className="relative">
                    <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-gray-900 appearance-none bg-white text-sm"
                    >
                      <option value="all">All</option>
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="processing">Processing</option>
                      <option value="shipped">Shipped</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>

                
                {/* Sort */}
                <div className="sm:w-32">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-gray-900 appearance-none bg-white text-sm"
                  >
                    <option value="newest">Newest</option>
                    <option value="oldest">Oldest</option>
                    <option value="amount-high">High ₹</option>
                    <option value="amount-low">Low ₹</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Main Content */}
        <div>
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