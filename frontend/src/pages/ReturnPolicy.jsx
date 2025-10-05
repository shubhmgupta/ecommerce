import React from 'react'
import { Link } from 'react-router-dom'

const ReturnPolicy = () => {
  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-4xl mx-auto bg-white rounded-xl shadow px-6 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Return Policy</h1>
        <p className="text-gray-600 mb-4">Last updated: October 5, 2025</p>

        <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">Overview</h2>
        <p className="text-gray-600 mb-4">We only accept returns for items that are damaged during shipping or are materially different from the product description. For all other reasons (change of mind, incorrect size, etc.), we currently do not offer returns.</p>

        <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">How to report a damaged item</h2>
        <ol className="list-decimal list-inside text-gray-600 mb-4">
          <li>Keep the original packaging and any tags.</li>
          <li>Take clear photos of the damaged product and the packaging.</li>
          <li>Contact our support team within 48 hours of delivery via the <Link to="/contact" className="text-orange-600 hover:text-orange-700">Contact</Link> page with your order number and photos.</li>
          <li>Once we verify the claim, we'll offer a replacement or refund at our discretion.</li>
        </ol>

        <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">Exceptions</h2>
        <p className="text-gray-600 mb-4">Certain categories (perishables, personal care) may not be eligible for returns even if damaged — we will indicate this on the product page where applicable.</p>

        <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">Contact</h2>
        <p className="text-gray-600">Need help? <Link to="/contact" className="text-orange-600 hover:text-orange-700">Reach out</Link> and include your order number and photos.</p>
      </div>
    </div>
  )
}

export default ReturnPolicy
