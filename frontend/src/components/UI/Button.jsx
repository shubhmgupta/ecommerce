import React from 'react'

export default function Button({
  children,
  type = 'button',
  onClick,
  disabled = false,
  loading = false,
  className = '',
  variant = 'primary', // primary, secondary, outline, danger
  size = 'md' // sm, md
}){
  const base = 'inline-flex items-center justify-center font-medium rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2';

  const sizes = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-3 py-1.5 text-sm'
  };

  const variants = {
    primary: 'bg-indigo-600 text-white hover:bg-indigo-700 focus:ring-indigo-500',
    secondary: 'bg-gray-100 text-gray-700 hover:bg-gray-200 focus:ring-gray-300',
    outline: 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 focus:ring-gray-300',
    danger: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500'
  };

  const classes = [
    base,
    sizes[size] || sizes.md,
    variants[variant] || variants.primary,
    disabled || loading ? 'opacity-60 cursor-not-allowed' : 'hover:shadow-sm',
    className
  ].join(' ');

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={classes}
    >
      {loading ? 'Loading...' : children}
    </button>
  )
}
