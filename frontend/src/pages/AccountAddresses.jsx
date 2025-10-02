import React, { useState, useEffect, useMemo } from 'react'
import { Plus, MapPin, Edit3, Trash2, Home, Building, X, Save, Loader2, RefreshCw, Search, Star } from 'lucide-react'
import Breadcrumb from '../components/Breadcrumb'
import { useAuth } from '../context/AuthContext'
import * as api from '../api'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'

export default function AccountAddresses() {
  const { user } = useAuth()
  const [addresses, setAddresses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingAddress, setEditingAddress] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [animatingCards, setAnimatingCards] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [formData, setFormData] = useState({
    type: 'home',
    first_name: '',
    last_name: '',
    company: '',
    address_line_1: '',
    address_line_2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'US',
    phone: '',
    is_default: false
  })

  useEffect(() => {
    fetchAddresses()
  }, [])

  const fetchAddresses = async (showRefreshAnimation = false) => {
    try {
      if (showRefreshAnimation) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }
      setError(null)
      
      const response = await api.getUserAddresses()
      const addressesData = response?.data || response
      const addressesArray = Array.isArray(addressesData) ? addressesData : []
      
      // Animate cards when data changes
      if (addressesArray.length > 0) {
        setAnimatingCards(true)
        setTimeout(() => setAnimatingCards(false), 500)
      }
      
      setAddresses(addressesArray)
      
      if (showRefreshAnimation) {
        toast.success('Addresses refreshed!')
      }
    } catch (error) {
      console.error('Error fetching addresses:', error)
      setError('Failed to load addresses. Please try again.')
      toast.error('Failed to load addresses')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const handleAddAddress = () => {
    setEditingAddress(null)
    setFormData({
      type: 'home',
      first_name: user?.name?.split(' ')[0] || '',
      last_name: user?.name?.split(' ').slice(1).join(' ') || '',
      company: '',
      address_line_1: '',
      address_line_2: '',
      city: '',
      state: '',
      postal_code: '',
      country: 'US',
      phone: user?.phone || '',
      is_default: addresses.length === 0
    })
    setIsModalOpen(true)
  }

  const handleEditAddress = (address) => {
    setEditingAddress(address)
    setFormData({
      type: address.type || 'home',
      first_name: address.first_name || '',
      last_name: address.last_name || '',
      company: address.company || '',
      address_line_1: address.address_line_1 || '',
      address_line_2: address.address_line_2 || '',
      city: address.city || '',
      state: address.state || '',
      postal_code: address.postal_code || '',
      country: address.country || 'US',
      phone: address.phone || '',
      is_default: Boolean(address.is_default)
    })
    setIsModalOpen(true)
  }

  const handleDeleteAddress = async (addressId) => {
    if (!confirm('Are you sure you want to delete this address?')) {
      return
    }

    try {
      setDeletingId(addressId)
      await api.request(`/addresses/${addressId}`, { method: 'DELETE' })
      toast.success('Address deleted successfully')
      
      // Animate removal
      setTimeout(() => {
        fetchAddresses()
        setDeletingId(null)
      }, 300)
    } catch (error) {
      console.error('Error deleting address:', error)
      toast.error('Failed to delete address')
      setDeletingId(null)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      if (editingAddress) {
        await api.request(`/addresses/${editingAddress.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        })
        toast.success('Address updated successfully')
      } else {
        await api.request('/addresses', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        })
        toast.success('Address added successfully')
      }
      
      setIsModalOpen(false)
      fetchAddresses()
    } catch (error) {
      console.error('Error saving address:', error)
      const message = error?.data?.message || 'Failed to save address'
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const getAddressTypeIcon = (type) => {
    switch (type) {
      case 'work':
      case 'business':
        return <Building className="h-5 w-5" />
      default:
        return <Home className="h-5 w-5" />
    }
  }

  const getAddressTypeColor = (type) => {
    switch (type) {
      case 'work':
      case 'business':
        return 'text-blue-600 bg-blue-50'
      default:
        return 'text-green-600 bg-green-50'
    }
  }

  const handleRefresh = () => {
    fetchAddresses(true)
  }

  // Filter addresses based on search term
  const filteredAddresses = useMemo(() => {
    if (!searchTerm.trim()) return addresses
    
    return addresses.filter(address => {
      const searchLower = searchTerm.toLowerCase()
      const name = [address?.first_name, address?.last_name].filter(Boolean).join(' ').toLowerCase()
      const company = (address?.company || '').toLowerCase()
      const address1 = (address?.address_line_1 || '').toLowerCase()
      const city = (address?.city || '').toLowerCase()
      const state = (address?.state || '').toLowerCase()
      
      return name.includes(searchLower) || 
             company.includes(searchLower) || 
             address1.includes(searchLower) || 
             city.includes(searchLower) || 
             state.includes(searchLower)
    })
  }, [addresses, searchTerm])

  const emptyState = useMemo(() => ({
    title: 'No saved addresses yet',
    message: 'Add a shipping address during checkout and it will appear here for faster future orders.',
  }), [])

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Account', to: '/account' }, { label: 'Addresses' }]} />

        <div className="bg-white rounded-xl shadow-sm p-6 mt-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">Saved addresses</h1>
              <p className="text-sm text-gray-500 mt-1">
                Manage the shipping and billing details used at checkout. 
                {addresses.length > 0 && (
                  <span className="ml-1 text-indigo-600 font-medium">
                    ({addresses.length} address{addresses.length !== 1 ? 'es' : ''})
                  </span>
                )}
              </p>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={handleRefresh}
                disabled={refreshing}
                className="inline-flex items-center justify-center px-3 py-2 rounded-md border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
              <button
                onClick={handleAddAddress}
                className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-indigo-600 text-white text-sm font-medium shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-colors"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add address
              </button>
            </div>
          </div>

          {/* Search Bar */}
          {addresses.length > 0 && (
            <div className="mt-6">
              <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search addresses..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              {searchTerm && (
                <p className="mt-2 text-sm text-gray-500">
                  {filteredAddresses.length} of {addresses.length} addresses match "{searchTerm}"
                </p>
              )}
            </div>
          )}
        </div>

          <div className="mt-6">
            {loading && (
              <div className="flex items-center justify-center py-12 text-gray-500">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Loading addresses...
              </div>
            )}

            {!loading && error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-6 text-sm text-red-700">
                {error}
              </div>
            )}

            {!loading && !error && addresses.length === 0 && (
              <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-6 py-10 text-center">
                <MapPin className="mx-auto h-10 w-10 text-gray-400" aria-hidden="true" />
                <h2 className="mt-3 text-lg font-medium text-gray-900">{emptyState.title}</h2>
                <p className="mt-2 text-sm text-gray-500">{emptyState.message}</p>
                <Link
                  to="/checkout"
                  className="mt-4 inline-flex items-center justify-center rounded-md border border-indigo-600 px-4 py-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50"
                >
                  Add one during checkout
                </Link>
              </div>
            )}

            {!loading && !error && addresses.length > 0 && filteredAddresses.length === 0 && (
              <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-6 py-10 text-center">
                <Search className="mx-auto h-10 w-10 text-gray-400" aria-hidden="true" />
                <h2 className="mt-3 text-lg font-medium text-gray-900">No addresses found</h2>
                <p className="mt-2 text-sm text-gray-500">No addresses match your search criteria. Try adjusting your search.</p>
                <button
                  onClick={() => setSearchTerm('')}
                  className="mt-4 inline-flex items-center justify-center rounded-md border border-gray-600 px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
                >
                  Clear search
                </button>
              </div>
            )}

            {!loading && !error && filteredAddresses.length > 0 && (
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredAddresses.map((address) => {
                  const id = address?.id || address?.address_id || address?.addressId || address?.uuid || JSON.stringify(address)
                  const primaryLine = address?.address_line1 || address?.address1 || address?.line1 || address?.street || ''
                  const secondaryLine = address?.address_line2 || address?.address2 || address?.line2 || ''
                  const city = address?.city || address?.locality || address?.town || ''
                  const state = address?.state || address?.region || address?.province || ''
                  const postalCode = address?.postal_code || address?.zip || address?.zip_code || ''
                  const country = address?.country || address?.country_code || ''
                  const contact = address?.phone || address?.contact_number || ''
                  const name = address?.recipient_name || address?.full_name || [address?.first_name, address?.last_name].filter(Boolean).join(' ') || 'Saved address'
                  const label = address?.label || (address?.is_default ? 'Default' : null)

                  return (
                    <li 
                      key={id} 
                      className={`rounded-xl border border-gray-200 bg-white p-5 shadow-sm hover:shadow-md transition-all duration-300 ${
                        animatingCards ? 'animate-pulse' : ''
                      } ${
                        deletingId === id ? 'opacity-50 scale-95' : 'hover:scale-102'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`mt-1 rounded-md p-2 ${address?.is_default ? 'bg-indigo-100 text-indigo-700' : 'bg-indigo-50 text-indigo-600'}`}>
                          <MapPin className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div className="flex-1 text-sm text-gray-700">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-gray-900">{name}</p>
                            {address?.is_default && (
                              <span className="inline-flex items-center rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700">
                                <Star className="h-3 w-3 mr-1" />
                                Default
                              </span>
                            )}
                            {label && !address?.is_default && (
                              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">{label}</span>
                            )}
                          </div>
                          <div className="mt-1 space-y-1">
                            {primaryLine && <p>{primaryLine}</p>}
                            {secondaryLine && <p>{secondaryLine}</p>}
                            <p>{[city, state, postalCode].filter(Boolean).join(', ')}</p>
                            {country && <p>{country}</p>}
                          </div>
                          {contact && <p className="mt-2 text-xs text-gray-500">Phone: {contact}</p>}
                        </div>
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => handleEditAddress(address)}
                            disabled={deletingId === id}
                            className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors disabled:opacity-50"
                            title="Edit address"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteAddress(id)}
                            disabled={deletingId === id}
                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors disabled:opacity-50"
                            title="Delete address"
                          >
                            {deletingId === id ? (
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-600"></div>
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

        {/* Add/Edit Address Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
              <div className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75" onClick={() => setIsModalOpen(false)}></div>

              <div className="inline-block w-full max-w-2xl my-8 overflow-hidden text-left align-middle transition-all transform bg-white shadow-xl rounded-2xl">
                <div className="flex items-center justify-between p-6 border-b border-gray-200">
                  <h3 className="text-lg font-semibold text-gray-900">
                    {editingAddress ? 'Edit Address' : 'Add New Address'}
                  </h3>
                  <button
                    onClick={() => setIsModalOpen(false)}
                    className="text-gray-400 hover:text-gray-500 transition-colors"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-6">
                  {/* Address Type */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Address Type
                    </label>
                    <div className="flex space-x-4">
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="type"
                          value="home"
                          checked={formData.type === 'home'}
                          onChange={handleInputChange}
                          className="mr-2"
                        />
                        <Home className="h-4 w-4 mr-1" />
                        Home
                      </label>
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="type"
                          value="work"
                          checked={formData.type === 'work'}
                          onChange={handleInputChange}
                          className="mr-2"
                        />
                        <Building className="h-4 w-4 mr-1" />
                        Work
                      </label>
                    </div>
                  </div>

                  {/* Name Fields */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        First Name *
                      </label>
                      <input
                        type="text"
                        name="first_name"
                        value={formData.first_name}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Last Name *
                      </label>
                      <input
                        type="text"
                        name="last_name"
                        value={formData.last_name}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                        required
                      />
                    </div>
                  </div>

                  {/* Company */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Company (Optional)
                    </label>
                    <input
                      type="text"
                      name="company"
                      value={formData.company}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>

                  {/* Address Lines */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Address Line 1 *
                    </label>
                    <input
                      type="text"
                      name="address_line_1"
                      value={formData.address_line_1}
                      onChange={handleInputChange}
                      placeholder="Street address or P.O. Box"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Address Line 2 (Optional)
                    </label>
                    <input
                      type="text"
                      name="address_line_2"
                      value={formData.address_line_2}
                      onChange={handleInputChange}
                      placeholder="Apartment, suite, unit, building, floor, etc."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>

                  {/* City, State, Postal Code */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        City *
                      </label>
                      <input
                        type="text"
                        name="city"
                        value={formData.city}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        State *
                      </label>
                      <input
                        type="text"
                        name="state"
                        value={formData.state}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Postal Code *
                      </label>
                      <input
                        type="text"
                        name="postal_code"
                        value={formData.postal_code}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                        required
                      />
                    </div>
                  </div>

                  {/* Country and Phone */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Country *
                      </label>
                      <select
                        name="country"
                        value={formData.country}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                        required
                      >
                        <option value="US">United States</option>
                        <option value="CA">Canada</option>
                        <option value="UK">United Kingdom</option>
                        <option value="AU">Australia</option>
                        <option value="DE">Germany</option>
                        <option value="FR">France</option>
                        <option value="IN">India</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  {/* Default Address Checkbox */}
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      name="is_default"
                      checked={formData.is_default}
                      onChange={handleInputChange}
                      className="mr-2 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <label className="text-sm text-gray-700">
                      Set as default address
                    </label>
                  </div>

                  {/* Form Actions */}
                  <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex items-center px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                    >
                      <Save className="h-4 w-4 mr-2" />
                      {submitting ? 'Saving...' : editingAddress ? 'Update Address' : 'Add Address'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
