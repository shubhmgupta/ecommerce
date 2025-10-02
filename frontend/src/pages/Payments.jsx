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
    isDefault: false
  })

  useEffect(() => {
    fetchPaymentData()
  }, [])

  const fetchPaymentData = async () => {
    try {
      setLoading(true)
      const [methodsResponse, transactionsResponse, optionsResponse] = await Promise.all([
        api.getPaymentMethods().catch(() => ({ data: [] })),
        api.getTransactionHistory().catch(() => ({ data: [] })),
        api.getAvailablePaymentOptions().catch(() => ({ data: [] }))
      ])

      // Mock available payment options (controlled by admin)
      const mockOptions = [
        { id: 1, type: 'phonepe', name: 'PhonePe', enabled: true, icon: '📱' },
        { id: 2, type: 'razorpay', name: 'Razorpay', enabled: true, icon: '💳' },
        { id: 3, type: 'cash', name: 'Cash on Delivery', enabled: true, icon: '💵' },
        { id: 4, type: 'card', name: 'Credit/Debit Card', enabled: true, icon: '💳' },
        { id: 5, type: 'upi', name: 'UPI Payment', enabled: true, icon: '📲' },
        { id: 6, type: 'netbanking', name: 'Net Banking', enabled: true, icon: '🏦' }
      ]

      // Mock user saved payment methods
      const mockMethods = [
        {
          id: 1,
          type: 'card',
          subtype: 'visa',
          lastFour: '4242',
          expiryMonth: '12',
          expiryYear: '2025',
          cardholderName: 'John Doe',
          isDefault: true,
          isExpired: false,
          addedDate: '2024-01-15'
        },
        {
          id: 2,
          type: 'upi',
          upiId: 'john@phonepe',
          isDefault: false,
          addedDate: '2024-02-10'
        },
        {
          id: 3,
          type: 'netbanking',
          bankName: 'HDFC Bank',
          accountNumber: '****1234',
          accountHolder: 'John Doe',
          isDefault: false,
          addedDate: '2024-01-20'
        }
      ]

      const mockTransactions = [
        {
          id: 1,
          orderId: 'ORD-001',
          amount: 2500,
          status: 'completed',
          method: 'PhonePe',
          paymentId: 'PP123456789',
          date: '2024-09-25',
          type: 'purchase',
          description: 'Order Payment'
        },
        {
          id: 2,
          orderId: 'ORD-002',
          amount: 1800,
          status: 'completed',
          method: 'Razorpay (UPI)',
          paymentId: 'RZP987654321',
          date: '2024-09-20',
          type: 'purchase',
          description: 'Order Payment'
        },
        {
          id: 3,
          orderId: 'ORD-003',
          amount: 3200,
          status: 'pending',
          method: 'Cash on Delivery',
          paymentId: 'COD456789123',
          date: '2024-09-22',
          type: 'purchase',
          description: 'Order Payment'
        },
        {
          id: 4,
          orderId: 'REF-001',
          amount: -500,
          status: 'completed',
          method: 'Visa •••• 4242',
          paymentId: 'REF123456',
          date: '2024-09-18',
          type: 'refund',
          description: 'Order Refund'
        }
      ]

      setPaymentMethods(methodsResponse.data || mockMethods)
      setTransactions(transactionsResponse.data || mockTransactions)
      setAvailablePaymentOptions(optionsResponse.data || mockOptions)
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
      let methodData = {
        id: Date.now(),
        type: newPaymentMethod.type,
        isDefault: newPaymentMethod.isDefault,
        addedDate: new Date().toISOString().split('T')[0]
      }

      // Validate and structure data based on payment type
      switch (newPaymentMethod.type) {
        case 'card':
          if (!newPaymentMethod.cardNumber || !newPaymentMethod.expiryDate || !newPaymentMethod.cvv || !newPaymentMethod.cardholderName) {
            toast.error('Please fill in all card details')
            return
          }
          methodData = {
            ...methodData,
            subtype: getCardType(newPaymentMethod.cardNumber),
            lastFour: newPaymentMethod.cardNumber.slice(-4),
            expiryMonth: newPaymentMethod.expiryDate.split('/')[0],
            expiryYear: '20' + newPaymentMethod.expiryDate.split('/')[1],
            cardholderName: newPaymentMethod.cardholderName,
            isExpired: false
          }
          break
        case 'upi':
          if (!newPaymentMethod.upiId) {
            toast.error('Please enter UPI ID')
            return
          }
          methodData = {
            ...methodData,
            upiId: newPaymentMethod.upiId
          }
          break
        case 'netbanking':
          if (!newPaymentMethod.bankAccount || !newPaymentMethod.ifscCode || !newPaymentMethod.accountHolder) {
            toast.error('Please fill in all bank details')
            return
          }
          methodData = {
            ...methodData,
            bankName: getBankName(newPaymentMethod.ifscCode),
            accountNumber: '****' + newPaymentMethod.bankAccount.slice(-4),
            accountHolder: newPaymentMethod.accountHolder,
            ifscCode: newPaymentMethod.ifscCode
          }
          break
        default:
          toast.error('Invalid payment method type')
          return
      }

      setPaymentMethods(prev => [...prev, methodData])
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
        isDefault: false
      })
      setShowAddMethod(false)
      toast.success('Payment method added successfully')
    } catch (error) {
      toast.error('Failed to add payment method')
    }
  }

  const handleDeleteMethod = async (methodId) => {
    if (window.confirm('Are you sure you want to remove this payment method?')) {
      try {
        setPaymentMethods(prev => prev.filter(method => method.id !== methodId))
        toast.success('Payment method removed')
      } catch (error) {
        toast.error('Failed to remove payment method')
      }
    }
  }

  const handleSetDefault = async (methodId) => {
    try {
      setPaymentMethods(prev => prev.map(method => ({
        ...method,
        isDefault: method.id === methodId
      })))
      toast.success('Default payment method updated')
    } catch (error) {
      toast.error('Failed to update default payment method')
    }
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
    return bankCodes[code] || 'Unknown Bank'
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
          <div className="flex space-x-1">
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
                  className={`flex-1 flex items-center justify-center px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${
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
                        
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-4">
                            <div className="text-2xl">
                              {getPaymentIcon(method)}
                            </div>
                            <div>
                              <div className="flex items-center space-x-2">
                                <h3 className="text-lg font-medium text-gray-900">
                                  {getPaymentMethodName(method)}
                                </h3>
                                {method.type === 'card' && (
                                  <button
                                    onClick={() => toggleCardVisibility(method.id)}
                                    className="text-gray-400 hover:text-gray-600"
                                  >
                                    {showCardNumbers[method.id] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                  </button>
                                )}
                              </div>
                              {method.type === 'card' && (
                                <>
                                  <p className="text-gray-500">{method.cardholderName}</p>
                                  <p className="text-sm text-gray-400">
                                    Expires {method.expiryMonth}/{method.expiryYear} • Added {new Date(method.addedDate).toLocaleDateString()}
                                  </p>
                                </>
                              )}
                              {method.type === 'netbanking' && (
                                <p className="text-sm text-gray-400">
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
                          
                          <div className="flex items-center space-x-2">
                            {!method.isDefault && (
                              <button
                                onClick={() => handleSetDefault(method.id)}
                                className="text-sm text-indigo-600 hover:text-indigo-700 font-medium"
                              >
                                Set as Default
                              </button>
                            )}
                            <button
                              onClick={() => handleDeleteMethod(method.id)}
                              className="p-2 text-gray-400 hover:text-red-600 transition-colors"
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
                            <div className="flex items-center mt-2">
                              <CheckCircle className="h-4 w-4 text-green-500 mr-2" />
                              <span className="text-sm text-green-600">Available</span>
                            </div>
                          </div>
                          {option.type !== 'cash' && (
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
                        
                        {option.type === 'phonepe' && (
                          <div className="mt-3 p-3 bg-purple-50 rounded-lg">
                            <p className="text-xs text-purple-700">Pay securely using PhonePe app with UPI, cards, or wallet</p>
                          </div>
                        )}
                        {option.type === 'razorpay' && (
                          <div className="mt-3 p-3 bg-blue-50 rounded-lg">
                            <p className="text-xs text-blue-700">Multiple payment options through Razorpay gateway</p>
                          </div>
                        )}
                        {option.type === 'cash' && (
                          <div className="mt-3 p-3 bg-green-50 rounded-lg">
                            <p className="text-xs text-green-700">Pay cash when your order is delivered</p>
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
                  </div>
                </div>

                {/* Transaction History */}
                {filteredTransactions.length === 0 ? (
                  <div className="bg-white rounded-xl shadow-sm p-8 text-center">
                    <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Transactions Found</h3>
                    <p className="text-gray-500">No transactions match your search criteria</p>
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
                                <p className="text-xs text-gray-400">{new Date(transaction.date).toLocaleDateString()}</p>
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
                                value={newPaymentMethod.cardNumber}
                                onChange={(e) => setNewPaymentMethod(prev => ({ ...prev, cardNumber: e.target.value }))}
                                placeholder="1234 5678 9012 3456"
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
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
                                  onChange={(e) => setNewPaymentMethod(prev => ({ ...prev, expiryDate: e.target.value }))}
                                  placeholder="MM/YY"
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
                                  onChange={(e) => setNewPaymentMethod(prev => ({ ...prev, cvv: e.target.value }))}
                                  placeholder="123"
                                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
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
                                onChange={(e) => setNewPaymentMethod(prev => ({ ...prev, cardholderName: e.target.value }))}
                                placeholder="John Doe"
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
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