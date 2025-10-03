import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import api from '../api'

const PhonePeMockPayment = () => {
  const { transactionId } = useParams()
  const navigate = useNavigate()
  const [paymentData, setPaymentData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)

  useEffect(() => {
    const fetchPaymentData = async () => {
      try {
        const response = await fetch(`http://localhost:8000/api/payment/phonepe/mock/${transactionId}`)
        const result = await response.json()
        
        if (result.success) {
          setPaymentData(result.data)
        } else {
          toast.error(result.error || 'Failed to load payment data')
          navigate('/cart')
        }
      } catch (error) {
        console.error('Error fetching payment data:', error)
        toast.error('Failed to load payment data')
        navigate('/cart')
      } finally {
        setLoading(false)
      }
    }

    if (transactionId) {
      fetchPaymentData()
    }
  }, [transactionId, navigate])

  const handlePaymentScenario = async (code) => {
    setProcessing(true)
    
    try {
      const response = await fetch(`http://localhost:8000/api/payment/phonepe/mock/${transactionId}/simulate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ code })
      })
      
      const result = await response.json()
      
      if (result.success) {
        toast.success(result.message)
        // Navigate to success page
        navigate(`/payment/success?order=${paymentData.orderNumber}`)
      } else {
        toast.error(result.message)
        // Navigate to failed page
        const reason = code.toLowerCase().replace('payment_', '')
        navigate(`/payment/failed?reason=${reason}`)
      }
    } catch (error) {
      console.error('Error processing payment:', error)
      toast.error('Payment processing failed')
      navigate('/payment/failed?reason=processing_error')
    } finally {
      setProcessing(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center">
        <div className="bg-white rounded-2xl p-8 shadow-2xl">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto"></div>
          <p className="text-center mt-4 text-gray-600">Loading payment details...</p>
        </div>
      </div>
    )
  }

  if (!paymentData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center">
        <div className="bg-white rounded-2xl p-8 shadow-2xl text-center">
          <div className="text-red-500 text-6xl mb-4">❌</div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">Payment Data Not Found</h1>
          <p className="text-gray-600">Unable to load payment information.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full">
        {/* PhonePe Logo */}
        <div className="text-center mb-6">
          <div className="text-6xl mb-4">📱</div>
          <h1 className="text-2xl font-bold text-gray-800">PhonePe Mock Payment</h1>
        </div>

        {/* Payment Details */}
        <div className="bg-gray-50 rounded-xl p-6 mb-6">
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-600">Transaction ID:</span>
              <span className="font-medium text-gray-800 text-sm">{paymentData.transactionId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Order:</span>
              <span className="font-medium text-gray-800">#{paymentData.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Merchant:</span>
              <span className="font-medium text-gray-800">{paymentData.merchantId}</span>
            </div>
            <div className="flex justify-between text-lg font-semibold border-t pt-3 mt-3">
              <span className="text-gray-700">Amount:</span>
              <span className="text-blue-600">₹{Number(paymentData.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
          </div>
        </div>

        {/* Scenario Buttons */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <button
            onClick={() => handlePaymentScenario('PAYMENT_SUCCESS')}
            disabled={processing}
            className="bg-green-500 hover:bg-green-600 text-white font-semibold py-3 px-4 rounded-xl transition-all duration-200 transform hover:scale-105 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            {processing ? (
              <div className="flex items-center justify-center">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Processing...
              </div>
            ) : (
              <>
                ✅ Success
              </>
            )}
          </button>

          <button
            onClick={() => handlePaymentScenario('PAYMENT_FAILED')}
            disabled={processing}
            className="bg-red-500 hover:bg-red-600 text-white font-semibold py-3 px-4 rounded-xl transition-all duration-200 transform hover:scale-105 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            ❌ Failed
          </button>

          <button
            onClick={() => handlePaymentScenario('PAYMENT_PENDING')}
            disabled={processing}
            className="bg-orange-500 hover:bg-orange-600 text-white font-semibold py-3 px-4 rounded-xl transition-all duration-200 transform hover:scale-105 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            ⏳ Pending
          </button>

          <button
            onClick={() => handlePaymentScenario('PAYMENT_CANCELLED')}
            disabled={processing}
            className="bg-gray-500 hover:bg-gray-600 text-white font-semibold py-3 px-4 rounded-xl transition-all duration-200 transform hover:scale-105 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            ⛔ Cancel
          </button>
        </div>

        {/* Disclaimer */}
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
          <div className="flex items-start">
            <div className="text-yellow-600 text-lg mr-2">⚠️</div>
            <div>
              <p className="text-sm text-yellow-800">
                <span className="font-semibold">Testing Mode:</span> This is a mock payment interface for development. 
                No real money will be charged. Select any scenario to simulate different payment outcomes.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default PhonePeMockPayment