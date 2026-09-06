import { useState, useEffect } from 'react'
import { Bus, Clock3, Repeat2, Search, TrainFront, TramFront } from 'lucide-react'
import { searchStations } from '../api/tfl'
import { getDarwinBoard } from '../api/darwin'
import { normaliseDarwinBoard } from '../utils/normaliseDarwinBoard'
import { resolveCrs } from '../data/naptanToCrs'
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

function isBusStopId(id) {
  return String(id || '').startsWith('490')
}

function isTramStopId(id) {
  return String(id || '').startsWith('940GZZCR')
}

function isRailLikeMode(mode) {
  return ['national-rail', 'overground', 'elizabeth-line'].includes(String(mode || '').toLowerCase())
}

function hasDarwinEligibleModes(modes = []) {
  return (Array.isArray(modes) ? modes : []).some(isRailLikeMode)
}

function getBusStopTowards(stopPoint) {
  if (!stopPoint) return ''

  const directValue = stopPoint.towards || stopPoint.towardsName
  const propertyValue = (stopPoint.additionalProperties || []).find(property =>
    ['towards', 'direction', 'onwarddestination'].includes(
      String(property.key || property.name || '').toLowerCase()
    )
  )?.value

  return String(directValue || propertyValue || '')
    .replace(/^towards\s+/i, '')
    .trim()
}

async function fetchTflArrivals(stopIds) {
  if (!Array.isArray(stopIds) || stopIds.length === 0) {
    return []
  }

  const allArrivals = await Promise.all(
    stopIds.map(async id => {
      const [arrivals, stopPoint] = await Promise.all([
        fetch(`${BASE_URL}/StopPoint/${id}/Arrivals?app_key=${API_KEY}`)
          .then(r => r.ok ? r.json() : [])
          .catch(() => []),
        isBusStopId(id)
          ? fetch(`${BASE_URL}/StopPoint/${id}?app_key=${API_KEY}`)
            .then(r => r.ok ? r.json() : null)
            .catch(() => null)
          : Promise.resolve(null),
      ])

      const stopTowards = getBusStopTowards(stopPoint)
      return arrivals.map(arrival => ({ ...arrival, _stopId: id, _stopTowards: stopTowards }))
    })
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
  return deduped
    .filter(arr => {
      const key = `${arr.vehicleId}-${arr.lineId}-${arr.destinationNaptanId}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((a, b) => a.timeToStation - b.timeToStation)
}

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
        return tramChildren
      }

      const selfId = data.naptanId || stationId
      if (selfId.startsWith('940GZZCR')) {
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
          return [...new Set(nestedStops)]
        }
      }

      return [stationId]
    }

    const railChildren = children
      .filter(c => c.id && (c.id.startsWith('940G') || c.id.startsWith('910G')))
      .map(c => c.id)

    if (railChildren.length > 0) {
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

function getTflOnlyStopIds(stopIds, modes = []) {
  const modeSet = new Set((Array.isArray(modes) ? modes : []).map(m => String(m || '').toLowerCase()))
  const hasTubeOrDlr = modeSet.has('tube') || modeSet.has('dlr')
  const hasBus = modeSet.has('bus')
  const hasTram = modeSet.has('tram')

  return stopIds.filter(id => {
    if (isBusStopId(id)) return hasBus
    if (isTramStopId(id)) return hasTram
    if (String(id || '').startsWith('940G')) return hasTubeOrDlr
    return false
  })
}

function LiveDepartureSearch({ onDeparturesChange }) {
  const [query, setQuery] = useState('')
  const [stationId, setStationId] = useState('')
  const [stationName, setStationName] = useState('')
  const [selectedStationModes, setSelectedStationModes] = useState([])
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

          const mergedMap = new Map()

          transitOnly.forEach(s => {
            const cleaned = cleanStationName(s.name).toLowerCase().trim()
            const modes = s.modes || []

            // ── Determine if this is primarily a NR station ──
            const isNROnly = modes.some(m => isRailLikeMode(m)) &&
              !modes.some(m => ['tube', 'dlr', 'elizabeth-line', 'overground', 'tram', 'bus'].includes(m))

            const isTubeOnly = modes.some(m => ['tube', 'dlr', 'elizabeth-line', 'overground'].includes(m)) &&
              !modes.some(m => isRailLikeMode(m)) &&
              !modes.some(m => ['bus', 'tram'].includes(m))

            const isBusOnly = modes.some(m => m === 'bus') &&
              !modes.some(m => ['tube', 'dlr', 'elizabeth-line', 'overground', 'national-rail', 'tram'].includes(m))

            const isTramOnly = modes.some(m => m === 'tram') &&
              !modes.some(m => ['tube', 'dlr', 'elizabeth-line', 'overground', 'national-rail', 'bus'].includes(m))

            // ── Use name + mode category as merge key ──
            // This keeps NR and tube entries separate at the same station
            const modeCategory = isNROnly ? 'rail'
              : isTubeOnly ? 'tube'
              : isBusOnly ? 'bus'
              : isTramOnly ? 'tram'
              : 'mixed'

            const mergeKey = `${cleaned}|${modeCategory}`

            if (mergedMap.has(mergeKey)) {
              const existing = mergedMap.get(mergeKey)
              existing.allIds.push(s.id)
              existing.modes = [...new Set([...existing.modes, ...modes])]
              existing.isMerged = true
            } else {
              mergedMap.set(mergeKey, {
                id: s.id,
                allIds: [s.id],
                name: s.name,
                modes,
                isMerged: false,
                modeCategory,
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
    setStationName('')
    setSelectedStationModes([])
    onDeparturesChange(null)
  }

  function selectStation(station) {
    setQuery(cleanStationName(station.name))
    setStationName(cleanStationName(station.name))
    setSelectedStationModes(station.modes || [])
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

    console.log('=== DEPARTURE SEARCH DEBUG ===', {
  stationId,
  stationName,
  selectedStationModes,
  query,
})

    try {
      const stationIds = stationId.split(',')
      const stopIds = await resolveAllStops(stationIds)

      const shouldTryDarwin = hasDarwinEligibleModes(selectedStationModes)

      // ── Determine if this is a pure NR station ──
      // Pure NR stations have no tube/DLR/overground/bus/tram modes
      // TfL Arrivals API doesn't serve NR — only Darwin does
      // ── Pure NR station — use Darwin only, no TfL arrivals ──
     const isPureNR = selectedStationModes.length > 0 &&
        selectedStationModes.every(m => m === 'national-rail')

      const tflStopIds = isPureNR
        ? []  // Darwin handles NR, TfL Arrivals doesn't
        : stopIds.filter(id => {
            const idStr = String(id || '')
            if (idStr.startsWith('910G')) return false  // exclude NR from TfL
            return true  // include 940G tube, 490 bus, tram
          })

      // ── For pure NR, resolve CRS from the station ID directly ──
      const crsResolution = (shouldTryDarwin || isPureNR)
        ? resolveCrs({ stopIds, stationName, query })
        : { crs: null, matchedBy: null, matchedValue: null }


      const crs = crsResolution?.crs || null


      const [tflDepartures, darwinPayload] = await Promise.all([
        tflStopIds.length > 0
          ? fetchTflArrivals(tflStopIds)
          : Promise.resolve([]),
        shouldTryDarwin && crs
          ? getDarwinBoard(crs).catch(err => {
              console.error('Darwin fetch failed:', err)
              return null
            })
          : Promise.resolve(null),
      ])

      const darwinBoard = darwinPayload ? normaliseDarwinBoard(darwinPayload) : null

      const hasTfl = tflDepartures.length > 0
      const hasDarwin = Boolean(darwinBoard && !darwinBoard.empty)

      
      console.log('=== RESOLVED STOP IDs ===', stopIds)
console.log('=== CRS RESOLUTION ===', crsResolution)
console.log('=== TFL STOP IDs ===', tflStopIds)


      onDeparturesChange({
        stationName,
        stationId,
        stopIds,
        empty: !hasTfl && !hasDarwin,
        tflDepartures,
        darwinBoard,
        hasTfl,
        hasDarwin,
        crs,
        crsMatchedBy: crsResolution?.matchedBy || null,
        crsMatchedValue: crsResolution?.matchedValue || null,
      })
    } catch (err) {
      setError('Could not load departures. Please try again!')
      console.error(err)
      onDeparturesChange(null)
    } finally {
      setLoading(false)
    }
  }

  function StationIcon({ station }) {
    if (station.isMerged) return <Repeat2 size={17} aria-hidden="true" />
    if (station.modeCategory === 'rail') return <TrainFront size={17} aria-hidden="true" />
    const modes = station.modes || []
    const isTramOnly = modes.includes('tram') &&
      !modes.some(m => ['tube', 'elizabeth-line', 'overground', 'dlr', 'national-rail', 'bus'].includes(m))
    const isBusOnly = modes.includes('bus') &&
      !modes.some(m => ['tube', 'elizabeth-line', 'overground', 'dlr', 'national-rail'].includes(m))
    if (isTramOnly) return <TramFront size={17} aria-hidden="true" />
    if (isBusOnly) return <Bus size={17} aria-hidden="true" />
    return <TrainFront size={17} aria-hidden="true" />
  }

  return (
    <div className="p-4 bg-white rounded-xl shadow-md">
      <h2 className="text-lg font-bold mb-3 text-blue-700 flex items-center gap-2">
        <Clock3 size={20} aria-hidden="true" />
        Live Departures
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
                  <span><StationIcon station={station} /></span>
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
          <Search size={17} className="inline mr-1.5 -mt-0.5" aria-hidden="true" />
          Show Departures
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
