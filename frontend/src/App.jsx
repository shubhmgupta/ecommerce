import './App.css'
import React, { Suspense } from 'react'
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
import PaymentSuccess from './pages/PaymentSuccess'
import PaymentFailed from './pages/PaymentFailed'
import EmailVerification from './pages/EmailVerification'
import EmailVerify from './pages/EmailVerify'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import PhonePeMockPayment from './pages/PhonePeMockPayment'
import SearchPage from './pages/SearchPage'
import CategoryDetail from './pages/CategoryDetail'
import Privacy from './pages/Privacy'
import Terms from './pages/Terms'
import ReturnPolicy from './pages/ReturnPolicy'
import Cookies from './pages/Cookies'
import Accessibility from './pages/Accessibility'

import AccountInsights from './pages/AccountInsights'
import AdminLogin from './pages/admin/AdminLogin'
import AdminLayout from './pages/admin/AdminLayout'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminProfile from './pages/admin/AdminProfile'
import AdminOrders from './pages/admin/AdminOrders'
import AdminPaymentOptions from './pages/admin/AdminPaymentOptions'
import AdminManageProductsCategories from './pages/admin/AdminManageProductsCategories'
import CouponsPage from './pages/admin/CouponsPage'

// Lazy load admin components for better performance
const AdminProducts = React.lazy(() => import('./pages/admin/AdminProducts'))
const AdminCategories = React.lazy(() => import('./pages/admin/AdminCategories'))
const AdminBanners = React.lazy(() => import('./pages/admin/AdminBanners'))
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import { AuthProvider } from './context/AuthContext'
import { CartProvider } from './context/CartContext'
import ErrorBoundary from './components/common/ErrorBoundary'
import ScrollToTop from './components/common/ScrollToTop'

function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter
          future={{
            v7_startTransition: true,
            v7_relativeSplatPath: true
          }}
        >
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
  const isAuthPage = path === '/login' || path === '/admin/login' || path === '/register' || path === '/forgot-password' || path === '/reset-password' || path === '/email-verification' || path.startsWith('/email/verify') || path.startsWith('/payment/phonepe/mock')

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
      <ScrollToTop />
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
              <Route path="products" element={
                <Suspense fallback={<div className="p-6 flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div><span className="ml-2">Loading products...</span></div>}>
                  <AdminProducts />
                </Suspense>
              } />
              <Route path="categories" element={
                <Suspense fallback={<div className="p-6 flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div><span className="ml-2">Loading categories...</span></div>}>
                  <AdminCategories />
                </Suspense>
              } />
              <Route path="banners" element={
                <Suspense fallback={<div className="p-6">Loading banners...</div>}>
                  <AdminBanners />
                </Suspense>
              } />
              <Route path="coupons" element={<CouponsPage />} />
            </Route>
          </Routes>
        </div>
      ) : isAuthPage ? (
        // auth pages (login) full-width so they can use full viewport
        <div className="w-full">
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/email-verification" element={<EmailVerification />} />
            <Route path="/email/verify/:id/:hash" element={<EmailVerify />} />
            <Route path="/payment/phonepe/mock/:transactionId" element={<PhonePeMockPayment />} />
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
              <Route path="/categories/:slug" element={<CategoryDetail />} />
              <Route path="/category/:slug" element={<CategoryDetail />} />
              <Route path="/search" element={<SearchPage />} />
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
              <Route path="/payment/success" element={<PaymentSuccess />} />
              <Route path="/payment/failed" element={<PaymentFailed />} />
              <Route path="/payment/phonepe/mock/:transactionId" element={<PhonePeMockPayment />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/return-policy" element={<ReturnPolicy />} />
              <Route path="/cookies" element={<Cookies />} />
              <Route path="/accessibility" element={<Accessibility />} />
              <Route path="/returns" element={<Navigate to="/return-policy" replace />} />
            </Routes>
          </main>
          <Footer />
        </>
      )}
    </div>
  )
}

export default App
