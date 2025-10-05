import React from 'react'
import { Link } from 'react-router-dom'

const Terms = () => {
  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-4xl mx-auto bg-white rounded-xl shadow px-6 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Terms of Service</h1>
        <p className="text-gray-700 mb-4">Last updated: October 5, 2025</p>

        <p className="text-gray-600 mb-4">Welcome to DesiMart. By using our site you agree to these terms which govern your use of our platform, sales policies, and dispute resolution.</p>

        <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">Ordering</h2>
        <p className="text-gray-600 mb-4">When you place an order, you'll receive a confirmation email. Prices are subject to change until payment is completed.</p>

        <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">Liability</h2>
        <p className="text-gray-600 mb-4">We are not liable for indirect or consequential losses. Our liability for direct losses is limited to the purchase price of the products.</p>

        <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">Contact</h2>
        <p className="text-gray-600">If you have questions about these terms, please <Link to="/contact" className="text-orange-600 hover:text-orange-700">contact us</Link>.</p>
      </div>
    </div>
  )
}

export default Terms
