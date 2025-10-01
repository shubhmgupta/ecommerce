import { Link } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb'
import { useAuth } from '../context/AuthContext'

export default function Profile(){
  const { user } = useAuth()

  const displayName = user?.name || user?.full_name || user?.username || user?.email || 'Account'
  const email = user?.email || ''

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Profile' }]} />

        <div className="bg-white rounded-xl shadow-sm p-6 mt-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{displayName}</h1>
              {email && <div className="text-sm text-gray-600">{email}</div>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
            <Link to="/account/addresses" className="block p-4 border border-gray-200 rounded-lg hover:shadow-md transition-shadow bg-white">
              <div className="text-sm font-medium text-gray-900">Addresses</div>
              <div className="text-xs text-gray-600 mt-1">Manage your shipping and billing addresses</div>
            </Link>

            <Link to="/orders" className="block p-4 border border-gray-200 rounded-lg hover:shadow-md transition-shadow bg-white">
              <div className="text-sm font-medium text-gray-900">Orders</div>
              <div className="text-xs text-gray-600 mt-1">View your order history and track shipments</div>
            </Link>

            <Link to="/account/profile" className="block p-4 border border-gray-200 rounded-lg hover:shadow-md transition-shadow bg-white">
              <div className="text-sm font-medium text-gray-900">Update profile</div>
              <div className="text-xs text-gray-600 mt-1">Edit your name, email and phone</div>
            </Link>
          </div>

          <div className="mt-6 text-sm text-gray-500">
            You can manage account settings, addresses and view orders from here. If you need to change your password or connected accounts, visit the profile settings.
          </div>
        </div>
      </div>
    </div>
  )
}
