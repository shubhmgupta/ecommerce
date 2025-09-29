import { useState } from 'react'
import * as api from '../api'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb'

export default function Register(){
  const [name,setName] = useState('')
  const [email,setEmail] = useState('')
  const [password,setPassword] = useState('')
  const { loginSuccess } = useAuth()
  const navigate = useNavigate()

  const submit = async (e) => {
    e.preventDefault()
    try{
      const res = await api.register({ name, email, password })
      loginSuccess(res.user, res.token)
      navigate('/')
    }catch(err){
      alert('Register failed')
    }
  }

  return (
    <div>
      <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Register' }]} />
      <h2>Register</h2>
      <div className="form-card">
        <form onSubmit={submit} className="grid gap-3">
          <input value={name} onChange={e=>setName(e.target.value)} placeholder="name" className="w-full" />
          <input value={email} onChange={e=>setEmail(e.target.value)} placeholder="email" className="w-full" />
          <input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="password" className="w-full" />
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded">Register</button>
            <button type="button" onClick={()=>navigate('/login')} className="px-3 py-2 border rounded">Login</button>
          </div>
        </form>
      </div>
    </div>
  )
}
