import React, { useState } from 'react'
import * as api from '../../api'
import { useAuth } from '../../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'

export default function AdminLogin(){
  const [email,setEmail] = useState('')
  const [password,setPassword] = useState('')
  const { loginSuccess } = useAuth()
  const navigate = useNavigate()

  const submit = async (e) => {
    e.preventDefault()
    try{
      const res = await api.login({ email, password })
      loginSuccess(res.user, res.token)
      toast.success('Admin login successful')
      navigate('/admin/dashboard')
    }catch(err){
      if (err && err.data) {
        if (err.data.errors) {
          toast.error(Object.values(err.data.errors).flat().join(' '))
        } else if (err.data.message) {
          toast.error(err.data.message)
        } else {
          toast.error('Login failed')
        }
      } else {
        toast.error('Login failed')
      }
    }
  }

  return (
    <div className="max-w-md mx-auto">
      <h2 className="text-2xl font-semibold mb-4">Admin Login</h2>
      <form onSubmit={submit} className="grid gap-3 bg-white p-4 rounded shadow">
        <input value={email} onChange={e=>setEmail(e.target.value)} placeholder="email" className="w-full p-2 border rounded" />
        <input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="password" className="w-full p-2 border rounded" />
        <div className="flex gap-2">
          <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded">Login</button>
        </div>
      </form>
    </div>
  )
}
