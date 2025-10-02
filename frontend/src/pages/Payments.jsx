import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb'
import { 
  CreditCard, 
  Plus, 
  Trash2, 
  Edit, 
  Shield, 
  Star,
  Calendar,
  DollarSign,
  ArrowRight,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle,
  Clock,
  RefreshCw,
  Download,
  Filter,
  Search,
  MoreVertical,
  Smartphone,
  Banknote,
  Building2,
  Zap,
  Wallet
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import * as api from '../api'
import toast from 'react-hot-toast'

export default function Payments() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState('methods')
  const [paymentMethods, setPaymentMethods] = useState([])
  const [transactions, setTransactions] = useState([])
  const [transactionsLoading, setTransactionsLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showAddMethod, setShowAddMethod] = useState(false)
  const [selectedMethod, setSelectedMethod] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [showCardNumbers, setShowCardNumbers] = useState({})
  const [availablePaymentOptions, setAvailablePaymentOptions] = useState([])

  const [newPaymentMethod, setNewPaymentMethod] = useState({
    type: 'card',
    cardNumber: '',
    expiryDate: '',
    cvv: '',
    cardholderName: '',
    upiId: '',
    phoneNumber: '',
    bankAccount: '',
    ifscCode: '',
    accountHolder: '',
    walletProvider: '',
    walletIdentifier: '',
    isDefault: false
  })

  // Helper functions
  const formatExpiryDate = (value) => {
    // Remove all non-digits
    let cleaned = value.replace(/\D/g, '')
    
    // Add slash after MM
    if (cleaned.length >= 2) {
      cleaned = cleaned.substring(0, 2) + '/' + cleaned.substring(2, 4)
    }
    
    return cleaned
  }

  const handleExpiryDateChange = (e) => {
    const formatted = formatExpiryDate(e.target.value)
    setNewPaymentMethod(prev => ({ ...prev, expiryDate: formatted }))
  }

  const validateExpiryDate = (expiryDate) => {
    if (!expiryDate || !expiryDate.includes('/')) return false
    
    const [month, year] = expiryDate.split('/')
    if (!month || !year || month.length !== 2 || year.length !== 2) return false
    
    const monthNum = parseInt(month)
    if (monthNum < 1 || monthNum > 12) return false
    
    const currentDate = new Date()
    const currentYear = currentDate.getFullYear() % 100
    const currentMonth = currentDate.getMonth() + 1
    const yearNum = parseInt(year)
    
    // Check if the card is expired
    if (yearNum < currentYear || (yearNum === currentYear && monthNum < currentMonth)) {
      return false
    }
    
    return true
  }

  const formatCardNumber = (value) => {
    // Remove all non-digits
    let cleaned = value.replace(/\D/g, '')
    
    // Limit to 16 digits
    cleaned = cleaned.substring(0, 16)
    
    // Add spaces every 4 digits
    return cleaned.replace(/(.{4})/g, '$1 ').trim()
  }

  const handleCardNumberChange = (e) => {
    const formatted = formatCardNumber(e.target.value)
    setNewPaymentMethod(prev => ({ ...prev, cardNumber: formatted.replace(/\s/g, '') }))
  }

  const handleCvvChange = (e) => {
    // Only allow digits and limit to 4 characters (for Amex)
    const value = e.target.value.replace(/\D/g, '').substring(0, 4)
    setNewPaymentMethod(prev => ({ ...prev, cvv: value }))
  }

  const handleCardholderNameChange = (e) => {
    // Only allow letters, spaces, and common name characters
    const value = e.target.value.replace(/[^a-zA-Z\s.-]/g, '').substring(0, 50)
    setNewPaymentMethod(prev => ({ ...prev, cardholderName: value }))
  }

  const fetchTransactionHistory = async () => {
    try {
      setTransactionsLoading(true)
      const response = await api.getTransactionHistory()
      if (response && response.data) {
        setTransactions(response.data)
      }
    } catch (error) {
      console.error('Error fetching transaction history:', error)
      toast.error('Failed to load transaction history')
    } finally {
      setTransactionsLoading(false)
    }
  }

  const calculateFees = async (optionId, amount) => {
    try {
      const response = await api.calculatePaymentFees(optionId, amount)
      return response.data
    } catch (error) {
      console.error('Error calculating fees:', error)
      return null
    }
  }

  const formatFees = (option, amount = 1000) => {
    if (!option.feesFixed && !option.feesPercentage) return 'Free'
    
    const fixed = option.feesFixed || 0
    const percentage = option.feesPercentage || 0
    const calculatedPercentage = (amount * percentage) / 100
    const totalFees = fixed + calculatedPercentage
    
    if (totalFees === 0) return 'Free'
    if (fixed > 0 && percentage > 0) return `₹${fixed} + ${percentage}%`
    if (fixed > 0) return `₹${fixed}`
    if (percentage > 0) return `${percentage}%`
    return 'Free'
  }

  const getBankName = (ifscCode) => {
    const bankCodes = {
      'HDFC': 'HDFC Bank',
      'ICIC': 'ICICI Bank',
      'SBIN': 'State Bank of India',
      'AXIS': 'Axis Bank',
      'KKBK': 'Kotak Mahindra Bank',
      'YESB': 'Yes Bank'
    }
    const code = ifscCode.substring(0, 4)
    return bankCodes[code] || 'Other Bank'
  }

  useEffect(() => {
    fetchPaymentData()
  }, [])

  useEffect(() => {
    if (activeTab === 'transactions' && transactions.length === 0 && !transactionsLoading) {
      fetchTransactionHistory()
    }
  }, [activeTab])

  const fetchPaymentData = async () => {
    try {
      setLoading(true)
      const [methodsResponse, transactionsResponse, optionsResponse] = await Promise.all([
        api.getPaymentMethods().catch((error) => {
          console.warn('Failed to fetch payment methods:', error)
          return { data: [] }
        }),
        api.getTransactionHistory().catch((error) => {
          console.warn('Failed to fetch transaction history:', error)
          return { data: [] }
        }),
        api.getAvailablePaymentOptions().catch((error) => {
          console.warn('Failed to fetch payment options:', error)
          return { data: [] }
        })
      ])

      // Transform backend data to match frontend expectations
      const transformedMethods = (methodsResponse.data || []).map(method => ({
        id: method.id,
        type: method.type,
        subtype: method.card_type || method.type,
        lastFour: method.last_four,
        expiryMonth: method.expiry_month,
        expiryYear: method.expiry_year,
        cardholderName: method.cardholder_name,
        upiId: method.upi_id,
        bankName: method.bank_name,
        accountNumber: method.account_number_masked,
        accountHolder: method.account_holder_name,
        walletProvider: method.wallet_provider,
        isDefault: method.is_default,
        isExpired: method.is_expired,
        isVerified: method.is_verified,
        addedDate: method.created_at ? new Date(method.created_at).toISOString().split('T')[0] : null,
        displayName: method.display_name || method.name
      }))

      const transformedTransactions = (transactionsResponse.data || []).map(transaction => ({
        id: transaction.id,
        orderId: transaction.order_id,
        amount: parseFloat(transaction.amount),
        status: transaction.status,
        method: transaction.payment_method || transaction.gateway,
        paymentId: transaction.transaction_id || transaction.payment_id,
        date: transaction.created_at ? new Date(transaction.created_at).toISOString().split('T')[0] : null,
        type: transaction.type || 'purchase',
        description: transaction.description || 'Payment'
      }))

      const transformedOptions = (optionsResponse.data || []).map(option => ({
        id: option.id,
        type: option.method_type,
        gateway: option.gateway,
        name: option.display_name,
        enabled: option.is_enabled,
        icon: option.icon,
        description: option.description,
        minAmount: option.min_amount,
        maxAmount: option.max_amount,
        feesFixed: option.fees_fixed,
        feesPercentage: option.fees_percentage,
        supportsRefund: option.supports_refund
      }))

      setPaymentMethods(transformedMethods)
      setTransactions(transformedTransactions)
      setAvailablePaymentOptions(transformedOptions)
    } catch (error) {
      console.error('Error fetching payment data:', error)
      toast.error('Failed to load payment information')
    } finally {
      setLoading(false)
    }
  }

  const handleAddPaymentMethod = async (e) => {
    e.preventDefault()
    try {
      let payloadData = {
        type: newPaymentMethod.type,
        is_default: newPaymentMethod.isDefault
      }

      // Validate and structure data based on payment type
      switch (newPaymentMethod.type) {
        case 'card':
          if (!newPaymentMethod.cardNumber || !newPaymentMethod.expiryDate || !newPaymentMethod.cvv || !newPaymentMethod.cardholderName) {
            toast.error('Please fill in all card details')
            return
          }
          if (!validateExpiryDate(newPaymentMethod.expiryDate)) {
            toast.error('Please enter a valid expiry date (MM/YY) that is not expired')
            return
          }
          const [month, year] = newPaymentMethod.expiryDate.split('/')
          let fullYear = year
          // Convert 2-digit year to 4-digit year
          if (year.length === 2) {
            const currentYear = new Date().getFullYear()
            const currentCentury = Math.floor(currentYear / 100) * 100
            const twoDigitYear = parseInt(year)
            const currentTwoDigit = currentYear % 100
            
            // If entered year is less than current year, assume next century
            if (twoDigitYear < currentTwoDigit) {
              fullYear = String(currentCentury + 100 + twoDigitYear)
            } else {
              fullYear = String(currentCentury + twoDigitYear)
            }
          }
          
          payloadData = {
            ...payloadData,
            card_number: newPaymentMethod.cardNumber,
            expiry_month: month.padStart(2, '0'), // Ensure 2-digit month
            expiry_year: fullYear,
            cvv: newPaymentMethod.cvv,
            cardholder_name: newPaymentMethod.cardholderName
          }
          break
        case 'upi':
          if (!newPaymentMethod.upiId) {
            toast.error('Please enter UPI ID')
            return
          }
          payloadData = {
            ...payloadData,
            upi_id: newPaymentMethod.upiId
          }
          break
        case 'netbanking':
          if (!newPaymentMethod.bankAccount || !newPaymentMethod.ifscCode || !newPaymentMethod.accountHolder) {
            toast.error('Please fill in all bank details')
            return
          }
          payloadData = {
            ...payloadData,
            account_number: newPaymentMethod.bankAccount,
            ifsc_code: newPaymentMethod.ifscCode,
            account_holder_name: newPaymentMethod.accountHolder
          }
          break
        case 'wallet':
          if (!newPaymentMethod.walletProvider || !newPaymentMethod.walletIdentifier) {
            toast.error('Please fill in wallet details')
            return
          }
          payloadData = {
            ...payloadData,
            wallet_provider: newPaymentMethod.walletProvider,
            wallet_identifier: newPaymentMethod.walletIdentifier
          }
          break
        default:
          toast.error('Invalid payment method type')
          return
      }

      const response = await api.addPaymentMethod(payloadData)
      
      if (response.success) {
        // Refresh payment methods from backend
        await fetchPaymentData()
        
        setNewPaymentMethod({
          type: 'card',
          cardNumber: '',
          expiryDate: '',
          cvv: '',
          cardholderName: '',
          upiId: '',
          phoneNumber: '',
          bankAccount: '',
          ifscCode: '',
          accountHolder: '',
          walletProvider: '',
          walletIdentifier: '',
          isDefault: false
        })
        setShowAddMethod(false)
        toast.success(response.message || 'Payment method added successfully')
      } else {
        toast.error(response.message || 'Failed to add payment method')
      }
    } catch (error) {
      console.error('Error adding payment method:', error)
      if (error.response?.data?.errors) {
        const errorMessages = Object.values(error.response.data.errors).flat()
        toast.error(errorMessages.join(', '))
      } else {
        toast.error(error.response?.data?.message || 'Failed to add payment method')
      }
    }
  }

  const handleDeleteMethod = async (methodId) => {
    if (window.confirm('Are you sure you want to remove this payment method?')) {
      try {
        const response = await api.deletePaymentMethod(methodId)
        
        if (response.success) {
          // Refresh payment methods from backend
          await fetchPaymentData()
          toast.success(response.message || 'Payment method removed successfully')
        } else {
          toast.error(response.message || 'Failed to remove payment method')
        }
      } catch (error) {
        console.error('Error deleting payment method:', error)
        toast.error(error.response?.data?.message || 'Failed to remove payment method')
      }
    }
  }

  const handleSetDefault = async (methodId) => {
    try {
      const response = await api.setDefaultPaymentMethod(methodId)
      
      if (response.success) {
        // Refresh payment methods from backend
        await fetchPaymentData()
        toast.success(response.message || 'Default payment method updated successfully')
      } else {
        toast.error(response.message || 'Failed to update default payment method')
      }
    } catch (error) {
      console.error('Error setting default payment method:', error)
      toast.error(error.response?.data?.message || 'Failed to update default payment method')
    }
  }

  const getCardType = (cardNumber) => {
    const firstDigit = cardNumber.charAt(0)
    if (firstDigit === '4') return 'visa'
    if (firstDigit === '5') return 'mastercard'
    if (firstDigit === '3') return 'amex'
    return 'other'
  }

  const getPaymentIcon = (method) => {
    if (method.type === 'card') {
      const cardIcons = {
        visa: '💳',
        mastercard: '💳',
        amex: '💳',
        rupay: '💳',
        other: '💳'
      }
      return cardIcons[method.subtype] || '💳'
    }
    
    const icons = {
      upi: '📱',
      netbanking: '🏦',
      phonepe: '📱',
      razorpay: '💳',
      cash: '💵'
    }
    return icons[method.type] || '💳'
  }

  const getPaymentMethodName = (method) => {
    switch (method.type) {
      case 'card':
        return `${method.subtype?.toUpperCase() || 'Card'} •••• ${method.lastFour}`
      case 'upi':
        return method.upiId
      case 'netbanking':
        return `${method.bankName} ${method.accountNumber}`
      default:
        return method.type
    }
  }

  const getStatusColor = (status) => {
    const colors = {
      completed: 'text-green-700 bg-green-50',
      pending: 'text-yellow-700 bg-yellow-50',
      failed: 'text-red-700 bg-red-50',
      refunded: 'text-blue-700 bg-blue-50'
    }
    return colors[status] || 'text-gray-700 bg-gray-50'
  }

  const toggleCardVisibility = (cardId) => {
    setShowCardNumbers(prev => ({
      ...prev,
      [cardId]: !prev[cardId]
    }))
  }

  const filteredTransactions = transactions.filter(transaction => {
    const matchesSearch = transaction.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         transaction.orderId.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesFilter = filterStatus === 'all' || transaction.status === filterStatus
    return matchesSearch && matchesFilter
  })

  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    { label: 'Account', href: '/profile' },
    { label: 'Payments', href: '/payments' }
  ]

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Breadcrumb items={breadcrumbItems} />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-4">
                {[1, 2, 3].map(i => (
                  <div key={i} className="h-32 bg-gray-200 rounded-xl"></div>
                ))}
              </div>
              <div className="space-y-4">
                {[1, 2].map(i => (
                  <div key={i} className="h-24 bg-gray-200 rounded-xl"></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Breadcrumb items={breadcrumbItems} />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Payment Methods</h1>
            <p className="text-gray-600 mt-2">Manage your payment methods and view transaction history</p>
          </div>
          <div className="mt-4 sm:mt-0">
            <button
              onClick={() => setShowAddMethod(true)}
              className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Payment Method
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="bg-white rounded-xl shadow-sm p-1 mb-8">
          <div className="overflow-x-auto scrollbar-hide">
            <div className="flex space-x-1 min-w-max">
              {[
                { id: 'methods', label: 'Payment Methods', icon: CreditCard },
                { id: 'options', label: 'Available Options', icon: Wallet },
                { id: 'transactions', label: 'Transaction History', icon: Clock }
              ].map((tab) => {
                const IconComponent = tab.icon
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center justify-center px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 whitespace-nowrap ${
                      activeTab === tab.id
                        ? 'bg-indigo-50 text-indigo-700 shadow-sm'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                    }`}
                  >
                    <IconComponent className="h-4 w-4 mr-2" />
                    {tab.label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2">
            {activeTab === 'methods' && (
              <div className="space-y-6">
                {/* Payment Methods */}
                {paymentMethods.length === 0 ? (
                  <div className="bg-white rounded-xl shadow-sm p-8 text-center">
                    <CreditCard className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Payment Methods</h3>
                    <p className="text-gray-500 mb-6">Add a payment method to start making purchases</p>
                    <button
                      onClick={() => setShowAddMethod(true)}
                      className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add Payment Method
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {paymentMethods.map((method) => (
                      <div key={method.id} className="bg-white rounded-xl shadow-sm p-6 relative">
                        {method.isDefault && (
                          <div className="absolute top-4 right-4">
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                              <Star className="h-3 w-3 mr-1" />
                              Default
                            </span>
                          </div>
                        )}
                        
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-center space-x-4 mb-4 sm:mb-0">
                            <div className="text-2xl">
                              {getPaymentIcon(method)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center space-x-2">
                                <h3 className="text-lg font-medium text-gray-900 truncate">
                                  {getPaymentMethodName(method)}
                                </h3>
                                {method.type === 'card' && (
                                  <button
                                    onClick={() => toggleCardVisibility(method.id)}
                                    className="text-gray-400 hover:text-gray-600 flex-shrink-0"
                                  >
                                    {showCardNumbers[method.id] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                  </button>
                                )}
                              </div>
                              {method.type === 'card' && (
                                <>
                                  <p className="text-gray-500 truncate">{method.cardholderName}</p>
                                  <p className="text-sm text-gray-400">
                                    Expires {method.expiryMonth}/{method.expiryYear} • Added {new Date(method.addedDate).toLocaleDateString()}
                                  </p>
                                </>
                              )}
                              {method.type === 'netbanking' && (
                                <p className="text-sm text-gray-400 truncate">
                                  {method.accountHolder} • Added {new Date(method.addedDate).toLocaleDateString()}
                                </p>
                              )}
                              {method.type === 'upi' && (
                                <p className="text-sm text-gray-400">
                                  UPI ID • Added {new Date(method.addedDate).toLocaleDateString()}
                                </p>
                              )}
                            </div>
                          </div>
                          
                          <div className="flex items-center justify-end space-x-3 flex-shrink-0">
                            {!method.isDefault && (
                              <button
                                onClick={() => handleSetDefault(method.id)}
                                className="px-3 py-1 text-sm text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-md font-medium transition-colors"
                              >
                                Set Default
                              </button>
                            )}
                            <button
                              onClick={() => handleDeleteMethod(method.id)}
                              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                              title="Delete payment method"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {method.type === 'card' && method.isExpired && (
                          <div className="mt-4 p-3 bg-red-50 rounded-lg flex items-center">
                            <AlertCircle className="h-4 w-4 text-red-600 mr-2" />
                            <span className="text-sm text-red-700">This card has expired</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'options' && (
              <div className="space-y-6">
                <div className="bg-white rounded-xl shadow-sm p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Available Payment Options</h3>
                  <p className="text-gray-600 mb-6">These payment methods are currently enabled by the store</p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {availablePaymentOptions.filter(option => option.enabled).map((option) => (
                      <div key={option.id} className="border border-gray-200 rounded-xl p-4 hover:shadow-sm transition-shadow">
                        <div className="flex items-center space-x-4">
                          <div className="text-3xl">
                            {option.icon}
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium text-gray-900">{option.name}</h4>
                            <p className="text-sm text-gray-600 mt-1">{option.description}</p>
                            <div className="flex items-center justify-between mt-2">
                              <div className="flex items-center">
                                <CheckCircle className="h-4 w-4 text-green-500 mr-2" />
                                <span className="text-sm text-green-600">Available</span>
                              </div>
                              <div className="text-sm text-gray-500">
                                Fees: {formatFees(option)}
                              </div>
                            </div>
                          </div>
                          {option.type !== 'cod' && option.gateway !== 'phonepe' && option.gateway !== 'razorpay' && (
                            <button
                              onClick={() => {
                                setNewPaymentMethod(prev => ({ ...prev, type: option.type }))
                                setShowAddMethod(true)
                              }}
                              className="text-sm text-indigo-600 hover:text-indigo-700 font-medium"
                            >
                              Add Method
                            </button>
                          )}
                        </div>
                        
                        {/* Amount limits */}
                        {(option.minAmount || option.maxAmount) && (
                          <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                            <p className="text-xs text-gray-600">
                              {option.minAmount && option.maxAmount 
                                ? `Amount: ₹${option.minAmount} - ₹${option.maxAmount}`
                                : option.minAmount 
                                ? `Minimum: ₹${option.minAmount}`
                                : `Maximum: ₹${option.maxAmount}`}
                            </p>
                          </div>
                        )}
                        
                        {/* Gateway info */}
                        {(option.gateway === 'phonepe' || option.gateway === 'razorpay') && (
                          <div className="mt-3 p-3 bg-blue-50 rounded-lg">
                            <p className="text-xs text-blue-700">
                              Processed through {option.gateway} gateway
                              {option.supportsRefund && ' • Refunds supported'}
                            </p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Disabled Options */}
                  {availablePaymentOptions.some(option => !option.enabled) && (
                    <div className="mt-8">
                      <h4 className="font-medium text-gray-900 mb-4">Currently Unavailable</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {availablePaymentOptions.filter(option => !option.enabled).map((option) => (
                          <div key={option.id} className="border border-gray-200 rounded-xl p-4 bg-gray-50 opacity-60">
                            <div className="flex items-center space-x-4">
                              <div className="text-3xl grayscale">
                                {option.icon}
                              </div>
                              <div className="flex-1">
                                <h4 className="font-medium text-gray-600">{option.name}</h4>
                                <div className="flex items-center mt-2">
                                  <AlertCircle className="h-4 w-4 text-gray-400 mr-2" />
                                  <span className="text-sm text-gray-500">Currently disabled</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'transactions' && (
              <div className="space-y-6">
                {/* Search and Filter */}
                <div className="bg-white rounded-xl shadow-sm p-4">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="flex-1 relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                      <input
                        type="text"
                        placeholder="Search transactions..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      />
                    </div>
                    <select
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                      className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    >
                      <option value="all">All Status</option>
                      <option value="completed">Completed</option>
                      <option value="pending">Pending</option>
                      <option value="failed">Failed</option>
                      <option value="refunded">Refunded</option>
                    </select>
                    <button
                      onClick={fetchTransactionHistory}
                      disabled={transactionsLoading}
                      className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      <RefreshCw className={`h-4 w-4 ${transactionsLoading ? 'animate-spin' : ''}`} />
                      Refresh
                    </button>
                  </div>
                </div>

                {/* Transaction History */}
                {transactionsLoading ? (
                  <div className="bg-white rounded-xl shadow-sm p-8 text-center">
                    <div className="animate-spin h-12 w-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full mx-auto mb-4"></div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Loading Transactions</h3>
                    <p className="text-gray-500">Please wait while we fetch your payment history</p>
                  </div>
                ) : filteredTransactions.length === 0 ? (
                  <div className="bg-white rounded-xl shadow-sm p-8 text-center">
                    <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Transactions Found</h3>
                    <p className="text-gray-500">
                      {transactions.length === 0 ? 'You haven\'t made any payments yet' : 'No transactions match your search criteria'}
                    </p>
                  </div>
                ) : (
                  <div className="bg-white rounded-xl shadow-sm overflow-hidden">
                    <div className="divide-y divide-gray-200">
                      {filteredTransactions.map((transaction) => (
                        <div key={transaction.id} className="p-6 hover:bg-gray-50 transition-colors">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-4">
                              <div className={`p-2 rounded-full ${transaction.type === 'refund' ? 'bg-blue-100' : 'bg-green-100'}`}>
                                {transaction.type === 'refund' ? (
                                  <RefreshCw className={`h-4 w-4 ${transaction.type === 'refund' ? 'text-blue-600' : 'text-green-600'}`} />
                                ) : (
                                  <DollarSign className={`h-4 w-4 ${transaction.type === 'refund' ? 'text-blue-600' : 'text-green-600'}`} />
                                )}
                              </div>
                              <div>
                                <div className="flex items-center space-x-2">
                                  <h4 className="font-medium text-gray-900">{transaction.description}</h4>
                                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(transaction.status)}`}>
                                    {transaction.status}
                                  </span>
                                </div>
                                <p className="text-sm text-gray-500">Order: {transaction.orderId} • {transaction.method}</p>
                                <p className="text-xs text-gray-400">{new Date(transaction.date).toLocaleDateString()} {new Date(transaction.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                                {transaction.gateway_payment_id && (
                                  <p className="text-xs text-gray-400">Payment ID: {transaction.gateway_payment_id}</p>
                                )}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className={`text-lg font-semibold ${transaction.amount < 0 ? 'text-blue-600' : 'text-gray-900'}`}>
                                {transaction.amount < 0 ? '-' : ''}₹{Math.abs(transaction.amount).toLocaleString()}
                              </div>
                              <Link
                                to={`/orders/${transaction.orderId}`}
                                className="text-sm text-indigo-600 hover:text-indigo-700 inline-flex items-center"
                              >
                                View Details
                                <ArrowRight className="h-3 w-3 ml-1" />
                              </Link>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Quick Stats */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Payment Summary</h3>
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Spent</span>
                  <span className="font-semibold">₹{transactions.filter(t => t.amount > 0).reduce((sum, t) => sum + t.amount, 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Refunds</span>
                  <span className="font-semibold text-blue-600">₹{Math.abs(transactions.filter(t => t.amount < 0).reduce((sum, t) => sum + t.amount, 0)).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Payment Methods</span>
                  <span className="font-semibold">{paymentMethods.length}</span>
                </div>
              </div>
            </div>

            {/* Security Notice */}
            <div className="bg-gradient-to-r from-green-50 to-green-100 rounded-xl p-6">
              <div className="flex items-start space-x-3">
                <Shield className="h-6 w-6 text-green-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-medium text-green-900 mb-1">Secure Payments</h4>
                  <p className="text-sm text-green-700">
                    Your payment information is encrypted and secure. We never store your complete card details.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add Payment Method Modal */}
      {showAddMethod && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div className="fixed inset-0 transition-opacity" aria-hidden="true">
              <div className="absolute inset-0 bg-gray-500 opacity-75" onClick={() => setShowAddMethod(false)}></div>
            </div>

            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
              <form onSubmit={handleAddPaymentMethod}>
                <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                  <div className="sm:flex sm:items-start">
                    <div className="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-indigo-100 sm:mx-0 sm:h-10 sm:w-10">
                      <CreditCard className="h-6 w-6 text-indigo-600" />
                    </div>
                    <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left w-full">
                      <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
                        Add Payment Method
                      </h3>
                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Payment Type
                          </label>
                          <select
                            value={newPaymentMethod.type}
                            onChange={(e) => setNewPaymentMethod(prev => ({ ...prev, type: e.target.value }))}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                          >
                            <option value="card">Credit/Debit Card</option>
                            <option value="upi">UPI Payment</option>
                            <option value="netbanking">Net Banking</option>
                            <option value="wallet">Digital Wallet</option>
                          </select>
                        </div>

                        {newPaymentMethod.type === 'card' && (
                          <>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Card Number
                              </label>
                              <input
                                type="text"
                                required
                                value={formatCardNumber(newPaymentMethod.cardNumber || '')}
                                onChange={handleCardNumberChange}
                                placeholder="1234 5678 9012 3456"
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                maxLength="19"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                  Expiry Date
                                </label>
                                <input
                                  type="text"
                                  required
                                  value={newPaymentMethod.expiryDate}
                                  onChange={handleExpiryDateChange}
                                  placeholder="MM/YY"
                                  maxLength="5"
                                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                />
                              </div>
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                  CVV
                                </label>
                                <input
                                  type="text"
                                  required
                                  value={newPaymentMethod.cvv}
                                  onChange={handleCvvChange}
                                  placeholder="123"
                                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                  maxLength="4"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Cardholder Name
                              </label>
                              <input
                                type="text"
                                required
                                value={newPaymentMethod.cardholderName}
                                onChange={handleCardholderNameChange}
                                placeholder="John Doe"
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                maxLength="50"
                              />
                            </div>
                          </>
                        )}

                        {newPaymentMethod.type === 'upi' && (
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              UPI ID
                            </label>
                            <input
                              type="text"
                              required
                              value={newPaymentMethod.upiId}
                              onChange={(e) => setNewPaymentMethod(prev => ({ ...prev, upiId: e.target.value }))}
                              placeholder="yourname@paytm"
                              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                            />
                          </div>
                        )}

                        {newPaymentMethod.type === 'netbanking' && (
                          <>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Account Holder Name
                              </label>
                              <input
                                type="text"
                                required
                                value={newPaymentMethod.accountHolder}
                                onChange={(e) => setNewPaymentMethod(prev => ({ ...prev, accountHolder: e.target.value }))}
                                placeholder="John Doe"
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Account Number
                              </label>
                              <input
                                type="text"
                                required
                                value={newPaymentMethod.bankAccount}
                                onChange={(e) => setNewPaymentMethod(prev => ({ ...prev, bankAccount: e.target.value }))}
                                placeholder="1234567890"
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                IFSC Code
                              </label>
                              <input
                                type="text"
                                required
                                value={newPaymentMethod.ifscCode}
                                onChange={(e) => setNewPaymentMethod(prev => ({ ...prev, ifscCode: e.target.value }))}
                                placeholder="HDFC0001234"
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                              />
                            </div>
                          </>
                        )}

                        {newPaymentMethod.type === 'wallet' && (
                          <>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Wallet Provider
                              </label>
                              <select
                                required
                                value={newPaymentMethod.walletProvider}
                                onChange={(e) => setNewPaymentMethod(prev => ({ ...prev, walletProvider: e.target.value }))}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                              >
                                <option value="">Select Wallet</option>
                                <option value="paytm">Paytm</option>
                                <option value="phonepe">PhonePe</option>
                                <option value="gpay">Google Pay</option>
                                <option value="amazon_pay">Amazon Pay</option>
                                <option value="mobikwik">MobiKwik</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Wallet ID / Phone Number
                              </label>
                              <input
                                type="text"
                                required
                                value={newPaymentMethod.walletIdentifier}
                                onChange={(e) => setNewPaymentMethod(prev => ({ ...prev, walletIdentifier: e.target.value }))}
                                placeholder="9876543210"
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                              />
                            </div>
                          </>
                        )}

                        <div className="flex items-center">
                          <input
                            type="checkbox"
                            id="setDefault"
                            checked={newPaymentMethod.isDefault}
                            onChange={(e) => setNewPaymentMethod(prev => ({ ...prev, isDefault: e.target.checked }))}
                            className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                          />
                          <label htmlFor="setDefault" className="ml-2 block text-sm text-gray-900">
                            Set as default payment method
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                  <button
                    type="submit"
                    className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-indigo-600 text-base font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:ml-3 sm:w-auto sm:text-sm"
                  >
                    Add Payment Method
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddMethod(false)}
                    className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}