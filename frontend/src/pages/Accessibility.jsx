import React from 'react'
import { Link } from 'react-router-dom'

const Accessibility = () => {
  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-4xl mx-auto bg-white rounded-xl shadow px-6 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Accessibility Statement</h1>
        <p className="text-gray-700 mb-4">Last updated: October 5, 2025</p>

        <p className="text-gray-600 mb-4">We are committed to ensuring digital accessibility for people with disabilities. We are continually improving the user experience and applying relevant accessibility standards.</p>

        <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">Measures to support accessibility</h2>
        <ul className="list-disc list-inside text-gray-600 mb-4">
          <li>Follow WCAG 2.1 guidelines where possible.</li>
          <li>Use semantic HTML and ARIA attributes for dynamic content.</li>
          <li>Provide keyboard navigation and visible focus states.</li>
        </ul>

        <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">Feedback</h2>
        <p className="text-gray-600 mb-4">If you encounter accessibility barriers, please <Link to="/contact" className="text-orange-600 hover:text-orange-700">contact us</Link> and we'll work to address the issue.</p>
      </div>
    </div>
  )
}

export default Accessibility
