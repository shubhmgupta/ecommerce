import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
// small inline SVG icons (avoid extra dependency)
const IconMenu = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
const IconX = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 6l12 12M6 18L18 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
const IconSearch = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M21 21l-4.35-4.35" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="11" cy="11" r="6" stroke="currentColor" strokeWidth="2" />
  </svg>
)
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { ShoppingCart } from 'lucide-react'

export default function Navbar() {
  const { user, logout } = useAuth()
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const navigate = useNavigate()

  const handleSearch = (e) => {
    e.preventDefault()
    if (search.trim()) {
      navigate(`/search?search=${encodeURIComponent(search.trim())}`)
      setIsOpen(false)
    }
  }

  return (
    <header className="bg-white shadow sticky top-0 z-50 w-full">
      <div className="w-full px-4 py-3 flex items-center justify-between gap-4">
        {/* left: logo and mobile menu button */}
        <div className="flex items-center gap-3">
          <button
            className="md:hidden p-2 rounded-md text-gray-700 hover:bg-gray-100"
            onClick={() => setIsOpen(true)}
            aria-label="Open menu"
          >
            <IconMenu size={20} />
          </button>

          <Link to="/" className="flex items-center gap-3" onClick={() => setIsOpen(false)}>
            <div className="h-8 w-8 bg-indigo-600 text-white rounded flex items-center justify-center font-bold">E</div>
            <span className="text-lg font-semibold text-gray-800">Anpurna Vision</span>
          </Link>
        </div>

        {/* center: search (hidden on small) */}
        <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-xl mx-4">
          <div className="relative w-full">
            <input
              type="text"
              placeholder="Search products or categories..."
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"><IconSearch size={18} /></span>
          </div>
        </form>

        {/* right: nav links / auth */}
        <div className="hidden md:flex items-center gap-4">
          {user && user.role === 'admin' ? (
            <nav className="flex items-center gap-5">
              <Link to="/admin" className="text-gray-700 hover:text-indigo-600 font-medium">Dashboard</Link>
              <Link to="/admin/products" className="text-gray-700 hover:text-indigo-600">Products</Link>
              <Link to="/admin/categories" className="text-gray-700 hover:text-indigo-600">Categories</Link>
              <Link to="/admin/orders" className="text-gray-700 hover:text-indigo-600">Orders</Link>
              <Link to="/admin/webhooks" className="text-gray-700 hover:text-indigo-600">Webhooks</Link>
            </nav>
          ) : (
            <nav className="flex items-center gap-5">
              <Link to="/" className="text-gray-700 hover:text-indigo-600">Home</Link>
              <Link to="/categories" className="text-gray-700 hover:text-indigo-600">Categories</Link>
              {/* Cart icon with aggregated count badge */}
              <CartNav />
            </nav>
          )}

          {user ? (
            <div className="relative">
              <ProfileMenu user={user} onLogout={logout} />
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login" className="px-3 py-1 bg-indigo-600 text-white rounded">Login</Link>
              <Link to="/register" className="px-3 py-1 border border-indigo-600 text-indigo-600 rounded">Register</Link>
            </div>
          )}
        </div>

        {/* mobile cart button */}
        <div className="md:hidden">
          <CartNav />
        </div>
      </div>

      {/* Mobile slide-over */}
      <div className={`fixed inset-0 z-40 md:hidden transition-transform ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`} aria-hidden={!isOpen}>
        <div className={`fixed inset-0 bg-black bg-opacity-40 transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0'}`} onClick={() => setIsOpen(false)}></div>

        <aside className={`fixed left-0 top-0 h-full w-72 bg-white shadow-lg transform transition-transform ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="p-4 border-b flex items-center justify-between">
            <Link to="/" className="text-lg font-semibold text-gray-800" onClick={() => setIsOpen(false)}>Anpurna Vision</Link>
            <button onClick={() => setIsOpen(false)} className="p-1 rounded-md text-gray-700">
              <IconX size={20} />
            </button>
          </div>

          <div className="p-4 border-b">
            <form onSubmit={handleSearch} className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  id="mobile-search"
                  type="text"
                  placeholder="Search..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"><IconSearch size={18} /></span>
              </div>
              <button type="submit" className="px-3 py-2 bg-indigo-600 text-white rounded">Search</button>
            </form>
          </div>

          <nav className="p-4 space-y-2">
            {user && user.role === 'admin' ? (
              <>
                <Link to="/admin" onClick={() => setIsOpen(false)} className="block px-3 py-2 rounded hover:bg-gray-100">Dashboard</Link>
                <Link to="/admin/products" onClick={() => setIsOpen(false)} className="block px-3 py-2 rounded hover:bg-gray-100">Products</Link>
                <Link to="/admin/categories" onClick={() => setIsOpen(false)} className="block px-3 py-2 rounded hover:bg-gray-100">Categories</Link>
                <Link to="/admin/orders" onClick={() => setIsOpen(false)} className="block px-3 py-2 rounded hover:bg-gray-100">Orders</Link>
                <Link to="/admin/webhooks" onClick={() => setIsOpen(false)} className="block px-3 py-2 rounded hover:bg-gray-100">Webhooks</Link>
              </>
            ) : (
              <>
                <Link to="/" onClick={() => setIsOpen(false)} className="block px-3 py-2 rounded hover:bg-gray-100">Home</Link>
                <Link to="/categories" onClick={() => setIsOpen(false)} className="block px-3 py-2 rounded hover:bg-gray-100">Categories</Link>
                <Link to="/cart" onClick={() => setIsOpen(false)} className="block px-3 py-2 rounded hover:bg-gray-100">Cart</Link>
              </>
            )}
          </nav>

          <div className="p-4 border-t">
            {user ? (
              <>
                <div className="text-gray-700 mb-2">Signed in as <span className="font-medium">{user.name}</span></div>
                <button onClick={() => { logout(); setIsOpen(false) }} className="w-full px-4 py-2 bg-red-500 text-white rounded">Logout</button>
              </>
            ) : (
              <>
                <Link to="/login" onClick={() => setIsOpen(false)} className="block w-full text-center px-4 py-2 bg-indigo-600 text-white rounded mb-2">Login</Link>
                <Link to="/register" onClick={() => setIsOpen(false)} className="block w-full text-center px-4 py-2 border border-indigo-600 text-indigo-600 rounded">Register</Link>
              </>
            )}
          </div>
        </aside>
      </div>
    </header>
  )
}

function CartNav(){
  const { cart } = useCart()
  const totalQty = (cart && cart.items) ? cart.items.reduce((s,it)=>s + (it.qty || it.quantity || 0), 0) : 0
  return (
    <Link to="/cart" className="relative flex items-center gap-2 p-2 rounded-md text-gray-700 hover:text-indigo-600 transition-colors">
      <div className="relative">
        <ShoppingCart size={20} />
        {totalQty > 0 && (
          <span className="absolute -top-2 -right-2 bg-red-600 text-white text-xs min-w-[20px] h-5 rounded-full flex items-center justify-center px-1 font-medium shadow-sm">
            {totalQty > 99 ? '99+' : totalQty}
          </span>
        )}
      </div>
      <span className="hidden md:inline text-sm font-medium">Cart</span>
    </Link>
  )
}

function ProfileMenu({ user, onLogout }){
  const [open, setOpen] = useState(false)

  // close on outside click
  React.useEffect(()=>{
    const h = (e)=>{
      const tgt = e.target
      if (!tgt) return
      const root = document.getElementById('profile-menu-root')
      if (!root) return
      if (!root.contains(tgt)) setOpen(false)
    }
    document.addEventListener('click', h)
    return ()=> document.removeEventListener('click', h)
  }, [])

  const displayName = user?.name || user?.full_name || user?.email || 'Account'

  return (
    <div id="profile-menu-root" className="relative">
      <button onClick={()=>setOpen(v=>!v)} className="flex items-center gap-2 px-3 py-1 rounded hover:bg-gray-100 focus:outline-none">
        <div className="w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center font-semibold">{(user && user.name && user.name[0]) ? user.name[0].toUpperCase() : 'A'}</div>
        <span className="hidden sm:inline text-sm text-gray-700">{displayName}</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-200 rounded shadow-lg z-50">
          <Link to="/account" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">Profile</Link>
          <Link to="/account/addresses" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">Addresses</Link>
          <Link to="/orders" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">Orders</Link>
          <div className="border-t" />
          <button onClick={()=>{ setOpen(false); onLogout && onLogout() }} className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50">Logout</button>
        </div>
      )}
    </div>
  )
}
