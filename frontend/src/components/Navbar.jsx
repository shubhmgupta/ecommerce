import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Menu, Search, ShoppingCart, User, MapPin, Package, LogOut, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'

export default function Navbar() {
  const { user, logout } = useAuth()
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const navigate = useNavigate()
  const isAdmin = user?.role === 'admin'

  const mainLinks = useMemo(() => {
    if (isAdmin) {
      return [
        { to: '/admin', label: 'Dashboard' },
        { to: '/admin/products', label: 'Products' },
        { to: '/admin/categories', label: 'Categories' },
        { to: '/admin/orders', label: 'Orders' },
        { to: '/admin/payment-options', label: 'Payment Options' },
        { to: '/admin/webhooks', label: 'Webhooks' },
      ]
    }

    return [
      { to: '/', label: 'Home', end: true },
      { to: '/products', label: 'Shop' },
      { to: '/categories', label: 'Categories' },
    ]
  }, [isAdmin])

  const desktopAccountLinks = useMemo(() => {
    if (!user || isAdmin) {
      return []
    }

    return [
      { to: '/account', label: 'Account', end: true },
      { to: '/account/addresses', label: 'Addresses' },
      { to: '/orders', label: 'Orders' },
    ]
  }, [user, isAdmin])

  const desktopLinks = useMemo(() => {
    if (isAdmin) {
      return mainLinks
    }

    const combined = [...mainLinks]

    desktopAccountLinks.forEach((link) => {
      if (!combined.some((existing) => existing.to === link.to)) {
        combined.push(link)
      }
    })

    return combined
  }, [isAdmin, mainLinks, desktopAccountLinks])

  const accountMenuLinks = useMemo(() => (
    [
      { to: '/account', label: 'Account overview', icon: User },
      { to: '/account/addresses', label: 'Saved addresses', icon: MapPin },
      { to: '/orders', label: 'Orders & returns', icon: Package },
    ]
  ), [])

  const handleSearch = (e) => {
    e.preventDefault()
    const trimmed = search.trim()
    if (trimmed) {
      navigate(`/search?search=${encodeURIComponent(trimmed)}`)
      setIsOpen(false)
    }
  }

  const handleLogout = () => {
    if (typeof logout === 'function') {
      Promise.resolve(logout()).finally(() => setIsOpen(false))
    } else {
      setIsOpen(false)
    }
  }

  const closeMenu = () => setIsOpen(false)
  const mainSectionTitle = isAdmin ? 'Admin shortcuts' : 'Browse'

  return (
    <header className="bg-white shadow-sm sticky top-0 z-50 w-full">
      <div className="w-full px-4 py-3 flex flex-wrap items-center gap-3 md:gap-4">
        <div className="flex items-center gap-3">
          <button
            className="md:hidden p-2 rounded-md text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            onClick={() => setIsOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={20} />
          </button>
          <Link to="/" className="text-lg font-semibold text-gray-900 md:hidden" aria-label="Go to homepage">
            Anpurna Vision
          </Link>
        </div>

        <form
          onSubmit={handleSearch}
          className="order-3 w-full md:order-none md:flex-1 md:max-w-xl lg:order-2 lg:max-w-2xl"
          role="search"
          aria-label="Search products"
        >
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
            <input
              type="search"
              placeholder="Search products or categories..."
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </form>
        <div className="order-2 ml-auto flex items-center gap-4 md:gap-5 lg:order-3">
          <nav
            className="hidden lg:flex items-center gap-5 text-sm font-medium lg:pl-6 lg:border-l lg:border-gray-200"
            aria-label={isAdmin ? 'Admin navigation' : 'Primary navigation'}
          >
            {desktopLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) => `transition-colors ${isActive ? 'text-indigo-600' : 'text-gray-600 hover:text-indigo-600'}`}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2 md:gap-3">
            <div className="md:hidden">
              {user ? (
                <Link
                  to="/account"
                  className="p-2 rounded-md text-gray-700 hover:bg-gray-100 transition-colors"
                  aria-label="Account"
                  onClick={closeMenu}
                >
                  <User size={20} />
                </Link>
              ) : (
                <Link
                  to="/login"
                  className="p-2 rounded-md text-gray-700 hover:bg-gray-100 transition-colors"
                  aria-label="Sign in"
                  onClick={closeMenu}
                >
                  <User size={20} />
                </Link>
              )}
            </div>
            <div className="hidden md:flex items-center gap-2">
              {user ? (
                <ProfileMenu user={user} links={accountMenuLinks} onLogout={handleLogout} />
              ) : (
                <div className="flex items-center gap-2">
                  <Link to="/login" className="px-3 py-1.5 text-sm font-medium bg-indigo-600 text-white rounded-md">Login</Link>
                  <Link to="/register" className="px-3 py-1.5 text-sm font-medium border border-indigo-600 text-indigo-600 rounded-md">Register</Link>
                </div>
              )}
            </div>
            <CartNav className="md:p-0" showLabel={false} onNavigate={closeMenu} />
            <Link
              to="/"
              className="hidden md:flex items-center gap-2 text-base font-semibold text-gray-900 hover:text-indigo-600 transition-colors"
              aria-label="Go to homepage"
            >
              <span>Anpurna Vision</span>
            </Link>
          </div>
        </div>
      </div>

      <div className={`fixed inset-0 z-40 md:hidden ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`} aria-hidden={!isOpen}>
        <div
          className={`fixed inset-0 bg-black bg-opacity-40 transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0'}`}
          onClick={closeMenu}
        />

        <aside className={`fixed left-0 top-0 flex h-full w-72 flex-col bg-white shadow-xl transition-transform duration-200 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`} aria-label="Mobile navigation drawer">
          <div className="p-4 border-b flex items-center justify-between">
            <div>
              <Link to="/" onClick={closeMenu} className="text-lg font-semibold text-gray-900">
                Anpurna Vision
              </Link>
              {user && (
                <div className="text-xs text-gray-500 mt-1">Signed in as <span className="font-medium">{user.name || user.email}</span></div>
              )}
            </div>
            <button
              onClick={closeMenu}
              className="p-2 rounded-md text-gray-600 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              aria-label="Close navigation menu"
            >
              <X size={18} />
            </button>
          </div>

          <div className="p-4 border-b">
            <form onSubmit={handleSearch} className="flex items-center gap-2" role="search" aria-label="Search products">
              <div className="relative flex-1">
                <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                <input
                  id="mobile-search"
                  type="search"
                  placeholder="Search products..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <button type="submit" className="px-3 py-2 rounded-md bg-indigo-600 text-white text-sm font-semibold">Search</button>
            </form>
          </div>

          <nav className="flex-1 overflow-y-auto">
            <NavSection title={mainSectionTitle} links={mainLinks} onNavigate={closeMenu} />
            {!isAdmin && user && (
              <NavSection title="Your account" links={accountMenuLinks} onNavigate={closeMenu} />
            )}
          </nav>

          <div className="p-4 border-t space-y-2">
            {user ? (
              <>
                <Link
                  to="/account"
                  className="block w-full text-center px-4 py-2 rounded-md bg-gray-100 text-sm font-medium text-gray-700 hover:bg-gray-200"
                  onClick={closeMenu}
                >
                  Account overview
                </Link>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-red-500 text-white text-sm font-semibold"
                >
                  <LogOut size={16} />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" onClick={closeMenu} className="block w-full text-center px-4 py-2 rounded-md bg-indigo-600 text-white text-sm font-semibold">Login</Link>
                <Link to="/register" onClick={closeMenu} className="block w-full text-center px-4 py-2 rounded-md border border-indigo-600 text-indigo-600 text-sm font-semibold">Create account</Link>
              </>
            )}
          </div>
        </aside>
      </div>
    </header>
  )
}

function CartNav({ className = '', showLabel = true, onNavigate }) {
  const { cart } = useCart()
  const totalQty = (cart && cart.items) ? cart.items.reduce((sum, item) => sum + (item.qty || item.quantity || 0), 0) : 0

  return (
    <Link
      to="/cart"
      onClick={() => { if (typeof onNavigate === 'function') onNavigate() }}
      className={`relative flex items-center gap-2 p-2 rounded-md text-gray-700 hover:text-indigo-600 transition-colors ${className}`.trim()}
      aria-label="View cart"
    >
      <div className="relative">
        <ShoppingCart size={20} />
        {totalQty > 0 && (
          <span className="absolute -top-2 -right-2 bg-red-600 text-white text-xs min-w-[20px] h-5 rounded-full flex items-center justify-center px-1 font-medium shadow-sm">
            {totalQty > 99 ? '99+' : totalQty}
          </span>
        )}
      </div>
      {showLabel && <span className="hidden md:inline text-sm font-medium">Cart</span>}
    </Link>
  )
}

function ProfileMenu({ user, onLogout, links = [] }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    const handleClick = (event) => {
      if (!containerRef.current) return
      if (!containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const displayName = user?.name || user?.full_name || user?.username || user?.email || 'Account'
  const initials = displayName ? displayName.charAt(0).toUpperCase() : 'A'

  const handleNavigate = () => setOpen(false)

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-md hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <div className="w-9 h-9 bg-indigo-600 text-white rounded-full flex items-center justify-center font-semibold text-sm">
          {initials}
        </div>
        <span className="hidden lg:inline text-sm text-gray-700 font-medium">{displayName}</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-60 rounded-xl border border-gray-200 bg-white shadow-lg z-50 py-2">
          <div className="px-4 pb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Your account</div>
          <div className="py-1">
            {links.map((link) => {
              const Icon = link.icon
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  onClick={handleNavigate}
                >
                  {Icon && <Icon size={16} className="text-gray-400" aria-hidden="true" />}
                  <span>{link.label}</span>
                </Link>
              )
            })}
          </div>
          <div className="border-t my-1" />
          <button
            onClick={() => { setOpen(false); if (typeof onLogout === 'function') onLogout() }}
            className="flex w-full items-center gap-2 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      )}
    </div>
  )
}

function NavSection({ title, links = [], onNavigate }) {
  if (!links.length) return null

  return (
    <div className="px-4 py-3 border-b last:border-b-0">
      <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">{title}</div>
      <div className="space-y-1">
        {links.map((link) => {
          const Icon = link.icon
          return (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => `flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${isActive ? 'bg-indigo-50 text-indigo-600' : 'text-gray-700 hover:bg-gray-100'}`}
              onClick={() => { if (typeof onNavigate === 'function') onNavigate() }}
            >
              {Icon && <Icon size={16} className="text-gray-400" aria-hidden="true" />}
              <span>{link.label}</span>
            </NavLink>
          )
        })}
      </div>
    </div>
  )
}
