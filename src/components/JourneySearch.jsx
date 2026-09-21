import { useState, useEffect, useRef } from 'react'
import { ArrowUpDown, Bus, MapPin, Search, TrainFront, X } from 'lucide-react'
import {
  searchStations,
  reverseGeocode,
  getStopPointCoordinates,
} from '../api/tfl'

function cleanStationName(name) {
  if (!name) return ''

  let cleaned = String(name).trim()

  // Preserve "Bus Station" because it is part of the destination name.
  const isBusStation = / Bus Station$/i.test(cleaned)

  cleaned = cleaned
    .replace(/ Underground Station$/i, '')
    .replace(/ Rail Station$/i, '')
    .replace(/ DLR Station$/i, '')
    .replace(/ Overground Station$/i, '')
    .replace(/ Elizabeth Line Station$/i, '')
    .replace(/ Tram Stop$/i, '')
    .replace(/ Ferry Terminal$/i, '')

  const nonTransportWords = [
    'police', 'fire', 'petrol', 'power', 'pumping', 'signal',
    'tv', 'radio', 'space', 'weather', 'coast', 'lifeboat',
    'ambulance', 'army', 'naval', 'air', 'military', 'research',
    'service', 'filling', 'charging', 'base', 'work', 'works', 'coach'
  ]

  const stationSuffix = / Station$/i

  if (!isBusStation && stationSuffix.test(cleaned)) {
    const wordBeforeStation = cleaned
      .replace(/ Station$/i, '')
      .split(' ')
      .pop()
      ?.toLowerCase() || ''

    const isNonTransport = nonTransportWords.some(word =>
      wordBeforeStation.includes(word)
    )

    if (!isNonTransport) {
      cleaned = cleaned.replace(/ Station$/i, '')
    }
  }

  return cleaned.trim()
}

function getTodayDate() {
  return new Date().toISOString().split('T')[0]
}

function getCurrentTime() {
  const now = new Date()
  return now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debouncedValue
}

function normaliseSearchText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9\s&-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function matchesSearchQuery(name, query, aliases = []) {
  const queryText = normaliseSearchText(query)
  if (!queryText) return true

  const candidates = [
    normaliseSearchText(name),
    ...aliases.map(normaliseSearchText),
  ].filter(Boolean)

  const queryWords = queryText.split(/\s+/).filter(Boolean)

  return candidates.some(candidate =>
    candidate.includes(queryText) ||
    queryWords.every(word => candidate.includes(word))
  )
}

function getStationSearchScore(name, query, aliases = []) {
  const nameLower = normaliseSearchText(cleanStationName(name))
  const queryLower = normaliseSearchText(query)
  const aliasTexts = aliases.map(alias => normaliseSearchText(alias))

  if (!nameLower || !queryLower) return 0

  const nameWords = nameLower.split(/\s+/)
  const queryWords = queryLower.split(/\s+/).filter(Boolean)
  const firstWord = nameWords[0] || ''

  const allCandidateTexts = [nameLower, ...aliasTexts]

  if (allCandidateTexts.some(text => text === queryLower)) return 10
  if (firstWord === queryLower && nameWords.length > 1) return 9
  if (allCandidateTexts.some(text => text.startsWith(queryLower + ' '))) return 8
  if (allCandidateTexts.some(text => text.startsWith(queryLower))) return 7

  if (
    queryWords.length > 1 &&
    allCandidateTexts.some(text => {
      const words = text.split(/\s+/)
      return queryWords.every(word => words.some(candidateWord => candidateWord.startsWith(word)))
    })
  ) {
    return 6
  }

  if (firstWord.startsWith(queryLower)) return 5
  if (nameWords.some(word => word.startsWith(queryLower))) return 4
  if (allCandidateTexts.some(text => queryWords.every(word => text.includes(word)))) return 3
  if (allCandidateTexts.some(text => text.includes(queryLower))) return 2

  return 0
}

function prioritisePreferredJourneyAddress(results, query) {
  const queryText = normaliseSearchText(query)

  const shouldBoostImperial =
    queryText.length >= 4 &&
    'imperial college london'.includes(queryText)

      // If NOT Imperial, put the National Rail Stansted result first from `stan`.
  if (!shouldBoostImperial && isStanstedAirportQuery(query)) {
    const preferredIndex = results.findIndex(
      isPreferredStanstedAirportRail
    )

    if (preferredIndex > 0) {
      const reordered = [...results]
      const [preferred] = reordered.splice(preferredIndex, 1)
      reordered.unshift(preferred)
      return reordered
    }
  }

    // If NOT Imperial, try the specifically requested Wisley address first.
  if (!shouldBoostImperial && isRhsGardenWisleyQuery(query)) {
    const preferredIndex = results.findIndex(
      isPreferredRhsGardenWisleyAddress
    )

    if (preferredIndex > 0) {
      const reordered = [...results]
      const [preferred] = reordered.splice(preferredIndex, 1)
      reordered.unshift(preferred)
      return reordered
    }
  }

  // If NOT Imperial, try Gatwick
  if (!shouldBoostImperial) {
    const shouldBoostGatwick = isGatwickAirportQuery(query)
    
    if (!shouldBoostGatwick) return results

    const preferredIndex = results.findIndex(
  isPreferredGatwickAirportAddress
)

    if (preferredIndex <= 0) return results
    const reordered = [...results]
    const [preferred] = reordered.splice(preferredIndex, 1)
    reordered.unshift(preferred)
    return reordered
  }

  // Imperial reorder (keep original behavior)
  const preferredIndex = results.findIndex(result => {
    if (!result?.isAddress) return false
    const name = normaliseSearchText(result.name)
    return (
      name === 'imperial college london' ||
      name.startsWith('imperial college london ')
    )
  })

  if (preferredIndex <= 0) return results
  const reordered = [...results]
  const [preferred] = reordered.splice(preferredIndex, 1)
  reordered.unshift(preferred)
  return reordered
}

function isImperialCollegeQuery(query) {
  const queryText = normaliseSearchText(query)
  if (!queryText || queryText.length < 4) return false

  const targetWords = ['imperial', 'college', 'london']
  const queryWords = queryText.split(/\s+/).filter(Boolean)

  return queryWords.every(queryWord =>
    targetWords.some(targetWord => targetWord.startsWith(queryWord))
  )
}

function isPreferredImperialCollegeAddress(station) {
  if (!station?.isAddress) return false

  const name = normaliseSearchText(station.name)
  return (
    name === 'imperial college london' ||
    name.startsWith('imperial college london ')
  )
}

function isGatwickAirportQuery(query) {
  const queryText = normaliseSearchText(query)
  if (!queryText || queryText.length < 3) return false
  const targetWords = ['gatwick', 'airport', 'london', 'lgw']
  const queryWords = queryText.split(/\s+/).filter(Boolean)
  return queryWords.every(queryWord =>
    targetWords.some(targetWord => targetWord.startsWith(queryWord))
  )
}

function isStanstedAirportQuery(query) {
  const queryText = normaliseSearchText(query)
  if (!queryText || queryText.length < 4) return false

  const queryWords = queryText.split(/\s+/).filter(Boolean)

  // Activate for every meaningful Stansted prefix:
  // stans, stanst, stanste, stansted, stansted airport, etc.
  // `station` and unrelated `stan…` words do not match because they are
  // not prefixes of the exact target word `stansted`.
  return queryWords.some(word =>
    word.length >= 4 &&
    word.length <= 'stansted'.length &&
    'stansted'.startsWith(word)
  )
}

function isLutonAirportQuery(query) {
  const queryText = normaliseSearchText(query)
  if (!queryText) return false

  const queryWords = queryText.split(/\s+/).filter(Boolean)
  const targetWords = ['london', 'luton', 'airport']

  // Allow either a Luton-led search (`luto`, `luton a`) or a London-led
  // search (`londo`, `london l`, `london lu`, `london luton airport`).
  // Every typed word must still be a prefix of one of the intended airport
  // words, so unrelated London searches do not inject this result.
  const startsWithLutonOrLondon =
    queryText.startsWith('luto') ||
    queryText.startsWith('londo')

  return (
    startsWithLutonOrLondon &&
    queryWords.every(queryWord =>
      targetWords.some(targetWord => targetWord.startsWith(queryWord))
    )
  )
}

function getLutonAirportFallbackAddress() {
  return {
    // Coordinate endpoint accepted by the existing journey planner.
    // If needed, replace only this value with your verified map-point
    // coordinate for the airport terminal.
    id: '51.878399,-0.3757925',
    name: 'London Luton Airport',
    isAddress: true,
    modes: [],
  }
}

function isPreferredLutonAirportAddress(station) {
  if (!station?.isAddress) return false

  const name = normaliseSearchText(station.name)
  return name === 'london luton airport' || name === 'luton airport'
}

function isRhsGardenWisleyQuery(query) {
  const queryText = normaliseSearchText(query)
  if (!queryText || queryText.length < 3) return false

  const queryWords = queryText.split(/\s+/).filter(Boolean)

  // Only activate this boost when the user has typed Wisley, or a prefix
  // of Wisley such as `wis`. Do not boost every result beginning with RHS.
  return queryWords.some(word =>
    word.length >= 3 && 'wisley'.startsWith(word)
  )
}

function isPreferredGatwickAirportAddress(station) {
  const name = normaliseSearchText(station?.name)

  return (
    name === 'gatwick airport' ||
    name === 'london gatwick airport' ||
    name.startsWith('gatwick airport ') ||
    name.startsWith('london gatwick airport ')
  )
}

function isPreferredStanstedAirportRail(station) {
  if (!station) return false

  const name = normaliseSearchText(station.name)
  const modes = Array.isArray(station.modes)
    ? station.modes.map(mode => String(mode).toLowerCase())
    : []

  const hasStanstedName =
    name === 'london stansted airport' ||
    name === 'stansted airport' ||
    name.startsWith('london stansted airport ') ||
    name.startsWith('stansted airport ')

  return hasStanstedName && modes.includes('national-rail')
}

function isPreferredRhsGardenWisleyAddress(station) {
  if (!station?.isAddress) return false

  const name = normaliseSearchText(station.name)
  const hasWisley = name.includes('wisley')
  const hasGarden = name.includes('garden')
  const hasRhsIdentity =
    name.includes('rhs') ||
    name.includes('royal horticultural')

  return hasWisley && hasGarden && hasRhsIdentity
}

function getRhsGardenWisleyFallbackAddress() {
  return {
    // Coordinates are used as the journey-search endpoint ID.
    // The address result remains selectable like any other address.
    id: '51.3153,-0.4747',
    name: 'RHS Garden Wisley, Wisley, GU23 6QB',
    isAddress: true,
    modes: [],
  }
}

function getJourneyStationId(station) {
  if (station?.isAddress) return String(station.id || '')
  return String(station?.id || '').split(',')[0]
}

function getDirectStationCoords(station) {
  if (!station) return null

  // Address results store coordinates in their id:
  // "51.500000,-0.120000"
  if (station.isAddress) {
    const [lat, lng] = String(station.id || '')
      .split(',')
      .map(Number)

    return Number.isFinite(lat) && Number.isFinite(lng)
      ? [lat, lng]
      : null
  }

  // Normal TfL station results usually expose lat/lon directly.
  const lat = Number(station.lat)
  const lng = Number(station.lon ?? station.lng)

  return Number.isFinite(lat) && Number.isFinite(lng)
    ? [lat, lng]
    : null
}

async function getLocationCoords(station) {
  // Use coordinates already returned by the search result.
  const directCoords = getDirectStationCoords(station)

  if (directCoords) {
    return directCoords
  }

  // Fallback for custom search results, such as Heathrow,
  // King's Cross and St Pancras entries.
  if (!station?.isAddress && station?.id) {
    return getStopPointCoordinates(station.id)
  }

  return null
}

function prepareJourneySearchResults(results, query) {
  const sourceResults = Array.isArray(results) ? results : []
  const shouldBoostWisley = isRhsGardenWisleyQuery(query)
  const shouldAddLutonFallback = isLutonAirportQuery(query)

  const wisleyFallback = getRhsGardenWisleyFallbackAddress()
  const lutonFallback = getLutonAirportFallbackAddress()
  const fallbackName = normaliseSearchText(wisleyFallback.name)

  // Add the exact fallback unless the API already returned that exact
  // address. Do not use the broad preferred-address test here.
  const exactWisleyAddressAlreadyExists = sourceResults.some(station =>
    station?.isAddress &&
    normaliseSearchText(station.name) === fallbackName
  )

  const lutonAirportAlreadyExists = sourceResults.some(station =>
  isPreferredLutonAirportAddress(station)
)

let candidates = sourceResults

if (shouldBoostWisley && !exactWisleyAddressAlreadyExists) {
  candidates = [...candidates, wisleyFallback]
}

if (shouldAddLutonFallback && !lutonAirportAlreadyExists) {
  candidates = [...candidates, lutonFallback]
}

  const prioritised = prioritisePreferredJourneyAddress(
    candidates,
    query
  )

  const shouldBoostImperial = isImperialCollegeQuery(query)
  const shouldBoostGatwick = isGatwickAirportQuery(query)
    const shouldBoostStansted = isStanstedAirportQuery(query)
const shouldBoostLuton = isLutonAirportQuery(query)
  // Filter before deduplicating so the fallback is judged using the same
  // query-matching rules as every other result.
  const filtered = prioritised.filter(station =>
    matchesSearchQuery(
      station.isAddress
        ? station.name
        : cleanStationName(station.name),
      query
    )
  )

  const seen = new Set()
  const deduplicated = filtered.filter(station => {
    const key = station.isAddress
      ? normaliseSearchText(station.name)
      : normaliseSearchText(cleanStationName(station.name))

    if (!key || seen.has(key)) return false

    seen.add(key)
    return true
  })

  // Final guarantee: for every Wisley-prefix query, ensure that a valid
  // RHS Garden Wisley address remains in the displayed results.
  const hasWisleyAddress = deduplicated.some(
  isPreferredRhsGardenWisleyAddress
)
const hasLutonAirport = deduplicated.some(
  isPreferredLutonAirportAddress
)

let guaranteedResults = deduplicated

if (shouldBoostWisley && !hasWisleyAddress) {
  guaranteedResults = [wisleyFallback, ...guaranteedResults]
}

if (shouldAddLutonFallback && !hasLutonAirport) {
  guaranteedResults = [lutonFallback, ...guaranteedResults]
}

  return guaranteedResults.sort((a, b) => {
    const aScore = getStationSearchScore(
      a.isAddress ? a.name : cleanStationName(a.name),
      query
    )

    const bScore = getStationSearchScore(
      b.isAddress ? b.name : cleanStationName(b.name),
      query
    )

     const aBoost =
  (shouldBoostImperial &&
    isPreferredImperialCollegeAddress(a)
    ? 100
    : 0) +
  (shouldBoostGatwick &&
    isPreferredGatwickAirportAddress(a)
    ? 100
    : 0) +
  (shouldBoostWisley &&
    isPreferredRhsGardenWisleyAddress(a)
    ? 100
    : 0) +
  (shouldBoostStansted &&
    isPreferredStanstedAirportRail(a)
    ? 1000
    : 0) +
  (shouldBoostLuton &&
    isPreferredLutonAirportAddress(a)
    ? 1000
    : 0)

const bBoost =
  (shouldBoostImperial &&
    isPreferredImperialCollegeAddress(b)
    ? 100
    : 0) +
  (shouldBoostGatwick &&
    isPreferredGatwickAirportAddress(b)
    ? 100
    : 0) +
  (shouldBoostWisley &&
    isPreferredRhsGardenWisleyAddress(b)
    ? 100
    : 0) +
  (shouldBoostStansted &&
    isPreferredStanstedAirportRail(b)
    ? 1000
    : 0) +
  (shouldBoostLuton &&
    isPreferredLutonAirportAddress(b)
    ? 1000
    : 0)

    return (bScore + bBoost) - (aScore + aBoost)
  })
}

function JourneySearch({ onSearch, isExpanded = false, onMapStateChange }) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [fromId, setFromId] = useState('')
  const [toId, setToId] = useState('')
  const [fromSuggestions, setFromSuggestions] = useState([])
  const [toSuggestions, setToSuggestions] = useState([])
  const [timeType, setTimeType] = useState('now')
  const [date, setDate] = useState(getTodayDate())
  const [time, setTime] = useState(getCurrentTime())
  const [showMap, setShowMap] = useState(true) 
  const [selectingMode, setSelectingMode] = useState('from')
  const [fromCoords, setFromCoords] = useState(null)
  const [toCoords, setToCoords] = useState(null)

  const [fromQuery, setFromQuery] = useState('')
  const [toQuery, setToQuery] = useState('')
  const searchCacheRef = useRef(new Map())
  const latestFromRequestRef = useRef(0)
  const latestToRequestRef = useRef(0)
  const debouncedFromQuery = useDebounce(fromQuery, 220)
  const debouncedToQuery = useDebounce(toQuery, 220)

  // ── Notify parent whenever map state changes ──
  // Parent uses this to render the map in the right panel on desktop
  useEffect(() => {
    if (onMapStateChange) {
      onMapStateChange({
        showMap,
        fromCoords,
        toCoords,
        selectingMode,
        onMapClick: handleMapClick,
        onMarkerDrag: handleMarkerDrag,
        onSetMode: handleSetMode,
      })
    }
  }, [showMap, fromCoords, toCoords, selectingMode])

  useEffect(() => {
    if (debouncedFromQuery.length <= 2) {
      setFromSuggestions([])
      return
    }

    const query = normaliseSearchText(debouncedFromQuery)
    const requestId = ++latestFromRequestRef.current

    if (searchCacheRef.current.has(`from:${query}`)) {
      setFromSuggestions(searchCacheRef.current.get(`from:${query}`))
      return
    }

    searchStations(debouncedFromQuery)
      .then(results => {
        if (requestId !== latestFromRequestRef.current) return

        const prepared = prepareJourneySearchResults(results, debouncedFromQuery)
        searchCacheRef.current.set(`from:${query}`, prepared)
        setFromSuggestions(prepared)
      })
      .catch(() => {
        if (requestId !== latestFromRequestRef.current) return
        setFromSuggestions([])
      })
  }, [debouncedFromQuery])

  useEffect(() => {
    if (debouncedToQuery.length <= 2) {
      setToSuggestions([])
      return
    }

    const query = normaliseSearchText(debouncedToQuery)
    const requestId = ++latestToRequestRef.current

    if (searchCacheRef.current.has(`to:${query}`)) {
      setToSuggestions(searchCacheRef.current.get(`to:${query}`))
      return
    }

    searchStations(debouncedToQuery)
      .then(results => {
        if (requestId !== latestToRequestRef.current) return

        const prepared = prepareJourneySearchResults(results, debouncedToQuery)
        searchCacheRef.current.set(`to:${query}`, prepared)
        setToSuggestions(prepared)
      })
      .catch(() => {
        if (requestId !== latestToRequestRef.current) return
        setToSuggestions([])
      })
  }, [debouncedToQuery])

  function handleFromChange(e) {
    const value = e.target.value
    setFrom(value)
    setFromId('')
    setFromQuery(value)
  }

  function handleToChange(e) {
    const value = e.target.value
    setTo(value)
    setToId('')
    setToQuery(value)
  }

  function clearFrom() {
    setFrom('')
    setFromId('')
    setFromQuery('')
    setFromSuggestions([])
    setFromCoords(null)
  }

  function clearTo() {
    setTo('')
    setToId('')
    setToQuery('')
    setToSuggestions([])
    setToCoords(null)
  }

  async function selectFrom(station) {
    setFrom(station.isAddress ? station.name : cleanStationName(station.name))
    setFromId(getJourneyStationId(station))
    setFromSuggestions([])
    setFromQuery('')

    const coords = await getLocationCoords(station)
    setFromCoords(coords)
  }

  async function selectTo(station) {
    setTo(station.isAddress ? station.name : cleanStationName(station.name))
    setToId(getJourneyStationId(station))
    setToSuggestions([])
    setToQuery('')

    const coords = await getLocationCoords(station)
    setToCoords(coords)
  }

  async function handleMapClick(lat, lng, mode) {
    const result = await reverseGeocode(lat, lng)
    const locationId = result.naptanId || result.id

    setShowMap(true)

    if (mode === 'from') {
      setFrom(result.name)
      setFromId(locationId)
      setFromCoords([lat, lng])
      setSelectingMode('to')
    } else {
      setTo(result.name)
      setToId(locationId)
      setToCoords([lat, lng])
    }
  }

  async function handleMarkerDrag(lat, lng, mode) {
  const result = await reverseGeocode(lat, lng)
  const locationId = result.naptanId || result.id

  if (mode === 'from') {
    setFrom(result.name)
    setFromId(locationId)
    setFromCoords([lat, lng])
  } else {
    setTo(result.name)
    setToId(locationId)
    setToCoords([lat, lng])
  }
}

  function handleSetMode(mode) {
    setSelectingMode(mode)
    setShowMap(true)
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!fromId || !toId) {
      alert('Please select stations or locations from the dropdown or map!')
      return
    }
    const timeOptions =
      timeType === 'now'
        ? { timeIs: 'Departing', date: null, time: null }
        : {
            timeIs: timeType === 'departing' ? 'Departing' : 'Arriving',
            date: date.replace(/-/g, ''),
            time: time.replace(':', ''),
          }
    onSearch(fromId, toId, timeOptions)
    // ── Collapse map immediately when search begins ──
    setShowMap(false)
  }

  return (
    <div className="p-4 bg-white rounded-xl shadow-md">
      <h2 className="text-lg font-bold mb-3 text-blue-700 flex items-center gap-2">
        <TrainFront size={20} aria-hidden="true" />
        Plan Your Journey
      </h2>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">

        {/* FROM input */}
        <div className="relative">
          <input
            type="text"
            placeholder="From — station, address or postcode..."
            value={from}
            onChange={handleFromChange}
            className={`w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${from ? 'pr-10' : ''}`}
          />
          {from && (
            <button
              type="button"
              onClick={clearFrom}
              aria-label="Clear from location"
              title="Clear from location"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full border-0 bg-transparent p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
          {fromSuggestions.length > 0 && (
            <ul className="absolute z-10 w-full bg-white border border-gray-200 rounded-lg shadow-lg mt-1 max-h-48 overflow-y-auto">
              {fromSuggestions.map((station) => (
                <li
                  key={station.id}
                  onClick={() => selectFrom(station)}
                  className="p-2.5 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-0 text-sm flex items-center gap-2"
                >
                  <span>
                    {station.isAddress ? <MapPin size={17} aria-hidden="true" />
                      : station.modes?.includes('bus') &&
                        !station.modes?.some(m => ['tube', 'elizabeth-line', 'overground', 'dlr', 'national-rail'].includes(m))
                      ? <Bus size={17} aria-hidden="true" /> : <TrainFront size={17} aria-hidden="true" />}
                  </span>
                  <span>{station.isAddress ? station.name : cleanStationName(station.name)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* SWAP button */}
        <div className="flex justify-center -my-1 relative z-0">
          <button
            type="button"
            onClick={() => {
              const tempName = from; setFrom(to); setTo(tempName)
              const tempId = fromId; setFromId(toId); setToId(tempId)
              const tempCoords = fromCoords; setFromCoords(toCoords); setToCoords(tempCoords)
              setFromSuggestions([]); setToSuggestions([])
              setFromQuery(''); setToQuery('')
            }}
            className="bg-white border border-gray-300 hover:border-blue-400 hover:bg-blue-50 text-gray-500 hover:text-blue-600 rounded-full w-8 h-8 flex items-center justify-center shadow-sm transition-colors"
            title="Swap stations"
          >
            <ArrowUpDown size={16} aria-hidden="true" />
          </button>
        </div>

        {/* TO input */}
        <div className="relative">
          <input
            type="text"
            placeholder="To — station, address or postcode..."
            value={to}
            onChange={handleToChange}
            className={`w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${to ? 'pr-10' : ''}`}
          />
          {to && (
            <button
              type="button"
              onClick={clearTo}
              aria-label="Clear to location"
              title="Clear to location"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full border-0 bg-transparent p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
          {toSuggestions.length > 0 && (
            <ul className="absolute z-10 w-full bg-white border border-gray-200 rounded-lg shadow-lg mt-1 max-h-48 overflow-y-auto">
              {toSuggestions.map((station) => (
                <li
                  key={station.id}
                  onClick={() => selectTo(station)}
                  className="p-2.5 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-0 text-sm flex items-center gap-2"
                >
                  <span>
                    {station.isAddress ? <MapPin size={17} aria-hidden="true" />
                      : station.modes?.includes('bus') &&
                        !station.modes?.some(m => ['tube', 'elizabeth-line', 'overground', 'dlr', 'national-rail'].includes(m))
                      ? <Bus size={17} aria-hidden="true" /> : <TrainFront size={17} aria-hidden="true" />}
                  </span>
                  <span>{station.isAddress ? station.name : cleanStationName(station.name)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Time selector */}
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-1 bg-gray-100 p-1 rounded-lg">
            {[
              { value: 'now', label: 'Leave now' },
              { value: 'departing', label: 'Departing' },
              { value: 'arriving', label: 'Arriving' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setTimeType(option.value)}
                className={`text-xs font-medium py-1.5 px-1 rounded-md transition-colors ${
                  timeType === option.value
                    ? 'bg-white text-blue-700 shadow font-bold'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {timeType !== 'now' && (
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-gray-400 font-medium">Date</label>
                <input
                  type="date"
                  value={date}
                  min={getTodayDate()}
                  onChange={(e) => setDate(e.target.value)}
                  className="border border-gray-300 rounded-lg p-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-gray-400 font-medium">Time</label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="border border-gray-300 rounded-lg p-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}
        </div>

        <button
          type="submit"
          className="bg-blue-600 text-white font-bold py-2.5 text-sm rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Search size={17} className="inline mr-1.5 -mt-0.5" aria-hidden="true" />
          Find Journeys
        </button>

      </form>
    </div>
  )
}

export default JourneySearch
