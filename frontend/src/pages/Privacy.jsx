import React from 'react'
import { Link } from 'react-router-dom'

const Privacy = () => {
  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-4xl mx-auto bg-white rounded-xl shadow px-6 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Privacy Policy</h1>
        <p className="text-gray-700 mb-4">Last updated: October 5, 2025</p>

        <p className="text-gray-600 mb-4">We respect your privacy. This page explains what information we collect, why we collect it, and how you can manage your data. We collect the minimum necessary data to process orders, provide customer support, and improve our services.</p>

        <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">Information we collect</h2>
        <ul className="list-disc list-inside text-gray-600 mb-4">
          <li>Account information (name, email, phone)</li>
          <li>Shipping and billing addresses</li>
          <li>Order and transaction history</li>
          <li>Usage data and cookies for improving our site</li>
        </ul>

        <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">How we use your data</h2>
        <p className="text-gray-600 mb-4">We use your data to fulfil orders, process payments, communicate about your orders, and for analytics to improve the shopping experience.</p>

        <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">Contact</h2>
        <p className="text-gray-600">If you have questions about your personal data or want to request deletion, please <Link to="/contact" className="text-orange-600 hover:text-orange-700">contact us</Link>.</p>
      </div>
    </div>
  )
}

export default Privacy
