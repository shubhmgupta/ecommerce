import React, { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb'
import ProfileEditModal from '../components/ProfileEditModal'
import { useAuth } from '../context/AuthContext'
import { 
  User, 
  MapPin, 
  ShoppingBag, 
  Settings, 
  CreditCard,
  Shield,
  Bell,
  LogOut,
  Edit,
  Package,
  Truck,
  ChevronRight,
  RefreshCw,
  TrendingUp,
  Star,
  AlertCircle,
  CheckCircle,
  Heart,
  DollarSign
} from 'lucide-react'
import * as api from '../api'
import toast from 'react-hot-toast'

export default function Profile(){
  const { user, logout } = useAuth()
  const [recentOrders, setRecentOrders] = useState([])
  const [addresses, setAddresses] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [stats, setStats] = useState({
    totalOrders: 0,
    totalSpent: 0,
    pendingOrders: 0,
    completedOrders: 0
  })
  const [notifications, setNotifications] = useState([])
  const [activeSection, setActiveSection] = useState('overview')
  const [animatingCards, setAnimatingCards] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [userProfile, setUserProfile] = useState(user)
  const [lastFetchTime, setLastFetchTime] = useState(null)
  const [cacheExpiry] = useState(5 * 60 * 1000) // 5 minutes cache TTL

  const displayName = userProfile?.name || userProfile?.full_name || userProfile?.username || 'User'
  const email = userProfile?.email || ''

  const fetchAccountData = useCallback(async (showToast = false, forceRefresh = false) => {
    try {
      // Check if we have fresh cached data
      const now = Date.now()
      if (!forceRefresh && lastFetchTime && (now - lastFetchTime) < cacheExpiry) {
        const remainingTime = Math.floor((cacheExpiry - (now - lastFetchTime)) / 1000)
        console.log(`✅ Using cached profile data (${remainingTime}s remaining), skipping API calls`)
        if (showToast) {
          toast.success('Profile data loaded from cache', {
            icon: '⚡',
            duration: 2000
          })
          setRefreshing(false)
        }
        return
      }

      console.log('🔄 Fetching fresh profile data from API')

      if (showToast) setRefreshing(true)
      
      // Try new backend API endpoints first, fallback to existing ones
      let statsData = null
      let addressesData = null
      
      try {
        // Try new endpoints
        const [statsRes, addressesRes] = await Promise.all([
          api.getUserStats().catch(() => null),
          api.getUserAddresses()
        ])
        
        statsData = statsRes
        addressesData = addressesRes
      } catch (newApiError) {
        console.log('New API endpoints not available, using fallback')
      }
      
      // If new stats API worked, use it
      if (statsData?.stats) {
        setStats(statsData.stats)
      } else {
        // Fallback: Calculate stats from orders
        try {
          const ordersRes = await api.getOrders()
          const allOrdersData = ordersRes?.data || ordersRes
          const allOrders = Array.isArray(allOrdersData) ? allOrdersData : []
          
          const totalSpent = allOrders.reduce((sum, order) => sum + parseFloat(order.total || 0), 0)
          const pendingOrders = allOrders.filter(order => ['pending', 'processing', 'confirmed'].includes(order.status?.toLowerCase())).length
          const completedOrders = allOrders.filter(order => ['delivered', 'completed'].includes(order.status?.toLowerCase())).length
          
          setStats({
            totalOrders: allOrders.length,
            totalSpent: totalSpent,
            pendingOrders: pendingOrders,
            completedOrders: completedOrders
          })
        } catch (ordersError) {
          console.log('Orders API also failed, using default stats')
          setStats({
            totalOrders: 0,
            totalSpent: 0,
            pendingOrders: 0,
            completedOrders: 0
          })
        }
      }
      
      // Handle recent orders
      if (statsData?.recentOrders) {
        setRecentOrders(statsData.recentOrders)
      } else {
        // Fallback: Get recent orders from orders API
        try {
          const ordersRes = await api.getOrders()
          const ordersData = ordersRes?.data || ordersRes
          const recentOrdersArray = Array.isArray(ordersData) ? ordersData.slice(0, 3) : []
          console.log('Recent orders data:', recentOrdersArray)
          setRecentOrders(recentOrdersArray)
        } catch (ordersError) {
          console.log('Recent orders API failed:', ordersError)
          setRecentOrders([])
        }
      }
      
      // Handle addresses
      try {
        const addressesArray = Array.isArray(addressesData?.data || addressesData) ? (addressesData?.data || addressesData) : []
        setAddresses(addressesArray.slice(0, 2))
      } catch (addressError) {
        console.log('Addresses API failed')
        setAddresses([])
      }
      
      // Handle notifications
      {
        // Fallback: Generate basic notifications
        const basicNotifications = []
        if (!user?.email_verified_at) {
          basicNotifications.push({
            id: 'email-unverified',
            type: 'warning',
            message: 'Please verify your email address',
            action: 'Verify Email',
            href: '/account/verify-email'
          })
        }
        setNotifications(basicNotifications)
      }
      
      // Animate stats cards when data changes
      setAnimatingCards(true)
      setTimeout(() => setAnimatingCards(false), 500)
      
      // Update cache timestamp
      setLastFetchTime(Date.now())
      
      if (showToast) {
        toast.success('Account data refreshed from server!', {
          icon: '🔄',
          duration: 3000
        })
      }
    } catch (error) {
      console.error('Error fetching account data:', error)
      toast.error('Failed to load account data')
      
      // Set default values to prevent UI issues
      setStats({
        totalOrders: 0,
        totalSpent: 0,
        pendingOrders: 0,
        completedOrders: 0
      })
      setRecentOrders([])
      setAddresses([])
      setNotifications([])
    } finally {
      setLoading(false)
      if (showToast) setRefreshing(false)
    }
  }, [user, lastFetchTime, cacheExpiry])

  useEffect(() => {
    setUserProfile(user)
    fetchAccountData()
  }, [fetchAccountData, user])

  // Auto-refresh data every 5 minutes (only if cache expired)
  // Auto-refresh and activity tracking
  useEffect(() => {
    const interval = setInterval(() => {
      // Only auto-refresh if cache has expired
      const now = Date.now()
      if (!lastFetchTime || (now - lastFetchTime) >= cacheExpiry) {
        fetchAccountData()
      }
    }, 1 * 60 * 1000) // Check every 1 minute, but only refresh if cache expired

    return () => {
      clearInterval(interval)
    }
  }, [fetchAccountData])

  // Cleanup effect
  useEffect(() => {
    return () => {
      // Optional: Clear API caches on unmount if needed
      // api.clearCache('user-stats')
    }
  }, [])

  // Handle manual refresh
  const handleManualRefresh = () => {
    // Clear API caches to force fresh data
    api.clearCache('user-stats')
    api.clearCache('user-profile')
    setLastFetchTime(null) // Reset component cache
    fetchAccountData(true, true) // showToast=true, forceRefresh=true
  }

  // Handle profile update
  const handleProfileUpdate = (updatedUser) => {
    setUserProfile(updatedUser)
    // Invalidate cache when profile is updated
    setLastFetchTime(null)
    // Also update the auth context if needed
    // You might want to add an updateUser function to your AuthContext
  }

  const handleRefresh = () => {
    // Clear API caches to force fresh data
    api.clearCache('user-stats')
    api.clearCache('user-profile')
    setLastFetchTime(null) // Reset component cache
    fetchAccountData(true, true) // showToast=true, forceRefresh=true
  }

  const accountMenuItems = [
    {
      title: 'Personal Information',
      description: 'Update your name, email and other details',
      icon: User,
      href: '/account/profile',
      color: 'text-blue-600 bg-blue-50'
    },
    {
      title: 'Addresses',
      description: 'Manage shipping and billing addresses',
      icon: MapPin,
      href: '/account/addresses',
      color: 'text-green-600 bg-green-50',
      count: addresses.length
    },
    {
      title: 'Order History',
      description: 'View and track your orders',
      icon: ShoppingBag,
      href: '/orders',
      color: 'text-purple-600 bg-purple-50',
      count: recentOrders.length
    },
    {
      title: 'Payment Methods',
      description: 'Manage your saved payment options',
      icon: CreditCard,
      href: '/account/payments',
      color: 'text-indigo-600 bg-indigo-50'
    },
    {
      title: 'Account Settings',
      description: 'Privacy, security and preferences',
      icon: Settings,
      href: '/account/settings',
      color: 'text-gray-600 bg-gray-50'
    }
  ]

  const getOrderStatusColor = (status) => {
    const statusColors = {
      pending: 'text-yellow-600 bg-yellow-50',
      confirmed: 'text-blue-600 bg-blue-50',
      processing: 'text-indigo-600 bg-indigo-50',
      shipped: 'text-purple-600 bg-purple-50',
      delivered: 'text-green-600 bg-green-50',
      cancelled: 'text-red-600 bg-red-50'
    }
    return statusColors[status?.toLowerCase()] || 'text-gray-600 bg-gray-50'
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'My Account' }]} />

        {/* Profile Header */}
        <div className="bg-white rounded-2xl shadow-sm p-6 lg:p-8 mt-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white text-xl font-bold">
                {displayName.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h1 className="text-2xl font-bold text-gray-900">{displayName}</h1>
                  {user?.email_verified_at && (
                    <CheckCircle className="h-5 w-5 text-green-500" title="Verified Account" />
                  )}
                </div>
                <p className="text-gray-600">{email}</p>
              </div>
            </div>
            <div className="mt-4 sm:mt-0 overflow-x-auto scrollbar-hide">
              <div className="flex space-x-3 min-w-max">
                <button
                  onClick={handleManualRefresh}
                  disabled={refreshing}
                  className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
                  {refreshing ? 'Refreshing...' : 'Refresh'}
                </button>
                <button
                  onClick={() => setIsEditModalOpen(true)}
                  className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors whitespace-nowrap"
                >
                  <Edit className="h-4 w-4 mr-2" />
                  Edit Profile
                </button>
                <button
                  onClick={logout}
                  className="inline-flex items-center px-4 py-2 border border-red-300 rounded-lg text-sm font-medium text-red-700 bg-white hover:bg-red-50 transition-colors whitespace-nowrap"
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  Sign Out
                </button>
              </div>
            </div>
          </div>

          {/* Notifications */}
          {notifications.length > 0 && (
            <div className="mt-6 space-y-3">
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`p-4 rounded-lg border-l-4 ${
                    notification.type === 'warning' 
                      ? 'bg-yellow-50 border-yellow-400' 
                      : notification.type === 'error'
                      ? 'bg-red-50 border-red-400'
                      : 'bg-blue-50 border-blue-400'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className={`p-1 rounded-full ${
                        notification.type === 'warning' 
                          ? 'bg-yellow-100' 
                          : notification.type === 'error'
                          ? 'bg-red-100'
                          : 'bg-blue-100'
                      }`}>
                        {notification.type === 'warning' ? (
                          <AlertCircle className="h-4 w-4 text-yellow-600" />
                        ) : notification.type === 'error' ? (
                          <AlertCircle className="h-4 w-4 text-red-600" />
                        ) : (
                          <Bell className="h-4 w-4 text-blue-600" />
                        )}
                      </div>
                      <p className="text-sm text-gray-700">{notification.message}</p>
                    </div>
                    {notification.href && (
                      <Link
                        to={notification.href}
                        className={`text-sm font-medium ${
                          notification.type === 'warning' 
                            ? 'text-yellow-700 hover:text-yellow-800' 
                            : notification.type === 'error'
                            ? 'text-red-700 hover:text-red-800'
                            : 'text-blue-700 hover:text-blue-800'
                        }`}
                      >
                        {notification.action}
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Dynamic Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
          <div className={`bg-white rounded-2xl shadow-sm p-6 transform transition-all duration-500 hover:scale-105 hover:shadow-lg ${animatingCards ? 'scale-110 shadow-lg' : ''}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Orders</p>
                <p className={`text-2xl font-bold text-gray-900 transition-all duration-300 ${animatingCards ? 'text-blue-600' : ''}`}>{stats.totalOrders}</p>
              </div>
              <div className={`w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center transition-all duration-300 ${animatingCards ? 'bg-blue-200 scale-110' : ''}`}>
                <ShoppingBag className={`h-6 w-6 text-blue-600 transition-all duration-300 ${animatingCards ? 'scale-110' : ''}`} />
              </div>
            </div>
            <div className="mt-4 flex items-center">
              <TrendingUp className="h-4 w-4 text-green-500 mr-1" />
              <span className="text-sm text-green-600">Active shopper</span>
            </div>
            <div className="mt-2">
              <div className="text-xs text-gray-400">Updated: {new Date().toLocaleTimeString()}</div>
            </div>
          </div>

          <div className={`bg-white rounded-2xl shadow-sm p-6 transform transition-all duration-500 hover:scale-105 hover:shadow-lg ${animatingCards ? 'scale-110 shadow-lg' : ''}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Pending Orders</p>
                <p className={`text-2xl font-bold text-gray-900 transition-all duration-300 ${animatingCards ? 'text-yellow-600' : ''}`}>{stats.pendingOrders}</p>
              </div>
              <div className={`w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center transition-all duration-300 ${animatingCards ? 'bg-yellow-200 scale-110' : ''}`}>
                <Package className={`h-6 w-6 text-yellow-600 transition-all duration-300 ${animatingCards ? 'scale-110' : ''}`} />
              </div>
            </div>
            <div className="mt-4 flex items-center">
              <Package className="h-4 w-4 text-yellow-500 mr-1" />
              <span className="text-sm text-yellow-600">In progress</span>
            </div>
            <div className="mt-2">
              <div className="text-xs text-gray-400">Updated: {new Date().toLocaleTimeString()}</div>
            </div>
          </div>

          <div className={`bg-white rounded-2xl shadow-sm p-6 transform transition-all duration-500 hover:scale-105 hover:shadow-lg ${animatingCards ? 'scale-110 shadow-lg' : ''}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Completed</p>
                <p className={`text-2xl font-bold text-gray-900 transition-all duration-300 ${animatingCards ? 'text-purple-600' : ''}`}>{stats.completedOrders}</p>
              </div>
              <div className={`w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center transition-all duration-300 ${animatingCards ? 'bg-purple-200 scale-110' : ''}`}>
                <CheckCircle className={`h-6 w-6 text-purple-600 transition-all duration-300 ${animatingCards ? 'scale-110' : ''}`} />
              </div>
            </div>
            <div className="mt-4 flex items-center">
              <Star className="h-4 w-4 text-purple-500 mr-1" />
              <span className="text-sm text-purple-600">Successfully delivered</span>
            </div>
            <div className="mt-2">
              <div className="text-xs text-gray-400">Updated: {new Date().toLocaleTimeString()}</div>
            </div>
          </div>
        </div>

        {/* Section Navigation */}
        <div className="bg-white rounded-2xl shadow-sm p-1 mt-8">
          <div className="flex overflow-x-auto scrollbar-hide gap-1">
            {[
              { id: 'overview', label: 'Overview', icon: User },
              { id: 'orders', label: 'Orders', icon: Package },
              { id: 'payments', label: 'Payments', icon: CreditCard },
              { id: 'addresses', label: 'Addresses', icon: MapPin },

              { id: 'insights', label: 'Insights', icon: TrendingUp },
              { id: 'security', label: 'Security', icon: Shield },
              { id: 'notifications', label: 'Notifications', icon: Bell },
              { id: 'settings', label: 'Settings', icon: Settings }
            ].map((section) => {
              const IconComponent = section.icon
              return (
                <button
                  key={section.id}
                  onClick={() => setActiveSection(section.id)}
                  className={`flex items-center justify-center px-3 py-2 rounded-xl text-sm font-medium transition-all duration-200 flex-shrink-0 whitespace-nowrap ${
                    activeSection === section.id
                      ? 'bg-blue-50 text-blue-700 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  <IconComponent className="h-4 w-4 mr-2" />
                  {section.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-8">
          {/* Account Menu */}
          <div className="lg:col-span-2">
            {activeSection === 'overview' && (
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-semibold text-gray-900">Account Overview</h2>
                  <div className="flex items-center space-x-2">
                    <RefreshCw className="h-4 w-4 text-gray-400" />
                    <span className="text-sm text-gray-500">Last updated: {new Date().toLocaleTimeString()}</span>
                  </div>
                </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {accountMenuItems.map((item, index) => {
                  const IconComponent = item.icon
                  return (
                    <Link
                      key={index}
                      to={item.href}
                      className="group p-4 rounded-xl border border-gray-200 hover:border-gray-300 hover:shadow-md transition-all duration-200"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className={`w-10 h-10 rounded-lg ${item.color} flex items-center justify-center`}>
                            <IconComponent className="h-5 w-5" />
                          </div>
                          <div>
                            <h3 className="font-medium text-gray-900 group-hover:text-gray-700">
                              {item.title}
                            </h3>
                            <p className="text-sm text-gray-500 mt-1">{item.description}</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          {item.count !== undefined && (
                            <span className="bg-gray-100 text-gray-700 text-xs px-2 py-1 rounded-full">
                              {item.count}
                            </span>
                          )}
                          <ChevronRight className="h-4 w-4 text-gray-400 group-hover:text-gray-600" />
                        </div>
                      </div>
                    </Link>
                  )
                })}
              </div>
            </div>
            )}
            
            {activeSection === 'orders' && (
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-6">Order Management</h2>
                <div className="space-y-4">
                  {recentOrders.length > 0 ? (
                    recentOrders.map((order) => (
                      <div key={order.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="font-medium text-gray-900">#{order.order_number}</h3>
                            <p className="text-sm text-gray-500">Placed on {new Date(order.created_at).toLocaleDateString()}</p>
                          </div>
                          <div className="text-right">
                            <span className={`text-xs px-2 py-1 rounded-full ${getOrderStatusColor(order.status)}`}>
                              {order.status}
                            </span>
                            <p className="text-sm font-medium text-gray-900 mt-1">₹{order.total}</p>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8">
                      <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-500">No orders found</p>
                      <Link to="/products" className="text-blue-600 hover:text-blue-700 text-sm mt-2 inline-block">
                        Start shopping
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            )}
            
            {activeSection === 'settings' && (
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-6">Account Settings</h2>
                <div className="space-y-6">
                  <div className="border-b border-gray-200 pb-4">
                    <h3 className="text-sm font-medium text-gray-900 mb-3">Security Settings</h3>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Two-factor authentication</span>
                        <span className="text-sm text-red-600">Disabled</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Email notifications</span>
                        <span className="text-sm text-green-600">Enabled</span>
                      </div>
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-gray-900 mb-3">Privacy Settings</h3>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Profile visibility</span>
                        <span className="text-sm text-gray-900">Private</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Marketing emails</span>
                        <span className="text-sm text-green-600">Subscribed</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'payments' && (
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-semibold text-gray-900">Payment Methods</h2>
                  <Link 
                    to="/payments" 
                    className="inline-flex items-center text-sm text-indigo-600 hover:text-indigo-700 font-medium"
                  >
                    Manage Payments
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Link>
                </div>
                <div className="space-y-4">
                  <div className="border border-gray-200 rounded-xl p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="text-2xl">💳</div>
                        <div>
                          <h3 className="font-medium text-gray-900">Visa •••• 4242</h3>
                          <p className="text-sm text-gray-500">Expires 12/2025</p>
                        </div>
                      </div>
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                        <Star className="h-3 w-3 mr-1" />
                        Default
                      </span>
                    </div>
                  </div>
                  <div className="border border-gray-200 rounded-xl p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="text-2xl">💳</div>
                        <div>
                          <h3 className="font-medium text-gray-900">Mastercard •••• 5555</h3>
                          <p className="text-sm text-gray-500">Expires 08/2026</p>
                        </div>
                      </div>
                      <button className="text-sm text-indigo-600 hover:text-indigo-700 font-medium">
                        Set Default
                      </button>
                    </div>
                  </div>
                </div>
                <div className="mt-6 p-4 bg-gray-50 rounded-xl">
                  <div className="text-center">
                    <CreditCard className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-600 mb-3">Add a new payment method</p>
                    <Link 
                      to="/payments"
                      className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm"
                    >
                      Add Payment Method
                    </Link>
                  </div>
                </div>
              </div>
            )}


            {activeSection === 'addresses' && (
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-semibold text-gray-900">Saved Addresses</h2>
                  <Link 
                    to="/account/addresses" 
                    className="inline-flex items-center text-sm text-indigo-600 hover:text-indigo-700 font-medium"
                  >
                    Manage Addresses
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Link>
                </div>
                <div className="space-y-4">
                  {addresses.length > 0 ? addresses.slice(0, 2).map((address, index) => (
                    <div key={index} className="border border-gray-200 rounded-xl p-4">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-medium text-gray-900 mb-1">{address.type || 'Address'}</h3>
                          <p className="text-sm text-gray-600">
                            {address.street}, {address.city}
                            <br />
                            {address.state} {address.zip}
                          </p>
                        </div>
                        {address.is_default && (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            Default
                          </span>
                        )}
                      </div>
                    </div>
                  )) : (
                    <div className="text-center py-8">
                      <MapPin className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-sm text-gray-600 mb-3">No saved addresses</p>
                      <Link 
                        to="/account/addresses"
                        className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm"
                      >
                        Add Address
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeSection === 'insights' && (
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                    <TrendingUp className="h-5 w-5 text-indigo-600 mr-2" />
                    Account Insights
                  </h2>
                  <Link 
                    to="/account/insights" 
                    className="inline-flex items-center text-sm text-indigo-600 hover:text-indigo-700 font-medium"
                  >
                    View Detailed Analytics
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Link>
                </div>

                {/* Quick Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                  <div className="text-center p-4 bg-gradient-to-r from-green-50 to-green-100 rounded-xl">
                    <DollarSign className="h-6 w-6 text-green-600 mx-auto mb-2" />
                    <p className="text-lg font-bold text-gray-900">₹45,780</p>
                    <p className="text-xs text-gray-600">Total Spent</p>
                  </div>
                  <div className="text-center p-4 bg-gradient-to-r from-blue-50 to-blue-100 rounded-xl">
                    <Package className="h-6 w-6 text-blue-600 mx-auto mb-2" />
                    <p className="text-lg font-bold text-gray-900">23</p>
                    <p className="text-xs text-gray-600">Orders</p>
                  </div>
                  <div className="text-center p-4 bg-gradient-to-r from-purple-50 to-purple-100 rounded-xl">
                    <Star className="h-6 w-6 text-purple-600 mx-auto mb-2" />
                    <p className="text-lg font-bold text-gray-900">4.6</p>
                    <p className="text-xs text-gray-600">Avg Rating</p>
                  </div>
                  <div className="text-center p-4 bg-gradient-to-r from-red-50 to-red-100 rounded-xl">
                    <CreditCard className="h-6 w-6 text-red-600 mx-auto mb-2" />
                    <p className="text-lg font-bold text-gray-900">3</p>
                    <p className="text-xs text-gray-600">Payment Methods</p>
                  </div>
                </div>

                {/* Spending Categories */}
                <div className="mb-6">
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">Top Spending Categories</h3>
                  <div className="space-y-3">
                    {[
                      { name: 'Electronics', amount: 18500, percentage: 40.4, color: 'bg-indigo-500' },
                      { name: 'Fashion', amount: 12300, percentage: 26.9, color: 'bg-pink-500' },
                      { name: 'Home & Garden', amount: 8900, percentage: 19.4, color: 'bg-green-500' }
                    ].map((category, index) => (
                      <div key={index} className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className={`w-3 h-3 rounded-full ${category.color}`}></div>
                          <span className="text-sm font-medium text-gray-900">{category.name}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-semibold text-gray-900">₹{category.amount.toLocaleString()}</span>
                          <span className="text-xs text-gray-500 ml-2">{category.percentage}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recent Activity Preview */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">Recent Activity</h3>
                  <div className="space-y-3">
                    {[
                      { type: 'order', description: 'Purchased Premium Headphones', date: '2 days ago', icon: Package, color: 'text-green-600 bg-green-100' },
                      { type: 'review', description: 'Reviewed Wireless Mouse', date: '5 days ago', icon: Star, color: 'text-yellow-600 bg-yellow-100' },
                      { type: 'payment', description: 'Added new UPI payment method', date: '1 week ago', icon: CreditCard, color: 'text-blue-600 bg-blue-100' }
                    ].map((activity, index) => {
                      const IconComponent = activity.icon
                      return (
                        <div key={index} className="flex items-center space-x-3">
                          <div className={`p-2 rounded-lg ${activity.color}`}>
                            <IconComponent className="h-3 w-3" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-gray-900">{activity.description}</p>
                            <p className="text-xs text-gray-500">{activity.date}</p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="mt-6 text-center">
                  <Link 
                    to="/account/insights"
                    className="inline-flex items-center px-4 py-2 bg-indigo-50 text-indigo-700 rounded-lg hover:bg-indigo-100 transition-colors text-sm font-medium"
                  >
                    <TrendingUp className="h-4 w-4 mr-2" />
                    View Full Analytics
                  </Link>
                </div>
              </div>
            )}

            {activeSection === 'security' && (
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-6">Security & Privacy</h2>
                <div className="space-y-6">
                  {/* Password */}
                  <div className="border-b border-gray-200 pb-6">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-medium text-gray-900">Password</h3>
                      <button className="text-sm text-indigo-600 hover:text-indigo-700 font-medium">
                        Change Password
                      </button>
                    </div>
                    <p className="text-sm text-gray-600">Last changed 30 days ago</p>
                  </div>

                  {/* Two-Factor Authentication */}
                  <div className="border-b border-gray-200 pb-6">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <h3 className="font-medium text-gray-900">Two-Factor Authentication</h3>
                        <p className="text-sm text-gray-600">Add an extra layer of security to your account</p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-red-600">Disabled</span>
                        <button className="inline-flex items-center px-3 py-1 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition-colors text-sm">
                          Enable
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Login Sessions */}
                  <div className="border-b border-gray-200 pb-6">
                    <h3 className="font-medium text-gray-900 mb-3">Active Sessions</h3>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center space-x-3">
                          <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">Current Session</p>
                            <p className="text-xs text-gray-500">Windows • Chrome • India</p>
                          </div>
                        </div>
                        <span className="text-xs text-gray-500">Now</span>
                      </div>
                    </div>
                    <button className="mt-3 text-sm text-red-600 hover:text-red-700 font-medium">
                      Sign out of all other sessions
                    </button>
                  </div>

                  {/* Privacy Settings */}
                  <div>
                    <h3 className="font-medium text-gray-900 mb-3">Privacy Settings</h3>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-sm font-medium text-gray-900">Profile Visibility</span>
                          <p className="text-xs text-gray-500">Control who can see your profile</p>
                        </div>
                        <select className="text-sm border border-gray-300 rounded-md px-2 py-1">
                          <option>Private</option>
                          <option>Public</option>
                        </select>
                      </div>
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-sm font-medium text-gray-900">Order History</span>
                          <p className="text-xs text-gray-500">Allow access to order history</p>
                        </div>
                        <input type="checkbox" className="rounded border-gray-300" defaultChecked />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'notifications' && (
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-6">Notification Preferences</h2>
                <div className="space-y-6">
                  {/* Email Notifications */}
                  <div className="border-b border-gray-200 pb-6">
                    <h3 className="font-medium text-gray-900 mb-4">Email Notifications</h3>
                    <div className="space-y-4">
                      {[
                        { id: 'orders', label: 'Order Updates', description: 'Get notified about order status changes', enabled: true },
                        { id: 'promotions', label: 'Promotions & Offers', description: 'Receive promotional emails and special offers', enabled: true },
                        { id: 'newsletter', label: 'Newsletter', description: 'Weekly newsletter with new products and tips', enabled: false },
                        { id: 'security', label: 'Security Alerts', description: 'Important security and account updates', enabled: true }
                      ].map((notification) => (
                        <div key={notification.id} className="flex items-center justify-between">
                          <div className="flex-1">
                            <h4 className="text-sm font-medium text-gray-900">{notification.label}</h4>
                            <p className="text-xs text-gray-500">{notification.description}</p>
                          </div>
                          <div className="flex items-center">
                            <input 
                              type="checkbox" 
                              defaultChecked={notification.enabled}
                              className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Push Notifications */}
                  <div className="border-b border-gray-200 pb-6">
                    <h3 className="font-medium text-gray-900 mb-4">Push Notifications</h3>
                    <div className="space-y-4">
                      {[
                        { id: 'push_orders', label: 'Order Updates', description: 'Push notifications for order status', enabled: true },
                        { id: 'push_deals', label: 'Flash Deals', description: 'Get notified about limited-time offers', enabled: false },
                        { id: 'push_reminders', label: 'Cart Reminders', description: 'Remind me about items in my cart', enabled: true }
                      ].map((notification) => (
                        <div key={notification.id} className="flex items-center justify-between">
                          <div className="flex-1">
                            <h4 className="text-sm font-medium text-gray-900">{notification.label}</h4>
                            <p className="text-xs text-gray-500">{notification.description}</p>
                          </div>
                          <div className="flex items-center">
                            <input 
                              type="checkbox" 
                              defaultChecked={notification.enabled}
                              className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* SMS Notifications */}
                  <div>
                    <h3 className="font-medium text-gray-900 mb-4">SMS Notifications</h3>
                    <div className="space-y-4">
                      <div className="p-4 bg-yellow-50 rounded-lg">
                        <div className="flex items-start">
                          <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5 mr-3 flex-shrink-0" />
                          <div>
                            <h4 className="text-sm font-medium text-yellow-800">Verify Phone Number</h4>
                            <p className="text-sm text-yellow-700 mt-1">
                              Add your phone number to receive SMS notifications
                            </p>
                            <button className="mt-2 text-sm text-yellow-800 underline hover:text-yellow-900">
                              Add Phone Number
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Quick Stats Sidebar */}
          <div className="space-y-6">
            {/* Recent Orders */}
            <div className="bg-white rounded-2xl shadow-sm p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900">Recent Orders</h3>
                <Link to="/orders" className="text-sm text-blue-600 hover:text-blue-700">
                  View all
                </Link>
              </div>
              {loading ? (
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="animate-pulse">
                      <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                      <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                    </div>
                  ))}
                </div>
              ) : recentOrders.length > 0 ? (
                <div className="space-y-3">
                  {recentOrders.map((order) => (
                    <div key={order.id} className="border-b border-gray-100 pb-3 last:border-b-0">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-900">
                            #{order.order_number}
                          </p>
                          <p className="text-xs text-gray-500">
                            {new Date(order.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <span className={`text-xs px-2 py-1 rounded-full ${getOrderStatusColor(order.status)}`}>
                          {order.status}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mt-1">
                        ₹{order.total}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6">
                  <Package className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">No recent orders</p>
                  <Link to="/products" className="text-sm text-blue-600 hover:text-blue-700 mt-1 inline-block">
                    Start shopping
                  </Link>
                </div>
              )}
            </div>

            {/* Quick Actions */}
            <div className="bg-white rounded-2xl shadow-sm p-6">
              <h3 className="font-semibold text-gray-900 mb-4">Quick Actions</h3>
              <div className="space-y-3">
                <Link
                  to="/orders"
                  className="flex items-center p-3 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <Truck className="h-5 w-5 text-gray-400 mr-3" />
                  <span className="text-sm text-gray-700">Track an order</span>
                </Link>
                <Link
                  to="/account/addresses"
                  className="flex items-center p-3 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <MapPin className="h-5 w-5 text-gray-400 mr-3" />
                  <span className="text-sm text-gray-700">Add new address</span>
                </Link>
                <Link
                  to="/cart"
                  className="flex items-center p-3 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <ShoppingBag className="h-5 w-5 text-gray-400 mr-3" />
                  <span className="text-sm text-gray-700">View cart</span>
                </Link>
              </div>
            </div>

            {/* Account Security */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl p-6 border border-blue-100">
              <div className="flex items-center space-x-3 mb-3">
                <Shield className="h-6 w-6 text-blue-600" />
                <h3 className="font-semibold text-gray-900">Account Security</h3>
              </div>
              <p className="text-sm text-gray-600 mb-4">
                Keep your account secure with two-factor authentication and regular password updates.
              </p>
              <Link
                to="/account/settings"
                className="inline-flex items-center text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                Security Settings
                <ChevronRight className="h-4 w-4 ml-1" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Profile Edit Modal */}
      <ProfileEditModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        user={userProfile}
        onProfileUpdate={handleProfileUpdate}
      />
    </div>
  )
}
