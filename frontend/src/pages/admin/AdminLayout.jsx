import React from 'react'
import { Outlet, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function AdminLayout(){
  const { user, logout } = useAuth()
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="p-6">
        <Outlet />
      </div>
    </div>
  )
}
