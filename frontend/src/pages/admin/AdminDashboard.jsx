import React from 'react'

export default function AdminDashboard(){
  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Dashboard</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded shadow">Categories<br/><span className="text-2xl font-semibold">--</span></div>
        <div className="p-4 bg-white rounded shadow">Products<br/><span className="text-2xl font-semibold">--</span></div>
        <div className="p-4 bg-white rounded shadow">Orders<br/><span className="text-2xl font-semibold">--</span></div>
        <div className="p-4 bg-white rounded shadow">Revenue<br/><span className="text-2xl font-semibold">--</span></div>
      </div>

      <div className="mt-6 bg-white p-4 rounded shadow">
        <h2 className="font-semibold">Recent Orders</h2>
        <div className="text-gray-500">(order list placeholder)</div>
      </div>
    </div>
  )
}
