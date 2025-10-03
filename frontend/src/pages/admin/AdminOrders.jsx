import React, { useState, useEffect } from 'react'
import { 
  Search, 
  Filter, 
  Download, 
  Eye, 
  Package,
  Truck,
  CheckCircle,
  XCircle,
  Clock,
  MoreHorizontal,
  RefreshCw,
  Calendar,
  User,
  X,
  MapPin,
  Phone,
  Mail,
  CreditCard,
  ShoppingBag
} from 'lucide-react'
import * as api from '../../api'
import toast from 'react-hot-toast'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'



// Invoice download function for admin
const downloadInvoice = async (order) => {
  try {
    toast.loading('Generating invoice...', { id: 'admin-invoice-download' })
    
    const pdf = new jsPDF('p', 'mm', 'a4')
    
    // Company Header
    pdf.setFontSize(20)
    pdf.setFont('helvetica', 'bold')
    pdf.text('ECOMMERCE STORE', 20, 25)
    
    pdf.setFontSize(10)
    pdf.setFont('helvetica', 'normal')
    pdf.text('123 Business Street, City, State 12345', 20, 32)
    pdf.text('Phone: +1 (555) 123-4567 | Email: support@ecommerce.com', 20, 37)
    
    // Invoice Title
    pdf.setFontSize(16)
    pdf.setFont('helvetica', 'bold')
    pdf.text('INVOICE', 150, 25)
    
    // Invoice Details
    pdf.setFontSize(10)
    pdf.setFont('helvetica', 'normal')
    const invoiceNumber = `INV-${order.id || order.order_id || Math.random().toString(36).substr(2, 9)}`
    pdf.text(`Invoice #: ${invoiceNumber}`, 150, 32)
    
    const orderDate = order.placed_at || order.created_at || new Date().toISOString()
    const formatDate = (d) => {
      if (!d) return '—'
      try {
        const dt = new Date(d)
        return dt.toLocaleDateString('en-US', { 
          year: 'numeric', 
          month: 'short', 
          day: 'numeric' 
        })
      } catch {
        return '—'
      }
    }
    pdf.text(`Date: ${formatDate(orderDate)}`, 150, 37)
    pdf.text(`Order #: ${order.id || order.order_id || 'N/A'}`, 150, 42)
    
    // Customer Details
    pdf.setFontSize(12)
    pdf.setFont('helvetica', 'bold')
    pdf.text('Bill To:', 20, 55)
    
    pdf.setFontSize(10)
    pdf.setFont('helvetica', 'normal')
    const customerName = order.user?.name || order.customer_name || 'Customer'
    pdf.text(customerName, 20, 62)
    
    if (order.billing_address || order.address) {
      const address = order.billing_address || order.address
      pdf.text(address.address_line_1 || address.street || '', 20, 67)
      if (address.address_line_2) {
        pdf.text(address.address_line_2, 20, 72)
      }
      const cityStateZip = `${address.city || ''}, ${address.state || ''} ${address.postal_code || address.zip_code || ''}`
      pdf.text(cityStateZip, 20, address.address_line_2 ? 77 : 72)
    }
    
    // Items Table
    const tableStart = 90
    const items = order.items || order.order_items || []
    
    if (items.length > 0) {
      const tableData = items.map(item => {
        const qty = Number(item.qty || item.quantity || 1)
        const unitPrice = Number(item.unit_price || item.price || 0)
        const total = qty * unitPrice
        
        return [
          item.product_name || item.name || 'Product',
          qty.toString(),
          `₹${unitPrice.toFixed(2)}`,
          `₹${total.toFixed(2)}`
        ]
      })
      
      autoTable(pdf, {
        startY: tableStart,
        head: [['Product', 'Qty', 'Unit Price', 'Total']],
        body: tableData,
        theme: 'striped',
        headStyles: {
          fillColor: [99, 102, 241],
          textColor: [255, 255, 255],
          fontStyle: 'bold'
        },
        styles: {
          fontSize: 9,
          cellPadding: 4
        },
        columnStyles: {
          1: { halign: 'center' },
          2: { halign: 'right' },
          3: { halign: 'right' }
        }
      })
    }
    
    // Calculate totals
    const subtotal = items.reduce((sum, item) => {
      const qty = Number(item.qty || item.quantity || 1)
      const unitPrice = Number(item.unit_price || item.price || 0)
      return sum + (qty * unitPrice)
    }, 0)
    
    const tax = Number(order.tax_amount || 0)
    const shipping = Number(order.shipping_cost || 0)
    const total = Number(order.total_amount || order.total || subtotal + tax + shipping)
    
    // Totals section
    const finalY = pdf.lastAutoTable?.finalY || tableStart + 40
    const totalsY = finalY + 10
    
    pdf.setFontSize(10)
    pdf.setFont('helvetica', 'normal')
    pdf.text('Subtotal:', 140, totalsY)
    pdf.text(`₹${subtotal.toFixed(2)}`, 180, totalsY, { align: 'right' })
    
    if (tax > 0) {
      pdf.text('Tax:', 140, totalsY + 5)
      pdf.text(`₹${tax.toFixed(2)}`, 180, totalsY + 5, { align: 'right' })
    }
    
    if (shipping > 0) {
      pdf.text('Shipping:', 140, totalsY + 10)
      pdf.text(`₹${shipping.toFixed(2)}`, 180, totalsY + 10, { align: 'right' })
    }
    
    // Total line
    pdf.setFont('helvetica', 'bold')
    pdf.text('Total:', 140, totalsY + 15)
    pdf.text(`₹${total.toFixed(2)}`, 180, totalsY + 15, { align: 'right' })
    
    // Footer
    pdf.setFontSize(8)
    pdf.setFont('helvetica', 'normal')
    pdf.text('Thank you for your business!', 20, 270)
    pdf.text('This is a computer generated invoice.', 20, 275)
    
    // Save the PDF
    pdf.save(`invoice-${order.id || order.order_id || 'order'}.pdf`)
    
    toast.success('Invoice downloaded successfully!', { id: 'admin-invoice-download' })
    
  } catch (error) {
    console.error('Invoice download error:', error)
    toast.error('Failed to download invoice', { id: 'admin-invoice-download' })
  }
}

export default function AdminOrders() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [refreshing, setRefreshing] = useState(false)
  const [selectedOrders, setSelectedOrders] = useState([])
  const [connectionError, setConnectionError] = useState(false)
  const [selectedOrderDetails, setSelectedOrderDetails] = useState(null)
  const [showOrderModal, setShowOrderModal] = useState(false)
  const [loadingOrderDetails, setLoadingOrderDetails] = useState(false)

  // Comprehensive order status definitions with business logic
  const orderStatuses = {
    // Payment-related statuses
    payment_pending: { label: 'Payment Pending', color: 'bg-orange-100 text-orange-800', icon: Clock },
    payment_failed: { label: 'Payment Failed', color: 'bg-red-100 text-red-800', icon: XCircle },
    
    // Order fulfillment statuses
    pending: { label: 'Pending', color: 'bg-yellow-100 text-yellow-800', icon: Clock },
    confirmed: { label: 'Confirmed', color: 'bg-blue-100 text-blue-800', icon: CheckCircle },
    processing: { label: 'Processing', color: 'bg-indigo-100 text-indigo-800', icon: Package },
    packed: { label: 'Packed', color: 'bg-teal-100 text-teal-800', icon: Package },
    shipped: { label: 'Shipped', color: 'bg-purple-100 text-purple-800', icon: Truck },
    out_for_delivery: { label: 'Out for Delivery', color: 'bg-pink-100 text-pink-800', icon: Truck },
    delivered: { label: 'Delivered', color: 'bg-green-100 text-green-800', icon: CheckCircle },
    cancelled: { label: 'Cancelled', color: 'bg-red-100 text-red-800', icon: XCircle },
    returned: { label: 'Returned', color: 'bg-gray-100 text-gray-800', icon: XCircle }
  }

  // Define valid status transitions based on current status and payment status
  const getValidNextStatuses = (currentStatus, paymentStatus, paymentMethod) => {
    // If payment failed, only allow cancelled or retry
    if (paymentStatus === 'failed' || paymentStatus === 'declined') {
      return ['payment_failed', 'cancelled']
    }

    // If payment is pending
    if (paymentStatus === 'pending' || paymentStatus === 'initiated') {
      if (paymentMethod === 'cod') {
        // COD can proceed to confirmed even with pending payment
        return ['confirmed', 'cancelled']
      }
      // Online payments need payment completion first
      return ['payment_pending', 'cancelled']
    }

    // Payment completed or COD - normal order flow
    switch (currentStatus) {
      case 'payment_pending':
        return ['confirmed', 'cancelled']
      case 'pending':
        return ['confirmed', 'cancelled']
      case 'confirmed':
        return ['processing', 'cancelled']
      case 'processing':
        return ['packed', 'cancelled']
      case 'packed':
        return ['shipped', 'cancelled']
      case 'shipped':
        return ['out_for_delivery', 'delivered', 'returned']
      case 'out_for_delivery':
        return ['delivered', 'returned']
      case 'delivered':
        return ['returned'] // Can only return after delivery
      case 'cancelled':
      case 'returned':
      case 'payment_failed':
        return [] // Final states - no further transitions
      default:
        return ['confirmed', 'cancelled']
    }
  }

  const fetchOrders = async (page = 1) => {
    try {
      setRefreshing(true)
      const filters = {
        // Fetch ALL orders across all time periods
        include_all_time: true,
        include_all_users: true,
        sort_by: 'placed_at',
        sort_order: 'desc' // Show newest orders first
      }
      
      if (statusFilter !== 'all') {
        filters.order_status = statusFilter
      }
      if (searchTerm) {
        filters.search = searchTerm
      }
      
      // Increase page size to show more orders at once
      const response = await api.adminGetAllOrders(page, 50, filters)
      
      // Handle Laravel pagination structure
      const ordersData = response.orders?.data || response.orders || []
      const totalPages = response.orders?.last_page || response.totalPages || 1
      
      setOrders(ordersData)
      setTotalPages(totalPages)
      setConnectionError(false)
      
      if (ordersData && ordersData.length > 0) {
        toast.success(`${ordersData.length} orders loaded successfully`)
      } else if (searchTerm || statusFilter !== 'all') {
        toast('No orders found matching your criteria', {
          icon: 'ℹ️',
          style: {
            borderRadius: '10px',
            background: '#3b82f6',
            color: '#fff',
          },
        })
      } else {
        toast('No orders found in the system', {
          icon: 'ℹ️',
          style: {
            borderRadius: '10px',
            background: '#3b82f6',
            color: '#fff',
          },
        })
      }
    } catch (error) {
      console.error('Error fetching orders:', error)
      setConnectionError(true)
      
      if (error.status === 401) {
        toast.error('Authentication required. Please login as admin.')
      } else if (error.status === 403) {
        toast.error('Access denied. Admin privileges required.')
      } else if (error.status === 500) {
        toast.error('Server error. Please try again later.')
      } else {
        toast.error(`Failed to load orders: ${error.message || 'Connection error'}`)
      }
      
      // Clear orders on error instead of showing dummy data
      setOrders([])
      setTotalPages(1)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchOrders(currentPage)
  }, [currentPage])

  // Debounced search - refetch when search term or status filter changes
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setCurrentPage(1) // Reset to first page when filtering
      fetchOrders(1)
    }, 500) // 500ms delay

    return () => clearTimeout(timeoutId)
  }, [searchTerm, statusFilter])

  const handleRefresh = () => {
    fetchOrders(currentPage)
  }

  const fetchOrderDetails = async (orderId) => {
    try {
      setLoadingOrderDetails(true)
      const orderDetails = await api.adminGetOrderDetails(orderId)
      setSelectedOrderDetails(orderDetails)
      setShowOrderModal(true)
    } catch (error) {
      console.error('Error fetching order details:', error)
      toast.error(`Failed to load order details: ${error.message || 'Unknown error'}`)
    } finally {
      setLoadingOrderDetails(false)
    }
  }

  const closeOrderModal = () => {
    setShowOrderModal(false)
    setSelectedOrderDetails(null)
  }

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      await api.adminUpdateOrderStatus(orderId, newStatus)
      // Refresh orders to get updated data from server
      await fetchOrders(currentPage)
      toast.success('Order status updated successfully')
    } catch (error) {
      console.error('Error updating order status:', error)
      toast.error(`Failed to update order status: ${error.message || 'Unknown error'}`)
    }
  }

  const handleSelectOrder = (orderId) => {
    setSelectedOrders(prev => 
      prev.includes(orderId) 
        ? prev.filter(id => id !== orderId)
        : [...prev, orderId]
    )
  }

  const handleSelectAll = () => {
    setSelectedOrders(
      selectedOrders.length === orders.length 
        ? [] 
        : orders.map(order => order.order_id)
    )
  }

  // Show all orders from API - filtering is done server-side
  const filteredOrders = orders

  const formatDate = (dateString) => {
    if (!dateString) return '—'
    try {
      const date = new Date(dateString)
      if (isNaN(date.getTime())) return '—'
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    } catch (error) {
      return '—'
    }
  }

  const formatCurrency = (amount) => {
    return amount.toLocaleString('en-IN')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="animate-spin h-8 w-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full"></div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto p-4 space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">All Time Order Management</h1>
          <p className="mt-1 text-sm text-gray-600">
            Complete historical view of all customer orders from all users
          </p>
          <div className="mt-2 flex items-center space-x-4 text-sm text-gray-500">
            <span className="inline-flex items-center">
              <div className={`w-2 h-2 rounded-full mr-2 ${connectionError ? 'bg-red-500' : 'bg-green-500'}`}></div>
              {connectionError ? 'Backend connection error' : 'Connected to backend'}
            </span>
            <span className="inline-flex items-center">
              <div className="w-2 h-2 bg-blue-500 rounded-full mr-2"></div>
              All users included
            </span>
            <span className="inline-flex items-center">
              <div className="w-2 h-2 bg-purple-500 rounded-full mr-2"></div>
              Real-time data
            </span>
          </div>
        </div>
        <div className="mt-4 sm:mt-0 flex space-x-3">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
          <button className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
            <Download className="h-4 w-4 mr-2" />
            Export
          </button>
        </div>
      </div>

      {/* Connection Info for Development */}
      {connectionError && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <XCircle className="h-5 w-5 text-yellow-400" />
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-yellow-800">Backend Connection Required</h3>
              <div className="mt-2 text-sm text-yellow-700">
                <p>To view real orders data, please:</p>
                <ol className="list-decimal list-inside mt-1 space-y-1">
                  <li>Start Laravel backend: <code className="bg-yellow-100 px-1 rounded">cd backend && php artisan serve --port=8000</code></li>
                  <li>Ensure you're logged in as an admin user</li>
                  <li>Check database has orders table with sample data</li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Order Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {Object.entries(orderStatuses).map(([status, config]) => {
          const StatusIcon = config.icon
          const count = Array.isArray(orders) ? orders.filter(order => 
            (order.order_status === status) || (order.status === status)
          ).length : 0
          return (
            <div key={status} className="bg-white rounded-lg shadow-sm p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">{config.label}</p>
                  <p className="text-2xl font-bold text-gray-900">{count}</p>
                </div>
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${config.color.replace('text-', 'text-').replace('bg-', 'bg-')}`}>
                  <StatusIcon className="h-5 w-5" />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Filters and Search */}
      <div className="bg-white rounded-lg shadow-sm p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-3 sm:space-y-0 sm:space-x-4">
          <div className="flex-1 min-w-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search all historical orders by ID, customer name, or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md text-sm placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="block px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="all">All Status ({orders.length} orders)</option>
              {Object.entries(orderStatuses).map(([status, config]) => {
                const count = Array.isArray(orders) ? orders.filter(order => 
                  (order.order_status === status) || (order.status === status)
                ).length : 0
                return (
                  <option key={status} value={status}>{config.label} ({count})</option>
                )
              })}
            </select>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left">
                  <input
                    type="checkbox"
                    checked={selectedOrders.length === orders.length && orders.length > 0}
                    onChange={handleSelectAll}
                    className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                  />
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Order ID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Customer
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Items
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Total
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredOrders.map((order) => {
                const StatusIcon = orderStatuses[order.order_status]?.icon || Clock
                return (
                  <tr key={order.order_id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <input
                        type="checkbox"
                        checked={selectedOrders.includes(order.order_id)}
                        onChange={() => handleSelectOrder(order.order_id)}
                        className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                      />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{order.order_id}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center">
                          <User className="h-4 w-4 text-gray-600" />
                        </div>
                        <div className="ml-3">
                          <div className="text-sm font-medium text-gray-900">{order.customer_name}</div>
                          <div className="text-sm text-gray-500">{order.customer_email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${orderStatuses[order.order_status]?.color || 'bg-gray-100 text-gray-800'}`}>
                        {orderStatuses[order.order_status]?.label || order.order_status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {order.items_count || 0} {order.items_count === 1 ? 'item' : 'items'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center text-sm font-medium text-gray-900">
                        <span className="text-orange-600 font-bold mr-1">₹</span>
                        {formatCurrency(order.total_amount)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{formatDate(order.placed_at || order.created_at)}</div>
                      <div className="text-sm text-gray-500">Updated: {formatDate(order.updated_at)}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => fetchOrderDetails(order.order_id)}
                          disabled={loadingOrderDetails}
                          className="text-indigo-600 hover:text-indigo-900 disabled:opacity-50 mr-2"
                          title="View order details"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <select
                          value={order.order_status || 'pending'}
                          onChange={(e) => handleStatusChange(order.order_id, e.target.value)}
                          className="text-xs border rounded px-2 py-1 bg-white"
                          title="Update order status"
                        >
                          {/* Current status always available */}
                          <option value={order.order_status || 'pending'}>
                            {orderStatuses[order.order_status]?.label || 'Current Status'}
                          </option>
                          
                          {/* Valid next statuses */}
                          {getValidNextStatuses(
                            order.order_status || 'pending', 
                            order.payment_status || 'pending',
                            order.payment_method || 'cod'
                          ).filter(status => status !== (order.order_status || 'pending')).map(status => (
                            <option key={status} value={status}>
                              → {orderStatuses[status]?.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {filteredOrders.length === 0 && !loading && (
          <div className="text-center py-12">
            {connectionError ? (
              <>
                <XCircle className="mx-auto h-12 w-12 text-red-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900">Connection Error</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Unable to connect to backend server. Please ensure the Laravel server is running on port 8000.
                </p>
                <button
                  onClick={() => fetchOrders(currentPage)}
                  className="mt-4 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Retry Connection
                </button>
              </>
            ) : (
              <>
                <Package className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900">No orders found</h3>
                <p className="mt-1 text-sm text-gray-500">
                  {searchTerm || statusFilter !== 'all' 
                    ? 'Try adjusting your search or filter criteria.'
                    : 'No orders have been placed yet. Orders will appear here once customers start placing them.'
                  }
                </p>
              </>
            )}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="bg-white rounded-lg shadow-sm p-4">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-700">
              Page {currentPage} of {totalPages}
            </div>
            <div className="flex space-x-2">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Actions */}
      {selectedOrders.length > 0 && (
        <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 bg-white rounded-lg shadow-lg border p-4">
          <div className="flex items-center space-x-4">
            <span className="text-sm text-gray-600">
              {selectedOrders.length} order{selectedOrders.length > 1 ? 's' : ''} selected
            </span>
            <div className="flex space-x-2">
              <select
                onChange={async (e) => {
                  if (e.target.value) {
                    try {
                      await api.adminBulkUpdateOrderStatus(selectedOrders, e.target.value)
                      // Refresh orders to get updated data from server
                      await fetchOrders(currentPage)
                      setSelectedOrders([])
                      toast.success(`${selectedOrders.length} orders updated successfully`)
                    } catch (error) {
                      console.error('Error bulk updating orders:', error)
                      toast.error(`Failed to update orders: ${error.message || 'Unknown error'}`)
                    }
                    e.target.value = '' // Reset select
                  }
                }}
                className="px-3 py-1 text-sm bg-indigo-600 text-white rounded hover:bg-indigo-700 border-0"
              >
                <option value="">Update Status</option>
                {Object.entries(orderStatuses).map(([status, config]) => (
                  <option key={status} value={status}>{config.label}</option>
                ))}
              </select>
              <button className="px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700">
                Export Selected
              </button>
              <button 
                onClick={() => setSelectedOrders([])}
                className="px-3 py-1 text-sm bg-gray-600 text-white rounded hover:bg-gray-700"
              >
                Clear Selection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Details Modal */}
      {showOrderModal && selectedOrderDetails && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Order Details</h2>
                <p className="text-sm text-gray-600">Order ID: {selectedOrderDetails.order_id}</p>
              </div>
              <button
                onClick={closeOrderModal}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-6">
              {/* Customer Information */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-gray-50 rounded-lg p-4">
                  <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center">
                    <User className="h-5 w-5 mr-2" />
                    Customer Information
                  </h3>
                  <div className="space-y-2">
                    <p><span className="font-medium">Name:</span> {selectedOrderDetails.user?.name || 'Guest'}</p>
                    <p><span className="font-medium">Email:</span> {selectedOrderDetails.user?.email || 'N/A'}</p>
                    <p><span className="font-medium">Phone:</span> {selectedOrderDetails.user?.phone || 'N/A'}</p>
                  </div>
                </div>

                <div className="bg-gray-50 rounded-lg p-4">
                  <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center">
                    <Package className="h-5 w-5 mr-2" />
                    Order Summary
                  </h3>
                  <div className="space-y-2">
                    <p><span className="font-medium">Order Number:</span> {selectedOrderDetails.order_number}</p>
                    <p><span className="font-medium">Status:</span> 
                      <span className={`ml-2 px-2 py-1 rounded-full text-xs ${orderStatuses[selectedOrderDetails.order_status]?.color}`}>
                        {orderStatuses[selectedOrderDetails.order_status]?.label}
                      </span>
                    </p>
                    <p><span className="font-medium">Payment Status:</span> 
                      <span className={`ml-2 px-2 py-1 rounded-full text-xs ${
                        selectedOrderDetails.payment_status === 'paid' ? 'bg-green-100 text-green-800' :
                        selectedOrderDetails.payment_status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {selectedOrderDetails.payment_status}
                      </span>
                    </p>
                    <p><span className="font-medium">Placed At:</span> {formatDate(selectedOrderDetails.placed_at || selectedOrderDetails.created_at)}</p>
                  </div>
                </div>
              </div>

              {/* Addresses */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Shipping Address */}
                <div className="bg-blue-50 rounded-lg p-4">
                  <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center">
                    <Truck className="h-5 w-5 mr-2" />
                    Shipping Address
                  </h3>
                  {selectedOrderDetails.shipping_address ? (
                    <div className="space-y-1 text-sm">
                      <p className="font-medium">{selectedOrderDetails.shipping_address.full_name}</p>
                      <p>{selectedOrderDetails.shipping_address.address_line_1}</p>
                      {selectedOrderDetails.shipping_address.address_line_2 && (
                        <p>{selectedOrderDetails.shipping_address.address_line_2}</p>
                      )}
                      <p>{selectedOrderDetails.shipping_address.city}, {selectedOrderDetails.shipping_address.state} {selectedOrderDetails.shipping_address.postal_code}</p>
                      <p>{selectedOrderDetails.shipping_address.country}</p>
                      {selectedOrderDetails.shipping_address.phone && (
                        <p className="flex items-center mt-2">
                          <Phone className="h-4 w-4 mr-1" />
                          {selectedOrderDetails.shipping_address.phone}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-gray-500">No shipping address provided</p>
                  )}
                </div>

                {/* Billing Address */}
                <div className="bg-green-50 rounded-lg p-4">
                  <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center">
                    <CreditCard className="h-5 w-5 mr-2" />
                    Billing Address
                  </h3>
                  {selectedOrderDetails.billing_address ? (
                    <div className="space-y-1 text-sm">
                      <p className="font-medium">{selectedOrderDetails.billing_address.full_name}</p>
                      <p>{selectedOrderDetails.billing_address.address_line_1}</p>
                      {selectedOrderDetails.billing_address.address_line_2 && (
                        <p>{selectedOrderDetails.billing_address.address_line_2}</p>
                      )}
                      <p>{selectedOrderDetails.billing_address.city}, {selectedOrderDetails.billing_address.state} {selectedOrderDetails.billing_address.postal_code}</p>
                      <p>{selectedOrderDetails.billing_address.country}</p>
                      {selectedOrderDetails.billing_address.phone && (
                        <p className="flex items-center mt-2">
                          <Phone className="h-4 w-4 mr-1" />
                          {selectedOrderDetails.billing_address.phone}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-gray-500">Same as shipping address</p>
                  )}
                </div>
              </div>

              {/* Order Items */}
              <div className="bg-white border border-gray-200 rounded-lg">
                <div className="px-4 py-3 border-b border-gray-200">
                  <h3 className="text-lg font-semibold text-gray-900 flex items-center">
                    <ShoppingBag className="h-5 w-5 mr-2" />
                    Order Items
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Quantity</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Price</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {selectedOrderDetails.items?.map((item, index) => (
                        <tr key={index}>
                          <td className="px-4 py-3">
                            <div>
                              <p className="font-medium text-gray-900">{item.product_name || 'Product'}</p>
                              {item.sku && (
                                <p className="text-sm text-gray-500">SKU: {item.sku}</p>
                              )}
                              {item.item_attributes && (
                                <p className="text-sm text-gray-400">
                                  {Object.entries(item.item_attributes).map(([key, value], attrIndex) => (
                                    <span key={`${key}-${attrIndex}`}>
                                      {attrIndex > 0 && ', '}{key}: {value}
                                    </span>
                                  ))}
                                </p>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-gray-900">{item.quantity}</td>
                          <td className="px-4 py-3 text-gray-900">
                            <span className="text-orange-600">₹</span>{item.unit_price?.toLocaleString('en-IN') || '0'}
                          </td>
                          <td className="px-4 py-3 font-medium text-gray-900">
                            <span className="text-orange-600">₹</span>{item.total_price?.toLocaleString('en-IN') || '0'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Order Totals */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Order Totals</h3>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span><span className="text-orange-600">₹</span>{selectedOrderDetails.subtotal?.toLocaleString('en-IN') || '0'}</span>
                  </div>
                  {selectedOrderDetails.discount_amount > 0 && (
                    <div className="flex justify-between text-green-600">
                      <span>Discount:</span>
                      <span>-<span className="text-orange-600">₹</span>{selectedOrderDetails.discount_amount?.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Shipping:</span>
                    <span><span className="text-orange-600">₹</span>{selectedOrderDetails.shipping_amount?.toLocaleString('en-IN') || '0'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tax:</span>
                    <span><span className="text-orange-600">₹</span>{selectedOrderDetails.tax_amount?.toLocaleString('en-IN') || '0'}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold border-t pt-2">
                    <span>Total:</span>
                    <span><span className="text-orange-600">₹</span>{selectedOrderDetails.total_amount?.toLocaleString('en-IN') || '0'}</span>
                  </div>
                </div>
              </div>

              {/* Payment Information */}
              <div className="bg-yellow-50 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center">
                  <CreditCard className="h-5 w-5 mr-2" />
                  Payment Information
                </h3>
                <div className="space-y-2">
                  <p><span className="font-medium">Payment Method:</span> {selectedOrderDetails.payment_method || 'N/A'}</p>
                  <p><span className="font-medium">Currency:</span> {selectedOrderDetails.currency || 'INR'}</p>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between p-6 border-t border-gray-200 bg-gray-50">
              <div className="flex space-x-3">
                <select
                  value={selectedOrderDetails.order_status}
                  onChange={(e) => {
                    handleStatusChange(selectedOrderDetails.order_id, e.target.value)
                    setSelectedOrderDetails({
                      ...selectedOrderDetails,
                      order_status: e.target.value
                    })
                  }}
                  className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  {Object.entries(orderStatuses).map(([status, config]) => (
                    <option key={status} value={status}>{config.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex space-x-3">
                <button
                  onClick={closeOrderModal}
                  className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                >
                  Close
                </button>
                {(selectedOrderDetails.order_status === 'delivered' || selectedOrderDetails.order_status === 'completed') && (
                  <button 
                    onClick={() => downloadInvoice(selectedOrderDetails)}
                    className="px-4 py-2 bg-indigo-600 text-white rounded-md text-sm font-medium hover:bg-indigo-700 flex items-center gap-2"
                  >
                    <Download className="h-4 w-4" />
                    Download Invoice
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}