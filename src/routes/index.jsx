import { createFileRoute, useNavigate, redirect } from '@tanstack/react-router'
import { useState } from 'react'
import '../index.css'

export const Route = createFileRoute('/')({
  beforeLoad: () => {
    const token = localStorage.getItem('nexus_token')
    const userStr = localStorage.getItem('nexus_user')
    if (token && userStr) {
      try {
        const user = JSON.parse(userStr)
        if (user.user_id.includes('ADM')) throw redirect({ to: '/admin' })
        if (user.user_id.includes('MGR')) throw redirect({ to: '/manager' })
        if (user.user_id.includes('EMP')) throw redirect({ to: '/cashier' })
      } catch(e) {}
    }
  },
  component: Login,
})

function Login() {
  const [userId, setUserId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')
    
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, password })
      })
      const data = await res.json()
      
      if (!res.ok) {
        setError(data.error || 'Authentication Failed')
        setIsLoading(false)
        return
      }

      // Set token auth locally
      localStorage.setItem('nexus_token', data.token)
      localStorage.setItem('nexus_user', JSON.stringify(data.user))

      // Route based on User ID prefix provided by server
      if (data.user.user_id.includes('MGR')) {
        navigate({ to: '/manager' })
      } else if (data.user.user_id.includes('ADM')) {
        navigate({ to: '/admin' })
      } else if (data.user.user_id.includes('EMP')) {
        navigate({ to: '/cashier' })
      }
    } catch(err) {
       setError('Network Error reaching backend API')
       setIsLoading(false)
    }
  }

  return (
    <div className="login-container">
      {/* Background animated elements */}
      <div className="bg-shape shape-1"></div>
      <div className="bg-shape shape-2"></div>
      <div className="bg-shape shape-3"></div>

      <div className="login-card">
        <div className="login-header">
          <h2>Welcome Back</h2>
          <p>Please enter your User ID and Password to sign in</p>
        </div>
        
        {error && <div style={{color: '#ff6b6b', textAlign: 'center', marginBottom: '1rem', background: 'rgba(255, 107, 107, 0.1)', padding: '0.6rem', borderRadius: '4px', border: '1px solid #ff6b6b'}}>{error}</div>}
        
        <form onSubmit={handleSubmit} className="login-form">
          <div className="input-group">
            <label htmlFor="userId">User ID</label>
            <input 
              type="text" 
              id="userId" 
              placeholder="e.g. ADM-001 or EMP-001" 
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              required 
            />
          </div>
          
          <div className="input-group">
            <label htmlFor="password">Password</label>
            <input 
              type="password" 
              id="password" 
              placeholder="••••••••" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required 
            />
          </div>
          
          <div className="login-options">
            <label className="remember-me">
              <input type="checkbox" />
              <span>Remember me</span>
            </label>
            <a href="#" className="forgot-password">Forgot password?</a>
          </div>
          
          <button type="submit" className="login-button" disabled={isLoading}>
            {isLoading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>
        
        <div className="login-footer">
          <p>NEXUSPOS Standard Edition <br/>&copy; 2026 Management System</p>
        </div>
      </div>
    </div>
  )
}
