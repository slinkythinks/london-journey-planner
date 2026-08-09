import { useState, useEffect } from 'react'
import { searchStations } from '../api/tfl'
import { cleanStationName, formatTime, cleanPlatformName } from './departureUtils'

const API_KEY = import.meta.env.VITE_TFL_API_KEY
const BASE_URL = 'https://api.tfl.gov.uk'

function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debouncedValue
}


// ── New: resolve multiple station IDs (for merged entries) ──
async function resolveAllStops(stationIds) {
  const allStops = await Promise.all(
    stationIds.map(id => resolveToChildStops(id))
  )
  return [...new Set(allStops.flat())]
}

async function resolveToChildStops(stationId) {
  try {
    const response = await fetch(
      `${BASE_URL}/StopPoint/${stationId}?app_key=${API_KEY}`
    )
    if (!response.ok) return [stationId]
    const data = await response.json()

    const children = data.children || []

    const hasTramNaptan =
      stationId.startsWith('940GZZCR') ||
      data.naptanId?.startsWith('940GZZCR') 

    const isTramOnly =
      data.modes?.includes('tram') &&
      !data.modes?.some(m =>
        ['tube', 'elizabeth-line', 'overground', 'dlr',
         'national-rail', 'bus'].includes(m)
      )

    const isTramStop = hasTramNaptan || isTramOnly

    if (isTramStop) {
      const tramChildren = children
        .filter(c => c.id && c.id.startsWith('940GZZCR'))
        .map(c => c.id)

      if (tramChildren.length > 0) {
        console.log('Resolved to tram child stops:', tramChildren)
        return tramChildren
      }

      const selfId = data.naptanId || stationId
      if (selfId.startsWith('940GZZCR')) {
        console.log('Using tram stop directly:', selfId)
        return [selfId]
      }

      if (data.stationNaptan?.startsWith('940GZZCR')) {
        return [data.stationNaptan]
      }

      return [stationId]
    }

    const isBusStop =
      stationId.startsWith('490') ||
      data.naptanId?.startsWith('490') ||
      (data.modes?.includes('bus') &&
       !data.modes?.some(m =>
         ['tube', 'elizabeth-line', 'overground', 'dlr',
          'national-rail', 'tram'].includes(m)
       ))

    if (isBusStop) {
      const collectBusStops = (items) => {
        const individual = []
        for (const item of items) {
          if (item.id && item.id.startsWith('490') && !item.id.startsWith('490G')) {
            individual.push(item.id)
          } else if (item.children?.length > 0) {
            individual.push(...collectBusStops(item.children))
          }
        }
        return individual
      }

      const busStops = collectBusStops(children)
      if (busStops.length > 0) {
        console.log('Resolved to bus child stops:', busStops)
        return [...new Set(busStops)]
      }

      const selfId = data.naptanId || stationId
      if (selfId.startsWith('490') && !selfId.startsWith('490G')) {
        return [selfId]
      }

      const groupChildren = children.filter(c =>
        c.id && (c.id.startsWith('490G') || c.id.startsWith('490'))
      )

      if (groupChildren.length > 0) {
        const nestedResults = await Promise.all(
          groupChildren.slice(0, 10).map(c =>
            fetch(`${BASE_URL}/StopPoint/${c.id}?app_key=${API_KEY}`)
              .then(r => r.ok ? r.json() : null)
              .catch(() => null)
          )
        )

        const nestedStops = nestedResults
          .filter(Boolean)
          .flatMap(d => (d.children || [])
            .filter(c => c.id && c.id.startsWith('490') && !c.id.startsWith('490G'))
            .map(c => c.id)
          )

        if (nestedStops.length > 0) {
          console.log('Resolved to nested bus stops:', nestedStops)
          return [...new Set(nestedStops)]
        }
      }

      return [stationId]
    }

    const railChildren = children
      .filter(c => c.id && (c.id.startsWith('940G') || c.id.startsWith('910G')))
      .map(c => c.id)

    if (railChildren.length > 0) {
      console.log('Resolved to rail child stops:', railChildren)
      return railChildren
    }

    const selfId = data.naptanId || stationId
    if (selfId.startsWith('940G') || selfId.startsWith('910G')) return [selfId]

    return [stationId]
  } catch (err) {
    console.log('Could not resolve child stops:', err)
    return [stationId]
  }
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
              'national-rail', 'tram', 'bus'].includes(m)
            )
          )

          // ── Merge entries with the same cleaned name ──
          // e.g. "Wimbledon" (tube) and "Wimbledon" (tram) become one entry
          // with both IDs stored, shown with a special interchange emoji
          const mergedMap = new Map()

          transitOnly.forEach(s => {
            const cleaned = cleanStationName(s.name).toLowerCase().trim()

            if (mergedMap.has(cleaned)) {
              const existing = mergedMap.get(cleaned)
              // Add this station's ID to the merged entry
              existing.allIds.push(s.id)
              // Merge modes
              existing.modes = [...new Set([...existing.modes, ...(s.modes || [])])]
              existing.isMerged = true
            } else {
              mergedMap.set(cleaned, {
                id: s.id,
                allIds: [s.id],
                name: s.name,
                modes: s.modes || [],
                isMerged: false,
              })
            }
          })

          setSuggestions(Array.from(mergedMap.values()))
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
    onDeparturesChange(null)
  }

  function selectStation(station) {
    setQuery(cleanStationName(station.name))
    setStationName(cleanStationName(station.name))
    // ── Store all IDs for merged entries ──
    setStationId(station.allIds ? station.allIds.join(',') : station.id)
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
      // ── Split comma-separated IDs for merged entries ──
      const stationIds = stationId.split(',')
      const stopIds = await resolveAllStops(stationIds)
      console.log('Fetching arrivals for stops:', stopIds)

      const allArrivals = await Promise.all(
        stopIds.map(id =>
          fetch(`${BASE_URL}/StopPoint/${id}/Arrivals?app_key=${API_KEY}`)
            .then(r => r.ok ? r.json() : [])
            .then(arrivals => arrivals.map(a => ({ ...a, _stopId: id })))
            .catch(() => [])
        )
      )

      const byVehiclePlatform = {}
      allArrivals.flat().forEach(arr => {
        const key = `${arr.vehicleId}-${arr.platformName}`
        if (!byVehiclePlatform[key]) byVehiclePlatform[key] = []
        byVehiclePlatform[key].push(arr)
      })

      const deduped = Object.values(byVehiclePlatform).map(group => {
        if (group.length === 1) return group[0]
        const metro = group.find(a => a.lineId === 'metropolitan')
        return metro || group[0]
      })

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
        _stopId: a._stopId,
      })))

      if (flat.length === 0) {
        onDeparturesChange({ stationName, stationId, departures: [], empty: true })
      } else {
        onDeparturesChange({ stationName, stationId, departures: flat, empty: false })
      }
    } catch (err) {
      setError('Could not load departures. Please try again!')
      console.error(err)
      onDeparturesChange(null)
    } finally {
      setLoading(false)
    }
  }

  // ── Helper — get emoji for a station in the dropdown ──
  function stationEmoji(station) {
    if (station.isMerged) return '🔀'
    const modes = station.modes || []
    const isTramOnly = modes.includes('tram') &&
      !modes.some(m => ['tube', 'elizabeth-line', 'overground',
        'dlr', 'national-rail', 'bus'].includes(m))
    const isBusOnly = modes.includes('bus') &&
      !modes.some(m => ['tube', 'elizabeth-line', 'overground',
        'dlr', 'national-rail'].includes(m))
    if (isTramOnly) return '🚊'
    if (isBusOnly) return '🚌'
    return '🚉'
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
            placeholder="Search station, tram stop or bus stop..."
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
                  className="p-2.5 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-0 text-sm flex items-center gap-2"
                >
                  <span>{stationEmoji(station)}</span>
                  <span>{cleanStationName(station.name)}</span>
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