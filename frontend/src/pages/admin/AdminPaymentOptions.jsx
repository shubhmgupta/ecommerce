import React, { useState, useEffect } from 'react'
import { 
  Plus, 
  Edit, 
  Trash2, 
  ToggleLeft, 
  ToggleRight, 
  CreditCard,
  Smartphone,
  Building2,
  Wallet,
  Banknote,
  Settings,
  DollarSign,
  Search,
  Filter,
  Save,
  X,
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle,
  Clock
} from 'lucide-react'
import toast from 'react-hot-toast'
import * as api from '../../api'

export default function AdminPaymentOptions() {
  const [paymentOptions, setPaymentOptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingOption, setEditingOption] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('all') // all, enabled, disabled

  const [newOption, setNewOption] = useState({
    gateway: '',
    method_type: 'card',
    display_name: '',
    description: '',
    icon: '',
    is_enabled: true,
    min_amount: '',
    max_amount: '',
    fees_fixed: '0',
    fees_percentage: '0',
    supports_refund: true,
    supports_partial_refund: false,
    currency: 'INR',
    sort_order: '0',
    gateway_config: {}
  })

  // Payment method type options
  const methodTypes = [
    { value: 'card', label: 'Credit/Debit Card', icon: CreditCard },
    { value: 'upi', label: 'UPI', icon: Smartphone },
    { value: 'netbanking', label: 'Net Banking', icon: Building2 },
    { value: 'wallet', label: 'Digital Wallet', icon: Wallet },
    { value: 'cod', label: 'Cash on Delivery', icon: Banknote },
    { value: 'bnpl', label: 'Buy Now Pay Later', icon: Clock }
  ]

  // Common gateway options
  const commonGateways = [
    { value: 'razorpay', label: 'Razorpay' },
    { value: 'phonepe', label: 'PhonePe' },
    { value: 'paytm', label: 'Paytm' },
    { value: 'stripe', label: 'Stripe' },
    { value: 'paypal', label: 'PayPal' },
    { value: 'cod', label: 'Cash on Delivery' },
    { value: 'custom', label: 'Custom Gateway' }
  ]

  useEffect(() => {
    fetchPaymentOptions()
  }, [])

  const fetchPaymentOptions = async () => {
    try {
      setLoading(true)
      const response = await api.adminGetPaymentOptions()
      setPaymentOptions(response.data || [])
    } catch (error) {
      console.error('Error fetching payment options:', error)
      toast.error('Failed to load payment options')
    } finally {
      setLoading(false)
    }
  }

  const handleAddOption = async (e) => {
    e.preventDefault()
    try {
      const payload = {
        ...newOption,
        min_amount: newOption.min_amount ? parseFloat(newOption.min_amount) : null,
        max_amount: newOption.max_amount ? parseFloat(newOption.max_amount) : null,
        fees_fixed: parseFloat(newOption.fees_fixed),
        fees_percentage: parseFloat(newOption.fees_percentage),
        sort_order: parseInt(newOption.sort_order)
      }

      const response = await api.adminCreatePaymentOption(payload)
      if (response.success) {
        toast.success('Payment option added successfully')
        setShowAddModal(false)
        resetForm()
        fetchPaymentOptions()
      } else {
        toast.error(response.message || 'Failed to add payment option')
      }
    } catch (error) {
      console.error('Error adding payment option:', error)
      toast.error(error.response?.data?.message || 'Failed to add payment option')
    }
  }

  const handleEditOption = async (e) => {
    e.preventDefault()
    try {
      const payload = {
        ...editingOption,
        min_amount: editingOption.min_amount ? parseFloat(editingOption.min_amount) : null,
        max_amount: editingOption.max_amount ? parseFloat(editingOption.max_amount) : null,
        fees_fixed: parseFloat(editingOption.fees_fixed),
        fees_percentage: parseFloat(editingOption.fees_percentage),
        sort_order: parseInt(editingOption.sort_order)
      }

      const response = await api.adminUpdatePaymentOption(editingOption.id, payload)
      if (response.success) {
        toast.success('Payment option updated successfully')
        setShowEditModal(false)
        setEditingOption(null)
        fetchPaymentOptions()
      } else {
        toast.error(response.message || 'Failed to update payment option')
      }
    } catch (error) {
      console.error('Error updating payment option:', error)
      toast.error(error.response?.data?.message || 'Failed to update payment option')
    }
  }

  const handleToggleOption = async (optionId, currentStatus) => {
    try {
      const response = await api.adminTogglePaymentOption(optionId)
      if (response.success) {
        toast.success(`Payment option ${currentStatus ? 'disabled' : 'enabled'} successfully`)
        fetchPaymentOptions()
      } else {
        toast.error(response.message || 'Failed to toggle payment option')
      }
    } catch (error) {
      console.error('Error toggling payment option:', error)
      toast.error('Failed to toggle payment option')
    }
  }

  const handleDeleteOption = async (optionId) => {
    if (window.confirm('Are you sure you want to delete this payment option? This action cannot be undone.')) {
      try {
        const response = await api.adminDeletePaymentOption(optionId)
        if (response.success) {
          toast.success('Payment option deleted successfully')
          fetchPaymentOptions()
        } else {
          toast.error(response.message || 'Failed to delete payment option')
        }
      } catch (error) {
        console.error('Error deleting payment option:', error)
        toast.error('Failed to delete payment option')
      }
    }
  }

  const resetForm = () => {
    setNewOption({
      gateway: '',
      method_type: 'card',
      display_name: '',
      description: '',
      icon: '',
      is_enabled: true,
      min_amount: '',
      max_amount: '',
      fees_fixed: '0',
      fees_percentage: '0',
      supports_refund: true,
      supports_partial_refund: false,
      currency: 'INR',
      sort_order: '0',
      gateway_config: {}
    })
  }

  const openEditModal = (option) => {
    setEditingOption({
      ...option,
      min_amount: option.min_amount || '',
      max_amount: option.max_amount || '',
      fees_fixed: option.fees_fixed || '0',
      fees_percentage: option.fees_percentage || '0',
      sort_order: option.sort_order || '0'
    })
    setShowEditModal(true)
  }

  // Filter payment options
  const filteredOptions = paymentOptions.filter(option => {
    const matchesSearch = option.display_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         option.gateway.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         option.method_type.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesFilter = filterStatus === 'all' || 
                         (filterStatus === 'enabled' && option.is_enabled) ||
                         (filterStatus === 'disabled' && !option.is_enabled)
    
    return matchesSearch && matchesFilter
  })

  const getMethodTypeIcon = (methodType) => {
    const method = methodTypes.find(m => m.value === methodType)
    return method ? method.icon : CreditCard
  }

  const getStatusBadge = (isEnabled) => {
    return isEnabled ? (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
        <CheckCircle size={12} className="mr-1" />
        Enabled
      </span>
    ) : (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
        <X size={12} className="mr-1" />
        Disabled
      </span>
    )
  }

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-16 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payment Options</h1>
          <p className="text-gray-600 mt-1">Manage available payment methods for customers</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <Plus size={20} />
          Add Payment Option
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 mb-6 p-4 bg-gray-50 rounded-lg">
        <div className="flex-1">
          <div className="relative">
            <Search size={20} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search payment options..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent w-full"
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Filter size={20} className="text-gray-500" />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="all">All Status</option>
            <option value="enabled">Enabled</option>
            <option value="disabled">Disabled</option>
          </select>
        </div>
      </div>

      {/* Payment Options List */}
      <div className="bg-white rounded-lg shadow">
        {filteredOptions.length === 0 ? (
          <div className="p-8 text-center">
            <Settings size={48} className="mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No payment options found</h3>
            <p className="text-gray-600 mb-4">
              {searchTerm || filterStatus !== 'all' 
                ? 'Try adjusting your search or filter criteria'
                : 'Get started by adding your first payment option'
              }
            </p>
            {!searchTerm && filterStatus === 'all' && (
              <button
                onClick={() => setShowAddModal(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Add Payment Option
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Payment Method
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Gateway
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Limits
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Fees
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredOptions.map((option) => {
                  const MethodIcon = getMethodTypeIcon(option.method_type)
                  return (
                    <tr key={option.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10">
                            <div className="h-10 w-10 rounded-lg bg-gray-100 flex items-center justify-center">
                              <MethodIcon size={20} className="text-gray-600" />
                            </div>
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">
                              {option.display_name}
                            </div>
                            <div className="text-sm text-gray-500">
                              {methodTypes.find(m => m.value === option.method_type)?.label}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900 capitalize">{option.gateway}</div>
                        {option.description && (
                          <div className="text-sm text-gray-500">{option.description}</div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {option.min_amount || option.max_amount ? (
                          <div>
                            {option.min_amount && <div>Min: ₹{option.min_amount}</div>}
                            {option.max_amount && <div>Max: ₹{option.max_amount}</div>}
                          </div>
                        ) : (
                          <span className="text-gray-400">No limits</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        <div>
                          {option.fees_fixed > 0 && <div>Fixed: ₹{option.fees_fixed}</div>}
                          {option.fees_percentage > 0 && <div>Rate: {option.fees_percentage}%</div>}
                          {option.fees_fixed === 0 && option.fees_percentage === 0 && (
                            <span className="text-green-600">Free</span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getStatusBadge(option.is_enabled)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleToggleOption(option.id, option.is_enabled)}
                            className={`p-1 rounded ${
                              option.is_enabled ? 'text-green-600 hover:text-green-900' : 'text-gray-400 hover:text-gray-600'
                            }`}
                            title={option.is_enabled ? 'Disable' : 'Enable'}
                          >
                            {option.is_enabled ? <ToggleRight size={20} /> : <ToggleLeft size={20} />}
                          </button>
                          <button
                            onClick={() => openEditModal(option)}
                            className="p-1 text-blue-600 hover:text-blue-900"
                            title="Edit"
                          >
                            <Edit size={16} />
                          </button>
                          <button
                            onClick={() => handleDeleteOption(option.id)}
                            className="p-1 text-red-600 hover:text-red-900"
                            title="Delete"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Payment Option Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-90vh overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold">Add Payment Option</h2>
              <button
                onClick={() => {
                  setShowAddModal(false)
                  resetForm()
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={24} />
              </button>
            </div>
            
            <form onSubmit={handleAddOption} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Gateway *
                  </label>
                  <select
                    value={newOption.gateway}
                    onChange={(e) => setNewOption({...newOption, gateway: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    required
                  >
                    <option value="">Select Gateway</option>
                    {commonGateways.map(gateway => (
                      <option key={gateway.value} value={gateway.value}>{gateway.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Method Type *
                  </label>
                  <select
                    value={newOption.method_type}
                    onChange={(e) => setNewOption({...newOption, method_type: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    required
                  >
                    {methodTypes.map(type => (
                      <option key={type.value} value={type.value}>{type.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Display Name *
                </label>
                <input
                  type="text"
                  value={newOption.display_name}
                  onChange={(e) => setNewOption({...newOption, display_name: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g., Credit/Debit Card"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  value={newOption.description}
                  onChange={(e) => setNewOption({...newOption, description: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Brief description for customers"
                  rows="2"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Min Amount (₹)
                  </label>
                  <input
                    type="number"
                    value={newOption.min_amount}
                    onChange={(e) => setNewOption({...newOption, min_amount: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="0"
                    min="0"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Max Amount (₹)
                  </label>
                  <input
                    type="number"
                    value={newOption.max_amount}
                    onChange={(e) => setNewOption({...newOption, max_amount: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="No limit"
                    min="0"
                    step="0.01"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Fixed Fee (₹)
                  </label>
                  <input
                    type="number"
                    value={newOption.fees_fixed}
                    onChange={(e) => setNewOption({...newOption, fees_fixed: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="0"
                    min="0"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Percentage Fee (%)
                  </label>
                  <input
                    type="number"
                    value={newOption.fees_percentage}
                    onChange={(e) => setNewOption({...newOption, fees_percentage: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="0"
                    min="0"
                    max="100"
                    step="0.01"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={newOption.sort_order}
                    onChange={(e) => setNewOption({...newOption, sort_order: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="0"
                    min="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Currency
                  </label>
                  <select
                    value={newOption.currency}
                    onChange={(e) => setNewOption({...newOption, currency: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={newOption.is_enabled}
                    onChange={(e) => setNewOption({...newOption, is_enabled: e.target.checked})}
                    className="mr-2"
                  />
                  Enabled
                </label>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={newOption.supports_refund}
                    onChange={(e) => setNewOption({...newOption, supports_refund: e.target.checked})}
                    className="mr-2"
                  />
                  Supports Refund
                </label>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={newOption.supports_partial_refund}
                    onChange={(e) => setNewOption({...newOption, supports_partial_refund: e.target.checked})}
                    className="mr-2"
                  />
                  Supports Partial Refund
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false)
                    resetForm()
                  }}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                >
                  Add Payment Option
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Payment Option Modal */}
      {showEditModal && editingOption && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-90vh overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold">Edit Payment Option</h2>
              <button
                onClick={() => {
                  setShowEditModal(false)
                  setEditingOption(null)
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={24} />
              </button>
            </div>
            
            <form onSubmit={handleEditOption} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Gateway *
                  </label>
                  <select
                    value={editingOption.gateway}
                    onChange={(e) => setEditingOption({...editingOption, gateway: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    required
                  >
                    <option value="">Select Gateway</option>
                    {commonGateways.map(gateway => (
                      <option key={gateway.value} value={gateway.value}>{gateway.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Method Type *
                  </label>
                  <select
                    value={editingOption.method_type}
                    onChange={(e) => setEditingOption({...editingOption, method_type: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    required
                  >
                    {methodTypes.map(type => (
                      <option key={type.value} value={type.value}>{type.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Display Name *
                </label>
                <input
                  type="text"
                  value={editingOption.display_name}
                  onChange={(e) => setEditingOption({...editingOption, display_name: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g., Credit/Debit Card"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  value={editingOption.description || ''}
                  onChange={(e) => setEditingOption({...editingOption, description: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Brief description for customers"
                  rows="2"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Min Amount (₹)
                  </label>
                  <input
                    type="number"
                    value={editingOption.min_amount}
                    onChange={(e) => setEditingOption({...editingOption, min_amount: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="0"
                    min="0"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Max Amount (₹)
                  </label>
                  <input
                    type="number"
                    value={editingOption.max_amount}
                    onChange={(e) => setEditingOption({...editingOption, max_amount: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="No limit"
                    min="0"
                    step="0.01"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Fixed Fee (₹)
                  </label>
                  <input
                    type="number"
                    value={editingOption.fees_fixed}
                    onChange={(e) => setEditingOption({...editingOption, fees_fixed: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="0"
                    min="0"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Percentage Fee (%)
                  </label>
                  <input
                    type="number"
                    value={editingOption.fees_percentage}
                    onChange={(e) => setEditingOption({...editingOption, fees_percentage: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="0"
                    min="0"
                    max="100"
                    step="0.01"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={editingOption.sort_order}
                    onChange={(e) => setEditingOption({...editingOption, sort_order: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="0"
                    min="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Currency
                  </label>
                  <select
                    value={editingOption.currency}
                    onChange={(e) => setEditingOption({...editingOption, currency: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={editingOption.is_enabled}
                    onChange={(e) => setEditingOption({...editingOption, is_enabled: e.target.checked})}
                    className="mr-2"
                  />
                  Enabled
                </label>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={editingOption.supports_refund}
                    onChange={(e) => setEditingOption({...editingOption, supports_refund: e.target.checked})}
                    className="mr-2"
                  />
                  Supports Refund
                </label>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={editingOption.supports_partial_refund}
                    onChange={(e) => setEditingOption({...editingOption, supports_partial_refund: e.target.checked})}
                    className="mr-2"
                  />
                  Supports Partial Refund
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(false)
                    setEditingOption(null)
                  }}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                >
                  Update Payment Option
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}