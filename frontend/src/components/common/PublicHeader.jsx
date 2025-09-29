import React from 'react'
import { Link } from 'react-router-dom'

export default function PublicHeader(){
  return (
    <header className="w-full bg-white shadow">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3">
          <div className="h-8 w-8 bg-indigo-600 text-white rounded flex items-center justify-center font-bold">E</div>
          <span className="hidden sm:inline text-lg font-semibold text-gray-800">Anpurna Vision</span>
        </Link>
      </div>
    </header>
  )
}
