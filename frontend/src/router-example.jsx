// Example Router setup for React frontend
// Add this to your main App.jsx or router configuration

import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import EmailVerification from './pages/EmailVerification'
import EmailVerify from './pages/EmailVerify'
import PhonePeMockPayment from './pages/PhonePeMockPayment'
import PaymentSuccess from './pages/PaymentSuccess'
import PaymentFailed from './pages/PaymentFailed'
// ... other imports

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Authentication Routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/email-verification" element={<EmailVerification />} />
        <Route path="/email/verify/:id/:hash" element={<EmailVerify />} />
        
        {/* PhonePe Mock Payment Route */}
        <Route path="/payment/phonepe/mock/:transactionId" element={<PhonePeMockPayment />} />
        
        {/* Payment Result Routes */}
        <Route path="/payment/success" element={<PaymentSuccess />} />
        <Route path="/payment/failed" element={<PaymentFailed />} />
        
        {/* ... other routes */}
      </Routes>
    </BrowserRouter>
  )
}

export default App