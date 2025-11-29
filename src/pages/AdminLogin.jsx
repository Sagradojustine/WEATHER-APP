import React, { useState, useEffect } from 'react'
import { useAdminAuth } from '../context/AdminAuthContext'
import { useNavigate, Link } from 'react-router-dom'
import { Shield, Eye, EyeOff, LogIn, AlertCircle } from 'lucide-react'

function AdminLogin() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  
  const { adminSignIn, adminLoading, adminError, setAdminError, isAuthenticated } = useAdminAuth()
  const navigate = useNavigate()

  useEffect(() => {
    // Clear any existing errors on component mount
    setAdminError(null)
    
    // Check for demo admin in localStorage
    const demoAdmin = localStorage.getItem('demoAdmin')
    if (demoAdmin) {
      try {
        const adminData = JSON.parse(demoAdmin)
        if (adminData && adminData.email?.includes('admin')) {
          navigate('/admin/dashboard')
          return
        }
      } catch (error) {
        console.error('Error parsing demo admin data:', error)
        localStorage.removeItem('demoAdmin')
      }
    }
    
    // Redirect if already authenticated
    if (isAuthenticated && isAuthenticated()) {
      navigate('/admin/dashboard')
    }
  }, [isAuthenticated, navigate, setAdminError])

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    // Basic validation
    if (!email || !password) {
      setAdminError('Please fill in all fields')
      return
    }

    setIsLoading(true)
    setAdminError(null)

    try {
      const result = await adminSignIn(email, password)
      if (result && result.success) {
        navigate('/admin/dashboard')
      } else {
        setAdminError(result?.message || 'Login failed. Please check your credentials.')
      }
    } catch (error) {
      console.error('Admin login error:', error)
      setAdminError(error.message || 'An error occurred during login.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDemoLogin = async (demoEmail, demoPassword) => {
    setIsLoading(true)
    setAdminError(null)

    try {
      // Set demo admin in localStorage for persistence
      const demoAdmin = {
        email: demoEmail,
        isDemo: true,
        loginTime: new Date().toISOString()
      }
      localStorage.setItem('demoAdmin', JSON.stringify(demoAdmin))
      
      // Use the actual signIn function for consistency
      const result = await adminSignIn(demoEmail, demoPassword)
      if (result && result.success) {
        navigate('/admin/dashboard')
      } else {
        setAdminError(result?.message || 'Demo login failed. Please check your credentials.')
      }
    } catch (error) {
      console.error('Demo login error:', error)
      setAdminError('Demo login failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-600 to-indigo-800 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <div className="bg-purple-100 p-3 rounded-full">
              <Shield className="h-8 w-8 text-purple-600" />
            </div>
          </div>
          <h1 className="text-2xl font-bold text-gray-800">Admin Portal</h1>
          <p className="text-gray-600 mt-2 text-sm">
            WeatherGuard Pro Administration System
          </p>
        </div>

        {/* Error Message */}
        {adminError && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6 flex items-start">
            <AlertCircle className="h-5 w-5 mr-2 mt-0.5 flex-shrink-0" />
            <span className="text-sm">{adminError}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="admin-email" className="block text-sm font-medium text-gray-700 mb-2">
              Admin Email
            </label>
            <input
              id="admin-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition duration-200"
              placeholder="admin@weatherguard.com"
              required
              disabled={isLoading || adminLoading}
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-sm font-medium text-gray-700 mb-2">
              Password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition duration-200"
                placeholder="Enter your password"
                required
                disabled={isLoading || adminLoading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition duration-200 disabled:opacity-50"
                disabled={isLoading || adminLoading}
              >
                {showPassword ? (
                  <EyeOff className="h-5 w-5" />
                ) : (
                  <Eye className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading || adminLoading}
            className="w-full bg-purple-600 text-white py-3 px-4 rounded-lg hover:bg-purple-700 focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 transition duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
          >
            {isLoading || adminLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Signing In...
              </>
            ) : (
              <>
                <LogIn className="h-5 w-5 mr-2" />
                Sign In to Admin Portal
              </>
            )}
          </button>
        </form>

        {/* Demo Accounts */}
        <div className="mt-6 space-y-3">
          <div className="text-center">
            <p className="text-sm text-gray-600 mb-3">Demo Admin Accounts:</p>
          </div>
          <button
            onClick={() => handleDemoLogin('admin@demo.com', '123456')}
            disabled={isLoading || adminLoading}
            className="w-full bg-gradient-to-r from-blue-500 to-blue-600 text-white py-2 px-4 rounded-lg hover:from-blue-600 hover:to-blue-700 transition duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
          >
            Demo Admin (admin@demo.com)
          </button>
          <button
            onClick={() => handleDemoLogin('admin@weatherguard.com', 'Admin123!')}
            disabled={isLoading || adminLoading}
            className="w-full bg-gradient-to-r from-green-500 to-green-600 text-white py-2 px-4 rounded-lg hover:from-green-600 hover:to-green-700 transition duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
          >
            System Admin (admin@weatherguard.com)
          </button>
        </div>

        {/* Register Link */}
        <div className="text-center mt-6 pt-4 border-t border-gray-200">
          <p className="text-gray-600 text-sm">
            Need an admin account?{' '}
            <Link
              to="/admin/register"
              className="text-purple-600 hover:text-purple-800 font-medium transition duration-200"
            >
              Request access
            </Link>
          </p>
        </div>

        {/* Back to User Login */}
        <div className="text-center mt-4">
          <Link
            to="/user/login"
            className="text-blue-600 hover:text-blue-800 text-sm font-medium transition duration-200"
          >
            ← Back to User Login
          </Link>
        </div>

        {/* Security Notice */}
        <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <p className="text-xs text-yellow-800 text-center">
            <strong>Security Notice:</strong> This portal is restricted to authorized personnel only. 
            Unauthorized access is prohibited.
          </p>
        </div>
      </div>
    </div>
  )
}

export default AdminLogin