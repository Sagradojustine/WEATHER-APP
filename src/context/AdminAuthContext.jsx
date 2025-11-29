import React, { createContext, useContext, useState, useEffect } from 'react'
import { supabase } from '../services/supabase'

const AdminAuthContext = createContext(undefined)

// eslint-disable-next-line react-refresh/only-export-components
export const useAdminAuth = () => {
  const context = useContext(AdminAuthContext)
  if (context === undefined) {
    throw new Error('useAdminAuth must be used within an AdminAuthProvider')
  }
  return context
}

export const AdminAuthProvider = ({ children }) => {
  const [admin, setAdmin] = useState(null)
  const [adminLoading, setAdminLoading] = useState(true)
  const [adminError, setAdminError] = useState(null)

  useEffect(() => {
    let mounted = true

    const initializeAuth = async () => {
      try {
        setAdminError(null)
        const { data: { session }, error } = await supabase.auth.getSession()
        
        if (error) {
          throw error
        }

        if (mounted) {
          if (session?.user) {
            // Check if user has admin role in user_metadata or email contains admin
            const userRole = session.user.user_metadata?.role
            const isAdminUser = userRole === 'admin' || session.user.email?.includes('admin')
            
            if (isAdminUser) {
              setAdmin(session.user)
            } else {
              // If user is logged in but not admin, sign them out
              await supabase.auth.signOut()
              setAdminError('Access denied. Admin privileges required.')
            }
          }
          setAdminLoading(false)
        }
      } catch (error) {
        if (mounted) {
          console.error('Auth initialization error:', error)
          setAdminError(error.message || 'Failed to initialize authentication')
          setAdminLoading(false)
        }
      }
    }

    initializeAuth()

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return

      try {
        if (event === 'SIGNED_IN' && session?.user) {
          // Check if user has admin role in user_metadata or email contains admin
          const userRole = session.user.user_metadata?.role
          const isAdminUser = userRole === 'admin' || session.user.email?.includes('admin')
          
          if (isAdminUser) {
            setAdmin(session.user)
            setAdminError(null)
          } else {
            // Non-admin user signed in - sign them out immediately
            await supabase.auth.signOut()
            setAdminError('Access denied. Admin privileges required.')
          }
        } else if (event === 'SIGNED_OUT') {
          setAdmin(null)
          setAdminError(null)
        } else if (event === 'USER_UPDATED' || event === 'TOKEN_REFRESHED') {
          // Handle user updates and token refreshes
          if (session?.user) {
            const userRole = session.user.user_metadata?.role
            const isAdminUser = userRole === 'admin' || session.user.email?.includes('admin')
            
            if (isAdminUser) {
              setAdmin(session.user)
            } else {
              setAdmin(null)
              await supabase.auth.signOut()
            }
          }
        } else if (event === 'USER_DELETED') {
          setAdmin(null)
        }
      } catch (error) {
        if (mounted) {
          console.error('Auth state change error:', error)
          setAdminError(error.message || 'Authentication error occurred')
        }
      }
      
      if (mounted && adminLoading) {
        setAdminLoading(false)
      }
    })

    return () => {
      mounted = false
      subscription?.unsubscribe()
    }
  }, []) // Empty dependency array to prevent infinite re-renders

  const adminSignIn = async (email, password) => {
    try {
      setAdminLoading(true)
      setAdminError(null)

      // Validate email and password
      if (!email || !password) {
        throw new Error('Email and password are required')
      }

      // For demo purposes - allow specific demo accounts without checking Supabase
      const demoAccounts = {
        'admin@demo.com': '123456',
        'admin@weatherguard.com': 'Admin123!'
      }

      // Check if it's a demo account first
      if (demoAccounts[email] && password === demoAccounts[email]) {
        // Create a mock admin user for demo purposes
        const mockAdminUser = {
          id: 'demo-admin-id',
          email: email,
          user_metadata: {
            role: 'admin',
            name: 'System Administrator'
          },
          created_at: new Date().toISOString(),
          app_metadata: {
            provider: 'email'
          }
        }
        
        setAdmin(mockAdminUser)
        // Store in localStorage for persistence
        localStorage.setItem('demoAdmin', JSON.stringify(mockAdminUser))
        localStorage.setItem('demoAdminEmail', email)
        
        return { success: true, error: null }
      }

      // If not a demo account, try Supabase authentication
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (error) {
        // Handle specific error cases
        if (error.status === 400) {
          throw new Error('Invalid email or password')
        } else if (error.status === 429) {
          throw new Error('Too many attempts. Please try again later.')
        } else {
          throw error
        }
      }

      if (data.user) {
        // Check if user has admin role in user_metadata or email contains admin
        const userRole = data.user.user_metadata?.role
        const isAdminUser = userRole === 'admin' || data.user.email?.includes('admin')
        
        if (isAdminUser) {
          setAdmin(data.user)
          return { success: true, error: null }
        } else {
          // Sign out non-admin users immediately
          await supabase.auth.signOut()
          throw new Error('Access denied. Admin privileges required.')
        }
      } else {
        throw new Error('Authentication failed. Please try again.')
      }
    } catch (error) {
      const errorMessage = error.message || 'Login failed. Please check your credentials.'
      setAdminError(errorMessage)
      return { success: false, error: errorMessage }
    } finally {
      setAdminLoading(false)
    }
  }

  const adminSignOut = async () => {
    try {
      setAdminError(null)
      
      // Clear demo admin data
      localStorage.removeItem('demoAdmin')
      localStorage.removeItem('demoAdminEmail')
      
      // Only sign out from Supabase if it's a real user (not demo)
      if (admin && !admin.id?.includes('demo')) {
        const { error } = await supabase.auth.signOut()
        if (error) throw error
      }
      
      setAdmin(null)
      return { success: true }
    } catch (error) {
      const errorMessage = error.message || 'Failed to sign out'
      setAdminError(errorMessage)
      return { success: false, error: errorMessage }
    }
  }

  const isAuthenticated = () => {
    if (!admin) {
      // Check if there's a demo admin in localStorage
      const demoAdmin = localStorage.getItem('demoAdmin')
      if (demoAdmin) {
        const adminData = JSON.parse(demoAdmin)
        setAdmin(adminData)
        return true
      }
      return false
    }
    
    // Check if user has admin role in user_metadata or email contains admin
    const userRole = admin.user_metadata?.role
    const isAdminUser = userRole === 'admin' || admin.email?.includes('admin')
    
    return !!admin && isAdminUser
  }

  const hasPermission = (permission) => {
    if (!isAuthenticated()) return false
    
    // For Supabase implementation, you might want to store permissions in user_metadata
    // or create a separate admin permissions table
    const adminPermissions = ['manage_users', 'view_reports', 'manage_alerts', 'system_config']
    return adminPermissions.includes(permission)
  }

  const checkAdminAuth = () => {
    return isAuthenticated()
  }

  const clearError = () => {
    setAdminError(null)
  }

  const value = {
    admin,
    adminSignIn,
    adminSignOut,
    isAuthenticated,
    hasPermission,
    adminLoading,
    adminError,
    setAdminError: clearError, // Renamed for clarity
    checkAdminAuth,
    clearError // Additional method for explicit error clearing
  }

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  )
}