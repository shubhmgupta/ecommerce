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
  ArrowLeft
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
    pending: { color: 'bg-yellow-100 text-yellow-800 border-yellow-200', icon: Clock, label: 'Pending' },
    confirmed: { color: 'bg-blue-100 text-blue-800 border-blue-200', icon: CheckCircle, label: 'Confirmed' },
    processing: { color: 'bg-indigo-100 text-indigo-800 border-indigo-200', icon: Package, label: 'Processing' },
    shipped: { color: 'bg-purple-100 text-purple-800 border-purple-200', icon: Truck, label: 'Shipped' },
    delivered: { color: 'bg-green-100 text-green-800 border-green-200', icon: CheckCircle, label: 'Delivered' },
    cancelled: { color: 'bg-red-100 text-red-800 border-red-200', icon: XCircle, label: 'Cancelled' },
    returned: { color: 'bg-gray-100 text-gray-800 border-gray-200', icon: RotateCcw, label: 'Returned' }
  }
  return statusMap[(status||'').toLowerCase()] || { color: 'bg-gray-100 text-gray-800 border-gray-200', icon: CheckCircle, label: status || 'Unknown' }
}

const StatusBadge = ({ status }) => {
  const config = getStatusConfig(status)
  const Icon = config.icon
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border ${config.color}`}>
      <Icon size={14} />
      {config.label}
    </span>
  )
}

const LoadingState = () => (
  <div className="min-h-screen bg-white flex items-center justify-center">
    <div className="text-center">
      <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center mx-auto mb-4">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
      <h2 className="text-lg font-semibold text-gray-900">Loading Order Details</h2>
      <p className="text-gray-600 mt-1">Please wait while we fetch your order information.</p>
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
      <div className="min-h-screen bg-white flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <User className="text-red-600" size={24} />
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Authentication Required</h2>
          <p className="text-gray-600 mb-4">Please log in to view your order details.</p>
          <Link 
            to="/login" 
            className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
          >
            Sign In
          </Link>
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
    <div className="min-h-screen bg-white py-4 sm:py-8">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <div className="mb-6">
          <Breadcrumb 
            items={[
              { label: 'Home', to: '/' }, 
              { label: 'My Orders', to: '/orders' }, 
              { label: `Order ${displayNumber}` }
            ]} 
          />
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          {order && (
            <div className="p-4 sm:p-6 lg:p-8">
              {/* Header Section */}
              <header className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 mb-8">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center">
                      <ShoppingBag className="text-blue-600" size={20} />
                    </div>
                    <div>
                      <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
                        Order #{displayNumber}
                      </h1>
                      <div className="flex flex-wrap items-center gap-2 mt-2 text-sm text-gray-600">
                        <div className="flex items-center gap-1">
                          <Calendar size={14} />
                          <span>Placed: {formatDate(order.created_at || order.created)}</span>
                        </div>
                        {order.id && (
                          <>
                            <span className="text-gray-300">•</span>
                            <span className="font-mono text-xs bg-gray-50 px-2 py-1 rounded">
                              ID: {order.id}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-4">
                  <StatusBadge status={order.status || order.payment_status || 'pending'} />
                  
                  <div className="text-right">
                    <div className="text-2xl font-bold text-gray-900">
                      {formatCurrency(order.grand_total || order.total || order.total_amount)}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {((order.status || order.payment_status || '') .toString().toLowerCase() === 'delivered' || (order.status || order.payment_status || '').toString().toLowerCase() === 'completed') && (
                        <>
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
                        className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors text-sm shadow-sm"
                      >
                        <Download size={16} />
                        Download Invoice
                      </button>
                        </>
                      )}
                      <Link 
                        to="/orders" 
                        className="inline-flex items-center gap-2 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition-colors text-sm"
                      >
                        <ArrowLeft size={16} />
                        Back to Orders
                      </Link>
                    </div>
                  </div>
                </div>
              </header>

              {/* Main Content */}
              <main className="grid grid-cols-1 xl:grid-cols-3 gap-6 lg:gap-8">
                {/* Left Column - Items and Addresses */}
                <section className="xl:col-span-2 space-y-6">
                  {/* Order Items Card */}
                  <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                        <Package size={20} className="text-blue-600" />
                        Order Items
                      </h2>
                      <span className="text-sm text-gray-500 bg-gray-50 px-3 py-1 rounded-full">
                        {(order.items || []).length} items
                      </span>
                    </div>

                    <div className="overflow-hidden">
                      {/* Mobile View - Cards */}
                      <div className="sm:hidden space-y-4">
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
                            <div key={index} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                              <div className="flex gap-3">
                                <div className="w-16 h-16 bg-white rounded-lg border border-gray-200 overflow-hidden flex-shrink-0">
                                  { (item.image || item.product_image) 
                                    ? <img 
                                        src={item.image || item.product_image} 
                                        className="w-full h-full object-cover" 
                                        alt={item.product_name || item.name} 
                                      /> 
                                    : <div className="w-full h-full flex items-center justify-center text-gray-400">
                                        <Package size={20} />
                                      </div> 
                                  }
                                </div>
                                <div className="flex-1 min-w-0">
                                  <h3 className="font-semibold text-gray-900 text-sm leading-tight mb-1">
                                    {item.product_name || item.name || 'Product'}
                                  </h3>
                                  {variant && (
                                    <p className="text-xs text-gray-600 mb-2">{variant}</p>
                                  )}
                                  <div className="grid grid-cols-2 gap-2 text-xs">
                                    <div>
                                      <span className="text-gray-500">Qty:</span>
                                      <span className="font-semibold ml-1">{quantity}</span>
                                    </div>
                                      <div className="text-right">
                                      <span className="text-gray-500">Price (excl.):</span>
                                      <span className="font-semibold ml-1">{formatCurrency(getUnitExclusive(item))}</span>
                                    </div>
                                    {getTaxRate(item) !== null && (
                                      <div>
                                        <span className="text-gray-500">Tax Rate:</span>
                                        <span className="font-semibold ml-1">{String(getTaxPercent(item))}%</span>
                                      </div>
                                    )}
                                    {taxAmount > 0 && (
                                      <div>
                                        <span className="text-gray-500">Tax:</span>
                                        <span className="font-semibold ml-1">{formatCurrency(taxAmount)}</span>
                                      </div>
                                    )}
                                    <div className="text-right">
                                      <span className="text-gray-500">Total:</span>
                                      <span className="font-semibold text-blue-600 ml-1">{formatCurrency(amount)}</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>

                      {/* Desktop View - Table */}
                      <div className="hidden sm:block overflow-auto max-h-[48vh]">
                        <table className="min-w-[720px] w-full text-sm">
                          <thead className="sticky top-0 z-10">
                            <tr className="bg-gray-50 border-b border-gray-200">
                              <th className="text-left p-4 font-semibold text-gray-700 text-xs uppercase tracking-wide">Product</th>
                              <th className="text-right p-4 font-semibold text-gray-700 text-xs uppercase tracking-wide whitespace-nowrap">Unit Price</th>
                              <th className="text-center p-4 font-semibold text-gray-700 text-xs uppercase tracking-wide whitespace-nowrap">Tax Rate</th>
                              <th className="text-center p-4 font-semibold text-gray-700 text-xs uppercase tracking-wide whitespace-nowrap">Qty</th>
                              <th className="text-right p-4 font-semibold text-gray-700 text-xs uppercase tracking-wide whitespace-nowrap">Tax</th>
                              <th className="text-right p-4 font-semibold text-gray-700 text-xs uppercase tracking-wide whitespace-nowrap">Amount</th>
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
                  <tr key={index} className="hover:bg-gray-50 transition-colors">
                                  <td className="p-4">
                                    <div className="flex items-center gap-3">
                                      <div className="w-12 h-12 bg-white rounded border border-gray-200 overflow-hidden flex-shrink-0">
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
                                      </div>
                                      <div className="min-w-0">
                                        <div className="font-semibold text-gray-900 text-sm">
                                          {item.product_name || item.name || 'Product'}
                                        </div>
                                        <div className="text-xs text-gray-600 mt-1">
                                          {item.sku && `SKU: ${item.sku}`}
                                          {item.sku && variant && ' • '}
                                          {variant}
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="p-4 text-right font-semibold text-gray-900 whitespace-nowrap">
                                    {formatCurrency(getUnitExclusive(item))}
                                  </td>
                                  <td className="p-4 text-center text-gray-700 whitespace-nowrap">
                                    {getTaxPercent(item) !== null ? `${String(getTaxPercent(item))}%` : '—'}
                                  </td>
                                  <td className="p-4 text-center font-semibold text-gray-900 whitespace-nowrap">
                                    {quantity}
                                  </td>
                                  <td className="p-4 text-right text-gray-700 whitespace-nowrap">
                                    {taxAmount ? formatCurrency(taxAmount) : '—'}
                                  </td>
                                  <td className="p-4 text-right font-bold text-blue-600 whitespace-nowrap">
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
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                    {/* Billing Address */}
                    <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-purple-50 rounded-lg flex items-center justify-center">
                          <User size={18} className="text-purple-600" />
                        </div>
                        <div>
                          <h3 className="font-bold text-gray-900">Billing Address</h3>
                          <p className="text-sm text-gray-600">Invoice destination</p>
                        </div>
                      </div>

                      {displayedBilling ? (
                        <div className="text-sm text-gray-700 space-y-2">
                          <div className="font-semibold text-gray-900 text-base">
                            {displayedBilling.recipient_name}
                          </div>
                          <div className="space-y-1">
                            <p>{displayedBilling.address_line1}</p>
                            {displayedBilling.address_line2 && <p>{displayedBilling.address_line2}</p>}
                            <p>{displayedBilling.city}, {displayedBilling.state} {displayedBilling.postal_code}</p>
                            <p>{displayedBilling.country}</p>
                          </div>
                          {displayedBilling.phone && (
                            <div className="flex items-center gap-2 text-gray-600 mt-3 pt-3 border-t border-gray-100">
                              <CreditCard size={14} />
                              <span className="font-medium">{displayedBilling.phone}</span>
                            </div>
                          )}
                          {(!billing && shipping) && (
                            <div className="text-xs text-gray-500 mt-2">Same as shipping address</div>
                          )}
                        </div>
                      ) : (
                        <div className="text-center py-4 text-gray-500">
                          No billing address provided
                        </div>
                      )}
                    </div>

                    {/* Shipping Address */}
                    <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-green-50 rounded-lg flex items-center justify-center">
                          <MapPin size={18} className="text-green-600" />
                        </div>
                        <div>
                          <h3 className="font-bold text-gray-900">Shipping Address</h3>
                          <p className="text-sm text-gray-600">Delivery destination</p>
                        </div>
                      </div>

                      {displayedShipping ? (
                        <div className="text-sm text-gray-700 space-y-2">
                          <div className="font-semibold text-gray-900 text-base">
                            {displayedShipping.recipient_name}
                          </div>
                          <div className="space-y-1">
                            <p>{displayedShipping.address_line1}</p>
                            {displayedShipping.address_line2 && <p>{displayedShipping.address_line2}</p>}
                            <p>{displayedShipping.city}, {displayedShipping.state} {displayedShipping.postal_code}</p>
                            <p>{displayedShipping.country}</p>
                          </div>
                          {displayedShipping.phone && (
                            <div className="flex items-center gap-2 text-gray-600 mt-3 pt-3 border-t border-gray-100">
                              <CreditCard size={14} />
                              <span className="font-medium">{displayedShipping.phone}</span>
                            </div>
                          )}
                          {(!shipping && billing) && (
                            <div className="text-xs text-gray-500 mt-2">Same as billing address</div>
                          )}
                        </div>
                      ) : (
                        <div className="text-center py-4 text-gray-500">
                          No shipping address provided
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                {/* Right Column - Summary & Payment */}
                <aside className="space-y-6">
                  {/* Order Summary */}
                    <div className="bg-white rounded-xl border border-gray-100 p-4 sm:p-6">
                    <h3 className="font-bold text-gray-900 text-lg mb-4 flex items-center gap-2">
                      <DollarSign size={18} className="text-blue-600" />
                      Order Summary
                    </h3>
                    
                      <div className="space-y-3 text-sm">
                      <div className="flex justify-between items-center py-2 border-b border-gray-100">
                        <span className="text-gray-700 font-medium">Subtotal</span>
                        <span className="font-semibold text-gray-900">
                          {formatCurrency((order.items && order.items.length) ? derivedTotals.subtotal : (order.subtotal || order.items?.reduce((sum, item) => sum + ((Number(item.unit_price || item.price || 0)) * (Number(item.qty || 1))), 0) || 0))}
                        </span>
                      </div>
                      
                      <div className="flex justify-between items-center py-2 border-b border-gray-100">
                        <span className="text-gray-700 font-medium">Tax</span>
                        <span className="font-semibold text-gray-900">
                          {formatCurrency((order.items && order.items.length) ? derivedTotals.tax : (order.tax_amount || order.tax || 0))}
                        </span>
                      </div>
                      
                      <div className="flex justify-between items-center py-2 border-b border-gray-100">
                        <span className="text-gray-700 font-medium">Shipping</span>
                        <span className="font-semibold text-gray-900">
                          {Number(order.shipping_amount || order.shipping || 0) === 0 ? (
                            <span className="text-green-600">FREE</span>
                          ) : (
                            formatCurrency(order.shipping_amount || order.shipping || 0)
                          )}
                        </span>
                      </div>
                      
                        {(order.discount_amount || order.discount) && (
                        <div className="flex justify-between items-center py-2 border-b border-gray-100">
                          <span className="text-gray-700 font-medium">Discount</span>
                          <span className="font-semibold text-green-600">
                            -{formatCurrency(order.discount_amount || order.discount)}
                          </span>
                        </div>
                      )}
                      
                      <div className="pt-2">
                          <div className="flex justify-between items-center font-bold text-lg">
                          <span className="text-gray-900">Total Amount</span>
                          <span className="text-blue-700 bg-white px-3 py-2 rounded-lg border border-gray-200">
                            {formatCurrency(order.grand_total || order.total || order.total_amount)}
                          </span>
                        </div>
                        <div className="text-gray-600 text-xs text-center mt-2 italic">
                          Inclusive of all applicable taxes
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Payment Information */}
                  <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6">
                    <h3 className="font-bold text-gray-900 text-lg mb-4 flex items-center gap-2">
                      <CreditCard size={18} className="text-purple-600" />
                      Payment Information
                    </h3>
                    
                    <div className="space-y-4 text-sm">
                      <div>
                        <div className="text-gray-600 text-xs uppercase tracking-wide font-semibold mb-1">
                          Payment Method
                        </div>
                        <div className="font-semibold text-gray-900 capitalize">
                          {(order.payment_method || order.payment?.method || '—').replace(/_/g, ' ')}
                        </div>
                      </div>
                      
                      {order.payment?.gateway_payment_id && (
                        <div>
                          <div className="text-gray-600 text-xs uppercase tracking-wide font-semibold mb-1">
                            Transaction ID
                          </div>
                          <div className="font-mono text-xs bg-gray-50 px-2 py-1 rounded border">
                            {order.payment.gateway_payment_id}
                          </div>
                        </div>
                      )}
                      
                      <div>
                        <div className="text-gray-600 text-xs uppercase tracking-wide font-semibold mb-1">
                          Payment Status
                        </div>
                        <StatusBadge status={order.payment_status || order.payment?.status || 'pending'} />
                      </div>
                    </div>
                  </div>
                </aside>
              </main>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
