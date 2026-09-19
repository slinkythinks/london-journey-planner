import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

function MapSelector({
  fromCoords,
  toCoords,
  onMapClick,
  onMarkerDrag,
  selectingMode,
  onSetMode,
  hideControls = false,
}) {
  const mapRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const fromMarkerRef = useRef(null)
  const toMarkerRef = useRef(null)
  const selectionLineRef = useRef(null)
  const directionArrowRef = useRef(null)
  const connectionPointsRef = useRef(null)

  function updateDirectionArrow(fromPoint, toPoint) {
  const map = mapInstanceRef.current
  if (!map) return

  const [fromLat, fromLng] = fromPoint
  const [toLat, toLng] = toPoint

  // Keep the marker at the same geographic midpoint as the dotted line.
  const arrowPosition = [
    fromLat + (toLat - fromLat) * 0.55,
    fromLng + (toLng - fromLng) * 0.55,
  ]

  // Leaflet renders the polyline in projected screen/layer coordinates.
  // Calculate the direction in those same coordinates rather than using
  // raw latitude/longitude degrees. This keeps the SVG parallel to the
  // visible dotted line at every map position and zoom level.
  const fromPixel = map.latLngToLayerPoint(L.latLng(fromLat, fromLng))
  const toPixel = map.latLngToLayerPoint(L.latLng(toLat, toLng))

  const rotation = Math.atan2(
    toPixel.y - fromPixel.y,
    toPixel.x - fromPixel.x
  ) * (180 / Math.PI)

  const arrowHtml = `
    <div
      style="
        width:30px;
        height:30px;
        display:flex;
        align-items:center;
        justify-content:center;
        transform:rotate(${rotation}deg);
        transform-origin:center;
        pointer-events:none;
        filter:drop-shadow(0 1px 1px rgba(0,0,0,0.3));
      "
      aria-hidden="true"
    >
      <svg
        width="30"
        height="30"
        viewBox="0 0 30 30"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M4 15 H23"
          fill="none"
          stroke="white"
          stroke-width="5"
          stroke-linecap="round"
        />
        <path
          d="M16 8 L24 15 L16 22"
          fill="none"
          stroke="white"
          stroke-width="5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          d="M4 15 H23"
          fill="none"
          stroke="#2563eb"
          stroke-width="3"
          stroke-linecap="round"
        />
        <path
          d="M16 8 L24 15 L16 22"
          fill="none"
          stroke="#2563eb"
          stroke-width="3"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </div>
  `

  const icon = L.divIcon({
    className: '',
    html: arrowHtml,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  })

  if (!directionArrowRef.current) {
    directionArrowRef.current = L.marker(arrowPosition, {
      icon,
      interactive: false,
      keyboard: false,
      zIndexOffset: 500,
    }).addTo(map)
  } else {
    directionArrowRef.current.setLatLng(arrowPosition)
    directionArrowRef.current.setIcon(icon)
  }
}

  function updateLineAndArrow(fromPoint, toPoint) {
    if (!mapInstanceRef.current) return

    if (!selectionLineRef.current) {
      selectionLineRef.current = L.polyline([fromPoint, toPoint], {
        color: '#2563eb',
        weight: 3,
        opacity: 0.8,
        dashArray: '8 6',
      }).addTo(mapInstanceRef.current)
    } else {
      selectionLineRef.current.setLatLngs([fromPoint, toPoint])
    }

    updateDirectionArrow(fromPoint, toPoint)
  }

  function updateLineDuringDrag(type, latlng) {
    const draggedPoint = [latlng.lat, latlng.lng]

    if (type === 'from' && toMarkerRef.current) {
      const toPosition = toMarkerRef.current.getLatLng()

      updateLineAndArrow(
        draggedPoint,
        [toPosition.lat, toPosition.lng]
      )
    }

    if (type === 'to' && fromMarkerRef.current) {
      const fromPosition = fromMarkerRef.current.getLatLng()

      updateLineAndArrow(
        [fromPosition.lat, fromPosition.lng],
        draggedPoint
      )
    }
  }

  // ── Keep both callback refs in sync with latest props ──
  // Leaflet's click handler is registered once on mount and would
  // otherwise capture stale closures
  const selectingModeRef = useRef(selectingMode)
  const onMapClickRef = useRef(onMapClick)
  const onMarkerDragRef = useRef(onMarkerDrag)

  useEffect(() => {
    selectingModeRef.current = selectingMode
  }, [selectingMode])

  useEffect(() => {
    onMapClickRef.current = onMapClick
  }, [onMapClick])

  useEffect(() => {
    onMarkerDragRef.current = onMarkerDrag
  }, [onMarkerDrag])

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
      if (directionArrowRef.current) {
        directionArrowRef.current.remove()
        directionArrowRef.current = null
      }

      if (selectionLineRef.current) {
        selectionLineRef.current.remove()
        selectionLineRef.current = null
      }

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
        draggable: true,
        autoPan: true,
        icon: L.divIcon({
          className: '',
          html: `
            <div
              style="
                background:#22c55e;
                width:14px;
                height:14px;
                border-radius:50%;
                border:2px solid white;
                box-shadow:0 1px 3px rgba(0,0,0,0.3);
                cursor:grab;
              "
              aria-label="Draggable From marker"
            ></div>
          `,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        }),
      })
        .addTo(mapInstanceRef.current)
        .bindPopup('From — drag to move')

      fromMarkerRef.current.on('drag', event => {
        const position = event.target.getLatLng()
        updateLineDuringDrag('from', position)
      })

      fromMarkerRef.current.on('dragend', event => {
        const position = event.target.getLatLng()

        onMarkerDragRef.current?.(
          position.lat,
          position.lng,
          'from'
        )
      })
    }
  }, [fromCoords])

  // Update to marker
  useEffect(() => {
    if (!mapInstanceRef.current) return
    if (toMarkerRef.current) toMarkerRef.current.remove()
    if (toCoords) {
      toMarkerRef.current = L.marker(toCoords, {
        draggable: true,
        autoPan: true,
        icon: L.divIcon({
          className: '',
          html: `
            <div
              style="
                background:#ef4444;
                width:14px;
                height:14px;
                border-radius:50%;
                border:2px solid white;
                box-shadow:0 1px 3px rgba(0,0,0,0.3);
                cursor:grab;
              "
              aria-label="Draggable To marker"
            ></div>
          `,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        }),
      })
        .addTo(mapInstanceRef.current)
        .bindPopup('To — drag to move')
      
      toMarkerRef.current.on('drag', event => {
        const position = event.target.getLatLng()
        updateLineDuringDrag('to', position)
      })

      toMarkerRef.current.on('dragend', event => {
        const position = event.target.getLatLng()

        onMarkerDragRef.current?.(
          position.lat,
          position.lng,
          'to'
        )
      })
    }
  }, [toCoords])

  // Draw a direct connection once both map points have been selected.
  useEffect(() => {
    if (!mapInstanceRef.current) return

    if (selectionLineRef.current) {
      selectionLineRef.current.remove()
      selectionLineRef.current = null
    }

    if (directionArrowRef.current) {
      directionArrowRef.current.remove()
      directionArrowRef.current = null
    }

    if (fromCoords && toCoords) {
      updateLineAndArrow(fromCoords, toCoords)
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