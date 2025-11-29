import React from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { AdminAuthProvider, useAdminAuth } from './context/AdminAuthContext'
import UserLogin from './pages/UserLogin'
import UserRegister from './pages/UserRegister'
import AdminLogin from './pages/AdminLogin'
import AdminRegister from './pages/AdminRegister'
import UserDashboard from './pages/UserDashboard'
import AdminDashboard from './pages/AdminDashboard'
import './index.css'

// Import additional components
import AirQualityMonitor from './pages/AirQualityMonitor'
import HelpAssistant from './pages/HelpAssistant'
import VoiceWeatherAssistant from './pages/VoiceWeatherAssistant'
import WeatherMap from './pages/WeatherMap'

// Protected Route Components
function ProtectedRoute({ children }) {
  const { user } = useAuth()
  return user ? children : <Navigate to="/user/login" />
}

function AdminRoute({ children }) {
  const { isAuthenticated } = useAdminAuth()
  return isAuthenticated() ? children : <Navigate to="/admin/login" />
}

function PublicRoute({ children }) {
  const { user } = useAuth()
  return !user ? children : <Navigate to="/dashboard" />
}

function PublicAdminRoute({ children }) {
  const { isAuthenticated } = useAdminAuth()
  return !isAuthenticated() ? children : <Navigate to="/admin/dashboard" />
}

function App() {
  return (
    <AuthProvider>
      <AdminAuthProvider>
        <Router>
          <AppContent />
        </Router>
      </AdminAuthProvider>
    </AuthProvider>
  )
}

function AppContent() {
  const { user, loading, getUserRole } = useAuth()
  // eslint-disable-next-line no-unused-vars
  const { isAuthenticated, checkAdminAuth } = useAdminAuth()

  // Check admin auth on app load
  React.useEffect(() => {
    checkAdminAuth()
  }, [checkAdminAuth])

  if (loading) {
    return (
      <div className="min-h-screen bg-linear-to-br from-blue-400 to-blue-600 flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    )
  }

  const getRedirectPath = () => {
    if (!user) {
      return '/user/login'
    }
    
    const userRole = getUserRole()
    console.log('Current user role:', userRole, 'Redirecting to:', userRole === 'admin' ? '/admin/dashboard' : '/dashboard')
    
    if (userRole === 'admin') {
      return '/admin/dashboard'
    } else {
      return '/dashboard'
    }
  }

  return (
    <div className="App">
      <Routes>
        {/* Public Routes - User Auth */}
        <Route path="/user/login" element={
          <PublicRoute>
            <UserLogin />
          </PublicRoute>
        } />
        <Route path="/user/register" element={
          <PublicRoute>
            <UserRegister />
          </PublicRoute>
        } />
        
        {/* Public Routes - Admin Auth */}
        <Route path="/admin/login" element={
          <PublicAdminRoute>
            <AdminLogin />
          </PublicAdminRoute>
        } />
        <Route path="/admin/register" element={
          <PublicAdminRoute>
            <AdminRegister />
          </PublicAdminRoute>
        } />
        
        {/* User Routes - accessible to all authenticated users */}
        <Route path="/dashboard" element={
          <ProtectedRoute>
            <UserDashboard />
          </ProtectedRoute>
        } />
        <Route path="/air-quality" element={
          <ProtectedRoute>
            <AirQualityMonitor />
          </ProtectedRoute>
        } />
        <Route path="/help-assistant" element={
          <ProtectedRoute>
            <HelpAssistant />
          </ProtectedRoute>
        } />
        <Route path="/voice-weather" element={
          <ProtectedRoute>
            <VoiceWeatherAssistant />
          </ProtectedRoute>
        } />
        <Route path="/weather-map" element={
          <ProtectedRoute>
            <WeatherMap />
          </ProtectedRoute>
        } />
        
        {/* Admin Routes - separate authentication */}
        <Route path="/admin/dashboard" element={
          <AdminRoute>
            <AdminDashboard />
          </AdminRoute>
        } />
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        
        {/* Root path redirect */}
        <Route path="/" element={<Navigate to={getRedirectPath()} replace />} />
        
        {/* Fallback route for undefined paths */}
        <Route path="*" element={<Navigate to="/user/login" replace />} />
      </Routes>
    </div>
  )
}

export default App