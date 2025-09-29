import React from 'react'

export default function Modal({ title, children, onClose, size = 'medium', isOpen = true, showFooter = true }){
  if (!isOpen) return null
  const sizeClass = size === 'large' ? 'max-w-4xl' : size === 'small' ? 'max-w-md' : size === 'full' ? 'max-w-full' : 'max-w-2xl'
  const mxClass = size === 'full' ? 'mx-0' : 'mx-4'

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16">
      <div className="fixed inset-0 bg-black opacity-40 z-40 pointer-events-auto" onClick={onClose}></div>
      <div className={`relative z-50 pointer-events-auto bg-white rounded-md shadow-lg w-full ${sizeClass} ${mxClass} overflow-hidden`}>
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <h3 className="text-lg font-medium">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="text-gray-600 hover:text-gray-900 p-1 rounded-full">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="p-6 max-h-[85vh] overflow-y-auto"> 
          {children}
        </div>
      </div>
    </div>
  )
}
