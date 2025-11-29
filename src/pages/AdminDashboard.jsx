// AdminDashboard.jsx
import React, { useState, useEffect } from 'react'
import { useAdminAuth } from '../context/AdminAuthContext'
import { useNavigate } from 'react-router-dom'
import { 
  Users, 
  AlertTriangle, 
  MessageSquare, 
  BarChart3,
  MapPin,
  Bell,
  LogOut,
  Mail,
  CheckCircle,
  XCircle,
  Send,
  Shield
} from 'lucide-react'

function AdminDashboard() {
  const { admin, adminSignOut, isAuthenticated } = useAdminAuth()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('sos')
  const [sosAlerts, setSosAlerts] = useState([])
  const [announcements, setAnnouncements] = useState([])
  const [users, setUsers] = useState([])
  const [userRequests, setUserRequests] = useState([])
  const [newAnnouncement, setNewAnnouncement] = useState({ title: '', content: '', type: 'info' })
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const [adminResponse, setAdminResponse] = useState('')
  const [selectedAlert, setSelectedAlert] = useState(null)

  // Redirect if not authenticated
  useEffect(() => {
    if (!isAuthenticated()) {
      navigate('/admin/login')
    }
  }, [isAuthenticated, navigate])

  // Mock data functions (replace with actual API calls)
  const fetchSOSAlerts = async () => {
    // Mock data
    const mockAlerts = [
      {
        id: 1,
        user_email: 'user1@example.com',
        latitude: 40.7128,
        longitude: -74.0060,
        status: 'active',
        created_at: new Date().toISOString(),
        is_marked_location: true,
        marked_location_name: 'Central Park',
        marked_location_description: 'Near the fountain'
      },
      {
        id: 2,
        user_email: 'user2@example.com',
        latitude: 34.0522,
        longitude: -118.2437,
        status: 'resolved',
        created_at: new Date(Date.now() - 3600000).toISOString(),
        admin_response: 'Help is on the way',
        responded_at: new Date().toISOString()
      }
    ]
    setSosAlerts(mockAlerts)
  }

  const fetchAnnouncements = async () => {
    const mockAnnouncements = [
      {
        id: 1,
        title: 'System Maintenance',
        content: 'Scheduled maintenance tonight from 2-4 AM',
        type: 'info',
        created_at: new Date().toISOString()
      }
    ]
    setAnnouncements(mockAnnouncements)
  }

  const fetchUsers = async () => {
    const mockUsers = [
      { id: 1, email: 'user1@example.com', role: 'user', created_at: new Date().toISOString() },
      { id: 2, email: 'user2@example.com', role: 'user', created_at: new Date().toISOString() }
    ]
    setUsers(mockUsers)
  }

  const fetchUserRequests = async () => {
    const mockRequests = [
      {
        id: 1,
        user_id: 1,
        message: 'Need access to premium features',
        type: 'feature_request',
        status: 'pending',
        created_at: new Date().toISOString(),
        profiles: { email: 'user1@example.com' }
      }
    ]
    setUserRequests(mockRequests)
  }

  const updateUnreadCount = () => {
    const unreadCount = userRequests.filter(request => request.status === 'pending').length
    setUnreadNotifications(unreadCount)
  }

  const createAnnouncement = async (e) => {
    e.preventDefault()
    // Mock implementation
    const newAnn = {
      id: announcements.length + 1,
      ...newAnnouncement,
      created_at: new Date().toISOString()
    }
    setAnnouncements([newAnn, ...announcements])
    setNewAnnouncement({ title: '', content: '', type: 'info' })
  }

  const resolveSOS = async (alertId) => {
    setSosAlerts(alerts => 
      alerts.map(alert => 
        alert.id === alertId ? { ...alert, status: 'resolved' } : alert
      )
    )
  }

  const sendAdminResponse = async (alertId) => {
    if (!adminResponse.trim()) return

    setSosAlerts(alerts =>
      alerts.map(alert =>
        alert.id === alertId
          ? {
              ...alert,
              admin_response: adminResponse,
              responded_at: new Date().toISOString()
            }
          : alert
      )
    )

    setAdminResponse('')
    setSelectedAlert(null)
    
    // Show notification
    alert('Response sent to user successfully!')
  }

  const deleteAnnouncement = async (id) => {
    setAnnouncements(announcements.filter(ann => ann.id !== id))
  }

  const handleUserRequest = async (requestId, action) => {
    setUserRequests(requests =>
      requests.map(request =>
        request.id === requestId
          ? {
              ...request,
              status: action,
              resolved_at: new Date().toISOString()
            }
          : request
      )
    )
  }

  const openInMaps = (lat, lon) => {
    window.open(`https://www.google.com/maps?q=${lat},${lon}`, '_blank')
  }

  useEffect(() => {
    fetchSOSAlerts()
    fetchAnnouncements()
    fetchUsers()
    fetchUserRequests()
  }, [])

  useEffect(() => {
    updateUnreadCount()
  }, [userRequests])

  if (!isAuthenticated()) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading admin dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-3">
              <Shield className="h-8 w-8 text-purple-600" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
                <p className="text-sm text-gray-500">Welcome, {admin?.name}</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="relative">
                {unreadNotifications > 0 && (
                  <span className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full px-2 py-1 text-xs">
                    {unreadNotifications}
                  </span>
                )}
                <Bell className="h-6 w-6 text-gray-600" />
              </div>
              <span className="text-gray-700">{admin?.email}</span>
              <button
                onClick={() => navigate('/dashboard')}
                className="flex items-center space-x-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition duration-200"
              >
                <span>User Dashboard</span>
              </button>
              <button
                onClick={adminSignOut}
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
          <div className="flex border-b">
            {[
              { id: 'sos', name: 'SOS Alerts', icon: AlertTriangle, count: sosAlerts.filter(a => a.status === 'active').length },
              { id: 'announcements', name: 'Announcements', icon: Bell },
              { id: 'users', name: 'Users', icon: Users },
              { id: 'requests', name: 'User Requests', icon: Mail, count: unreadNotifications },
              { id: 'analytics', name: 'Analytics', icon: BarChart3 }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-6 py-4 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? 'border-purple-500 text-purple-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <tab.icon className="h-5 w-5" />
                <span>{tab.name}</span>
                {tab.count > 0 && (
                  <span className="bg-red-500 text-white rounded-full px-2 py-1 text-xs">
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        <div className="bg-white rounded-2xl shadow-lg p-6">
          {/* SOS Alerts */}
          {activeTab === 'sos' && (
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-6">Emergency SOS Alerts</h2>
              <div className="space-y-4">
                {sosAlerts.map((alert) => (
                  <div key={alert.id} className={`p-4 rounded-lg border ${
                    alert.status === 'active' ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'
                  }`}>
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <h3 className="font-bold text-gray-900">{alert.user_email}</h3>
                          {alert.is_marked_location && (
                            <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">
                              From Marked Location: {alert.marked_location_name}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600">
                          {new Date(alert.created_at).toLocaleString()}
                        </p>
                        <p className="text-sm text-gray-600 mt-1">
                          Location: {alert.latitude.toFixed(4)}, {alert.longitude.toFixed(4)}
                        </p>
                        {alert.marked_location_description && (
                          <p className="text-sm text-gray-700 mt-2">
                            <strong>Location Description:</strong> {alert.marked_location_description}
                          </p>
                        )}
                        {alert.admin_response && (
                          <div className="mt-3 p-3 bg-blue-50 rounded border border-blue-200">
                            <div className="flex items-center space-x-2 mb-1">
                              <MessageSquare className="h-4 w-4 text-blue-600" />
                              <strong className="text-blue-800">Your Response:</strong>
                            </div>
                            <p className="text-blue-700">{alert.admin_response}</p>
                            <p className="text-blue-600 text-xs mt-1">
                              Responded: {new Date(alert.responded_at).toLocaleString()}
                            </p>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col space-y-2 ml-4">
                        <button
                          onClick={() => openInMaps(alert.latitude, alert.longitude)}
                          className="flex items-center space-x-1 bg-blue-600 text-white px-3 py-2 rounded text-sm hover:bg-blue-700 transition duration-200"
                        >
                          <MapPin className="h-4 w-4" />
                          <span>View Map</span>
                        </button>
                        {alert.status === 'active' && (
                          <>
                            <button
                              onClick={() => setSelectedAlert(alert)}
                              className="flex items-center space-x-1 bg-green-600 text-white px-3 py-2 rounded text-sm hover:bg-green-700 transition duration-200"
                            >
                              <Send className="h-4 w-4" />
                              <span>Respond</span>
                            </button>
                            <button
                              onClick={() => resolveSOS(alert.id)}
                              className="bg-gray-600 text-white px-3 py-2 rounded text-sm hover:bg-gray-700 transition duration-200"
                            >
                              Resolve
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    <div className={`inline-block px-2 py-1 rounded text-xs font-medium mt-2 ${
                      alert.status === 'active' ? 'bg-red-200 text-red-800' : 'bg-green-200 text-green-800'
                    }`}>
                      {alert.status.toUpperCase()}
                    </div>
                  </div>
                ))}
                {sosAlerts.length === 0 && (
                  <p className="text-center text-gray-500 py-8">No SOS alerts</p>
                )}
              </div>
            </div>
          )}

          {/* Announcements */}
          {activeTab === 'announcements' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-gray-900 mb-4">Create Announcement</h2>
                <form onSubmit={createAnnouncement} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Title
                    </label>
                    <input
                      type="text"
                      value={newAnnouncement.title}
                      onChange={(e) => setNewAnnouncement({...newAnnouncement, title: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Content
                    </label>
                    <textarea
                      value={newAnnouncement.content}
                      onChange={(e) => setNewAnnouncement({...newAnnouncement, content: e.target.value})}
                      rows="4"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Type
                    </label>
                    <select
                      value={newAnnouncement.type}
                      onChange={(e) => setNewAnnouncement({...newAnnouncement, type: e.target.value})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    >
                      <option value="info">Information</option>
                      <option value="warning">Warning</option>
                      <option value="alert">Alert</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 transition duration-200"
                  >
                    Publish Announcement
                  </button>
                </form>
              </div>

              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-4">Recent Announcements</h3>
                <div className="space-y-4">
                  {announcements.map((announcement) => (
                    <div key={announcement.id} className="p-4 border rounded-lg">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-bold text-gray-900">{announcement.title}</h4>
                          <p className="text-gray-600 mt-1">{announcement.content}</p>
                          <p className="text-sm text-gray-500 mt-2">
                            {new Date(announcement.created_at).toLocaleString()}
                          </p>
                        </div>
                        <button
                          onClick={() => deleteAnnouncement(announcement.id)}
                          className="text-red-600 hover:text-red-800 transition duration-200"
                        >
                          Delete
                        </button>
                      </div>
                      <span className={`inline-block px-2 py-1 rounded text-xs font-medium mt-2 ${
                        announcement.type === 'warning' ? 'bg-orange-200 text-orange-800' :
                        announcement.type === 'alert' ? 'bg-red-200 text-red-800' :
                        'bg-blue-200 text-blue-800'
                      }`}>
                        {announcement.type.toUpperCase()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Users */}
          {activeTab === 'users' && (
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-6">User Management</h2>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead>
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Email
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Role
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Joined
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        SOS Alerts
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {users.map((user) => (
                      <tr key={user.id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {user.email}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          <span className={`px-2 py-1 rounded-full text-xs ${
                            user.role === 'admin' 
                              ? 'bg-purple-200 text-purple-800' 
                              : 'bg-green-200 text-green-800'
                          }`}>
                            {user.role}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {new Date(user.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {sosAlerts.filter(alert => alert.user_id === user.id).length}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* User Requests */}
          {activeTab === 'requests' && (
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-6">User Requests & Notifications</h2>
              <div className="space-y-4">
                {userRequests.map((request) => (
                  <div key={request.id} className={`p-4 rounded-lg border ${
                    request.status === 'pending' 
                      ? 'bg-yellow-50 border-yellow-200' 
                      : request.status === 'approved'
                      ? 'bg-green-50 border-green-200'
                      : 'bg-red-50 border-red-200'
                  }`}>
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <h3 className="font-bold text-gray-900">{request.profiles?.email || 'Unknown User'}</h3>
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                            request.status === 'pending' 
                              ? 'bg-yellow-200 text-yellow-800'
                              : request.status === 'approved'
                              ? 'bg-green-200 text-green-800'
                              : 'bg-red-200 text-red-800'
                          }`}>
                            {request.status.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-gray-700 mb-2">{request.message}</p>
                        <div className="text-sm text-gray-500 space-y-1">
                          <p>Type: <span className="font-medium capitalize">{request.type}</span></p>
                          <p>Submitted: {new Date(request.created_at).toLocaleString()}</p>
                          {request.resolved_at && (
                            <p>Resolved: {new Date(request.resolved_at).toLocaleString()}</p>
                          )}
                        </div>
                      </div>
                      {request.status === 'pending' && (
                        <div className="flex space-x-2 ml-4">
                          <button
                            onClick={() => handleUserRequest(request.id, 'approved')}
                            className="flex items-center space-x-1 bg-green-600 text-white px-3 py-2 rounded text-sm hover:bg-green-700 transition duration-200"
                          >
                            <CheckCircle className="h-4 w-4" />
                            <span>Approve</span>
                          </button>
                          <button
                            onClick={() => handleUserRequest(request.id, 'rejected')}
                            className="flex items-center space-x-1 bg-red-600 text-white px-3 py-2 rounded text-sm hover:bg-red-700 transition duration-200"
                          >
                            <XCircle className="h-4 w-4" />
                            <span>Reject</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {userRequests.length === 0 && (
                  <p className="text-center text-gray-500 py-8">No user requests</p>
                )}
              </div>
            </div>
          )}

          {/* Analytics */}
          {activeTab === 'analytics' && (
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-6">System Analytics</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-blue-50 p-6 rounded-lg">
                  <h3 className="text-lg font-semibold text-blue-900">Total Users</h3>
                  <p className="text-3xl font-bold text-blue-600 mt-2">{users.length}</p>
                </div>
                <div className="bg-red-50 p-6 rounded-lg">
                  <h3 className="text-lg font-semibold text-red-900">Active SOS Alerts</h3>
                  <p className="text-3xl font-bold text-red-600 mt-2">
                    {sosAlerts.filter(a => a.status === 'active').length}
                  </p>
                </div>
                <div className="bg-green-50 p-6 rounded-lg">
                  <h3 className="text-lg font-semibold text-green-900">Announcements</h3>
                  <p className="text-3xl font-bold text-green-600 mt-2">{announcements.length}</p>
                </div>
                <div className="bg-yellow-50 p-6 rounded-lg">
                  <h3 className="text-lg font-semibold text-yellow-900">Pending Requests</h3>
                  <p className="text-3xl font-bold text-yellow-600 mt-2">
                    {userRequests.filter(r => r.status === 'pending').length}
                  </p>
                </div>
                <div className="bg-purple-50 p-6 rounded-lg">
                  <h3 className="text-lg font-semibold text-purple-900">Total Requests</h3>
                  <p className="text-3xl font-bold text-purple-600 mt-2">{userRequests.length}</p>
                </div>
                <div className="bg-indigo-50 p-6 rounded-lg">
                  <h3 className="text-lg font-semibold text-indigo-900">Resolved Today</h3>
                  <p className="text-3xl font-bold text-indigo-600 mt-2">
                    {userRequests.filter(r => 
                      r.status !== 'pending' && 
                      new Date(r.resolved_at).toDateString() === new Date().toDateString()
                    ).length}
                  </p>
                </div>
                <div className="bg-orange-50 p-6 rounded-lg">
                  <h3 className="text-lg font-semibold text-orange-900">Marked Location SOS</h3>
                  <p className="text-3xl font-bold text-orange-600 mt-2">
                    {sosAlerts.filter(a => a.is_marked_location).length}
                  </p>
                </div>
                <div className="bg-teal-50 p-6 rounded-lg">
                  <h3 className="text-lg font-semibold text-teal-900">Responded Alerts</h3>
                  <p className="text-3xl font-bold text-teal-600 mt-2">
                    {sosAlerts.filter(a => a.admin_response).length}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Admin Response Modal */}
      {selectedAlert && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full">
            <div className="flex items-center gap-2 mb-4">
              <MessageSquare className="h-6 w-6 text-purple-600" />
              <h3 className="text-xl font-bold text-gray-900">Respond to SOS Alert</h3>
            </div>
            <div className="mb-4">
              <p className="text-sm text-gray-600 mb-2">
                Responding to: <strong>{selectedAlert.user_email}</strong>
              </p>
              {selectedAlert.is_marked_location && (
                <p className="text-sm text-gray-600">
                  Marked Location: <strong>{selectedAlert.marked_location_name}</strong>
                </p>
              )}
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Your Response
              </label>
              <textarea
                value={adminResponse}
                onChange={(e) => setAdminResponse(e.target.value)}
                rows="4"
                placeholder="Type your response to the user here..."
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              />
            </div>
            <div className="flex space-x-4">
              <button
                onClick={() => {
                  setSelectedAlert(null)
                  setAdminResponse('')
                }}
                className="flex-1 bg-gray-300 text-gray-700 py-3 rounded-lg hover:bg-gray-400 transition duration-200"
              >
                Cancel
              </button>
              <button
                onClick={() => sendAdminResponse(selectedAlert.id)}
                className="flex-1 bg-purple-600 text-white py-3 rounded-lg hover:bg-purple-700 transition duration-200"
                disabled={!adminResponse.trim()}
              >
                Send Response
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminDashboard