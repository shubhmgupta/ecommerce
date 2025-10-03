import { createContext, useContext, useState } from 'react'

const AuthContext = createContext()

export function AuthProvider({children}){
  // initialize from localStorage synchronously to avoid UI flicker on reload
  const [token, setToken] = useState(() => {
    try { return localStorage.getItem('token') || null } catch (e) { return null }
  })
  const [user, setUser] = useState(() => {
    try { const u = localStorage.getItem('user'); return u ? JSON.parse(u) : null } catch (e) { return null }
  })

  function loginSuccess(userObj, tokenStr){
    setUser(userObj)
    setToken(tokenStr)
    try {
      localStorage.setItem('token', tokenStr)
      localStorage.setItem('user', JSON.stringify(userObj))
    } catch (e) {}
  }

  // helper to login using API and return structured result
  async function login(credentials){
    try{
      const api = await import('../api')
      const res = await api.login(credentials)
      
      // Check if email verification is required
      if (res && res.email_verification_required) {
        return { 
          success: false, 
          message: res.message || 'Email verification required',
          email_verification_required: true 
        }
      }
      
      // expecting res { user, token }
      if (res && res.user && res.token){
        loginSuccess(res.user, res.token)
        return { success: true, message: res.message }
      }
      return { success: false, message: res.message || 'Invalid response from server' }
    }catch(e){
      // try to extract message(s)
      if (e && e.data){
        if (e.data.email_verification_required) {
          return { 
            success: false, 
            message: e.data.message || 'Email verification required',
            email_verification_required: true 
          }
        }
        if (e.data.errors) return { success: false, message: Object.values(e.data.errors).flat().join(' ') }
        if (e.data.message) return { success: false, message: e.data.message }
      }
      return { success: false, message: e.message || 'Login failed' }
    }
  }

  async function logout(){
    try {
      const api = await import('../api')
      await api.logout()
    } catch (e) {
      console.error('Logout API call failed:', e)
    }
    
    setUser(null)
    setToken(null)
    try {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
    } catch (e) {}
  }

  return <AuthContext.Provider value={{user,token,loginSuccess,login,logout}}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
export const AuthConsumer = AuthContext.Consumer
