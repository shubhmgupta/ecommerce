import './App.css'
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Home from './pages/Home'
import Products from './pages/Products'
import Categories from './pages/Categories'
import ProductDetail from './pages/ProductDetail'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import OrderConfirmation from './pages/OrderConfirmation'
import Orders from './pages/Orders'
import OrderDetail from './pages/OrderDetail'
import OrderInvoice from './pages/OrderInvoice'
import Login from './pages/Login'
import Register from './pages/Register'
import Profile from './pages/Profile'
import AccountAddresses from './pages/AccountAddresses'
import Payments from './pages/Payments'

import AccountInsights from './pages/AccountInsights'
import AdminProducts from './pages/AdminProducts'
import AdminLogin from './pages/admin/AdminLogin'
import AdminLayout from './pages/admin/AdminLayout'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminProfile from './pages/admin/AdminProfile'
import AdminOrders from './pages/admin/AdminOrders'
import AdminPaymentOptions from './pages/admin/AdminPaymentOptions'
import AdminManageProductsCategories from './pages/admin/AdminManageProductsCategories'
import CategoriesPage from './pages/admin/CategoriesPage'
import CouponsPage from './pages/admin/CouponsPage'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import { AuthProvider } from './context/AuthContext'
import { CartProvider } from './context/CartContext'
import ErrorBoundary from './components/common/ErrorBoundary'

function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter>
          <InnerApp />
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  )
}

function InnerApp(){
  const location = useLocation()
  const path = location.pathname || ''
  const isAdmin = path.startsWith('/admin')
  const isAuthPage = path === '/login' || path === '/admin/login'

  function RequireAuth({ children }){
    const { user } = useAuth()
    const loc = useLocation()
    if (!user) return <Navigate to="/login" state={{ from: loc }} replace />
    return children
  }

  function RequireRole({ role, children, redirectTo = '/login' }){
    const { user } = useAuth()
    const loc = useLocation()
    if (!user) return <Navigate to={redirectTo} state={{ from: loc }} replace />
    if (role && user.role !== role) return <Navigate to="/" replace />
    return children
  }

  return (
    <div className="w-full px-0">
      <Navbar />

      {isAdmin ? (
        // Admin routes rendered full-width
        <div className="w-full">
          <Routes>
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin" element={<RequireRole role={'admin'}><AdminLayout /></RequireRole>}>
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="profile" element={<AdminProfile />} />
              <Route path="orders" element={<AdminOrders />} />
              <Route path="payment-options" element={<AdminPaymentOptions />} />
              <Route path="products" element={<AdminManageProductsCategories />} />
              <Route path="categories" element={<CategoriesPage />} />
              <Route path="coupons" element={<CouponsPage />} />
            </Route>
          </Routes>
        </div>
      ) : isAuthPage ? (
        // auth pages (login) full-width so they can use full viewport
        <div className="w-full">
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/admin/login" element={<AdminLogin />} />
          </Routes>
        </div>
      ) : (
        // public site routes centered
        <>
          <main className="app-main max-w-6xl mx-auto">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/products" element={<Products />} />
              <Route path="/categories" element={<Categories />} />
              <Route path="/products/:id" element={<ProductDetail />} />
              <Route path="/cart" element={<ErrorBoundary><Cart /></ErrorBoundary>} />
              <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
              <Route path="/order-confirmation" element={<OrderConfirmation />} />
              <Route path="/orders" element={<RequireAuth><Orders /></RequireAuth>} />
              <Route path="/orders/:id" element={<RequireAuth><OrderDetail /></RequireAuth>} />
              <Route path="/orders/:id/invoice" element={<RequireAuth><OrderInvoice /></RequireAuth>} />
              <Route path="/account" element={<RequireAuth><Profile /></RequireAuth>} />
              <Route path="/account/profile" element={<RequireAuth><Profile /></RequireAuth>} />
              <Route path="/account/addresses" element={<RequireAuth><AccountAddresses /></RequireAuth>} />
              <Route path="/payments" element={<RequireAuth><Payments /></RequireAuth>} />
              <Route path="/account/payments" element={<RequireAuth><Payments /></RequireAuth>} />

              <Route path="/account/insights" element={<RequireAuth><AccountInsights /></RequireAuth>} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
            </Routes>
          </main>
          <Footer />
        </>
      )}
    </div>
  )
}

export default App
