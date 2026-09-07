import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

function MapSelector({ fromCoords, toCoords, onMapClick, selectingMode, onSetMode, hideControls = false }) {
  const mapRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const fromMarkerRef = useRef(null)
  const toMarkerRef = useRef(null)
  const selectionLineRef = useRef(null)

  // ── Keep both callback refs in sync with latest props ──
  // Leaflet's click handler is registered once on mount and would
  // otherwise capture stale closures
  const selectingModeRef = useRef(selectingMode)
  const onMapClickRef = useRef(onMapClick)

  useEffect(() => {
    selectingModeRef.current = selectingMode
  }, [selectingMode])

  useEffect(() => {
    onMapClickRef.current = onMapClick
  }, [onMapClick])

  useEffect(() => {
    if (mapInstanceRef.current) return

    mapInstanceRef.current = L.map(mapRef.current).setView([51.505, -0.09], 11)

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors'
    }).addTo(mapInstanceRef.current)

    mapInstanceRef.current.on('click', (e) => {
      const { lat, lng } = e.latlng
      onMapClickRef.current(lat, lng, selectingModeRef.current)
    })

    // ── Cleanup — remove map when component unmounts ──
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
      }
    }
  }, [])

  // Update from marker
  useEffect(() => {
    if (!mapInstanceRef.current) return
    if (fromMarkerRef.current) fromMarkerRef.current.remove()
    if (fromCoords) {
      fromMarkerRef.current = L.marker(fromCoords, {
        icon: L.divIcon({
          className: '',
          html: '<div style="background:#22c55e;width:14px;height:14px;border-radius:50%;border:2px solid white;box-shadow:0 1px 3px rgba(0,0,0,0.3)"></div>',
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        })
      }).addTo(mapInstanceRef.current).bindPopup('From')
    }
  }, [fromCoords])

  // Update to marker
  useEffect(() => {
    if (!mapInstanceRef.current) return
    if (toMarkerRef.current) toMarkerRef.current.remove()
    if (toCoords) {
      toMarkerRef.current = L.marker(toCoords, {
        icon: L.divIcon({
          className: '',
          html: '<div style="background:#ef4444;width:14px;height:14px;border-radius:50%;border:2px solid white;box-shadow:0 1px 3px rgba(0,0,0,0.3)"></div>',
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        })
      }).addTo(mapInstanceRef.current).bindPopup('To')
    }
  }, [toCoords])

  // Draw a direct connection once both map points have been selected.
  useEffect(() => {
    if (!mapInstanceRef.current) return
    if (selectionLineRef.current) selectionLineRef.current.remove()

    if (fromCoords && toCoords) {
      selectionLineRef.current = L.polyline([fromCoords, toCoords], {
        color: '#2563eb',
        weight: 3,
        opacity: 0.8,
        dashArray: '8 6',
      }).addTo(mapInstanceRef.current)
    }
  }, [fromCoords, toCoords])

  // Fit bounds when both markers set
  useEffect(() => {
    if (!mapInstanceRef.current) return
    if (fromCoords && toCoords) {
      mapInstanceRef.current.fitBounds([fromCoords, toCoords], {
        padding: [40, 40]
      })
    }
  }, [fromCoords, toCoords])

  return (
    <div className="flex flex-col gap-2">
      {!hideControls && (
        <>
          <div className="grid grid-cols-2 gap-1 bg-gray-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => onSetMode('from')}
              className={`text-xs font-medium py-1.5 rounded-md transition-colors ${
                selectingMode === 'from'
                  ? 'bg-green-500 text-white shadow'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              📍 Set From
            </button>
            <button
              type="button"
              onClick={() => onSetMode('to')}
              className={`text-xs font-medium py-1.5 rounded-md transition-colors ${
                selectingMode === 'to'
                  ? 'bg-red-500 text-white shadow'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              📍 Set To
            </button>
          </div>
          <p className="text-xs text-gray-400 text-center">
            {selectingMode === 'from'
              ? '🟢 Click map to set departure point'
              : '🔴 Click map to set destination'
            }
          </p>
        </>
      )}
      <div
        ref={mapRef}
        className="journey-map-selector w-full rounded-lg overflow-hidden border border-gray-200"
        style={{ height: hideControls ? '500px' : '400px' }}
      />
    </div>
  )
}

export default MapSelector