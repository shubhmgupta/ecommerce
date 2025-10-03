// Example Router setup for React frontend
// Add this to your main App.jsx or router configuration

import { BrowserRouter, Routes, Route } from 'react-router-dom'
import PhonePeMockPayment from './pages/PhonePeMockPayment'
import PaymentSuccess from './pages/PaymentSuccess'
import PaymentFailed from './pages/PaymentFailed'
// ... other imports

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* ... other routes */}
        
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