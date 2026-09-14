import { useEffect, useRef } from 'react'
import { MapContainer, TileLayer, Polyline, CircleMarker, Popup, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { isDefaultBusImageLine } from '../utils/busAppearance'

// ── Reuse the same line colours from App.jsx ──
const LINE_COLOURS = {
  'bakerloo':          '#B36305',
  'central':           '#E32017',
  'circle':            '#FFD300',
  'district':          '#00782A',
  'hammersmith-city':  '#F3A9BB',
  'jubilee':           '#A0A5A9',
  'metropolitan':      '#9B0056',
  'northern':          '#000000',
  'piccadilly':        '#003688',
  'victoria':          '#0098D4',
  'waterloo-city':     '#95CDBA',
  'elizabeth':         '#6950A1',
  'dlr':               '#00A4A7',
  'lioness':           '#FDD008',
  'mildmay':           '#0270AD',
  'windrush':          '#EE2E24',
  'weaver':            '#7B2D8B',
  'suffragette':       '#5E9E3E',
  'liberty':           '#6B6B6B',
  'london-overground': '#EE7C0E',
  'overground':        '#EE7C0E',
  'tram':              '#84B817',
  'bus':               '#E8251F',
  'walking':           '#4B5563',
}

function getColour(leg) {
  if (leg.mode?.name === 'walking') return '#9CA3AF'

  if (leg.mode?.name === 'bus') {
    const lineId = leg.routeOptions?.[0]?.lineIdentifier?.id || ''
    return isDefaultBusImageLine(lineId) ? '#6B7280' : '#E8251F'
  }

  const lineId = (leg.routeOptions?.[0]?.lineIdentifier?.id || '').toLowerCase()
  const modeName = (leg.mode?.name || '').toLowerCase()
  return LINE_COLOURS[lineId] || LINE_COLOURS[modeName] || '#6B7280'
}

// ── Parse TfL lineString (array of "lat,lng lat,lng ..." strings) ──
function parseLineString(lineString) {
  if (!lineString) return []

  // ── TfL returns lineString as a JSON string of [[lat, lng], ...] pairs ──
  if (typeof lineString === 'string') {
    try {
      const parsed = JSON.parse(lineString)
      if (Array.isArray(parsed)) {
        return parsed
          .map(pair => {
            if (Array.isArray(pair) && pair.length >= 2) {
              const [lat, lng] = pair
              if (!isNaN(lat) && !isNaN(lng)) return [lat, lng]
            }
            return null
          })
          .filter(Boolean)
      }
    } catch (err) {
      console.log('Failed to parse lineString:', err)
    }
  }

  // ── Fallback for array format (just in case) ──
  if (Array.isArray(lineString)) {
    return lineString.flatMap(segment => {
      if (typeof segment !== 'string') return []
      return segment.trim().split(' ').map(pair => {
        const [lng, lat] = pair.split(',').map(Number)
        if (isNaN(lat) || isNaN(lng)) return null
        return [lat, lng]
      }).filter(Boolean)
    })
  }

  return []
}

// ── Auto-fit map to bounds ──
function FitBounds({ bounds }) {
  const map = useMap()
  useEffect(() => {
    if (bounds && bounds.length > 0) {
      map.fitBounds(bounds, { padding: [30, 30] })
    }
  }, [bounds, map])
  return null
}

// function ScrollZoomController() {
//   const map = useMap()

//   useEffect(() => {
//     map.scrollWheelZoom.disable()

//     const enableOnClick = () => map.scrollWheelZoom.enable()
//     const disableOnBlur = () => map.scrollWheelZoom.disable()

//     map.on('click', enableOnClick)
//     map.getContainer().addEventListener('mouseleave', disableOnBlur)

//     return () => {
//       map.off('click', enableOnClick)
//       map.getContainer().removeEventListener('mouseleave', disableOnBlur)
//     }
//   }, [map])

//   return null
// }

function JourneyMap({ journey }) {
  if (!journey) return null

  const legs = journey.legs || []

    // ── TEMP DEBUG ──
    legs.forEach((leg, i) => {
      console.log(`Leg ${i} (${leg.mode?.name}) path:`, {
        hasPath: !!leg.path,
        lineString: leg.path?.lineString,
        lineStringType: typeof leg.path?.lineString,
        isArray: Array.isArray(leg.path?.lineString),
        firstElement: leg.path?.lineString?.[0],
      })
    })
    // ── END TEMP DEBUG ──

  // ── Build segments for each leg ──
  const segments = legs.map(leg => {
    const colour = getColour(leg)
    const isWalking = leg.mode?.name === 'walking'

    // Try to use TfL's lineString geometry first
    const lineString = leg.path?.lineString
    let points = parseLineString(lineString)

    // Fall back to straight line between departure and arrival
    if (points.length < 2) {
      const depLat = leg.departurePoint?.lat
      const depLng = leg.departurePoint?.lon
      const arrLat = leg.arrivalPoint?.lat
      const arrLng = leg.arrivalPoint?.lon

      if (depLat && depLng && arrLat && arrLng) {
        points = [[depLat, depLng], [arrLat, arrLng]]
      }
    }

    return { leg, points, colour, isWalking }
  }).filter(s => s.points.length >= 2)

  // ── Collect all station markers ──
  const stations = []
  legs.forEach(leg => {
    const dep = leg.departurePoint
    const arr = leg.arrivalPoint
    if (dep?.lat && dep?.lon) {
      stations.push({
        lat: dep.lat,
        lng: dep.lon,
        name: dep.commonName || '',
        isOrigin: true,
      })
    }
    if (arr?.lat && arr?.lon) {
      stations.push({
        lat: arr.lat,
        lng: arr.lon,
        name: arr.commonName || '',
        isOrigin: false,
      })
    }
  })

  // ── Calculate bounds from all points ──
  const allPoints = segments.flatMap(s => s.points)
  const bounds = allPoints.length > 0 ? allPoints : [[51.5, -0.1]]

  // ── Origin and destination markers ──
  const origin = stations[0]
  const destination = stations[stations.length - 1]

  return (
    <MapContainer
      center={[51.505, -0.09]}
      zoom={12}
      className="w-full h-full rounded-xl"
      zoomControl={true}
      scrollWheelZoom={true}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <FitBounds bounds={bounds} />
      
      {/* ADD THIS BACK FOR SCROLL MAP ON CICK */}
      {/* <ScrollZoomController /> */}

      {/* ── Route lines ── */}
      {segments.map((seg, i) => (
        <Polyline
          key={i}
          positions={seg.points}
          pathOptions={{
            color: seg.colour,
            weight: seg.isWalking ? 2 : 4,
            opacity: seg.isWalking ? 0.6 : 0.9,
            dashArray: seg.isWalking ? '6 8' : null,
          }}
        />
      ))}

      {/* ── Interchange station markers ── */}
      {stations.map((station, i) => {
        const isEndpoint = i === 0 || i === stations.length - 1
        return (
          <CircleMarker
            key={i}
            center={[station.lat, station.lng]}
            radius={isEndpoint ? 7 : 4}
            pathOptions={{
              color: isEndpoint ? '#1d4ed8' : '#6b7280',
              fillColor: isEndpoint ? '#3b82f6' : '#ffffff',
              fillOpacity: 1,
              weight: isEndpoint ? 2 : 1.5,
            }}
          >
            {station.name && (
              <Popup>
                <span className="text-xs font-medium">
                  {station.name
                    .replace(/ Underground Station$/i, '')
                    .replace(/ Rail Station$/i, '')
                    .replace(/ Station$/i, '')
                    .trim()
                  }
                </span>
              </Popup>
            )}
          </CircleMarker>
        )
      })}
    </MapContainer>
  )
}

export default JourneyMap