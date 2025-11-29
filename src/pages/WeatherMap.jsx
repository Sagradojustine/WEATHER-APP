// WeatherMap.jsx
import React, { useEffect, useRef, useState } from 'react'
import { MapPin, Navigation, AlertTriangle } from 'lucide-react'

function WeatherMap({ location, sosAlerts = [], onLocationMark, markedLocations = [] }) {
  const mapRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const [mapLoaded, setMapLoaded] = useState(false)
  const [markerMode, setMarkerMode] = useState(false)

  useEffect(() => {
    setMapLoaded(true)
  }, [])

  useEffect(() => {
    if (!mapLoaded || !location || !mapRef.current) return

    const initMap = async () => {
      const L = await import('leaflet')
      
      // Fix for default markers in React
      delete L.Icon.Default.prototype._getIconUrl
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
      })

      // Custom icons
      const createCustomIcon = (color) => {
        return L.divIcon({
          className: 'custom-marker',
          html: `<div style="background-color: ${color}; width: 20px; height: 20px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 6px rgba(0,0,0,0.3);"></div>`,
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        })
      }

      // Clean up existing map
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
      }

      // Initialize map
      const map = L.map(mapRef.current).setView([location.lat, location.lon], 10)
      mapInstanceRef.current = map

      // Add tile layer (OpenStreetMap)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(map)

      // Add user location marker
      const userMarker = L.marker([location.lat, location.lon])
        .addTo(map)
        .bindPopup(`
          <div class="p-2">
            <strong>Your Location</strong><br/>
            Lat: ${location.lat.toFixed(4)}<br/>
            Lon: ${location.lon.toFixed(4)}
          </div>
        `)

      // Add marked locations
      markedLocations.forEach((markedLoc, index) => {
        L.marker([markedLoc.latitude, markedLoc.longitude], {
          icon: createCustomIcon(markedLoc.type === 'high_risk' ? '#ef4444' : '#3b82f6')
        })
          .addTo(map)
          .bindPopup(`
            <div class="p-2">
              <strong>${markedLoc.type === 'high_risk' ? '🚨 High Risk Area' : '📍 Marked Location'}</strong><br/>
              ${markedLoc.name || `Location ${index + 1}`}<br/>
              Lat: ${markedLoc.latitude.toFixed(4)}<br/>
              Lon: ${markedLoc.longitude.toFixed(4)}<br/>
              ${markedLoc.description ? `Desc: ${markedLoc.description}` : ''}
            </div>
          `)
      })

      // Add SOS alert markers
      sosAlerts.forEach((alert, index) => {
        L.marker([alert.latitude, alert.longitude], {
          icon: createCustomIcon('#dc2626')
        })
          .addTo(map)
          .bindPopup(`
            <div class="p-2">
              <strong>🚨 SOS Alert #${index + 1}</strong><br/>
              Status: ${alert.status}<br/>
              ${alert.admin_response ? `Admin Response: ${alert.admin_response}` : 'Awaiting response'}<br/>
              Lat: ${alert.latitude.toFixed(4)}<br/>
              Lon: ${alert.longitude.toFixed(4)}<br/>
              <small>${new Date(alert.created_at).toLocaleString()}</small>
            </div>
          `)
          .openPopup()
      })

      // Click handler for marking locations
      const handleMapClick = (e) => {
        if (markerMode && onLocationMark) {
          onLocationMark({
            latitude: e.latlng.lat,
            longitude: e.latlng.lng,
            type: 'marked'
          })
          
          // Add temporary marker
          L.marker([e.latlng.lat, e.latlng.lng], {
            icon: createCustomIcon('#3b82f6')
          })
            .addTo(map)
            .bindPopup('📍 Marked Location<br/>Click to send SOS from here')
            .openPopup()
          
          setMarkerMode(false)
        }
      }

      map.on('click', handleMapClick)

      // Adjust map view to fit all markers
      const allMarkers = [userMarker]
      markedLocations.forEach(markedLoc => {
        allMarkers.push(L.marker([markedLoc.latitude, markedLoc.longitude]))
      })
      sosAlerts.forEach(alert => {
        allMarkers.push(L.marker([alert.latitude, alert.longitude]))
      })

      if (allMarkers.length > 1) {
        const group = new L.FeatureGroup(allMarkers)
        map.fitBounds(group.getBounds().pad(0.1))
      }

      return () => {
        map.off('click', handleMapClick)
      }
    }

    initMap()

    // Cleanup function
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
      }
    }
  }, [mapLoaded, location, sosAlerts, markedLocations, markerMode, onLocationMark])

  if (!location) {
    return (
      <div className="bg-white rounded-2xl shadow-lg p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
          <Navigation className="h-5 w-5 text-blue-500" />
          Weather Map
        </h3>
        <div className="flex items-center justify-center h-64 bg-gray-100 rounded-lg">
          <p className="text-gray-500">Location data not available</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl shadow-lg p-6">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
          <Navigation className="h-5 w-5 text-blue-500" />
          Interactive Weather Map
        </h3>
        <div className="flex gap-2">
          <button
            onClick={() => setMarkerMode(!markerMode)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition duration-200 ${
              markerMode 
                ? 'bg-blue-600 text-white' 
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            {markerMode ? 'Cancel Marking' : 'Mark Location'}
          </button>
        </div>
      </div>
      
      <div className="relative h-64 bg-gray-100 rounded-lg overflow-hidden">
        {mapLoaded ? (
          <>
            <div 
              ref={mapRef} 
              className="w-full h-full"
            />
            {markerMode && (
              <div className="absolute top-4 left-4 bg-blue-600 text-white px-4 py-2 rounded-lg z-[1000]">
                <p className="text-sm font-medium">Click on map to mark location</p>
              </div>
            )}
          </>
        ) : (
          <div className="flex items-center justify-center h-full">
            <p className="text-gray-500">Loading map...</p>
          </div>
        )}
        
        {/* Map overlay with info */}
        <div className="absolute bottom-4 left-4 bg-white bg-opacity-90 p-3 rounded-lg z-[1000]">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-blue-500" />
            <span className="text-sm font-medium">
              {location.lat.toFixed(4)}, {location.lon.toFixed(4)}
            </span>
          </div>
          {sosAlerts.length > 0 && (
            <div className="flex items-center gap-2 mt-2">
              <div className="w-3 h-3 bg-red-500 rounded-full"></div>
              <span className="text-sm text-red-600">
                {sosAlerts.length} SOS Alert(s)
              </span>
            </div>
          )}
          {markedLocations.length > 0 && (
            <div className="flex items-center gap-2 mt-2">
              <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
              <span className="text-sm text-blue-600">
                {markedLocations.length} Marked Location(s)
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-4 text-sm">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
          <span>Your Location</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-red-500 rounded-full"></div>
          <span>SOS Alerts</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-blue-400 rounded-full"></div>
          <span>Marked Locations</span>
        </div>
      </div>
    </div>
  )
}   

export default WeatherMap