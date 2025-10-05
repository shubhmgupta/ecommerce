import React from 'react'
import { Link } from 'react-router-dom'

const Cookies = () => {
  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-4xl mx-auto bg-white rounded-xl shadow px-6 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Cookie Policy</h1>
        <p className="text-gray-700 mb-4">Last updated: October 5, 2025</p>

        <p className="text-gray-600 mb-4">We use cookies and similar tracking technologies to provide and improve our services, understand site usage, and personalize content. By using our site you consent to the use of cookies as described in this policy.</p>

        <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">What are cookies?</h2>
        <p className="text-gray-600 mb-4">Cookies are small text files stored on your device when you visit a website. They help us remember your preferences and improve your experience.</p>

        <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">Types of cookies we use</h2>
        <ul className="list-disc list-inside text-gray-600 mb-4">
          <li>Essential cookies: required for the site to function (e.g., session cookies).</li>
          <li>Performance cookies: help us analyze site usage to improve performance.</li>
          <li>Functional cookies: remember preferences like language or currency.</li>
          <li>Advertising cookies: used to show relevant ads (third-party).</li>
        </ul>

        <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">Managing cookies</h2>
        <p className="text-gray-600 mb-4">You can disable cookies via your browser settings, but some features may stop working. For privacy requests, visit our <Link to="/privacy" className="text-orange-600 hover:text-orange-700">Privacy Policy</Link>.</p>

        <h2 className="text-lg font-semibold text-gray-900 mt-6 mb-2">Contact</h2>
        <p className="text-gray-600">Questions? <Link to="/contact" className="text-orange-600 hover:text-orange-700">Contact us</Link>.</p>
      </div>
    </div>
  )
}

export default Cookies
