import { useState, useEffect } from 'react'
import { searchStations } from '../api/tfl'

const API_KEY = import.meta.env.VITE_TFL_API_KEY
const BASE_URL = 'https://api.tfl.gov.uk'

function cleanStationName(name) {
  if (!name) return ''
  return name
    .replace(/ Underground Station$/i, '')
    .replace(/ Rail Station$/i, '')
    .replace(/ DLR Station$/i, '')
    .replace(/ Overground Station$/i, '')
    .replace(/ Elizabeth Line Station$/i, '')
    .replace(/ Tram Stop$/i, '')
    .replace(/ Bus Station$/i, '')
    .replace(/ Ferry Terminal$/i, '')
    .replace(/ Station$/i, '')
    .trim()
}

function formatTime(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debouncedValue
}

async function resolveToChildStops(stationId) {
  try {
    const response = await fetch(
      `${BASE_URL}/StopPoint/${stationId}?app_key=${API_KEY}`
    )
    if (!response.ok) return [stationId]
    const data = await response.json()

    const children = data.children || []

    const transitChildren = children
      .filter(c =>
        c.id &&
        (c.id.startsWith('940G') || c.id.startsWith('910G'))
      )
      .map(c => c.id)

    if (transitChildren.length > 0) {
      console.log('Resolved to transit child stops:', transitChildren)
      return transitChildren
    }

    const selfId = data.naptanId || stationId
    if (selfId.startsWith('940G') || selfId.startsWith('910G')) {
      return [selfId]
    }

    return [stationId]
  } catch (err) {
    console.log('Could not resolve child stops:', err)
    return [stationId]
  }
}

// ── Clean up platform name for display as column header ──
function cleanPlatformName(platformName) {
  if (!platformName) return 'Unknown'
  return platformName
    .replace(/^platform\s*/i, '')
    .replace(/\s+platform$/i, '')
    .trim()
}

function LiveDepartureSearch({ onDeparturesChange }) {
  const [query, setQuery] = useState('')
  const [stationId, setStationId] = useState('')
  const [stationName, setStationName] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [searched, setSearched] = useState(false)

  const debouncedQuery = useDebounce(query, 350)

  useEffect(() => {
    if (debouncedQuery.length > 2 && !stationId) {
      searchStations(debouncedQuery)
        .then(results => {
          const transitOnly = results.filter(s =>
            !s.isAddress &&
            s.modes?.some(m =>
              ['tube', 'elizabeth-line', 'overground', 'dlr',
               'national-rail', 'tram'].includes(m)
            )
          )
          setSuggestions(transitOnly)
        })
        .catch(() => setSuggestions([]))
    } else {
      setSuggestions([])
    }
  }, [debouncedQuery, stationId])

  function handleQueryChange(e) {
    const value = e.target.value
    setQuery(value)
    setStationId('')
    // ── Clear departures when user starts typing again ──
    onDeparturesChange(null)
  }

  function selectStation(station) {
    setQuery(cleanStationName(station.name))
    setStationName(cleanStationName(station.name))
    setStationId(station.id)
    setSuggestions([])
  }

  async function handleSearch(e) {
    e.preventDefault()
    if (!stationId) {
      alert('Please select a station from the dropdown!')
      return
    }
    setLoading(true)
    setError(null)
    setSearched(true)
    onDeparturesChange(null)

    try {
      const stopIds = await resolveToChildStops(stationId)
      console.log('Fetching arrivals for stops:', stopIds)

      const allArrivals = await Promise.all(
        stopIds.map(id =>
          fetch(`${BASE_URL}/StopPoint/${id}/Arrivals?app_key=${API_KEY}`)
            .then(r => r.ok ? r.json() : [])
            .catch(() => [])
        )
      )

      // ── First pass — group by vehicleId+platformName to find duplicates ──
      const byVehiclePlatform = {}
      allArrivals.flat().forEach(arr => {
        const key = `${arr.vehicleId}-${arr.platformName}`
        if (!byVehiclePlatform[key]) byVehiclePlatform[key] = []
        byVehiclePlatform[key].push(arr)
      })

      // ── Second pass — resolve duplicates ──
      // If same vehicle appears on same platform under multiple lineIds,
      // keep Metropolitan if present, otherwise keep the first entry
      const deduped = Object.values(byVehiclePlatform).map(group => {
        if (group.length === 1) return group[0]
        const metro = group.find(a => a.lineId === 'metropolitan')
        return metro || group[0]
      })

      // ── Final dedup by vehicleId+lineId+destinationNaptanId (existing logic) ──
      // Catches any remaining duplicates from fetching multiple child stops
      const seen = new Set()
      const flat = deduped
        .filter(arr => {
          const key = `${arr.vehicleId}-${arr.lineId}-${arr.destinationNaptanId}`
          if (seen.has(key)) return false
          seen.add(key)
          return true
        })
        .sort((a, b) => a.timeToStation - b.timeToStation)

      console.log('Total arrivals found:', flat.length)
      console.log('RAW ARRIVALS SAMPLE:', flat.slice(0, 5).map(a => ({
        lineId: a.lineId,
        lineName: a.lineName,
        platformName: a.platformName,
        destinationName: a.destinationName,
        vehicleId: a.vehicleId,
      })))

      if (flat.length === 0 && searched) {
        setError(null)
        onDeparturesChange({
          stationName,
          departures: [],
          empty: true,
        })
      } else {
        onDeparturesChange({
          stationName,
          departures: flat,
          empty: false,
        })
      }
    } catch (err) {
      setError('Could not load departures. Please try again!')
      console.error(err)
      onDeparturesChange(null)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-4 bg-white rounded-xl shadow-md">
      <h2 className="text-lg font-bold mb-3 text-blue-700">
        🕐 Live Departures
      </h2>

      <form onSubmit={handleSearch} className="flex flex-col gap-3">
        <div className="relative">
          <input
            type="text"
            placeholder="Search station..."
            value={query}
            onChange={handleQueryChange}
            className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {suggestions.length > 0 && (
            <ul className="absolute z-10 w-full bg-white border border-gray-200 rounded-lg shadow-lg mt-1 max-h-48 overflow-y-auto">
              {suggestions.map((station) => (
                <li
                  key={station.id}
                  onClick={() => selectStation(station)}
                  className="p-2.5 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-0 text-sm"
                >
                  {cleanStationName(station.name)}
                </li>
              ))}
            </ul>
          )}
        </div>

        <button
          type="submit"
          className="bg-blue-600 text-white font-bold py-2.5 text-sm rounded-lg hover:bg-blue-700 transition-colors"
        >
          Show Departures 🔍
        </button>
      </form>

      {loading && (
        <p className="text-sm text-gray-400 animate-pulse mt-3 text-center">
          Loading departures...
        </p>
      )}

      {error && (
        <p className="text-sm text-red-500 mt-3 text-center">{error}</p>
      )}
    </div>
  )
}

export default LiveDepartureSearch
export { cleanPlatformName, cleanStationName, formatTime }