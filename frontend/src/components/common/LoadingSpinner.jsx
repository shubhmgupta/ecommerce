import React from 'react'

export default function LoadingSpinner({ size = 'medium', text }){
  const dim = size === 'large' ? 'w-12 h-12' : size === 'small' ? 'w-4 h-4' : 'w-8 h-8'
  return (
    <div className="flex flex-col items-center">
      <svg className={`${dim} animate-spin text-gray-500`} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25"></circle>
        <path d="M4 12a8 8 0 018-8" className="opacity-75" stroke="currentColor" strokeWidth="4" strokeLinecap="round"></path>
      </svg>
      {text && <div className="mt-2 text-sm text-gray-600">{text}</div>}
    </div>
  )
}
