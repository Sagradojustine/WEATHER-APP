import React, { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { weatherService } from '../services/weather'
import { supabase } from '../services/supabase'
import { useNavigate } from 'react-router-dom'
import { 
  MapPin, Navigation, Umbrella, Thermometer, Wind, Eye,
  AlertTriangle, Star, Bell, Sun, Moon, Compass, Cloud,
  CloudRain, LogOut, User, MessageSquare, X, Save
} from 'lucide-react'
import WeatherMap from './WeatherMap'
import AirQualityMonitor from './AirQualityMonitor'
import VoiceWeatherAssistant from './VoiceWeatherAssistant'
import HelpAssistant from './HelpAssistant'

function UserDashboard() {
  const { user, signOut, profile, isAdmin } = useAuth()
  const navigate = useNavigate()
  const [currentWeather, setCurrentWeather] = useState(null)
  const [forecast, setForecast] = useState(null)
  const [location, setLocation] = useState(null)
  const [favorites, setFavorites] = useState([])
  const [announcements, setAnnouncements] = useState([])
  const [loading, setLoading] = useState(true)
  const [showSOS, setShowSOS] = useState(false)
  const [showSOSFromMarked, setShowSOSFromMarked] = useState(false)
  const [selectedMarkedLocation, setSelectedMarkedLocation] = useState(null)
  const [airQuality, setAirQuality] = useState(null)
  const [offlineData, setOfflineData] = useState(null)
  const [error, setError] = useState(null)
  const [databaseAvailable, setDatabaseAvailable] = useState(true)
  const [sosAvailable, setSosAvailable] = useState(true)
  const [mapError, setMapError] = useState(null)
  const [activeTab, setActiveTab] = useState('weather')
  const [markedLocations, setMarkedLocations] = useState([])
  const [userSOSAlerts, setUserSOSAlerts] = useState([])
  const [userNotifications, setUserNotifications] = useState([])
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  
  // New state for description modal
  const [showDescriptionModal, setShowDescriptionModal] = useState(false)
  const [newLocationDescription, setNewLocationDescription] = useState('')
  const [pendingMarkedLocation, setPendingMarkedLocation] = useState(null)

  useEffect(() => {
    initializeApp()
    setupOfflineSupport()
    setupRealtimeSubscriptions()
  }, [user?.id])

  const setupOfflineSupport = () => {
    if ('caches' in window) {
      caches.open('weather-data').then(cache => {
        console.log('Offline cache ready')
      })
    }
  }

  const setupRealtimeSubscriptions = () => {
    if (!user?.id) return

    // Subscribe to announcements
    const announcementsSubscription = supabase
      .channel('announcements_channel')
      .on('postgres_changes', 
        { event: 'INSERT', schema: 'public', table: 'announcements' },
        (payload) => {
          setAnnouncements(prev => [payload.new, ...prev])
          showBrowserNotification('New Announcement', payload.new.title)
        }
      )
      .subscribe()

    // Subscribe to SOS alerts updates
    const sosSubscription = supabase
      .channel('user_sos_alerts')
      .on('postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table: 'sos_alerts',
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          console.log('SOS alert update:', payload)
          fetchUserSOSAlerts()
          
          // Show notification for new admin responses
          if (payload.new.admin_response && !payload.old?.admin_response) {
            showBrowserNotification('SOS Response', `Admin responded to your SOS: ${payload.new.admin_response}`)
          }
        }
      )
      .subscribe()

    // Subscribe to notifications
    const notificationsSubscription = supabase
      .channel('user_notifications')
      .on('postgres_changes', 
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'user_notifications',
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          setUserNotifications(prev => [payload.new, ...prev])
          setUnreadNotifications(prev => prev + 1)
          showBrowserNotification(payload.new.title, payload.new.message)
        }
      )
      .subscribe()

    return () => {
      announcementsSubscription.unsubscribe()
      sosSubscription.unsubscribe()
      notificationsSubscription.unsubscribe()
    }
  }

  const initializeApp = async () => {
    try {
      const cached = localStorage.getItem('cachedWeather')
      if (cached) {
        const data = JSON.parse(cached)
        setOfflineData(data)
      }

      // Load marked locations from localStorage
      const savedMarkedLocations = localStorage.getItem(`markedLocations_${user.id}`)
      if (savedMarkedLocations) {
        setMarkedLocations(JSON.parse(savedMarkedLocations))
      }

      await checkDatabaseAvailability()
      await fetchUserData()

      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const { latitude, longitude } = position.coords
            setLocation({ lat: latitude, lon: longitude })
            await fetchAllWeatherData(latitude, longitude)
          },
          async (error) => {
            console.error('Geolocation error:', error)
            if (offlineData) {
              setCurrentWeather(offlineData.current)
              setForecast(offlineData.forecast)
            } else {
              const defaultLocation = { lat: 40.7128, lon: -74.0060 }
              setLocation(defaultLocation)
              await fetchAllWeatherData(defaultLocation.lat, defaultLocation.lon)
            }
          }
        )
      }
    } catch (error) {
      console.error('Initialization error:', error)
      setError('Failed to initialize app')
    } finally {
      setLoading(false)
    }
  }

  const fetchUserData = async () => {
    try {
      const [favoritesData, sosAlertsData, announcementsData, notificationsData] = await Promise.all([
        supabase.from('favorite_locations').select('*').eq('user_id', user.id),
        supabase.from('sos_alerts').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase.from('announcements').select('*').eq('is_active', true).order('created_at', { ascending: false }).limit(10),
        supabase.from('user_notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(20)
      ])

      setFavorites(favoritesData.data || [])
      setUserSOSAlerts(sosAlertsData.data || [])
      setAnnouncements(announcementsData.data || [])
      setUserNotifications(notificationsData.data || [])
      setUnreadNotifications(notificationsData.data?.filter(n => !n.is_read).length || 0)
    } catch (error) {
      console.error('Error fetching user data:', error)
    }
  }

  const checkDatabaseAvailability = async () => {
    try {
      const { error: favoritesError } = await supabase
        .from('favorite_locations')
        .select('id')
        .limit(1)
      
      const { error: sosError } = await supabase
        .from('sos_alerts')
        .select('id')
        .limit(1)

      if (favoritesError && favoritesError.code === '42P01') {
        setDatabaseAvailable(false)
        console.warn('Favorite locations table not set up yet')
      }

      if (sosError && (sosError.code === '42P01' || sosError.code === 'PGRST204')) {
        setSosAvailable(false)
        console.warn('SOS alerts table not set up yet')
      }

      if (!favoritesError && !sosError) {
        setDatabaseAvailable(true)
        setSosAvailable(true)
      }
    } catch (error) {
      console.warn('Database check failed:', error)
      setDatabaseAvailable(false)
      setSosAvailable(false)
    }
  }

  const fetchUserSOSAlerts = async () => {
    if (!databaseAvailable) return
    
    try {
      const { data, error } = await supabase
        .from('sos_alerts')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
      
      if (error) {
        console.warn('SOS alerts fetch failed:', error.message)
        return
      }
      setUserSOSAlerts(data || [])
    } catch (error) {
      console.warn('Failed to fetch SOS alerts:', error)
    }
  }

  const fetchAllWeatherData = async (lat, lon) => {
    try {
      const [current, forecastData] = await Promise.all([
        weatherService.getCurrentWeather(lat, lon),
        weatherService.getForecast(lat, lon)
      ])
      
      setCurrentWeather(current)
      setForecast(forecastData)

      try {
        const airQualityData = await weatherService.getAirQuality(lat, lon)
        setAirQuality(airQualityData)
      } catch (airQualityError) {
        console.warn('Air quality data not available:', airQualityError)
      }

      const cacheData = {
        current,
        forecast: forecastData,
        timestamp: Date.now()
      }
      localStorage.setItem('cachedWeather', JSON.stringify(cacheData))
      setError(null)
    } catch (error) {
      console.error('Error fetching weather data:', error)
      setError('Failed to fetch weather data')
      if (offlineData) {
        setCurrentWeather(offlineData.current)
        setForecast(offlineData.forecast)
      }
    }
  }

  const fetchAnnouncements = async () => {
    if (!databaseAvailable) return
    
    try {
      const { data, error } = await supabase
        .from('announcements')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5)
      
      if (error) {
        console.warn('Announcements not available:', error.message)
        return
      }
      setAnnouncements(data || [])
    } catch (error) {
      console.warn('Failed to fetch announcements:', error)
    }
  }

  const addFavorite = async () => {
    if (!currentWeather || !databaseAvailable) return
    
    try {
      const { error } = await supabase
        .from('favorite_locations')
        .insert({
          user_id: user.id,
          location_name: currentWeather.name,
          latitude: currentWeather.coord.lat,
          longitude: currentWeather.coord.lon
        })
      
      if (error) {
        console.warn('Failed to add favorite:', error.message)
        alert('Failed to save favorite location. Database may not be set up.')
        return
      }
      
      fetchUserData()
    } catch (error) {
      console.warn('Failed to add favorite:', error)
      alert('Failed to save favorite location.')
    }
  }

  const handleLocationMark = (locationData) => {
    const newMarkedLocation = {
      id: Date.now(),
      ...locationData,
      name: `Marked Location ${markedLocations.length + 1}`,
      description: '',
      createdAt: new Date().toISOString()
    }
    
    // Set pending location and open description modal
    setPendingMarkedLocation(newMarkedLocation)
    setShowDescriptionModal(true)
    setNewLocationDescription('')
  }

  const saveMarkedLocation = () => {
    if (!pendingMarkedLocation) return

    const markedLocationWithDescription = {
      ...pendingMarkedLocation,
      description: newLocationDescription
    }
    
    const updatedMarkedLocations = [...markedLocations, markedLocationWithDescription]
    setMarkedLocations(updatedMarkedLocations)
    localStorage.setItem(`markedLocations_${user.id}`, JSON.stringify(updatedMarkedLocations))
    
    // Close modal and reset state
    setShowDescriptionModal(false)
    setPendingMarkedLocation(null)
    setNewLocationDescription('')
  }

  const cancelMarkedLocation = () => {
    setShowDescriptionModal(false)
    setPendingMarkedLocation(null)
    setNewLocationDescription('')
  }

  const sendSOS = async (useMarkedLocation = false, markedLocation = null) => {
    if (!location && !useMarkedLocation) {
      alert('Location not available. Please enable location services.')
      return
    }

    if (!sosAvailable) {
      alert('SOS feature not available. Database tables not set up. Please call emergency services directly.')
      return
    }

    try {
      const sosData = {
        user_id: user.id,
        user_email: user.email,
        latitude: useMarkedLocation ? markedLocation.latitude : location.lat,
        longitude: useMarkedLocation ? markedLocation.longitude : location.lon,
        status: 'active',
        created_at: new Date().toISOString(),
        is_marked_location: useMarkedLocation,
        marked_location_name: useMarkedLocation ? markedLocation.name : null,
        marked_location_description: useMarkedLocation ? markedLocation.description : null
      }

      const { data: insertedSos, error } = await supabase
        .from('sos_alerts')
        .insert(sosData)
        .select()
        .single()

      if (error) {
        console.error('SOS failed:', error)
        if (error.code === 'PGRST204' || error.message?.includes('column')) {
          setSosAvailable(false)
          alert('SOS Alert failed: Database tables not properly configured. Please contact administrator.')
        } else {
          alert('SOS Alert failed to send. Please try again or call emergency services directly.')
        }
        return
      }

      alert('SOS Alert sent! Help is on the way.')
      setShowSOS(false)
      setShowSOSFromMarked(false)
      setSelectedMarkedLocation(null)
      
      // Create an admin-targeted notification for all admins so they receive the SOS
      try {
        const { data: adminProfiles, error: adminProfileError } = await supabase
          .from('profiles')
          .select('id, email')
          .eq('role', 'admin')

        if (!adminProfileError && adminProfiles && adminProfiles.length) {
          const notifications = adminProfiles.map(ap => ({
            user_id: ap.id,
            title: 'SOS Alert',
            message: `SOS from ${user.email} at ${sosData.latitude.toFixed(4)}, ${sosData.longitude.toFixed(4)}`,
            is_read: false,
            sos_id: insertedSos?.id || null,
            created_at: new Date().toISOString()
          }))

          const { error: notifyError } = await supabase
            .from('user_notifications')
            .insert(notifications)

          if (notifyError) {
            console.warn('Failed to create admin notifications:', notifyError)
          }
        }
      } catch (notifErr) {
        console.warn('Failed to send admin notifications for SOS:', notifErr)
      }

      // Fetch updated SOS alerts
      fetchUserSOSAlerts()
      
      showBrowserNotification('SOS Sent', 'Your location has been shared with emergency services')
      
    } catch (error) {
      console.error('SOS failed:', error)
      setSosAvailable(false)
      alert('SOS Alert failed to send. Please try again or call emergency services directly.')
    }
  }

  const markNotificationAsRead = async (notificationId) => {
    try {
      const { error } = await supabase
        .from('user_notifications')
        .update({ is_read: true })
        .eq('id', notificationId)

      if (error) throw error

      setUserNotifications(prev =>
        prev.map(notification =>
          notification.id === notificationId
            ? { ...notification, is_read: true }
            : notification
        )
      )
      setUnreadNotifications(prev => Math.max(0, prev - 1))
    } catch (error) {
      console.error('Error marking notification as read:', error)
    }
  }

  const showBrowserNotification = (title, body) => {
    if ('Notification' in window) {
      if (Notification.permission === 'granted') {
        new Notification(title, {
          body: body,
          icon: '/sos-icon.png'
        })
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then(permission => {
          if (permission === 'granted') {
            new Notification(title, {
              body: body,
              icon: '/sos-icon.png'
            })
          }
        })
      }
    }
  }

  // Request notification permission
  const requestNotificationPermission = async () => {
    if ('Notification' in window && Notification.permission === 'default') {
      const permission = await Notification.requestPermission()
      if (permission === 'granted') {
        showBrowserNotification('Notifications Enabled', 'You will now receive important alerts and updates.')
      }
    }
  }

  useEffect(() => {
    requestNotificationPermission()
  }, [])

  const deleteMarkedLocation = (id) => {
    const updatedLocations = markedLocations.filter(loc => loc.id !== id)
    setMarkedLocations(updatedLocations)
    localStorage.setItem(`markedLocations_${user.id}`, JSON.stringify(updatedLocations))
  }

  const getWeatherAlerts = () => {
    if (!currentWeather) return []
    
    const alerts = []
    const temp = currentWeather.main.temp
    const weather = currentWeather.weather[0].main
    const windSpeed = currentWeather.wind?.speed || 0

    if (weather.includes('Rain') || weather.includes('Storm')) {
      alerts.push({ 
        type: 'warning', 
        message: 'Rain or storm expected - carry umbrella',
        severity: 'moderate'
      })
    }
    if (temp > 35) {
      alerts.push({ 
        type: 'alert', 
        message: 'Extreme heat warning - stay hydrated',
        severity: 'high'
      })
    }
    if (temp < 0) {
      alerts.push({ 
        type: 'warning', 
        message: 'Freezing temperatures - dress warmly',
        severity: 'moderate'
      })
    }
    if (windSpeed > 10) {
      alerts.push({ 
        type: 'warning', 
        message: 'Strong winds expected - secure loose items',
        severity: 'moderate'
      })
    }

    return alerts
  }

  const getSunTimes = () => {
    if (!currentWeather?.sys) return null
    return {
      sunrise: new Date(currentWeather.sys.sunrise * 1000),
      sunset: new Date(currentWeather.sys.sunset * 1000)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center">
        <div className="text-white text-xl">Loading weather data...</div>
      </div>
    )
  }

  const weatherAlerts = getWeatherAlerts()
  const sunTimes = getSunTimes()

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <Navigation className="h-8 w-8 text-blue-600" />
              <h1 className="text-2xl font-bold text-gray-900">WeatherGuard Pro</h1>
            </div>
            <div className="flex items-center space-x-4">
              {/* Notifications Bell */}
              <div className="relative">
                <button
                  onClick={() => setActiveTab('notifications')}
                  className="relative p-2 text-gray-600 hover:text-blue-600 transition-colors"
                >
                  <Bell className="h-6 w-6" />
                  {unreadNotifications > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center">
                      {unreadNotifications}
                    </span>
                  )}
                </button>
              </div>

              <div className="flex items-center space-x-2 bg-blue-100 px-3 py-1 rounded-full">
                <User className="h-4 w-4 text-blue-600" />
                <span className="text-blue-700 text-sm font-medium">
                  {isAdmin() ? 'Administrator' : 'User'}
                </span>
              </div>
              <span className="text-gray-700">{user?.email}</span>
              
              {isAdmin() && (
                <button
                  onClick={() => navigate('/admin/dashboard')}
                  className="flex items-center space-x-2 bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition duration-200"
                >
                  <span>Admin Dashboard</span>
                </button>
              )}
              
              <button
                onClick={signOut}
                className="flex items-center space-x-2 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition duration-200"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Navigation Tabs */}
        <div className="bg-white rounded-2xl shadow-lg mb-8">
          <div className="flex border-b overflow-x-auto">
            {[
              { id: 'weather', name: 'Weather', icon: Sun },
              { id: 'alerts', name: 'Alerts', icon: Bell },
              { id: 'sos', name: 'Emergency SOS', icon: AlertTriangle },
              { id: 'marked', name: 'Marked Locations', icon: MapPin },
              { id: 'notifications', name: 'Notifications', icon: Bell },
              { id: 'profile', name: 'Profile', icon: User }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-6 py-4 border-b-2 font-medium text-sm whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <tab.icon className="h-5 w-5" />
                <span>{tab.name}</span>
                {tab.id === 'notifications' && unreadNotifications > 0 && (
                  <span className="bg-red-500 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center">
                    {unreadNotifications}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-6 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
            <strong>Error: </strong>{error}
          </div>
        )}
        
        {!databaseAvailable && (
          <div className="mb-6 bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded">
            <strong>Note: </strong>Some features require database setup. 
            <a 
              href="https://supabase.com/docs/guides/database/tables" 
              target="_blank" 
              rel="noopener noreferrer"
              className="ml-2 text-blue-600 hover:text-blue-800 underline"
            >
              Learn how to set up tables
            </a>
          </div>
        )}

        {/* Tab Content */}
        <div className="bg-white rounded-2xl shadow-lg p-6">
          {/* Weather Tab */}
          {activeTab === 'weather' && (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
              {/* Main Weather Panel */}
              <div className="lg:col-span-3 space-y-6">
                {currentWeather && (
                  <>
                    {/* Current Weather */}
                    <div className="bg-white rounded-2xl shadow-lg p-6">
                      <div className="flex justify-between items-start mb-6">
                        <div>
                          <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                            <MapPin className="h-6 w-6 text-red-500" />
                            {currentWeather.name}, {currentWeather.sys?.country}
                            {offlineData && (
                              <span className="text-sm text-orange-600 bg-orange-100 px-2 py-1 rounded">
                                Offline Data
                              </span>
                            )}
                          </h2>
                          <p className="text-gray-600">
                            {new Date().toLocaleDateString('en-US', { 
                              weekday: 'long', 
                              year: 'numeric', 
                              month: 'long', 
                              day: 'numeric' 
                            })}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={addFavorite}
                            className="bg-blue-100 text-blue-600 p-2 rounded-lg hover:bg-blue-200 transition duration-200"
                            disabled={!databaseAvailable}
                            title={!databaseAvailable ? "Database not set up" : "Add to favorites"}
                          >
                            <Star className="h-5 w-5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          <img 
                            src={weatherService.getWeatherIcon(currentWeather.weather[0].icon)}
                            alt={currentWeather.weather[0].description}
                            className="w-24 h-24"
                          />
                          <div>
                            <p className="text-5xl font-bold text-gray-900">
                              {Math.round(currentWeather.main.temp)}°C
                            </p>
                            <p className="text-xl text-gray-600 capitalize">
                              {currentWeather.weather[0].description}
                            </p>
                          </div>
                        </div>
                        
                        {/* Sunrise/Sunset */}
                        {sunTimes && (
                          <div className="text-right space-y-2">
                            <div className="flex items-center gap-2 text-orange-600">
                              <Sun className="h-5 w-5" />
                              <span>Sunrise: {sunTimes.sunrise.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                            </div>
                            <div className="flex items-center gap-2 text-purple-600">
                              <Moon className="h-5 w-5" />
                              <span>Sunset: {sunTimes.sunset.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
                        <div className="flex items-center space-x-2 text-gray-600">
                          <Thermometer className="h-5 w-5" />
                          <span>Feels like: {Math.round(currentWeather.main.feels_like)}°C</span>
                        </div>
                        <div className="flex items-center space-x-2 text-gray-600">
                          <Umbrella className="h-5 w-5" />
                          <span>Humidity: {currentWeather.main.humidity}%</span>
                        </div>
                        <div className="flex items-center space-x-2 text-gray-600">
                          <Wind className="h-5 w-5" />
                          <span>Wind: {currentWeather.wind?.speed || 0} m/s</span>
                        </div>
                        <div className="flex items-center space-x-2 text-gray-600">
                          <Eye className="h-5 w-5" />
                          <span>Pressure: {currentWeather.main.pressure} hPa</span>
                        </div>
                      </div>

                      {/* Weather Suggestion */}
                      <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                        <p className="text-blue-800 font-medium">
                          {weatherService.getWeatherSuggestion(currentWeather).suggestion}
                        </p>
                      </div>
                    </div>

                    {/* Weather Alerts */}
                    {weatherAlerts.length > 0 && (
                      <div className="bg-orange-100 border border-orange-400 rounded-2xl p-4">
                        <div className="flex items-center space-x-2 mb-2">
                          <AlertTriangle className="h-5 w-5 text-orange-600" />
                          <h3 className="font-bold text-orange-800">Weather Alerts</h3>
                        </div>
                        <ul className="space-y-2">
                          {weatherAlerts.map((alert, index) => (
                            <li key={index} className="flex items-center space-x-2 text-orange-700">
                              <AlertTriangle className="h-4 w-4" />
                              <span>{alert.message}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* 7-Day Forecast */}
                    {forecast && (
                      <div className="bg-white rounded-2xl shadow-lg p-6">
                        <h3 className="text-xl font-bold text-gray-900 mb-4">7-Day Forecast</h3>
                        <div className="grid grid-cols-2 md:grid-cols-7 gap-4">
                          {forecast.list
                            .filter((_, index) => index % 8 === 0)
                            .slice(0, 7)
                            .map((day, index) => (
                              <div key={index} className="text-center p-3 bg-gray-50 rounded-lg hover:bg-blue-50 transition-colors">
                                <p className="font-medium text-gray-900 mb-2">
                                  {index === 0 ? 'Today' : new Date(day.dt * 1000).toLocaleDateString('en-US', { weekday: 'short' })}
                                </p>
                                <p className="text-sm text-gray-500 mb-2">
                                  {new Date(day.dt * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                </p>
                                <img 
                                  src={weatherService.getWeatherIcon(day.weather[0].icon)}
                                  alt={day.weather[0].description}
                                  className="w-12 h-12 mx-auto mb-2"
                                />
                                <p className="text-gray-900 font-bold text-lg mb-1">{Math.round(day.main.temp)}°C</p>
                                <p className="text-sm text-gray-600 capitalize mb-3">
                                  {day.weather[0].description}
                                </p>
                                <div className="space-y-1 text-xs text-gray-500">
                                  <div className="flex justify-between">
                                    <span>High:</span>
                                    <span className="font-medium">{Math.round(day.main.temp_max)}°C</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>Low:</span>
                                    <span className="font-medium">{Math.round(day.main.temp_min)}°C</span>
                                  </div>
                                  <div className="flex justify-between items-center">
                                    <span>Rain:</span>
                                    <span className="font-medium flex items-center gap-1">
                                      <Umbrella className="h-3 w-3" />
                                      {day.pop ? Math.round(day.pop * 100) : 0}%
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>Humidity:</span>
                                    <span className="font-medium">{day.main.humidity}%</span>
                                  </div>
                                </div>
                              </div>
                            ))
                          }
                        </div>
                        
                        {/* Fallback if we don't get 7 days from API */}
                        {forecast.list.filter((_, index) => index % 8 === 0).slice(0, 7).length < 7 && (
                          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                            <p className="text-yellow-700 text-sm text-center">
                              Limited forecast data available. Showing {forecast.list.filter((_, index) => index % 8 === 0).slice(0, 7).length} days instead of 7.
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Weather Map */}
                    <WeatherMap 
                      location={location} 
                      sosAlerts={userSOSAlerts}
                      onLocationMark={handleLocationMark}
                      markedLocations={markedLocations}
                    />

                    {/* Air Quality and Voice Assistant Row */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <AirQualityMonitor location={location} airQuality={airQuality} />
                      <VoiceWeatherAssistant weatherData={currentWeather} />
                    </div>
                  </>
                )}
              </div>

              {/* Sidebar */}
              <div className="space-y-6">
                {/* SOS Button */}
                <div className="bg-white rounded-2xl shadow-lg p-6 text-center">
                  <button
                    onClick={() => setShowSOS(true)}
                    className="w-full bg-red-600 text-white py-4 px-6 rounded-lg hover:bg-red-700 font-bold text-lg transition duration-200 shadow-lg disabled:bg-gray-400 disabled:cursor-not-allowed"
                    disabled={!sosAvailable}
                    title={!sosAvailable ? "SOS feature requires database setup" : "Send emergency SOS"}
                  >
                    EMERGENCY SOS
                  </button>
                  <p className="text-sm text-gray-600 mt-2">
                    {sosAvailable 
                      ? "Send your location to emergency services" 
                      : "SOS feature unavailable - database not set up"}
                  </p>
                </div>

                {/* Recent SOS Alerts */}
                {userSOSAlerts.length > 0 && (
                  <div className="bg-white rounded-2xl shadow-lg p-6">
                    <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-red-500" />
                      Your SOS Alerts
                    </h3>
                    <div className="space-y-3 mt-4">
                      {userSOSAlerts.slice(0, 3).map((alert) => (
                        <div key={alert.id} className={`p-3 rounded-lg border ${
                          alert.status === 'active' ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'
                        }`}>
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-medium text-sm">
                                {new Date(alert.created_at).toLocaleDateString()}
                              </p>
                              <p className="text-xs text-gray-600">
                                {alert.latitude.toFixed(4)}, {alert.longitude.toFixed(4)}
                              </p>
                              {alert.admin_response && (
                                <p className="text-xs text-green-700 mt-1">
                                  <strong>Admin: </strong>{alert.admin_response}
                                </p>
                              )}
                            </div>
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              alert.status === 'active' ? 'bg-red-200 text-red-800' : 'bg-green-200 text-green-800'
                            }`}>
                              {alert.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Favorites */}
                <div className="bg-white rounded-2xl shadow-lg p-6">
                  <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <Star className="h-5 w-5 text-yellow-500" />
                    Favorite Locations
                  </h3>
                  <div className="space-y-3 mt-4">
                    {favorites.map((fav) => (
                      <div key={fav.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                        <span className="font-medium">{fav.location_name}</span>
                        <button
                          onClick={() => fetchAllWeatherData(fav.latitude, fav.longitude)}
                          className="text-blue-600 hover:text-blue-800 text-sm transition duration-200"
                        >
                          View
                        </button>
                      </div>
                    ))}
                    {favorites.length === 0 && (
                      <p className="text-gray-500 text-center py-4">
                        {databaseAvailable ? "No favorite locations yet" : "Favorites feature unavailable"}
                      </p>
                    )}
                  </div>
                </div>

                {/* Announcements */}
                <div className="bg-white rounded-2xl shadow-lg p-6">
                  <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <Bell className="h-5 w-5 text-blue-500" />
                    Announcements
                  </h3>
                  <div className="space-y-4 mt-4">
                    {announcements.map((announcement) => (
                      <div key={announcement.id} className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                        <h4 className="font-bold text-blue-900">{announcement.title}</h4>
                        <p className="text-blue-800 text-sm mt-1">{announcement.content}</p>
                        <p className="text-blue-600 text-xs mt-2">
                          {new Date(announcement.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    ))}
                    {announcements.length === 0 && (
                      <p className="text-gray-500 text-center py-4">
                        {databaseAvailable ? "No announcements" : "Announcements feature unavailable"}
                      </p>
                    )}
                  </div>
                </div>

                {/* Help Assistant */}
                <HelpAssistant />
              </div>
            </div>
          )}

          {/* Alerts Tab */}
          {activeTab === 'alerts' && (
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-6">Latest Announcements</h2>
              <div className="space-y-4">
                {announcements.map((announcement) => (
                  <div key={announcement.id} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-bold text-gray-900">{announcement.title}</h3>
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        announcement.type === 'warning' ? 'bg-orange-200 text-orange-800' :
                        announcement.type === 'alert' ? 'bg-red-200 text-red-800' :
                        'bg-blue-200 text-blue-800'
                      }`}>
                        {announcement.type?.toUpperCase() || 'INFO'}
                      </span>
                    </div>
                    <p className="text-gray-600 mb-2">{announcement.content}</p>
                    <p className="text-sm text-gray-500">
                      {new Date(announcement.created_at).toLocaleString()}
                    </p>
                  </div>
                ))}
                {announcements.length === 0 && (
                  <p className="text-center text-gray-500 py-8">No announcements yet</p>
                )}
              </div>
            </div>
          )}

          {/* SOS Tab */}
          {activeTab === 'sos' && (
            <div className="space-y-6">
              {/* Current Location SOS */}
              <div className="text-center py-8 bg-white rounded-2xl shadow-lg">
                <AlertTriangle className="h-16 w-16 text-red-500 mx-auto mb-4" />
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Emergency SOS</h2>
                <p className="text-gray-600 mb-6 max-w-md mx-auto">
                  In case of emergency, press the SOS button to send your location to emergency services and administrators.
                </p>
                
                {location ? (
                  <div className="bg-green-50 p-4 rounded-lg max-w-md mx-auto mb-6">
                    <div className="flex items-center justify-center space-x-2 text-green-700">
                      <MapPin className="h-4 w-4" />
                      <span>Current Location: {location.lat.toFixed(4)}, {location.lon.toFixed(4)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-yellow-50 p-4 rounded-lg max-w-md mx-auto mb-6">
                    <p className="text-yellow-700">Location not available. Please enable location services.</p>
                  </div>
                )}

                <button
                  onClick={() => setShowSOS(true)}
                  className="bg-red-600 text-white px-8 py-4 rounded-lg text-lg font-semibold hover:bg-red-700 transition-colors shadow-lg disabled:bg-gray-400 disabled:cursor-not-allowed"
                  disabled={!sosAvailable}
                >
                  SEND SOS FROM CURRENT LOCATION
                </button>
              </div>

              {/* SOS from Marked Locations */}
              {markedLocations.length > 0 && (
                <div className="bg-white rounded-2xl shadow-lg p-6">
                  <h3 className="text-xl font-bold text-gray-900 mb-4">Send SOS from Marked Locations</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {markedLocations.map((markedLoc) => (
                      <div key={markedLoc.id} className="p-4 border rounded-lg hover:bg-gray-50 transition-colors">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-bold text-gray-900">{markedLoc.name}</h4>
                          <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">
                            Marked
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 mb-2">
                          {markedLoc.latitude.toFixed(4)}, {markedLoc.longitude.toFixed(4)}
                        </p>
                        {markedLoc.description && (
                          <p className="text-sm text-gray-700 mb-3">{markedLoc.description}</p>
                        )}
                        <button
                          onClick={() => {
                            setSelectedMarkedLocation(markedLoc)
                            setShowSOSFromMarked(true)
                          }}
                          className="w-full bg-red-600 text-white py-2 px-4 rounded hover:bg-red-700 transition-colors"
                        >
                          Send SOS from this Location
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Your SOS History */}
              {userSOSAlerts.length > 0 && (
                <div className="bg-white rounded-2xl shadow-lg p-6">
                  <h3 className="text-xl font-bold text-gray-900 mb-4">Your SOS History</h3>
                  <div className="space-y-4">
                    {userSOSAlerts.map((alert) => (
                      <div key={alert.id} className={`p-4 border rounded-lg ${
                        alert.status === 'active' ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'
                      }`}>
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <div className="flex items-center space-x-3 mb-2">
                              <h4 className="font-bold text-gray-900">
                                {alert.is_marked_location ? `SOS from ${alert.marked_location_name}` : 'SOS from Current Location'}
                              </h4>
                              <span className={`px-2 py-1 rounded text-xs font-medium ${
                                alert.status === 'active' ? 'bg-red-200 text-red-800' : 'bg-green-200 text-green-800'
                              }`}>
                                {alert.status.toUpperCase()}
                              </span>
                            </div>
                            <p className="text-sm text-gray-600 mb-2">
                              Location: {alert.latitude.toFixed(4)}, {alert.longitude.toFixed(4)}
                            </p>
                            <p className="text-sm text-gray-500">
                              Sent: {new Date(alert.created_at).toLocaleString()}
                            </p>
                            {alert.admin_response && (
                              <div className="mt-3 p-3 bg-blue-50 rounded border border-blue-200">
                                <div className="flex items-center space-x-2 mb-1">
                                  <MessageSquare className="h-4 w-4 text-blue-600" />
                                  <strong className="text-blue-800 text-sm">Admin Response:</strong>
                                </div>
                                <p className="text-blue-700 text-sm">{alert.admin_response}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-red-50 p-4 rounded-lg">
                <p className="text-red-800 text-sm text-center">
                  <strong>Important:</strong> Only use SOS in real emergencies. Your location will be shared with emergency responders.
                </p>
              </div>
            </div>
          )}

          {/* Marked Locations Tab */}
          {activeTab === 'marked' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold text-gray-900">Your Marked Locations</h2>
                <p className="text-gray-600">{markedLocations.length} locations marked</p>
              </div>

              {markedLocations.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {markedLocations.map((markedLoc) => (
                    <div key={markedLoc.id} className="bg-white border rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start mb-3">
                        <h3 className="font-bold text-gray-900">{markedLoc.name}</h3>
                        <button
                          onClick={() => deleteMarkedLocation(markedLoc.id)}
                          className="text-red-600 hover:text-red-800 text-sm"
                        >
                          Delete
                        </button>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center space-x-2 text-gray-600">
                          <MapPin className="h-4 w-4" />
                          <span>{markedLoc.latitude.toFixed(4)}, {markedLoc.longitude.toFixed(4)}</span>
                        </div>
                        {markedLoc.description && (
                          <p className="text-gray-700">{markedLoc.description}</p>
                        )}
                        <p className="text-xs text-gray-500">
                          Marked on {new Date(markedLoc.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="mt-4 flex space-x-2">
                        <button
                          onClick={() => {
                            setSelectedMarkedLocation(markedLoc)
                            setShowSOSFromMarked(true)
                          }}
                          className="flex-1 bg-red-600 text-white py-2 px-3 rounded text-sm hover:bg-red-700 transition-colors"
                        >
                          Send SOS
                        </button>
                        <button
                          onClick={() => {
                            // Center map on this location
                            setLocation({ lat: markedLoc.latitude, lon: markedLoc.longitude })
                            setActiveTab('weather')
                          }}
                          className="flex-1 bg-blue-600 text-white py-2 px-3 rounded text-sm hover:bg-blue-700 transition-colors"
                        >
                          View on Map
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <MapPin className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-bold text-gray-900 mb-2">No Marked Locations</h3>
                  <p className="text-gray-600 mb-4">
                    Mark locations on the map to quickly send SOS alerts from those locations.
                  </p>
                  <button
                    onClick={() => setActiveTab('weather')}
                    className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Go to Map
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Notifications Tab */}
          {activeTab === 'notifications' && (
            <div className="max-w-4xl mx-auto">
              <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <Bell className="h-6 w-6 text-blue-500" />
                Notifications
                {unreadNotifications > 0 && (
                  <span className="bg-red-500 text-white rounded-full w-6 h-6 text-xs flex items-center justify-center">
                    {unreadNotifications}
                  </span>
                )}
              </h2>
              
              <div className="space-y-4">
                {userNotifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                      notification.is_read 
                        ? 'bg-gray-50 border-gray-200' 
                        : 'bg-blue-50 border-blue-200'
                    }`}
                    onClick={() => markNotificationAsRead(notification.id)}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <h3 className="font-bold text-gray-900">{notification.title}</h3>
                        <p className="text-gray-700 mt-1">{notification.message}</p>
                        <p className="text-sm text-gray-500 mt-2">
                          {new Date(notification.created_at).toLocaleString()}
                        </p>
                      </div>
                      {!notification.is_read && (
                        <div className="w-3 h-3 bg-blue-500 rounded-full ml-4"></div>
                      )}
                    </div>
                  </div>
                ))}
                
                {userNotifications.length === 0 && (
                  <p className="text-center text-gray-500 py-8">No notifications yet</p>
                )}
              </div>
            </div>
          )}

          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <div className="max-w-md mx-auto">
              <h2 className="text-xl font-bold text-gray-900 mb-6">Your Profile</h2>
              <div className="space-y-4">
                <div className="p-4 border rounded-lg">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <p className="text-gray-900">{user.email}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Account Type</label>
                  <div className="flex items-center space-x-2">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      isAdmin() 
                        ? 'bg-purple-200 text-purple-800' 
                        : 'bg-green-200 text-green-800'
                    }`}>
                      {isAdmin() ? 'admin' : 'user'}
                    </span>
                  </div>
                </div>
                <div className="p-4 border rounded-lg">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Member Since</label>
                  <p className="text-gray-900">
                    {user.created_at ? new Date(user.created_at).toLocaleDateString() : 'N/A'}
                  </p>
                </div>
                <div className="p-4 border rounded-lg">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Statistics</label>
                  <div className="space-y-2 text-sm">
                    <p>Marked Locations: {markedLocations.length}</p>
                    <p>SOS Alerts Sent: {userSOSAlerts.length}</p>
                    <p>Active SOS Alerts: {userSOSAlerts.filter(a => a.status === 'active').length}</p>
                    <p>Unread Notifications: {unreadNotifications}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Description Modal */}
      {showDescriptionModal && (
        <div className="fixed inset-0 flex items-center justify-center p-4 z-50">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-400/20 to-purple-600/20 backdrop-blur-sm" onClick={cancelMarkedLocation}></div>
          <div className="relative bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl transform transition-all duration-300 scale-100">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <MapPin className="h-6 w-6 text-blue-600" />
                <h3 className="text-xl font-bold text-gray-900">Add Location Description</h3>
              </div>
              <button
                onClick={cancelMarkedLocation}
                className="text-gray-400 hover:text-gray-600 transition-colors duration-200"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            
            <div className="mb-6">
              <p className="text-gray-600 mb-4">
                Add an optional description for your marked location to help identify it later.
              </p>
              
              {pendingMarkedLocation && (
                <div className="bg-blue-50 p-4 rounded-lg mb-4">
                  <p className="text-sm text-blue-800 font-medium">Location Coordinates:</p>
                  <p className="text-sm text-blue-600">
                    {pendingMarkedLocation.latitude.toFixed(6)}, {pendingMarkedLocation.longitude.toFixed(6)}
                  </p>
                </div>
              )}
              
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description (Optional)
              </label>
              <textarea
                value={newLocationDescription}
                onChange={(e) => setNewLocationDescription(e.target.value)}
                rows="4"
                placeholder="E.g., Home, Work, Favorite hiking spot, Emergency meeting point..."
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 resize-none"
                autoFocus
              />
              <p className="text-xs text-gray-500 mt-2">
                This description will help you identify this location when sending SOS alerts.
              </p>
            </div>
            
            <div className="flex space-x-4">
              <button
                onClick={cancelMarkedLocation}
                className="flex-1 bg-gray-100 text-gray-700 py-3 px-4 rounded-lg hover:bg-gray-200 transition-all duration-200 font-medium flex items-center justify-center space-x-2"
              >
                <X className="h-4 w-4" />
                <span>Cancel</span>
              </button>
              <button
                onClick={saveMarkedLocation}
                className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 text-white py-3 px-4 rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all duration-200 font-medium flex items-center justify-center space-x-2 shadow-lg"
              >
                <Save className="h-4 w-4" />
                <span>Save Location</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SOS Modal - Current Location */}
      {showSOS && (
        <div className="fixed inset-0 flex items-center justify-center p-4 z-50">
          <div className="absolute inset-0 bg-gradient-to-br from-red-400/20 to-orange-600/20 backdrop-blur-sm" onClick={() => setShowSOS(false)}></div>
          <div className="relative bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl transform transition-all duration-300 scale-100">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="h-6 w-6 text-red-600" />
              <h3 className="text-xl font-bold text-red-600">Emergency SOS</h3>
            </div>
            <p className="text-gray-700 mb-6">
              Are you sure you want to send an emergency SOS alert from your current location? Your location will be shared with emergency services and administrators immediately.
            </p>
            {location && (
              <div className="bg-yellow-50 p-4 rounded-lg mb-4">
                <p className="text-sm text-yellow-800 font-medium">Current Location:</p>
                <p className="text-sm text-yellow-600">
                  {location.lat.toFixed(6)}, {location.lon.toFixed(6)}
                </p>
              </div>
            )}
            {!sosAvailable && (
              <div className="bg-yellow-100 border border-yellow-400 text-yellow-700 p-3 rounded mb-4">
                <strong>Warning:</strong> Database not set up. This SOS alert may not be saved.
              </div>
            )}
            <div className="flex space-x-4">
              <button
                onClick={() => setShowSOS(false)}         
                className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-lg hover:bg-gray-200 transition-all duration-200 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={() => sendSOS(false)}
                className="flex-1 bg-gradient-to-r from-red-600 to-red-700 text-white py-3 rounded-lg hover:from-red-700 hover:to-red-800 font-bold transition-all duration-200 shadow-lg disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed"
                disabled={!sosAvailable}
              >
                SEND SOS
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SOS Modal - Marked Location */}
      {showSOSFromMarked && selectedMarkedLocation && (
        <div className="fixed inset-0 flex items-center justify-center p-4 z-50">
          <div className="absolute inset-0 bg-gradient-to-br from-red-400/20 to-orange-600/20 backdrop-blur-sm" onClick={() => {
            setShowSOSFromMarked(false)
            setSelectedMarkedLocation(null)
          }}></div>
          <div className="relative bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl transform transition-all duration-300 scale-100">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="h-6 w-6 text-red-600" />
              <h3 className="text-xl font-bold text-red-600">SOS from Marked Location</h3>
            </div>
            <p className="text-gray-700 mb-6">
              Are you sure you want to send an emergency SOS alert from your marked location?
            </p>
            <div className="bg-yellow-50 p-4 rounded-lg mb-4">
              <h4 className="font-bold text-gray-900 mb-2">{selectedMarkedLocation.name}</h4>
              <p className="text-sm text-gray-600 mb-2">
                Coordinates: {selectedMarkedLocation.latitude.toFixed(6)}, {selectedMarkedLocation.longitude.toFixed(6)}
              </p>
              {selectedMarkedLocation.description && (
                <p className="text-sm text-gray-700 mt-2">
                  <span className="font-medium">Description:</span> {selectedMarkedLocation.description}
                </p>
              )}
            </div>
            {!sosAvailable && (
              <div className="bg-yellow-100 border border-yellow-400 text-yellow-700 p-3 rounded mb-4">
                <strong>Warning:</strong> Database not set up. This SOS alert may not be saved.
              </div>
            )}
            <div className="flex space-x-4">
              <button
                onClick={() => {
                  setShowSOSFromMarked(false)
                  setSelectedMarkedLocation(null)
                }}         
                className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-lg hover:bg-gray-200 transition-all duration-200 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={() => sendSOS(true, selectedMarkedLocation)}
                className="flex-1 bg-gradient-to-r from-red-600 to-red-700 text-white py-3 rounded-lg hover:from-red-700 hover:to-red-800 font-bold transition-all duration-200 shadow-lg disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed"
                disabled={!sosAvailable}
              >
                SEND SOS
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default UserDashboard