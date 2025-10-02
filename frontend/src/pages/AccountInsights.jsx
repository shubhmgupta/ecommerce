import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb'
import { 
  TrendingUp, 
  ShoppingBag, 
  CreditCard, 
  Heart,
  Package,
  Clock,
  DollarSign,
  Star,
  Calendar,
  ArrowUp,
  ArrowDown,
  Activity,
  PieChart,
  BarChart3,
  Eye,
  Download,
  Filter
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import * as api from '../api'

export default function AccountInsights() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [timeRange, setTimeRange] = useState('6months')
  const [insights, setInsights] = useState({
    overview: {
      totalSpent: 0,
      totalOrders: 0,
      avgOrderValue: 0,
      savedAmount: 0
    },
    spending: {
      thisMonth: 0,
      lastMonth: 0,
      trend: 'up'
    },
    categories: [],
    monthlySpending: [],
    recentActivity: [],
    recommendations: []
  })

  useEffect(() => {
    fetchInsights()
  }, [timeRange])

  const fetchInsights = async () => {
    try {
      setLoading(true)
      const response = await api.getAccountInsights(timeRange).catch(() => ({ data: null }))
      
      // Mock data if API doesn't exist
      const mockInsights = {
        overview: {
          totalSpent: 45780,
          totalOrders: 23,
          avgOrderValue: 1990,
          savedAmount: 8560
        },
        spending: {
          thisMonth: 5670,
          lastMonth: 4320,
          trend: 'up'
        },
        categories: [
          { name: 'Electronics', amount: 18500, percentage: 40.4, orders: 8 },
          { name: 'Fashion', amount: 12300, percentage: 26.9, orders: 7 },
          { name: 'Home & Garden', amount: 8900, percentage: 19.4, orders: 5 },
          { name: 'Books', amount: 3200, percentage: 7.0, orders: 2 },
          { name: 'Others', amount: 2880, percentage: 6.3, orders: 1 }
        ],
        monthlySpending: [
          { month: 'Jan', amount: 3200 },
          { month: 'Feb', amount: 4100 },
          { month: 'Mar', amount: 3800 },
          { month: 'Apr', amount: 5200 },
          { month: 'May', amount: 4700 },
          { month: 'Jun', amount: 5670 }
        ],
        recentActivity: [
          { type: 'order', description: 'Purchased Premium Headphones', amount: 2999, date: '2024-09-25' },
          { type: 'payment', description: 'Added new UPI payment method', date: '2024-09-23' },
          { type: 'review', description: 'Reviewed Wireless Mouse', rating: 4, date: '2024-09-20' },
          { type: 'refund', description: 'Refund processed for defective item', amount: -450, date: '2024-09-18' }
        ],
        recommendations: [
          { title: 'Enable notifications', description: 'Get alerts for price drops on wishlist items', type: 'feature' },
          { title: 'Complete profile', description: 'Add phone number for better order updates', type: 'profile' },
          { title: 'Try premium shipping', description: 'Get free shipping on orders above ₹1000', type: 'upgrade' }
        ]
      }

      setInsights(response.data || mockInsights)
    } catch (error) {
      console.error('Error fetching insights:', error)
    } finally {
      setLoading(false)
    }
  }

  const getActivityIcon = (type) => {
    const icons = {
      order: Package,
      payment: CreditCard,
      review: Star,
      refund: DollarSign
    }
    return icons[type] || Activity
  }

  const getActivityColor = (type) => {
    const colors = {
      order: 'text-green-600 bg-green-100',
      payment: 'text-blue-600 bg-blue-100',
      review: 'text-yellow-600 bg-yellow-100',
      refund: 'text-red-600 bg-red-100'
    }
    return colors[type] || 'text-gray-600 bg-gray-100'
  }

  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    { label: 'Account', href: '/profile' },
    { label: 'Insights', href: '/account/insights' }
  ]

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Breadcrumb items={breadcrumbItems} />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="h-24 bg-gray-200 rounded-xl"></div>
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {[1, 2].map(i => (
                <div key={i} className="h-64 bg-gray-200 rounded-xl"></div>
              ))}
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
            <h1 className="text-3xl font-bold text-gray-900 flex items-center">
              <TrendingUp className="h-8 w-8 text-indigo-600 mr-3" />
              Account Insights
            </h1>
            <p className="text-gray-600 mt-2">Track your shopping patterns and discover insights</p>
          </div>
          <div className="mt-4 sm:mt-0 flex items-center space-x-4">
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            >
              <option value="3months">Last 3 Months</option>
              <option value="6months">Last 6 Months</option>
              <option value="1year">Last Year</option>
              <option value="all">All Time</option>
            </select>
            <button className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors">
              <Download className="h-4 w-4 mr-2" />
              Export
            </button>
          </div>
        </div>

        {/* Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Spent</p>
                <p className="text-2xl font-bold text-gray-900">₹{insights.overview.totalSpent.toLocaleString()}</p>
              </div>
              <div className="p-3 bg-green-100 rounded-lg">
                <DollarSign className="h-6 w-6 text-green-600" />
              </div>
            </div>
            <div className="mt-4 flex items-center">
              <span className="text-sm text-gray-500">Saved ₹{insights.overview.savedAmount.toLocaleString()} with offers</span>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Orders</p>
                <p className="text-2xl font-bold text-gray-900">{insights.overview.totalOrders}</p>
              </div>
              <div className="p-3 bg-blue-100 rounded-lg">
                <ShoppingBag className="h-6 w-6 text-blue-600" />
              </div>
            </div>
            <div className="mt-4 flex items-center">
              <span className="text-sm text-gray-500">Avg: ₹{insights.overview.avgOrderValue.toLocaleString()}</span>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">This Month</p>
                <p className="text-2xl font-bold text-gray-900">₹{insights.spending.thisMonth.toLocaleString()}</p>
              </div>
              <div className="p-3 bg-purple-100 rounded-lg">
                <Calendar className="h-6 w-6 text-purple-600" />
              </div>
            </div>
            <div className="mt-4 flex items-center">
              {insights.spending.trend === 'up' ? (
                <ArrowUp className="h-4 w-4 text-green-500 mr-1" />
              ) : (
                <ArrowDown className="h-4 w-4 text-red-500 mr-1" />
              )}
              <span className={`text-sm ${insights.spending.trend === 'up' ? 'text-green-600' : 'text-red-600'}`}>
                {Math.abs(((insights.spending.thisMonth - insights.spending.lastMonth) / insights.spending.lastMonth * 100).toFixed(1))}% vs last month
              </span>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Payment Methods</p>
                <p className="text-2xl font-bold text-gray-900">3</p>
              </div>
              <div className="p-3 bg-red-100 rounded-lg">
                <CreditCard className="h-6 w-6 text-red-600" />
              </div>
            </div>
            <div className="mt-4 flex items-center">
              <span className="text-sm text-gray-500">2 cards, 1 UPI method</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Spending by Category */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-xl shadow-sm p-6 mb-8">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-gray-900">Spending by Category</h3>
                <PieChart className="h-5 w-5 text-gray-400" />
              </div>
              <div className="space-y-4">
                {insights.categories.map((category, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className={`w-3 h-3 rounded-full`} style={{ backgroundColor: `hsl(${index * 72}, 70%, 50%)` }}></div>
                      <span className="font-medium text-gray-900">{category.name}</span>
                      <span className="text-sm text-gray-500">({category.orders} orders)</span>
                    </div>
                    <div className="text-right">
                      <span className="font-semibold">₹{category.amount.toLocaleString()}</span>
                      <span className="text-sm text-gray-500 ml-2">{category.percentage}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Monthly Spending Trend */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-gray-900">Monthly Spending Trend</h3>
                <BarChart3 className="h-5 w-5 text-gray-400" />
              </div>
              <div className="space-y-2">
                {insights.monthlySpending.map((month, index) => {
                  const maxAmount = Math.max(...insights.monthlySpending.map(m => m.amount))
                  const percentage = (month.amount / maxAmount) * 100
                  return (
                    <div key={index} className="flex items-center space-x-4">
                      <span className="text-sm font-medium text-gray-600 w-8">{month.month}</span>
                      <div className="flex-1 bg-gray-200 rounded-full h-3">
                        <div 
                          className="bg-indigo-600 h-3 rounded-full" 
                          style={{ width: `${percentage}%` }}
                        ></div>
                      </div>
                      <span className="text-sm font-semibold text-gray-900 w-16 text-right">
                        ₹{month.amount.toLocaleString()}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Recent Activity */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Activity</h3>
              <div className="space-y-4">
                {insights.recentActivity.map((activity, index) => {
                  const IconComponent = getActivityIcon(activity.type)
                  return (
                    <div key={index} className="flex items-start space-x-3">
                      <div className={`p-2 rounded-lg ${getActivityColor(activity.type)}`}>
                        <IconComponent className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900">{activity.description}</p>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-xs text-gray-500">
                            {new Date(activity.date).toLocaleDateString()}
                          </span>
                          {activity.amount && (
                            <span className={`text-sm font-semibold ${activity.amount > 0 ? 'text-green-600' : 'text-blue-600'}`}>
                              {activity.amount > 0 ? '+' : ''}₹{Math.abs(activity.amount).toLocaleString()}
                            </span>
                          )}
                          {activity.rating && (
                            <div className="flex items-center">
                              <Star className="h-3 w-3 text-yellow-400 fill-current" />
                              <span className="text-xs text-gray-500 ml-1">{activity.rating}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
              <Link
                to="/orders"
                className="block text-center text-sm text-indigo-600 hover:text-indigo-700 font-medium mt-4"
              >
                View All Activity
              </Link>
            </div>

            {/* Recommendations */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Recommendations</h3>
              <div className="space-y-4">
                {insights.recommendations.map((rec, index) => (
                  <div key={index} className="p-4 bg-gradient-to-r from-indigo-50 to-blue-50 rounded-lg">
                    <h4 className="font-medium text-gray-900 mb-1">{rec.title}</h4>
                    <p className="text-sm text-gray-600 mb-3">{rec.description}</p>
                    <button className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
                      Take Action →
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Links */}
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
              <div className="space-y-3">
                <Link
                  to="/orders"
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <Package className="h-4 w-4 text-gray-600" />
                    <span className="text-sm font-medium text-gray-900">View Orders</span>
                  </div>
                  <ArrowUp className="h-4 w-4 text-gray-400 rotate-45" />
                </Link>
                <Link
                  to="/account/addresses"
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <Package className="h-4 w-4 text-gray-600" />
                    <span className="text-sm font-medium text-gray-900">Manage Addresses</span>
                  </div>
                  <ArrowUp className="h-4 w-4 text-gray-400 rotate-45" />
                </Link>
                <Link
                  to="/payments"
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <CreditCard className="h-4 w-4 text-gray-600" />
                    <span className="text-sm font-medium text-gray-900">Payment Methods</span>
                  </div>
                  <ArrowUp className="h-4 w-4 text-gray-400 rotate-45" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}