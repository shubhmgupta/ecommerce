import React from 'react'

export default function Button({ children, variant = 'primary', size = 'md', className = '', href, onClick, type, disabled, ...rest }){
  const base = 'inline-flex items-center justify-center font-semibold rounded-lg transition-colors duration-200'
  const sizes = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-sm',
    lg: 'px-6 py-3 text-base'
  }
  const variants = {
    primary: 'bg-orange-500 hover:bg-orange-600 text-white',
    secondary: 'bg-white text-orange-600 border border-orange-500 hover:bg-orange-50',
    danger: 'bg-red-500 hover:bg-red-600 text-white',
    ghost: 'bg-transparent text-orange-600 hover:text-orange-700'
  }

  const classes = [base, sizes[size] || sizes.md, variants[variant] || variants.primary, className].filter(Boolean).join(' ')

  if (href) {
    return (
      <a href={href} className={classes} onClick={onClick} {...rest}>{children}</a>
    )
  }
  return (
    <button type={type || 'button'} className={classes} onClick={onClick} disabled={disabled} {...rest}>{children}</button>
  )
}
