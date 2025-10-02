import React, { useEffect, useState, useRef } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'
import * as api from '../api'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import {
  Mail,
  Building,
  FileText,
  Calendar,
  CheckCircle,
  Phone,
  Globe,
  User,
  MapPin,
  Tag,
  CreditCard,
  AlertCircle,
  Loader
} from 'lucide-react'
// Barcode renderer: dynamically import jsbarcode and render into an SVG.
// Falls back to plain text if jsbarcode isn't installed.

const Barcode = ({ value, width = 2, height = 56, className }) => {
  const ref = React.useRef(null)

  React.useEffect(() => {
    let cancelled = false
    if (!value) return

    ;(async () => {
      try {
        const mod = await import('jsbarcode')
        const JsBarcode = mod.default || mod
        if (cancelled) return
        if (ref.current && JsBarcode) {
          // clear previous
          ref.current.innerHTML = ''
          const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
          svg.setAttribute('width', '100%')
          svg.setAttribute('height', String(height))
          ref.current.appendChild(svg)
          JsBarcode(svg, String(value), {
            format: 'CODE128',
            displayValue: false,
            height: Number(height),
            width: Number(width),
            margin: 0
          })
        }
      } catch (e) {
        // fallback: show text
        if (ref.current) {
          ref.current.innerHTML = ''
          const el = document.createElement('div')
          el.textContent = String(value)
          el.style.fontSize = '12px'
          el.style.whiteSpace = 'nowrap'
          ref.current.appendChild(el)
        }
      }
    })()

    return () => { cancelled = true }
  }, [value, width, height])

  return <div ref={ref} className={className} />
}
import { useReactToPrint } from 'react-to-print'

// Small helpers used by the invoice page
const formatDate = (d) => {
  if (!d) return '—'
  try {
    const dt = new Date(d)
    return dt.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  } catch (e) {
    return String(d)
  }
}

// Company contact block shown in the header (left column)
const CompanyInfo = ({ compact = false }) => (
  <div className="text-sm text-gray-800">
    <div className="flex items-start gap-4">
      <div className="w-14 h-14 bg-indigo-50 rounded-md flex items-center justify-center border border-indigo-100">
        <FileText size={22} className="text-indigo-600" />
      </div>
      <div>
        <div className="text-lg font-bold text-gray-900">Your Company Name</div>
        {!compact && (
          <div className="text-xs text-gray-600 mt-1">
            <div>123 Business Street, Commerce District</div>
            <div>Mumbai, MH 400001</div>
            <div className="mt-1">GSTIN: 27ABCDE1234F1Z5</div>
          </div>
        )}
        <div className="mt-2 text-xs text-gray-600">
          <div className="flex items-center gap-2"><Phone size={12} className="text-gray-500" /> +91 98765 43210</div>
          <div className="flex items-center gap-2 mt-1"><Mail size={12} className="text-gray-500" /> hello@yourcompany.com</div>
        </div>
      </div>
    </div>
  </div>
)

const formatCurrency = (n) => {
  const v = Number(n || 0)
  return `₹${v.toLocaleString(undefined)}`
}

// normalize tax percent (accepts 0.18 or 18 -> returns 18)
const getTaxPercent = (itemOrRate) => {
  if (itemOrRate == null) return null
  // if passed an item object
  let raw = null
  if (typeof itemOrRate === 'object') {
    const item = itemOrRate
    if (typeof item.tax_rate !== 'undefined' && item.tax_rate !== null) raw = item.tax_rate
    else if (typeof item.tax_percent !== 'undefined' && item.tax_percent !== null) raw = item.tax_percent
    else if (typeof item.taxRate !== 'undefined' && item.taxRate !== null) raw = item.taxRate
    else if (typeof item.tax === 'number') raw = item.tax
  } else {
    raw = itemOrRate
  }
  if (raw === null || typeof raw === 'undefined') return null
  const num = Number(raw)
  if (Number.isNaN(num)) return null
  return (num > 0 && num < 1) ? num * 100 : num
}

// Simple Error Boundary to catch rendering/runtime errors inside the invoice
class InvoiceErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('Invoice rendering error', error, info)
    // store info so we can show stack trace in the UI for debugging
    try {
      this.setState({ error, info })
    } catch (e) { /* ignore */ }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white flex items-center justify-center p-4">
          <div className="text-center">
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <AlertCircle size={24} className="text-red-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Something went wrong</h2>
            <p className="text-gray-600 text-sm mb-3">An unexpected error occurred while rendering the invoice.</p>
            {this.state.error && (
              <div className="max-w-2xl mx-auto text-left bg-white p-3 rounded border border-gray-200 text-xs text-red-700 mb-3">
                <div className="font-medium text-sm text-gray-900 mb-1">Error:</div>
                <div className="break-words">{String(this.state.error.message || this.state.error)}</div>
                {this.state.info?.componentStack && (
                  <div className="mt-2 text-xs text-gray-700">
                    <div className="font-medium text-xs text-gray-900 mb-1">Stack trace</div>
                    <pre className="whitespace-pre-wrap mt-2 text-xs bg-gray-50 p-2 rounded border border-gray-100">{this.state.info.componentStack}</pre>
                  </div>
                )}
                <div className="mt-2 text-xs text-gray-700">
                  <div className="font-medium text-xs text-gray-900 mb-1">Error JSON</div>
                  <pre className="whitespace-pre-wrap mt-1 text-xs bg-gray-50 p-2 rounded border border-gray-100">{JSON.stringify({ message: String(this.state.error?.message || this.state.error), stack: this.state.info?.componentStack }, null, 2)}</pre>
                </div>
              </div>
            )}
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => this.setState({ hasError: false, error: null, info: null })}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors text-sm"
              >
                Retry
              </button>
              <button
                onClick={async () => {
                  const payload = { message: String(this.state.error?.message || this.state.error), stack: this.state.info?.componentStack }
                  try {
                    if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
                      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
                      alert('Error details copied to clipboard')
                    } else {
                      // fallback: open a prompt with the JSON so user can copy manually
                      const txt = JSON.stringify(payload, null, 2)
                      window.prompt('Copy error details', txt)
                    }
                  } catch (e) {
                    try { window.prompt('Copy error details', JSON.stringify(payload, null, 2)) } catch (_) { alert('Unable to copy error details') }
                  }
                }}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors text-sm"
              >
                Copy details
              </button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

function InvoiceHeader({ order, forceDesktop = false }) {
  const barcodeValue = order?.order_number || order?.id || ''

  return (
    <div className="mb-4">
      <div className={`grid ${forceDesktop ? 'grid-cols-2' : 'grid-cols-1 md:grid-cols-2'} gap-4 items-start`}>
        {/* Left: company details */}
        <div>
          <CompanyInfo />
        </div>

        {/* Right: invoice card */}
        <div className="flex justify-end">
          <div className="w-full max-w-sm bg-white border border-gray-200 rounded-md p-3 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-gray-600">Invoice</div>
                <div className="text-lg font-semibold text-gray-900">#{order.order_number || order.id}</div>
                <div className="text-xs text-gray-500">{formatDate(order.created_at)}</div>
              </div>
              <div className="text-right">
                <div className="text-xs text-gray-500">Total</div>
                <div className="text-lg font-bold text-gray-900">{formatCurrency(order.grand_total || order.total || 0)}</div>
              </div>
            </div>

            <div className="mt-2 border-t border-gray-100 pt-2">
              <div className="flex items-center justify-center">
                <div className="w-36 h-10">
                  {barcodeValue ? (
                    <Barcode value={barcodeValue} height={36} width={1.6} />
                  ) : (
                    <div className="h-10" />
                  )}
                </div>
              </div>
              <div className="mt-1 text-center text-2xs text-gray-600 font-mono">{barcodeValue}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const AddressSection = ({ order }) => {
  const shipping = order.shipping_address || order.billing_address || null
  const usingBillingFallback = !order.shipping_address && !!order.billing_address

  return (
    <div className={`grid ${order?.forceDesktop ? 'grid-cols-2' : 'grid-cols-1 lg:grid-cols-2'} gap-3 mb-3 print:grid-cols-2 print:gap-3`}>
      {/* Billing Address */}
  <div className={`bg-white rounded-lg border border-gray-200 ${order?.compact ? 'p-2' : 'p-3'}`}>
        <div className="flex items-center gap-1 mb-2">
          <User size={14} className="text-gray-600" />
          <h4 className="font-semibold text-gray-900 text-sm">Billed To</h4>
        </div>
        {order.billing_address ? (
          <div className="text-xs text-gray-600 space-y-1">
            <p className="font-semibold text-gray-900">{order.billing_address.recipient_name}</p>
            <p>{order.billing_address.address_line1}</p>
            {order.billing_address.address_line2 && <p>{order.billing_address.address_line2}</p>}
            <p>{order.billing_address.city}, {order.billing_address.state} {order.billing_address.postal_code}</p>
            <p>{order.billing_address.country}</p>
            {order.billing_address.phone && (
              <div className="flex items-center gap-1 text-gray-700 mt-1">
                <Phone size={12} />
                <span>{order.billing_address.phone}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-2">
            <p className="text-gray-500 text-xs">No billing address provided</p>
          </div>
        )}
      </div>

      {/* Shipping Address */}
  <div className={`bg-white rounded-lg border border-gray-200 ${order?.compact ? 'p-2' : 'p-3'}`}>
        <div className="flex items-center gap-1 mb-2">
          <MapPin size={14} className="text-gray-600" />
          <h4 className="font-semibold text-gray-900 text-sm">Shipped To</h4>
        </div>
        {shipping ? (
          <div className="text-xs text-gray-600 space-y-1">
            <p className="font-semibold text-gray-900">{shipping.recipient_name}</p>
            <p>{shipping.address_line1}</p>
            {shipping.address_line2 && <p>{shipping.address_line2}</p>}
            <p>{shipping.city}, {shipping.state} {shipping.postal_code}</p>
            <p>{shipping.country}</p>
            {shipping.phone && (
              <div className="flex items-center gap-1 text-gray-700 mt-1">
                <Phone size={12} />
                <span>{shipping.phone}</span>
              </div>
            )}
            {usingBillingFallback && (
              <div className="text-gray-500 text-xs mt-1">Using billing address</div>
            )}
          </div>
        ) : (
          <div className="text-center py-2">
            <p className="text-gray-500 text-xs">No shipping address provided</p>
          </div>
        )}
      </div>
    </div>
  )
}

const OrderItemsTable = ({ items, forceDesktop = false, compact = false }) => {
  const getVariantDisplay = (item) => {
    const attrs = item.attributes || item.item_attributes || {}
    const variantLabel = item.variant_label
    
    if (Object.keys(attrs).length > 0) {
      return Object.entries(attrs)
        .filter(([key]) => !['variant_obj', 'variant'].includes(key))
        .map(([key, value]) => {
          if (key === 'variant_label') {
            return Array.isArray(value) ? value.join(' | ') : String(value)
          }
          if (value && typeof value === 'object') {
            return value.value ? `${key}: ${value.value}` : `${key}: ${JSON.stringify(value)}`
          }
          return value ? `${key}: ${value}` : null
        })
        .filter(Boolean)
        .join(' | ')
    }
    
    return variantLabel ? (Array.isArray(variantLabel) ? variantLabel.join(' | ') : String(variantLabel)) : null
  }

  return (
    <div className="mb-4">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-base font-bold text-gray-900">Order Items</h3>
        <div className="text-xs text-gray-600">{items.length} {items.length === 1 ? 'item' : 'items'}</div>
      </div>
      
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className={`w-full ${forceDesktop ? 'min-w-full' : ''}`} style={{ borderCollapse: 'collapse', fontSize: compact ? '12px' : undefined }}>
            <thead>
              <tr className="bg-gray-50">
                <th className={`text-left ${compact ? 'px-2 py-1' : 'px-3 py-2'} text-xs uppercase text-gray-500`}>Item</th>
                <th className={`text-left ${compact ? 'px-2 py-1' : 'px-3 py-2'} text-xs uppercase text-gray-500`}>SKU</th>
                {/* Variant column removed per request */}
                <th className={`text-center ${compact ? 'px-2 py-1' : 'px-3 py-2'} text-xs uppercase text-gray-500`}>Qty</th>
                <th className={`text-right ${compact ? 'px-2 py-1' : 'px-3 py-2'} text-xs uppercase text-gray-500`}>Unit</th>
                <th className={`text-right ${compact ? 'px-2 py-1' : 'px-3 py-2'} text-xs uppercase text-gray-500`}>Tax</th>
                <th className={`text-right ${compact ? 'px-2 py-1' : 'px-3 py-2'} text-xs uppercase text-gray-500`}>Amount</th>
              </tr>
            </thead>
            <tbody className="bg-white odd:bg-white even:bg-gray-50">
              {items.map((item, index) => {
                const unitPrice = Number(item.unit_price || item.price || item.price_at_add || 0)
                const quantity = Number(item.qty || item.quantity || item.qty || 1)
                const amount = unitPrice * quantity
                const variantDisplay = getVariantDisplay(item)

                // compute tax and exclusive unit based on line total
                let taxAmount = 0
                let displayUnit = unitPrice
                if (typeof item.tax_amount !== 'undefined') {
                  taxAmount = Number(item.tax_amount)
                  // infer display unit from amount and quantity
                  const baseTotal = Math.round((amount - taxAmount))
                  displayUnit = quantity ? Math.round(baseTotal / quantity) : unitPrice
                } else {
                  const ratePercent = getTaxPercent(item)
                  if (ratePercent !== null && ratePercent !== undefined) {
                    // base total = round(amount / (1 + r/100))
                    const baseTotal = Math.round(amount / (1 + (ratePercent/100)))
                    taxAmount = amount - baseTotal
                    displayUnit = quantity ? Math.round(baseTotal / quantity) : unitPrice
                  } else {
                    taxAmount = 0
                    displayUnit = unitPrice
                  }
                }

                return (
                  <tr key={index} className="align-top">
                    <td className={`${compact ? 'px-2 py-1' : 'p-3'} align-top`}>
                      <div className="flex items-start gap-3">
                        <div className="min-w-0">
                          <div className="font-medium text-gray-900 invoice-item-title">{item.product_name || 'Product'}</div>
                          {variantDisplay && <div className="text-gray-600 text-xs mt-0.5">{variantDisplay}</div>}
                        </div>
                      </div>
                    </td>
                    <td className={`${compact ? 'px-2 py-1' : 'px-3 py-2'} text-gray-700 align-top`}>{item.sku || '—'}</td>
                    <td className={`${compact ? 'px-2 py-1' : 'px-3 py-2'} text-center text-gray-700 font-medium align-top`}>{quantity}</td>
                    <td className={`${compact ? 'px-2 py-1' : 'px-3 py-2'} text-right text-gray-700 align-top`}>{formatCurrency(displayUnit)}</td>
                    <td className={`${compact ? 'px-2 py-1' : 'px-3 py-2'} text-right text-gray-700 align-top`}>{taxAmount ? formatCurrency(taxAmount) : '—'}</td>
                    <td className={`${compact ? 'px-2 py-1' : 'px-3 py-2'} text-right font-semibold text-gray-900 align-top`}>{formatCurrency(amount)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

const OrderSummary = ({ order }) => {
  const subtotal = order.subtotal || 0
  const tax = order.tax_amount || order.tax || 0
  const shipping = order.shipping_amount || order.shipping || 0
  const discount = order.discount_amount || order.discount || 0
  const total = order.grand_total || order.total || 0
  const payment = order.payment || {}
  const method = order.payment_method || payment.method
  const transactionId = payment.gateway_payment_id || order.transaction_id || ''
  const dueDate = order.due_date || null

  return (
    <div className={`bg-white rounded-lg ${order?.compact ? 'p-2' : 'p-3'} border border-gray-200`}>
      <h3 className={`text-base font-bold text-gray-900 mb-2 ${order?.compact ? 'text-sm' : ''}`}>Order Summary</h3>
  <div className={`space-y-2 ${order?.compact ? 'text-xs' : 'text-sm'}`}>
        <div className="flex justify-between items-center">
          <span className="text-gray-700">Subtotal</span>
          <span className="font-medium text-gray-900">{formatCurrency(subtotal)}</span>
        </div>
        
        {discount > 0 && (
          <div className="flex justify-between items-center">
            <span className="text-gray-700 flex items-center gap-1">
              <Tag size={12} />
              Discount
            </span>
            <span className="font-medium text-green-600">-{formatCurrency(discount)}</span>
          </div>
        )}
        
        <div className="flex justify-between items-center">
          <span className="text-gray-700">Shipping</span>
          <span className="font-medium text-gray-900">
            {shipping === 0 ? (
              <span className="text-green-600">FREE</span>
            ) : (
              formatCurrency(shipping)
            )}
          </span>
        </div>
        
        <div className="flex justify-between items-center">
          <span className="text-gray-700">Tax (GST)</span>
          <span className="font-medium text-gray-900">{formatCurrency(tax)}</span>
        </div>
        
        <div className="border-t border-gray-300 pt-2 mt-2">
          <div className="flex justify-between items-center font-bold">
            <span className="text-gray-900">Total Amount</span>
            <span className="text-gray-900 bg-white px-3 py-1 rounded shadow-sm border-l-4 border-indigo-600">
              {formatCurrency(total)}
            </span>
          </div>
          <div className="text-gray-500 text-xs mt-1 text-center">
            Inclusive of all taxes
          </div>
        </div>
        {/* Payment info */}
        {(method || transactionId) && (
          <div className="mt-3 text-xs text-gray-700">
            {method && <div><strong>Payment:</strong> {String(method).replace('_', ' ')}</div>}
            {transactionId && <div className="mt-1"><strong>Txn ID:</strong> {transactionId}</div>}
          </div>
        )}

        {/* Simple payment terms */}
        <div className="mt-3 text-2xs text-gray-500">
          Payment due on receipt unless otherwise stated. Please contact billing@yourcompany.com for queries.
        </div>
      </div>
    </div>
  )
}

const PaymentMethod = ({ order }) => {
  const payment = order.payment || {}
  const method = order.payment_method || payment.method
  const status = order.payment_status || payment.status
  const gateway = payment.payment_gateway
  const transactionId = payment.gateway_payment_id

  const getStatusConfig = (status) => {
    switch (status?.toLowerCase()) {
      case 'paid':
      case 'completed':
        return { color: 'text-green-600 bg-green-50 border-green-200', icon: CheckCircle }
      case 'pending':
        return { color: 'text-yellow-600 bg-yellow-50 border-yellow-200', icon: AlertCircle }
      case 'failed':
        return { color: 'text-red-600 bg-red-50 border-red-200', icon: AlertCircle }
    default:
      return { color: 'text-gray-600 bg-white border-gray-200', icon: CreditCard }
    }
  }

  const statusConfig = getStatusConfig(status)
  const StatusIcon = statusConfig.icon

  return (
    <div className={`bg-white rounded-lg ${order?.compact ? 'p-2' : 'p-3'} border border-gray-200`}>
      <div className="flex items-center gap-2 mb-2">
        <CreditCard size={16} className="text-indigo-600" />
        <h4 className="text-base font-bold text-gray-900">Payment Information</h4>
      </div>

      <div className="space-y-2 text-sm">
        {method && (
          <div className="flex justify-between items-center">
            <span className="text-gray-700 font-medium">Method</span>
            <span className="text-gray-900 capitalize">{method.replace('_', ' ')}</span>
          </div>
        )}

        {status && (
          <div className="flex justify-between items-center">
            <span className="text-gray-700 font-medium">Status</span>
            <span className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border ${statusConfig.color}`}>
              <StatusIcon size={12} />
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </span>
          </div>
        )}

        {gateway && (
          <div className="flex justify-between items-center">
            <span className="text-gray-700 font-medium">Gateway</span>
            <span className="text-gray-900 text-xs">{gateway}</span>
          </div>
        )}

        <div className="flex justify-between items-center pt-2 border-t border-gray-200">
          <span className="text-gray-700 font-medium">Amount Paid</span>
          <span className="font-bold text-gray-900">
            {formatCurrency(order.grand_total || order.total || 0)}
          </span>
        </div>
      </div>
    </div>
  )
}

const ErrorState = ({ error, onRetry }) => (
  <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
    <div className="text-center">
      <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-3">
        <AlertCircle size={24} className="text-red-600" />
      </div>
      <h2 className="text-lg font-semibold text-gray-900 mb-2">Invoice Not Available</h2>
      <p className="text-gray-600 text-sm mb-4 max-w-md">
        {error || 'We couldn\'t load the requested invoice.'}
      </p>
      <div className="flex flex-col sm:flex-row gap-2 justify-center">
        <button
          onClick={onRetry}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors text-sm"
        >
          Try Again
        </button>
        <Link
          to="/orders"
          className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors text-sm"
        >
          Back to Orders
        </Link>
      </div>
    </div>
  </div>
)

const LoadingState = () => (
  <div className="min-h-screen bg-white flex items-center justify-center p-4">
    <div className="text-center">
      <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center mx-auto mb-3">
        <Loader size={24} className="text-indigo-600 animate-spin" />
      </div>
      <h2 className="text-lg font-semibold text-gray-900 mb-2">Preparing Invoice</h2>
      <p className="text-gray-600 text-sm">Loading invoice data — this should only take a moment.</p>
    </div>
  </div>
)

const InvoiceFooter = ({ order }) => (
  <div className="mt-6 text-center text-xs text-gray-600">
    <div className="max-w-4xl mx-auto">
      <p className="mb-2">Thank you for your business. If you have any questions about this invoice, please contact <strong>hello@yourcompany.com</strong>.</p>
      <p className="mb-1">Bank: Your Bank Name • A/C: 1234567890 • IFSC: YOUR000000</p>
      <p className="text-gray-500">This is a computer-generated invoice and does not require a signature.</p>
    </div>
  </div>
)

function OrderInvoiceInner({ initialOrder = null, onRenderComplete = null }) {
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Hide site-level header/navbar while this page is active
  useEffect(() => {
    // If this component was mounted as an offscreen render (initialOrder provided)
    // then do not hide the site header/nav — the offscreen container should be
    // non-invasive and not mutate the visible page layout.
    if (initialOrder) return

    const hidden = []
    try {
      const selectors = ['header', 'nav', '.navbar', '.site-header', '.site-nav']
      const els = Array.from(document.querySelectorAll(selectors.join(',')))
      els.forEach(el => {
        try {
          hidden.push({ el, prevDisplay: el.style.display || '', prevAria: el.getAttribute('aria-hidden') })
          el.style.setProperty('display', 'none', 'important')
          el.setAttribute('aria-hidden', 'true')
        } catch (e) { /* ignore */ }
      })
    } catch (e) { /* ignore */ }
    return () => {
      try {
        hidden.forEach(({ el, prevDisplay, prevAria }) => {
          try {
            if (prevDisplay !== undefined) el.style.display = prevDisplay
            if (prevAria !== null) el.setAttribute('aria-hidden', prevAria)
            else el.removeAttribute('aria-hidden')
          } catch (e) { /* ignore */ }
        })
      } catch (e) { /* ignore */ }
    }
  }, [])

  const loadOrder = async () => {
    setLoading(true)
    setError(null)
    try {
      if (initialOrder) {
        setOrder(initialOrder)
      } else {
        const res = await api.getOrder(id)
        setOrder(res)
      }
    } catch (err) {
      console.error('Failed to load order for invoice', err)
      setError(err?.message || 'Failed to load invoice')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadOrder()
  }, [id, initialOrder])

  // Call onRenderComplete when order is loaded and component is ready
  useEffect(() => {
    if (order && !loading && onRenderComplete) {
      onRenderComplete()
    }
  }, [order, loading, onRenderComplete])

  // react-to-print ref and handler
  const printRef = useRef()
  const autoPrint = (typeof window !== 'undefined') && new URLSearchParams(window.location.search).get('print') === '1'
  const queryParams = (typeof window !== 'undefined') ? new URLSearchParams(window.location.search) : new URLSearchParams()
  // prefer an explicit offscreen marker on initialOrder so visible UI is not altered
  const forceDesktop = Boolean(initialOrder && initialOrder.__forceDesktop) || Boolean(queryParams.get('desktop') === '1')
  const compact = Boolean(forceDesktop)

  const handlePrint = useReactToPrint({
    content: () => printRef.current,
    documentTitle: () => `Invoice-${order?.order_number || order?.id || ''}`,
    onAfterPrint: () => {
      if (autoPrint) {
        try { if (window.opener) window.close() } catch (e) { /* ignore */ }
      }
    }
  })

  // Auto-download PDF functionality
  const downloadAsPDF = async () => {
    if (!printRef.current || !order) return
    
    try {
      toast.loading('Generating PDF...', { id: 'pdf-download' })
      
      // Temporarily hide any buttons or non-printable elements
      const nonPrintElements = printRef.current.querySelectorAll('.no-print, button:not(.print-only)')
      nonPrintElements.forEach(el => el.style.display = 'none')
      
      // Generate canvas from the invoice content
      const canvas = await html2canvas(printRef.current, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        width: printRef.current.scrollWidth,
        height: printRef.current.scrollHeight,
        onclone: (clonedDoc) => {
          // Ensure all fonts are loaded in the cloned document
          const clonedElement = clonedDoc.querySelector('#invoice-root')
          if (clonedElement) {
            clonedElement.style.fontFamily = 'system-ui, -apple-system, sans-serif'
          }
        }
      })
      
      // Show hidden elements again
      nonPrintElements.forEach(el => el.style.display = '')
      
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
      const fileName = `invoice-${order.order_number || order.id || 'order'}.pdf`
      pdf.save(fileName)
      
      toast.success('PDF downloaded successfully!', { id: 'pdf-download' })
    } catch (error) {
      console.error('PDF generation error:', error)
      toast.error('Failed to generate PDF', { id: 'pdf-download' })
    }
  }

  useEffect(() => {
    if (order && autoPrint) {
      // give some time for fonts/images to settle
      const timer = setTimeout(() => {
        try { handlePrint() } catch (e) { /* ignore */ }
      }, 900)
      return () => clearTimeout(timer)
    }
  }, [order, handlePrint])

  // Auto-download PDF when page loads on desktop (not mobile and not initialOrder)
  useEffect(() => {
    if (order && !initialOrder && !autoPrint) {
      // Check if it's desktop (not mobile)
      const isDesktop = window.innerWidth >= 768
      if (isDesktop) {
        // Give time for fonts/images to load and render
        const timer = setTimeout(() => {
          downloadAsPDF()
        }, 1500)
        return () => clearTimeout(timer)
      }
    }
  }, [order, initialOrder])

  if (loading) return <LoadingState />
  if (error || !order) return <ErrorState error={error} onRetry={loadOrder} />

  return (
  <div id="invoice-root" ref={printRef} className="min-h-screen bg-white print:bg-white">

      {/* Invoice Content */}
      <div className={`max-w-3xl mx-auto ${compact ? 'p-1' : 'p-4'} print:p-0 print:max-w-none`}>
        <div className={`bg-white print:bg-white print:shadow-none print:border-0 shadow-sm sm:rounded-lg ${compact ? 'p-1' : 'p-4'} print:p-0`}>
          <InvoiceHeader order={order} forceDesktop={forceDesktop} compact={compact} />
          
          <AddressSection order={{...order, forceDesktop, compact}} />
          
          <OrderItemsTable items={order.items || []} forceDesktop={forceDesktop} compact={compact} />
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 print:grid-cols-3 print:gap-3">
            <div className="lg:col-span-2">
              <PaymentMethod order={order} />
            </div>
            <div>
              <OrderSummary order={order} />
            </div>
          </div>
          
          <InvoiceFooter />
        </div>
      </div>

      {/* Print Styles - Optimized for single page */}
      <style>{`
        @media print {
          @page {
            margin: 8mm;
            size: A4;
          }
          
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            background: white !important;
            font-size: 11px !important;
            line-height: 1.2 !important;
          }

          /* Ensure the printable root maps to A4 width for consistent PDF/export */
          #invoice-root {
            width: 210mm !important;
            max-width: 210mm !important;
            margin: 0 auto !important;
            padding: 0 !important;
            font-size: 11px !important;
            box-sizing: border-box !important;
          }

          /* Compact spacing */
          #invoice-root * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }

          #invoice-root .p-4 { padding: 8px !important; }
          #invoice-root .p-3 { padding: 6px !important; }
          #invoice-root .p-2 { padding: 4px !important; }
          
          #invoice-root .mb-4 { margin-bottom: 8px !important; }
          #invoice-root .mb-2 { margin-bottom: 4px !important; }
          #invoice-root .mt-6 { margin-top: 12px !important; }
          #invoice-root .mt-4 { margin-top: 8px !important; }

          #invoice-root .gap-4 { gap: 8px !important; }
          #invoice-root .gap-3 { gap: 6px !important; }
          #invoice-root .gap-2 { gap: 4px !important; }

          /* Compact typography */
          #invoice-root h1 { font-size: 16px !important; margin-bottom: 4px !important; }
          #invoice-root h3 { font-size: 13px !important; margin-bottom: 6px !important; }
          #invoice-root h4 { font-size: 12px !important; margin-bottom: 4px !important; }

          /* Reduce item title size on print to avoid overflowing onto next line/page */
          #invoice-root .invoice-item-title {
            font-size: 10px !important;
            line-height: 1.05 !important;
            max-width: 260px !important;
            white-space: normal !important;
            overflow-wrap: anywhere !important;
          }

          /* QR styling for print */
          #invoice-root .qr-wrap {
            width: 112px !important;
            height: 112px !important;
            padding: 4px !important;
          }

          #invoice-root .text-xs { font-size: 10px !important; }
          #invoice-root .text-sm { font-size: 11px !important; }
          #invoice-root .text-base { font-size: 12px !important; }
          #invoice-root .text-lg { font-size: 14px !important; }

          /* Compact table */
          #invoice-root table { 
            font-size: 10px !important; 
            border-collapse: collapse !important;
          }
          #invoice-root th, 
          #invoice-root td { 
            padding: 3px 4px !important; 
            border-color: #e5e7eb !important;
          }
          #invoice-root th { 
            font-size: 10px !important;
            font-weight: 600 !important;
          }

          /* Allow tables to span pages; keep individual rows intact */
          #invoice-root table {
            page-break-inside: auto !important;
            border-collapse: collapse !important;
          }
          #invoice-root tr {
            page-break-inside: avoid !important; /* don't split a row across pages */
            page-break-after: auto !important;
          }

          /* Hide non-essential elements */
          .print\\:hidden {
            display: none !important;
          }

          /* Compact borders and backgrounds */
          #invoice-root .border {
            border-width: 1px !important;
          }
          #invoice-root .rounded-lg {
            border-radius: 4px !important;
          }

          /* Ensure everything fits */
          #invoice-root .max-w-xs {
            max-width: 200px !important;
          }

          /* Reduce icon sizes */
          #invoice-root svg {
            width: 12px !important;
            height: 12px !important;
          }
        }

        /* Custom tiny text size */
        .text-2xs {
          font-size: 0.65rem;
          line-height: 0.9;
        }
      `}</style>
    </div>
  )
}

export default function OrderInvoice(props) {
  return (
    <InvoiceErrorBoundary>
      <OrderInvoiceInner {...props} />
    </InvoiceErrorBoundary>
  )
}