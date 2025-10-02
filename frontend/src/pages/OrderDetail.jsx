import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb'
import * as api from '../api'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import OrderInvoice from './OrderInvoice'
import { 
  Calendar, 
  MapPin, 
  CreditCard, 
  Download, 
  CheckCircle, 
  Clock, 
  Truck, 
  XCircle, 
  RotateCcw,
  User,
  Package,
  DollarSign,
  ShoppingBag,
  ArrowLeft,
  Phone,
  Star,
  Copy,
  ExternalLink,
  Shield,
  RefreshCw,
  Eye,
  ChevronRight,
  Mail,
  FileText,
  AlertCircle,
  Home
} from 'lucide-react'

const formatDate = (d) => {
  if (!d) return '—'
  try { 
    return new Date(d).toLocaleString(undefined, { 
      dateStyle: 'medium', 
      timeStyle: 'short' 
    }) 
  } catch (e) { return String(d) }
}

const formatCurrency = (v) => {
  const amount = Number(v || 0)
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount)
}

// helper to extract tax rate percentage (if present)
const getTaxRate = (item) => {
  if (!item) return null
  if (typeof item.tax_rate !== 'undefined' && item.tax_rate !== null) return item.tax_rate
  if (typeof item.tax_percent !== 'undefined' && item.tax_percent !== null) return item.tax_percent
  if (typeof item.taxRate !== 'undefined' && item.taxRate !== null) return item.taxRate
  // some APIs may send a fractional tax (e.g., 0.18) or a percent string
  if (typeof item.tax === 'number' && item.tax <= 100 && item.tax >= 0) return item.tax
  return null
}

// return normalized tax percent (e.g. 0.18 -> 18, 18 -> 18)
const getTaxPercent = (item) => {
  const raw = getTaxRate(item)
  if (raw === null) return null
  const num = Number(raw)
  if (Number.isNaN(num)) return null
  return (num > 0 && num < 1) ? num * 100 : num
}

// return unit price excluding tax when unit price is tax-inclusive
const getUnitExclusive = (item) => {
  const unit = Number(item.unit_price || item.price || item.price_at_add || 0)
  const ratePercent = getTaxPercent(item)
  if (!ratePercent) return unit
  const exclusive = unit / (1 + (ratePercent/100))
  return Math.round(exclusive)
}

const getStatusConfig = (status) => {
  const statusMap = {
    pending: { 
      color: 'bg-gradient-to-r from-yellow-50 to-orange-50 text-yellow-800 border-yellow-200', 
      gradient: 'from-yellow-400 to-orange-400',
      icon: Clock, 
      label: 'Pending',
      description: 'Your order is being reviewed',
      progress: 20
    },
    confirmed: { 
      color: 'bg-gradient-to-r from-blue-50 to-indigo-50 text-blue-800 border-blue-200', 
      gradient: 'from-blue-400 to-indigo-400',
      icon: CheckCircle, 
      label: 'Confirmed',
      description: 'Order confirmed and being prepared',
      progress: 40
    },
    processing: { 
      color: 'bg-gradient-to-r from-indigo-50 to-purple-50 text-indigo-800 border-indigo-200', 
      gradient: 'from-indigo-400 to-purple-400',
      icon: Package, 
      label: 'Processing',
      description: 'Your items are being packed',
      progress: 60
    },
    shipped: { 
      color: 'bg-gradient-to-r from-purple-50 to-pink-50 text-purple-800 border-purple-200', 
      gradient: 'from-purple-400 to-pink-400',
      icon: Truck, 
      label: 'Shipped',
      description: 'Your order is on the way',
      progress: 80
    },
    delivered: { 
      color: 'bg-gradient-to-r from-green-50 to-emerald-50 text-green-800 border-green-200', 
      gradient: 'from-green-400 to-emerald-400',
      icon: CheckCircle, 
      label: 'Delivered',
      description: 'Order delivered successfully',
      progress: 100
    },
    cancelled: { 
      color: 'bg-gradient-to-r from-red-50 to-rose-50 text-red-800 border-red-200', 
      gradient: 'from-red-400 to-rose-400',
      icon: XCircle, 
      label: 'Cancelled',
      description: 'Order has been cancelled',
      progress: 0
    },
    returned: { 
      color: 'bg-gradient-to-r from-gray-50 to-slate-50 text-gray-800 border-gray-200', 
      gradient: 'from-gray-400 to-slate-400',
      icon: RotateCcw, 
      label: 'Returned',
      description: 'Order has been returned',
      progress: 0
    }
  }
  return statusMap[(status||'').toLowerCase()] || { 
    color: 'bg-gradient-to-r from-gray-50 to-slate-50 text-gray-800 border-gray-200', 
    gradient: 'from-gray-400 to-slate-400',
    icon: AlertCircle, 
    label: status || 'Unknown',
    description: 'Status unknown',
    progress: 0
  }
}

const StatusBadge = ({ status, showProgress = false, className = "" }) => {
  const config = getStatusConfig(status)
  const Icon = config.icon
  
  return (
    <div className={`inline-flex flex-col items-center gap-2 ${className}`}>
      <span className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border shadow-sm ${config.color} transition-all duration-200 hover:shadow-md`}>
        <Icon size={16} className="flex-shrink-0" />
        <span>{config.label}</span>
      </span>
      {showProgress && (
        <div className="w-full">
          <div className="flex justify-between text-xs text-gray-600 mb-1">
            <span>{config.description}</span>
            <span>{config.progress}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
            <div 
              className={`h-full bg-gradient-to-r ${config.gradient} rounded-full transition-all duration-1000 ease-out`}
              style={{ width: `${config.progress}%` }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

const LoadingState = () => (
  <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-indigo-50 p-4 sm:p-8">
    <div className="max-w-7xl mx-auto">
      {/* Header Skeleton */}
      <div className="mb-6">
        <div className="h-4 bg-gray-200 rounded w-64 animate-pulse"></div>
      </div>
      
      <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
        {/* Header Section Skeleton */}
        <div className="relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 opacity-60"></div>
          <div className="absolute inset-0 bg-white/80 backdrop-blur-sm"></div>
          
          <div className="relative p-8">
            <div className="flex items-start gap-4 mb-6">
              <div className="w-12 h-12 bg-gradient-to-r from-gray-200 to-gray-300 rounded-xl animate-pulse"></div>
              <div className="flex-1">
                <div className="h-8 bg-gray-200 rounded w-64 mb-3 animate-pulse"></div>
                <div className="space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-48 animate-pulse"></div>
                  <div className="h-4 bg-gray-200 rounded w-32 animate-pulse"></div>
                </div>
              </div>
              <div className="text-right">
                <div className="h-12 bg-gray-200 rounded w-32 mb-4 animate-pulse"></div>
                <div className="h-8 bg-gray-200 rounded w-24 animate-pulse"></div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Content Skeleton */}
        <div className="p-8">
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
            {/* Left Column */}
            <div className="xl:col-span-2 space-y-6">
              {/* Items Section */}
              <div className="bg-gray-50 rounded-2xl p-6">
                <div className="h-6 bg-gray-200 rounded w-48 mb-4 animate-pulse"></div>
                <div className="space-y-4">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="bg-white rounded-xl p-4 border border-gray-200">
                      <div className="flex gap-4">
                        <div className="w-16 h-16 bg-gray-200 rounded-xl animate-pulse"></div>
                        <div className="flex-1">
                          <div className="h-4 bg-gray-200 rounded w-3/4 mb-2 animate-pulse"></div>
                          <div className="h-3 bg-gray-200 rounded w-1/2 mb-3 animate-pulse"></div>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="h-3 bg-gray-200 rounded animate-pulse"></div>
                            <div className="h-3 bg-gray-200 rounded animate-pulse"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Addresses Section */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[1, 2].map(i => (
                  <div key={i} className="bg-gray-50 rounded-2xl p-6">
                    <div className="h-6 bg-gray-200 rounded w-32 mb-4 animate-pulse"></div>
                    <div className="space-y-2">
                      <div className="h-4 bg-gray-200 rounded w-full animate-pulse"></div>
                      <div className="h-4 bg-gray-200 rounded w-3/4 animate-pulse"></div>
                      <div className="h-4 bg-gray-200 rounded w-1/2 animate-pulse"></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            {/* Right Column */}
            <div className="space-y-6">
              {[1, 2].map(i => (
                <div key={i} className="bg-gray-50 rounded-2xl p-6">
                  <div className="h-6 bg-gray-200 rounded w-32 mb-4 animate-pulse"></div>
                  <div className="space-y-3">
                    {[1, 2, 3, 4].map(j => (
                      <div key={j} className="flex justify-between">
                        <div className="h-4 bg-gray-200 rounded w-20 animate-pulse"></div>
                        <div className="h-4 bg-gray-200 rounded w-16 animate-pulse"></div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      
      {/* Loading Animation */}
      <div className="fixed bottom-8 right-8">
        <div className="bg-white rounded-full shadow-lg p-4 border border-gray-200">
          <div className="flex items-center gap-3">
            <div className="relative w-6 h-6">
              <div className="absolute inset-0 bg-gradient-to-r from-blue-400 to-purple-500 rounded-full animate-spin"></div>
              <div className="absolute inset-1 bg-white rounded-full"></div>
            </div>
            <span className="text-sm font-medium text-gray-700">Loading order details...</span>
          </div>
        </div>
      </div>
    </div>
  </div>
)

export default function OrderDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let mounted = true
    const load = async () => {
      setLoading(true)
      try {
        const res = await api.getOrder(id)
        const ord = (res && res.data) ? res.data : res
        if (mounted) setOrder(ord)
      } catch (e) {
        console.error('failed to load order', e)
        toast.error('Failed to load order details')
        navigate('/orders')
      } finally { 
        if (mounted) setLoading(false) 
      }
    }
    if (user) load()
    return () => mounted = false
  }, [id, user, navigate])

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 flex items-center justify-center p-4">
        <div className="text-center max-w-md mx-auto">
          <div className="relative w-20 h-20 mx-auto mb-6">
            <div className="absolute inset-0 bg-gradient-to-r from-red-400 to-pink-500 rounded-full animate-pulse"></div>
            <div className="absolute inset-2 bg-white rounded-full flex items-center justify-center">
              <Shield className="w-8 h-8 text-red-600" />
            </div>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Authentication Required</h2>
          <p className="text-gray-600 mb-6">Please log in to view your order details and track your purchases.</p>
          <div className="space-y-3">
            <Link 
              to="/login" 
              className="inline-flex items-center justify-center gap-2 w-full px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-purple-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
            >
              <User size={18} />
              Sign In to Continue
            </Link>
            <Link 
              to="/register" 
              className="inline-flex items-center justify-center gap-2 w-full px-6 py-3 border border-gray-300 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-colors"
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (loading) return <LoadingState />

  const displayNumber = order ? (order.order_number || order.id) : id

  // derive totals assuming unit_price already includes tax
  const derivedTotals = (order && (order.items || []).length) ? (order.items || []).reduce((acc, it) => {
    const unit = Number(it.unit_price || it.price || it.price_at_add || 0)
    const qty = Number(it.qty || it.quantity || 1)
    const amount = unit * qty
    let tax = 0
    if (typeof it.tax_amount !== 'undefined') {
      tax = Number(it.tax_amount)
    } else {
      const ratePercent = getTaxPercent(it)
      if (ratePercent !== null) {
        // compute exclusive total for this line then tax is amount - base
        const exclusiveUnit = unit / (1 + (ratePercent/100))
        const base = Math.round(exclusiveUnit * qty)
        tax = amount - base
      }
    }
    const base = amount - tax
    acc.subtotal += base
    acc.tax += tax
    acc.total += amount
    return acc
  }, { subtotal: 0, tax: 0, total: 0 }) : { subtotal: 0, tax: 0, total: 0 }

  // Normalize addresses: if one is missing, fall back to the other
  const billing = order?.billing_address || null
  const shipping = order?.shipping_address || null
  const displayedBilling = billing || shipping || null
  const displayedShipping = shipping || billing || null
  const addressesMatch = displayedBilling && displayedShipping && JSON.stringify(displayedBilling) === JSON.stringify(displayedShipping)

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-indigo-50 py-2 sm:py-4">
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        {/* Breadcrumb */}
        <div className="mb-3 sm:mb-4">
          <Breadcrumb 
            items={[
              { label: 'Home', to: '/' }, 
              { label: 'My Orders', to: '/orders' }, 
              { label: `Order ${displayNumber}` }
            ]} 
          />
        </div>

        <div className="bg-white rounded-xl sm:rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
          {order && (
            <div>
              {/* Header Section */}
              <header className="relative overflow-hidden">
                {/* Background Gradient */}
                <div className="absolute inset-0 bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 opacity-60"></div>
                <div className="absolute inset-0 bg-white/80 backdrop-blur-sm"></div>
                
                <div className="relative p-3">
                  {/* Mobile Compact Header */}
                  <div className="sm:hidden">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <div className="w-6 h-6 bg-gradient-to-r from-blue-500 to-purple-500 rounded flex items-center justify-center flex-shrink-0">
                          <ShoppingBag className="text-white" size={12} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h1 className="text-base font-bold text-gray-900 truncate">
                            Order #{displayNumber}
                          </h1>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <div className="text-sm font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                          {formatCurrency(order.grand_total || order.total || order.total_amount)}
                        </div>
                      </div>
                    </div>
                    
                    {/* Mobile Info Row */}
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      <div className="bg-white/60 rounded px-2 py-1.5 backdrop-blur-sm">
                        <div className="flex items-center gap-1 text-gray-600 text-xs">
                          <Calendar size={8} className="flex-shrink-0" />
                          <span className="font-medium">Placed</span>
                        </div>
                        <div className="text-xs font-semibold text-gray-800 mt-0.5 truncate">
                          {new Date(order.created_at || order.created).toLocaleDateString('en-US', { 
                            month: 'short', 
                            day: 'numeric',
                            year: '2-digit'
                          })}
                        </div>
                      </div>
                      
                      <div className="bg-white/60 rounded px-2 py-1.5 backdrop-blur-sm">
                        <div className="flex items-center gap-1 text-gray-600 text-xs">
                          <Package size={8} className="flex-shrink-0" />
                          <span className="font-medium">Status</span>
                        </div>
                        <div className="mt-0.5">
                          <StatusBadge 
                            status={order.status || order.payment_status || 'pending'} 
                            showProgress={false}
                            className="text-xs px-1.5 py-0.5"
                          />
                        </div>
                      </div>
                    </div>
                    
                    {order.id && (
                      <div className="bg-white/60 rounded px-2 py-1.5 backdrop-blur-sm">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1 text-gray-600 text-xs">
                            <FileText size={8} className="flex-shrink-0" />
                            <span className="font-medium">Order ID</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="font-mono text-xs text-gray-800">{order.id}</span>
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(order.id)
                                toast.success('Order ID copied!')
                              }}
                              className="text-blue-600 hover:text-blue-700 transition-colors p-0.5"
                            >
                              <Copy size={8} />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Desktop Header */}
                  <div className="hidden sm:block">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-500 rounded-lg flex items-center justify-center shadow-sm flex-shrink-0">
                          <ShoppingBag className="text-white" size={16} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h1 className="text-lg sm:text-xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent leading-tight">
                            Order #{displayNumber}
                          </h1>
                          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1.5 mt-1.5">
                            <div className="flex items-center gap-1.5 text-gray-600 bg-white/60 px-2 py-1 rounded backdrop-blur-sm text-xs">
                              <Calendar size={10} className="flex-shrink-0" />
                              <span className="font-medium truncate">Placed: {formatDate(order.created_at || order.created)}</span>
                            </div>
                            {order.id && (
                              <div className="flex items-center gap-1.5 text-gray-600 bg-white/60 px-2 py-1 rounded backdrop-blur-sm text-xs">
                                <FileText size={10} className="flex-shrink-0" />
                                <span className="font-mono font-medium truncate">ID: {order.id}</span>
                                <button
                                  onClick={() => {
                                    navigator.clipboard.writeText(order.id)
                                    toast.success('Order ID copied!')
                                  }}
                                  className="text-blue-600 hover:text-blue-700 transition-colors flex-shrink-0 p-0.5"
                                >
                                  <Copy size={8} />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      {/* Order Status on the right */}
                      <div className="flex flex-col items-end gap-2 flex-shrink-0">
                        <StatusBadge 
                          status={order.status || order.payment_status || 'pending'} 
                          showProgress={false}
                          className="text-xs"
                        />
                        <div className="text-right">
                          <div className="text-lg sm:text-xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                            {formatCurrency(order.grand_total || order.total || order.total_amount)}
                          </div>
                          <p className="text-xs text-gray-600">Total paid</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </header>

              {/* Order Progress Timeline - Mobile & Desktop */}
              <div className="px-3 sm:px-4 py-2 sm:py-3 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-blue-50">
                <div className="mb-2 sm:mb-2">
                  <h3 className="text-xs sm:text-sm font-semibold text-gray-700 flex items-center gap-1.5 sm:gap-2">
                    <div className="w-4 h-4 sm:w-5 sm:h-5 bg-gradient-to-r from-blue-500 to-purple-500 rounded flex items-center justify-center">
                      <Clock size={8} className="text-white sm:w-2.5 sm:h-2.5" />
                    </div>
                    Order Progress
                  </h3>
                </div>
                
                {/* Desktop Timeline */}
                <div className="hidden sm:flex gap-4 justify-between items-center">
                  {[
                    { key: 'placed', label: 'Placed', icon: ShoppingBag },
                    { key: 'confirmed', label: 'Confirmed', icon: CheckCircle },
                    { key: 'processing', label: 'Processing', icon: Package },
                    { key: 'shipped', label: 'Shipped', icon: Truck },
                    { key: 'delivered', label: 'Delivered', icon: Home }
                  ].map((step, index) => {
                    const currentStatus = (order.status || order.payment_status || 'pending').toLowerCase()
                    const statusOrder = ['pending', 'placed', 'confirmed', 'processing', 'shipped', 'delivered']
                    const currentIndex = statusOrder.indexOf(currentStatus)
                    const stepIndex = statusOrder.indexOf(step.key)
                    
                    const isActive = stepIndex <= currentIndex || (step.key === 'placed' && currentIndex >= 0)
                    const isCurrent = step.key === currentStatus || 
                                     (step.key === 'placed' && ['pending', 'placed'].includes(currentStatus)) ||
                                     (step.key === 'confirmed' && currentStatus === 'processing')
                    
                    const StepIcon = step.icon
                    
                    return (
                      <div key={step.key} className="flex flex-col items-center flex-1 min-w-0 relative">
                        {/* Connecting Line */}
                        {index < 4 && (
                          <div className="absolute top-5 left-1/2 w-full h-0.5 bg-gray-200 -translate-y-1/2 z-0">
                            <div 
                              className={`h-full transition-all duration-700 ease-out ${
                                isActive ? 'bg-gradient-to-r from-green-400 to-blue-500' : 'bg-gray-200'
                              }`}
                              style={{ 
                                width: isActive ? '100%' : '0%'
                              }}
                            />
                          </div>
                        )}
                        
                        {/* Step Circle */}
                        <div className={`relative z-10 w-10 h-10 rounded-full border-2 transition-all duration-300 flex items-center justify-center ${
                          isCurrent
                            ? 'border-blue-500 bg-blue-500 ring-2 ring-blue-200 shadow-lg'
                            : isActive
                            ? 'border-green-500 bg-green-500 shadow-md'
                            : 'border-gray-300 bg-white'
                        }`}>
                          <StepIcon 
                            size={isCurrent ? 16 : 14} 
                            className={`${
                              isActive ? 'text-white' : 'text-gray-400'
                            } ${isCurrent ? 'animate-pulse' : ''}`} 
                          />
                        </div>
                        
                        {/* Step Label */}
                        <div className="mt-1.5 text-center">
                          <div className={`text-sm font-medium transition-colors duration-300 ${
                            isCurrent
                              ? 'text-blue-600'
                              : isActive
                              ? 'text-green-600'
                              : 'text-gray-500'
                          }`}>
                            {step.label}
                          </div>
                          
                          {/* Status Indicator */}
                          {isCurrent && (
                            <div className="mt-0.5">
                              <div className="inline-flex items-center gap-1 bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-xs font-semibold">
                                <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse"></div>
                                Current
                              </div>
                            </div>
                          )}
                          
                          {isActive && !isCurrent && (
                            <div className="mt-0.5">
                              <div className="inline-flex items-center gap-1 text-green-600 text-xs">
                                <CheckCircle size={10} />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Mobile Timeline - Compact horizontal steps */}
                <div className="sm:hidden">
                  <div className="flex justify-between items-center gap-1 mb-3">
                    {[
                      { key: 'placed', label: 'Placed', short: 'P', icon: ShoppingBag },
                      { key: 'confirmed', label: 'Confirmed', short: 'C', icon: CheckCircle },
                      { key: 'processing', label: 'Processing', short: 'Pr', icon: Package },
                      { key: 'shipped', label: 'Shipped', short: 'S', icon: Truck },
                      { key: 'delivered', label: 'Delivered', short: 'D', icon: Home }
                    ].map((step, index) => {
                      const currentStatus = (order.status || order.payment_status || 'pending').toLowerCase()
                      const statusOrder = ['pending', 'placed', 'confirmed', 'processing', 'shipped', 'delivered']
                      const currentIndex = statusOrder.indexOf(currentStatus)
                      const stepIndex = statusOrder.indexOf(step.key)
                      
                      const isActive = stepIndex <= currentIndex || (step.key === 'placed' && currentIndex >= 0)
                      const isCurrent = step.key === currentStatus || 
                                       (step.key === 'placed' && ['pending', 'placed'].includes(currentStatus)) ||
                                       (step.key === 'confirmed' && currentStatus === 'processing')
                      
                      const StepIcon = step.icon
                      
                      return (
                        <div key={step.key} className="flex flex-col items-center flex-1 relative">
                          {/* Connecting Line */}
                          {index < 4 && (
                            <div className="absolute top-3 left-1/2 w-full h-0.5 bg-gray-200 -translate-y-1/2 z-0">
                              <div 
                                className={`h-full transition-all duration-500 ${
                                  isActive ? 'bg-gradient-to-r from-green-400 to-blue-500' : 'bg-gray-200'
                                }`}
                                style={{ 
                                  width: isActive ? '100%' : '0%'
                                }}
                              />
                            </div>
                          )}
                          
                          {/* Step Circle */}
                          <div className={`relative z-10 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
                            isCurrent
                              ? 'border-blue-500 bg-blue-500 ring-2 ring-blue-100'
                              : isActive
                              ? 'border-green-500 bg-green-500'
                              : 'border-gray-300 bg-white'
                          }`}>
                            <StepIcon 
                              size={10} 
                              className={`${
                                isActive ? 'text-white' : 'text-gray-400'
                              } ${isCurrent ? 'animate-pulse' : ''}`} 
                            />
                          </div>
                          
                          {/* Step Label */}
                          <div className="mt-1 text-center">
                            <div className={`text-xs font-medium transition-colors duration-300 ${
                              isCurrent
                                ? 'text-blue-600'
                                : isActive
                                ? 'text-green-600'
                                : 'text-gray-500'
                            }`}>
                              {step.short}
                            </div>
                            
                            {/* Current indicator */}
                            {isCurrent && (
                              <div className="w-1 h-1 bg-blue-500 rounded-full mx-auto mt-0.5 animate-pulse"></div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  
                  {/* Current status label for mobile */}
                  <div className="text-center">
                    <div className="inline-flex items-center gap-1.5 bg-white/80 backdrop-blur-sm px-3 py-1.5 rounded-full border border-gray-200">
                      <div className={`w-2 h-2 rounded-full animate-pulse ${
                        (order.status || order.payment_status || 'pending').toLowerCase() === 'delivered' 
                          ? 'bg-green-500' 
                          : 'bg-blue-500'
                      }`}></div>
                      <span className="text-xs font-medium text-gray-700 capitalize">
                        {(order.status || order.payment_status || 'pending').replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                </div>

              </div>

              {/* Action Buttons */}
              <div className="px-3 sm:px-4 pb-2 sm:pb-3 border-b border-gray-100">
                <div className="flex flex-col sm:flex-row gap-2 justify-center sm:justify-end">
                  {((order.status || order.payment_status || '') .toString().toLowerCase() === 'delivered' || (order.status || order.payment_status || '').toString().toLowerCase() === 'completed') && (
                    <button
                          onClick={async (e) => {
                          e.preventDefault()
                          toast.loading('Preparing invoice...')
                          try {
                            const res = await api.getOrder(order.id || id)
                            const ord = (res && res.data) ? res.data : res

                            let html2canvas
                            try {
                              const mod = await import('html2canvas')
                              html2canvas = mod.default || mod
                            } catch (impErr) {
                              console.warn('html2canvas not available, falling back to jsPDF table', impErr)
                            }

                            if (html2canvas) {
                              const { default: jspdf } = await import('jspdf')
                              const container = document.createElement('div')
                              container.style.position = 'fixed'
                              container.style.left = '-10000px'
                              container.style.top = '0'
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
                                  const offscreenOrder = Object.assign({}, ord, { __forceDesktop: true })
                                  root.render(
                                    <MemoryRouter>
                                      <OrderInvoice initialOrder={offscreenOrder} />
                                    </MemoryRouter>
                                  )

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

                                  ;(async () => {
                                    try {
                                      await waitForImages(container)
                                      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
                                      try { if (document && document.fonts && document.fonts.ready) await document.fonts.ready } catch (e) {}
                                      await new Promise(r => setTimeout(r, 900))

                                      const canvas = await html2canvas(container, { scale: 2, useCORS: true })
                                      if (!canvas || !canvas.width || !canvas.height) throw new Error('Captured canvas is empty')

                                      const pdf = new jspdf('p', 'pt', 'a4')
                                      const pdfWidth = pdf.internal.pageSize.getWidth()
                                      const pdfPageHeight = pdf.internal.pageSize.getHeight()
                                      const pxPerPt = canvas.width / pdfWidth
                                      const pageHeightPx = Math.floor(pdfPageHeight * pxPerPt)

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
                                      try { if (root) root.unmount() } catch(_) {}
                                      try { document.body.removeChild(container) } catch(_) {}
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
                              const { default: jspdf } = await import('jspdf')
                              const autoTable = (await import('jspdf-autotable')).default
                              const ord = (res && res.data) ? res.data : res
                              const doc = new jspdf({ unit: 'pt', format: 'a4' })
                              const items = ord.items || []
                              const tableBody = items.map(it => {
                                const unit = Number(it.unit_price || it.price || it.price_at_add || 0)
                                const qty = Number(it.qty || it.quantity || 1)
                                const amount = unit * qty
                                // compute tax as portion of tax-inclusive price when tax_rate available
                                let tax = 0
                                if (typeof it.tax_amount !== 'undefined') {
                                  tax = Number(it.tax_amount)
                                } else {
                                  const ratePercent = getTaxPercent(it)
                                  if (ratePercent !== null) {
                                    const exclusiveUnit = unit / (1 + (ratePercent/100))
                                    const base = Math.round(exclusiveUnit * qty)
                                    tax = amount - base
                                  }
                                }
                                const taxRate = getTaxPercent(it) !== null ? String(getTaxPercent(it)) : ''
                                const exclusiveUnit = (getTaxPercent(it) !== null) ? Math.round(unit / (1 + (getTaxPercent(it)/100))) : unit
                                return [it.product_name || it.name || 'Product', it.sku || '', taxRate ? `${taxRate}%` : '-', String(qty), `₹${exclusiveUnit.toLocaleString()}`, `₹${amount.toLocaleString()}`, tax ? `₹${tax.toLocaleString()}` : '-']
                              })
                              autoTable(doc, {
                                startY: 60,
                                head: [['Product', 'SKU', 'Tax Rate', 'Qty', 'Unit (excl)', 'Amount', 'Tax']],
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
                            if (err && err.stack) console.error('PDF generation error stack:', err.stack)
                            else console.error('Failed to generate invoice PDF', err)
                          }
                        }}
                        className="inline-flex items-center justify-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg sm:rounded-xl font-semibold sm:font-bold hover:from-blue-700 hover:to-indigo-700 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 group text-sm sm:text-base"
                      >
                      <Download size={16} className="group-hover:animate-bounce flex-shrink-0" />
                      <span className="truncate">Download Invoice</span>
                    </button>
                  )}
                  
                  <Link 
                    to="/orders" 
                    className="inline-flex items-center justify-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 border-2 border-gray-300 text-gray-700 rounded-lg sm:rounded-xl font-semibold sm:font-bold hover:bg-gray-50 hover:border-gray-400 transition-all duration-200 shadow-sm hover:shadow-md transform hover:-translate-y-0.5 group text-sm sm:text-base"
                  >
                    <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform duration-200 flex-shrink-0" />
                    <span className="truncate">Back to Orders</span>
                  </Link>
                  
                  <button
                    onClick={() => window.location.reload()}
                    className="inline-flex items-center justify-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 bg-gradient-to-r from-gray-100 to-gray-200 text-gray-700 rounded-lg sm:rounded-xl font-semibold sm:font-bold hover:from-gray-200 hover:to-gray-300 transition-all duration-200 shadow-sm hover:shadow-md transform hover:-translate-y-0.5 group text-sm sm:text-base"
                  >
                    <RefreshCw size={16} className="group-hover:rotate-180 transition-transform duration-500 flex-shrink-0" />
                    <span className="truncate">Refresh</span>
                  </button>
                </div>
              </div>

              {/* Main Content */}
              <main className="p-2 sm:p-3">
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">
                  {/* Left Column - Items and Addresses */}
                  <section className="xl:col-span-2 space-y-3">
                    {/* Order Items Card */}
                    <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                      <div className="bg-gray-50 border-b border-gray-200 p-3">
                        <div className="flex items-center justify-between">
                          <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                            <div className="w-6 h-6 bg-gradient-to-r from-blue-500 to-purple-500 rounded flex items-center justify-center flex-shrink-0">
                              <Package size={12} className="text-white" />
                            </div>
                            <span>Order Items</span>
                          </h2>
                          <span className="text-xs text-gray-500 bg-blue-50 px-2 py-1 rounded font-medium border border-blue-100">
                            {(order.items || []).length} items
                          </span>
                        </div>
                      </div>
                      
                      <div className="p-3">

                        {/* Mobile View - Compact Cards */}
                        <div className="sm:hidden space-y-2">
                          {(order.items || []).map((item, index) => {
                            const unitPrice = Number(item.unit_price || item.price || item.price_at_add || 0)
                            const quantity = Number(item.qty || item.quantity || 1)
                            const amount = unitPrice * quantity
                            let taxAmount = 0
                            if (typeof item.tax_amount !== 'undefined') {
                              taxAmount = Number(item.tax_amount)
                            } else {
                              const ratePercent = getTaxPercent(item)
                              if (ratePercent !== null) {
                                const exclusiveUnit = unitPrice / (1 + (ratePercent/100))
                                const base = Math.round(exclusiveUnit * quantity)
                                taxAmount = amount - base
                              } else {
                                taxAmount = 0
                              }
                            }
                            
                            const variant = item.variant_label 
                              ? (Array.isArray(item.variant_label) 
                                  ? item.variant_label.join(' | ') 
                                  : String(item.variant_label))
                              : (item.attributes 
                                  ? Object.values(item.attributes).join(' | ') 
                                  : '')

                            return (
                              <div key={index} className="bg-white rounded-lg border border-gray-200 p-3">
                                <div className="flex gap-3">
                                  <div className="relative w-12 h-12 bg-gradient-to-br from-gray-100 to-gray-200 rounded-lg overflow-hidden flex-shrink-0">
                                    { (item.image || item.product_image) 
                                      ? <img 
                                          src={item.image || item.product_image} 
                                          className="w-full h-full object-cover" 
                                          alt={item.product_name || item.name} 
                                        /> 
                                      : <div className="w-full h-full flex items-center justify-center text-gray-400">
                                          <Package size={16} />
                                        </div> 
                                    }
                                    <div className="absolute -top-1 -right-1 bg-blue-500 text-white text-xs font-bold rounded-full w-4 h-4 flex items-center justify-center">
                                      {quantity}
                                    </div>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-start mb-1">
                                      <h3 className="font-semibold text-gray-900 text-sm leading-tight truncate flex-1 mr-2">
                                        {item.product_name || item.name || 'Product'}
                                      </h3>
                                      <span className="font-bold text-blue-600 text-sm flex-shrink-0">{formatCurrency(amount)}</span>
                                    </div>
                                    {(item.sku || variant) && (
                                      <p className="text-xs text-gray-600 mb-1 truncate">
                                        {item.sku && `SKU: ${item.sku}`}
                                        {item.sku && variant && ' • '}
                                        {variant}
                                      </p>
                                    )}
                                    <div className="flex justify-between items-center text-xs text-gray-600">
                                      <span>{formatCurrency(getUnitExclusive(item))} × {quantity}</span>
                                      {getTaxRate(item) !== null && (
                                        <span className="bg-yellow-100 text-yellow-800 px-1.5 py-0.5 rounded text-xs font-medium">
                                          {String(getTaxPercent(item))}% tax
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )
                          })}
                        </div>

                        {/* Desktop View - Compact Table */}
                        <div className="hidden sm:block rounded-lg border border-gray-200">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="bg-gradient-to-r from-gray-50 to-blue-50 border-b border-gray-200">
                                <th className="text-left p-3 font-bold text-gray-800 text-xs uppercase tracking-wide">Product</th>
                                <th className="text-right p-3 font-bold text-gray-800 text-xs uppercase tracking-wide">Price</th>
                                <th className="text-center p-3 font-bold text-gray-800 text-xs uppercase tracking-wide">Tax</th>
                                <th className="text-center p-3 font-bold text-gray-800 text-xs uppercase tracking-wide">Qty</th>
                                <th className="text-right p-3 font-bold text-gray-800 text-xs uppercase tracking-wide">Total</th>
                              </tr>
                            </thead>
                          <tbody className="divide-y divide-gray-100">
                            {(order.items || []).map((item, index) => {
                              const unitPrice = Number(item.unit_price || item.price || item.price_at_add || 0)
                              const quantity = Number(item.qty || item.quantity || 1)
                              const amount = unitPrice * quantity
                              let taxAmount = 0
                              if (typeof item.tax_amount !== 'undefined') {
                                taxAmount = Number(item.tax_amount)
                              } else {
                                const ratePercent = getTaxPercent(item)
                                if (ratePercent !== null) {
                                  const exclusiveUnit = unitPrice / (1 + (ratePercent/100))
                                  const base = Math.round(exclusiveUnit * quantity)
                                  taxAmount = amount - base
                                } else {
                                  taxAmount = 0
                                }
                              }
                              
                              const variant = item.variant_label 
                                ? (Array.isArray(item.variant_label) 
                                    ? item.variant_label.join(' | ') 
                                    : String(item.variant_label))
                                : (item.attributes 
                                    ? Object.values(item.attributes).join(' | ') 
                                    : '')

                              return (
                                                <tr key={index} className="hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-b-0">
                                  <td className="p-3">
                                    <div className="flex items-center gap-3">
                                      <div className="w-10 h-10 bg-gradient-to-br from-gray-100 to-gray-200 rounded-lg overflow-hidden flex-shrink-0">
                                        { (item.image || item.product_image) 
                                          ? <img 
                                              src={item.image || item.product_image} 
                                              className="w-full h-full object-cover" 
                                              alt={item.product_name || item.name} 
                                            /> 
                                          : <div className="w-full h-full flex items-center justify-center text-gray-400">
                                              <Package size={14} />
                                            </div> 
                                        }
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <div className="font-semibold text-gray-900 text-sm truncate">
                                          {item.product_name || item.name || 'Product'}
                                        </div>
                                        {(item.sku || variant) && (
                                          <div className="text-xs text-gray-600 mt-0.5 truncate">
                                            {item.sku && `SKU: ${item.sku}`}
                                            {item.sku && variant && ' • '}
                                            {variant}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </td>
                                  <td className="p-3 text-right font-semibold text-gray-900 text-sm">
                                    {formatCurrency(getUnitExclusive(item))}
                                  </td>
                                  <td className="p-3 text-center text-xs">
                                    {getTaxPercent(item) !== null ? (
                                      <span className="bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded font-semibold">
                                        {String(getTaxPercent(item))}%
                                      </span>
                                    ) : (
                                      <span className="text-gray-400">—</span>
                                    )}
                                  </td>
                                  <td className="p-3 text-center">
                                    <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-semibold text-sm">
                                      {quantity}
                                    </span>
                                  </td>
                                  <td className="p-3 text-right font-bold text-blue-600">
                                    {formatCurrency(amount)}
                                  </td>
                                </tr>
                              )
                            })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>

                    {/* Addresses Section */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {/* Billing Address */}
                      <div className="bg-white rounded-lg border border-purple-200 shadow-sm overflow-hidden">
                        <div className="bg-gradient-to-r from-purple-500 to-pink-500 p-3 text-white">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
                              <CreditCard size={14} className="text-white" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-bold text-white text-sm truncate">Billing Address</h3>
                            </div>
                          </div>
                        </div>
                        
                        <div className="p-3">

                          {displayedBilling ? (
                            <div>
                              <div className="flex items-center gap-2 mb-2">
                                <User size={14} className="text-purple-600 flex-shrink-0" />
                                <span className="font-semibold text-gray-900 text-sm truncate">
                                  {displayedBilling.recipient_name}
                                </span>
                              </div>
                              <div className="space-y-1 text-gray-700 text-sm">
                                <div className="flex items-start gap-2">
                                  <MapPin size={12} className="text-gray-400 mt-0.5 flex-shrink-0" />
                                  <div className="space-y-0.5 min-w-0">
                                    <p className="break-words">{displayedBilling.address_line1}</p>
                                    {displayedBilling.address_line2 && <p className="break-words">{displayedBilling.address_line2}</p>}
                                    <p className="break-words">{displayedBilling.city}, {displayedBilling.state} {displayedBilling.postal_code}</p>
                                    <p className="text-xs text-gray-600">{displayedBilling.country}</p>
                                  </div>
                                </div>
                                {displayedBilling.phone && (
                                  <div className="flex items-center gap-2 text-gray-600 pt-1.5 border-t border-gray-100">
                                    <Phone size={12} className="text-purple-600 flex-shrink-0" />
                                    <span className="text-sm truncate">{displayedBilling.phone}</span>
                                  </div>
                                )}
                              </div>
                              {(!billing && shipping) && (
                                <div className="bg-blue-50 border border-blue-200 rounded p-2 mt-2">
                                  <div className="flex items-center gap-1.5 text-blue-700 text-xs">
                                    <ExternalLink size={10} className="flex-shrink-0" />
                                    <span>Same as shipping address</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="text-center py-4">
                              <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-2">
                                <AlertCircle className="text-gray-400" size={16} />
                              </div>
                              <p className="text-gray-500 text-xs">No billing address provided</p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Shipping Address */}
                      <div className="bg-white rounded-lg border border-green-200 shadow-sm overflow-hidden">
                        <div className="bg-gradient-to-r from-green-500 to-emerald-500 p-3 text-white">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
                              <Truck size={14} className="text-white" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-bold text-white text-sm truncate">Shipping Address</h3>
                            </div>
                          </div>
                        </div>
                        
                        <div className="p-3">

                          {displayedShipping ? (
                            <div>
                              <div className="flex items-center gap-2 mb-2">
                                <User size={14} className="text-green-600 flex-shrink-0" />
                                <span className="font-semibold text-gray-900 text-sm truncate">
                                  {displayedShipping.recipient_name}
                                </span>
                              </div>
                              <div className="space-y-1 text-gray-700 text-sm">
                                <div className="flex items-start gap-2">
                                  <MapPin size={12} className="text-gray-400 mt-0.5 flex-shrink-0" />
                                  <div className="space-y-0.5 min-w-0">
                                    <p className="break-words">{displayedShipping.address_line1}</p>
                                    {displayedShipping.address_line2 && <p className="break-words">{displayedShipping.address_line2}</p>}
                                    <p className="break-words">{displayedShipping.city}, {displayedShipping.state} {displayedShipping.postal_code}</p>
                                    <p className="text-xs text-gray-600">{displayedShipping.country}</p>
                                  </div>
                                </div>
                                {displayedShipping.phone && (
                                  <div className="flex items-center gap-2 text-gray-600 pt-1.5 border-t border-gray-100">
                                    <Phone size={12} className="text-green-600 flex-shrink-0" />
                                    <span className="text-sm truncate">{displayedShipping.phone}</span>
                                  </div>
                                )}
                              </div>
                              {(!shipping && billing) && (
                                <div className="bg-blue-50 border border-blue-200 rounded p-2 mt-2">
                                  <div className="flex items-center gap-1.5 text-blue-700 text-xs">
                                    <ExternalLink size={10} className="flex-shrink-0" />
                                    <span>Same as billing address</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="text-center py-4">
                              <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-2">
                                <AlertCircle className="text-gray-400" size={16} />
                              </div>
                              <p className="text-gray-500 text-xs">No shipping address provided</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Right Column - Summary & Payment */}
                  <aside className="space-y-3">
                    {/* Order Summary */}
                    <div className="bg-white rounded-lg border border-blue-200 shadow-sm overflow-hidden">
                      <div className="bg-gradient-to-r from-blue-500 to-indigo-500 p-3 text-white">
                        <h3 className="font-bold text-white text-sm flex items-center gap-2">
                          <div className="w-7 h-7 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
                            <DollarSign size={14} className="text-white" />
                          </div>
                          <span className="truncate">Order Summary</span>
                        </h3>
                      </div>
                      
                      <div className="p-3">
                        <div className="space-y-2">
                          <div className="space-y-2">
                            <div className="flex justify-between items-center py-1.5 border-b border-gray-100">
                              <span className="text-gray-700 font-medium flex items-center gap-1.5 text-sm">
                                <Package size={12} className="text-blue-500 flex-shrink-0" />
                                <span>Subtotal</span>
                              </span>
                              <span className="font-semibold text-gray-900 text-sm">
                                {formatCurrency((order.items && order.items.length) ? derivedTotals.subtotal : (order.subtotal || order.items?.reduce((sum, item) => sum + ((Number(item.unit_price || item.price || 0)) * (Number(item.qty || 1))), 0) || 0))}
                              </span>
                            </div>
                            
                            <div className="flex justify-between items-center py-1.5 border-b border-gray-100">
                              <span className="text-gray-700 font-medium flex items-center gap-1.5 text-sm">
                                <FileText size={12} className="text-yellow-600 flex-shrink-0" />
                                <span>Tax</span>
                              </span>
                              <span className="font-semibold text-gray-900 text-sm">
                                {formatCurrency((order.items && order.items.length) ? derivedTotals.tax : (order.tax_amount || order.tax || 0))}
                              </span>
                            </div>
                            
                            <div className="flex justify-between items-center py-1.5 border-b border-gray-100">
                              <span className="text-gray-700 font-medium flex items-center gap-1.5 text-sm">
                                <Truck size={12} className="text-purple-600 flex-shrink-0" />
                                <span>Shipping</span>
                              </span>
                              <span className="font-semibold text-gray-900 text-sm">
                                {Number(order.shipping_amount || order.shipping || 0) === 0 ? (
                                  <span className="text-green-600 bg-green-50 px-2 py-0.5 rounded text-xs font-bold">FREE</span>
                                ) : (
                                  formatCurrency(order.shipping_amount || order.shipping || 0)
                                )}
                              </span>
                            </div>
                            
                            {(order.discount_amount || order.discount) && (
                              <div className="flex justify-between items-center py-1.5 border-b border-gray-100">
                                <span className="text-gray-700 font-medium flex items-center gap-1.5 text-sm">
                                  <Star size={12} className="text-orange-500 flex-shrink-0" />
                                  <span>Discount</span>
                                </span>
                                <span className="font-semibold text-green-600 text-sm">
                                  -{formatCurrency(order.discount_amount || order.discount)}
                                </span>
                              </div>
                            )}
                          </div>
                          
                          <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-3 border border-green-200">
                            <div className="flex justify-between items-center">
                              <span className="font-bold text-gray-900 text-base">Total Amount</span>
                              <span className="font-bold text-lg text-green-600 bg-white px-3 py-1.5 rounded-lg shadow-sm">
                                {formatCurrency(order.grand_total || order.total || order.total_amount)}
                              </span>
                            </div>
                            <div className="text-gray-600 text-xs text-center mt-1">
                              Inclusive of all applicable taxes
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Payment Information */}
                    <div className="bg-white rounded-lg border border-purple-200 shadow-sm overflow-hidden">
                      <div className="bg-gradient-to-r from-purple-500 to-pink-500 p-3 text-white">
                        <h3 className="font-bold text-white text-sm flex items-center gap-2">
                          <div className="w-7 h-7 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
                            <CreditCard size={14} className="text-white" />
                          </div>
                          <span className="truncate">Payment Details</span>
                        </h3>
                      </div>
                      
                      <div className="p-3 space-y-2">
                        <div className="bg-gray-50 rounded p-2">
                          <div className="text-gray-600 text-xs font-medium mb-1 flex items-center gap-1.5">
                            <CreditCard size={10} className="text-purple-600 flex-shrink-0" />
                            <span>Payment Method</span>
                          </div>
                          <div className="font-semibold text-gray-900 text-sm capitalize">
                            {(order.payment_method || order.payment?.method || '—').replace(/_/g, ' ')}
                          </div>
                        </div>
                        
                        {order.payment?.gateway_payment_id && (
                          <div className="bg-gray-50 rounded p-2">
                            <div className="text-gray-600 text-xs font-medium mb-1 flex items-center gap-1.5">
                              <FileText size={10} className="text-purple-600 flex-shrink-0" />
                              <span>Transaction ID</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="font-mono text-xs bg-white px-2 py-1 rounded border flex-1 break-all min-w-0">
                                {order.payment.gateway_payment_id}
                              </div>
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(order.payment.gateway_payment_id)
                                  toast.success('Transaction ID copied!')
                                }}
                                className="p-1 text-purple-600 hover:text-purple-700 hover:bg-purple-50 rounded transition-colors flex-shrink-0"
                              >
                                <Copy size={12} />
                              </button>
                            </div>
                          </div>
                        )}
                        
                        <div className="bg-gray-50 rounded p-2">
                          <div className="text-gray-600 text-xs font-medium mb-2 flex items-center gap-1.5">
                            <Shield size={10} className="text-purple-600 flex-shrink-0" />
                            <span>Payment Status</span>
                          </div>
                          <StatusBadge 
                            status={order.payment_status || order.payment?.status || 'pending'} 
                            showProgress={true}
                            className="w-full"
                          />
                        </div>
                      </div>
                    </div>
                  </aside>
                </div>
              </main>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
