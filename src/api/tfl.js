const API_KEY = import.meta.env.VITE_TFL_API_KEY;
const BASE_URL = 'https://api.tfl.gov.uk';

// ─────────────────────────────────────────────
// INTERNAL HELPER — Resolves HUB codes to real NaPTAN IDs
// ─────────────────────────────────────────────
async function resolveStationId(id) {
  // Lat/lng coordinate — return as is
  if (/^-?\d+\.?\d*,-?\d+\.?\d*$/.test(id)) {
    return id
  }

  // Already a valid NaPTAN ID
  if (!id.startsWith('HUB')) {
    return id
  }

  // Existing HUB resolution code...
  console.log('Resolving HUB code:', id)
  const response = await fetch(
    `${BASE_URL}/StopPoint/${id}?app_key=${API_KEY}`
  )
  if (!response.ok) throw new Error('Could not resolve station ID')
  const data = await response.json()

  const validChild = data.children?.find(child =>
    child.id.startsWith('940G') || child.id.startsWith('910G')
  )
  if (validChild) {
    console.log('Resolved to:', validChild.id)
    return validChild.id
  }
  if (data.naptanId) return data.naptanId
  throw new Error(`Could not resolve hub code: ${id}`)
}

export async function resolveNationalRailUndergroundStops(stopId) {
  const id = String(stopId || '').trim()
  if (!id) {
    return { nationalRailId: null, tubeId: null }
  }

  try {
    const response = await fetch(
      `${BASE_URL}/StopPoint/${encodeURIComponent(id)}?app_key=${API_KEY}`
    )
    if (!response.ok) {
      return { nationalRailId: null, tubeId: null }
    }

    const data = await response.json()
    const candidates = [
      ...(Array.isArray(data?.children) ? data.children : []),
      data,
    ]

    const nationalRail = candidates.find(point =>
      String(point?.id || point?.naptanId || '').toUpperCase().startsWith('910G') &&
      (point?.modes || []).includes('national-rail')
    )

    const tube = candidates.find(point =>
      String(point?.id || point?.naptanId || '').toUpperCase().startsWith('940GZZLU') &&
      (point?.modes || []).includes('tube')
    )

    return {
      nationalRailId: nationalRail?.id || nationalRail?.naptanId || null,
      tubeId: tube?.id || tube?.naptanId || null,
    }
  } catch (error) {
    console.warn('Could not resolve NR/Tube interchange stops:', id, error)
    return { nationalRailId: null, tubeId: null }
  }
}

// ── INTERNAL HELPER — fetch journeys for a single from/to/preference ──
async function fetchJourneys(resolvedFrom, resolvedTo, preference, timeOptions = {}) {
  // ── Guard against invalid IDs causing ERR_NAME_NOT_RESOLVED ──
  if (!resolvedFrom || !resolvedTo) {
    console.log('fetchJourneys — missing from/to ID, skipping')
    return []
  }

  try {
    let query = `app_key=${API_KEY}&includeFare=true`
    if (preference) query += `&journeyPreference=${preference}`
    if (timeOptions.date && timeOptions.time) {
      query += `&date=${timeOptions.date}`
      query += `&time=${timeOptions.time}`
      query += `&timeIs=${timeOptions.timeIs}`
    }
    const url = `${BASE_URL}/Journey/JourneyResults/${encodeURIComponent(resolvedFrom)}/to/${encodeURIComponent(resolvedTo)}?${query}`
    const response = await fetch(url)
    if (!response.ok) return []
    const data = await response.json()
    if (response.status === 300) return []
    return data.journeys || []
  } catch {
    return []
  }
}

// ─────────────────────────────────────────────
// HELPER — Elizabeth line hub NaPTANs for fares API
// The fares API uses hub NaPTANs for Elizabeth line stations
// not the 940GZZLU tube NaPTANs
// ─────────────────────────────────────────────
const ELIZABETH_LINE_FARE_NAPTANS = {
  'liverpool street':     'HUBLIS',
  'whitechapel':          'HUBWHC',
  'stratford':            'HUBSRA',
  'abbey wood':           'HUBABW',
  'woolwich':             'HUBWLW',
  'custom house':         'HUBCUH',
  'canary wharf':         'HUBCYF',
  'shadwell':             'HUBSHD',
  'farringdon':           'HUBZFD',
  'city thameslink':      'HUBCTY',
  'tottenham court road': 'HUBTCR',
  'bond street':          'HUBBDS',
  'paddington':           'HUBPAD',
  'hayes & harlington':   'HUBHYH',
  'west drayton':         'HUBWDT',
  'iver':                 'HUBIVR',
  'langley':              'HUBLNG',
  'slough':               'HUBSLG',
  'burnham':              'HUBBNH',
  'taplow':               'HUBTPW',
  'maidenhead':           'HUBMHD',
  'twyford':              'HUBTWF',
  'reading':              'HUBRDG',
  'maryland':             'HUBMYD',
  'forest gate':          'HUBFGT',
  'manor park':           'HUBMNP',
  'ilford':               'HUBIFD',
  'seven kings':          'HUBSKN',
  'goodmayes':            'HUBGMD',
  'chadwell heath':       'HUBCWH',
  'romford':              'HUBRMD',
  'gidea park':           'HUBGDP',
  'harold wood':          'HUBHWD',
  'brentwood':            'HUBBWD',
  'shenfield':            'HUBSFD',
}

// ─────────────────────────────────────────────
// JOURNEY PLANNING
// ─────────────────────────────────────────────
export async function planJourney(from, to, timeOptions = {}) {
  const resolvedFrom = await resolveStationId(from)

  // ── Heathrow dual-destination carveout ──
  // Search to both tube and NR NaPTANs in parallel
  // so Elizabeth line, Heathrow Express AND Piccadilly are all found
  const HEATHROW_HUB_BOTH_NAPTANS = {
    'HUBHX4': ['940GZZLUHR4', '910GHTRWTE4'],
    'HUBHX5': ['940GZZLUHR5', '910GHTRWTM5'],
    'HUBHXC': ['940GZZLUHRC', '910GHTRWAPT'],
    'HUBH13':       ['940GZZLUHRC', '910GHTRWAPT'],  // ← add
    '940GZZLUHR4':  ['940GZZLUHR4', '910GHTRWTE4'],  // ← add
    '940GZZLUHR5':  ['940GZZLUHR5', '910GHTRWTM5'],  // ← add
    '940GZZLUHRC':  ['940GZZLUHRC', '910GHTRWAPT'],  // ← add
    '910GHTRWTE4':  ['940GZZLUHR4', '910GHTRWTE4'],  // ← add
    '910GHTRWTM5':  ['940GZZLUHR5', '910GHTRWTM5'],  // ← add
    '910GHTRWAPT':  ['940GZZLUHRC', '910GHTRWAPT']  // ← add
  }

  const heathrowTargets = HEATHROW_HUB_BOTH_NAPTANS[to]

  if (heathrowTargets) {
    const allResults = await Promise.all(
      heathrowTargets.flatMap(naptanId =>
        [null, 'leastinterchange'].map(preference =>
          fetchJourneys(resolvedFrom, naptanId, preference, timeOptions)
        )
      )
    )

    const merged = deduplicateJourneys(allResults.flat())
    if (merged.length === 0) return { ambiguous: false, journeys: [] }

    // ── Remove spurious Gatwick walking legs ──
    const cleanedMerged = removeGatwickSpuriousWalks(merged)
    return { ambiguous: false, journeys: cleanedMerged }
  }

  // ── Normal search ──
  const resolvedTo = await resolveStationId(to)

  const [fastestJourneys, leastInterchangeJourneys] = await Promise.all([
    fetchJourneys(resolvedFrom, resolvedTo, null, timeOptions),
    fetchJourneys(resolvedFrom, resolvedTo, 'leastinterchange', timeOptions),
  ])

  const allJourneys = deduplicateJourneys([
    ...fastestJourneys,
    ...leastInterchangeJourneys,
  ])

  if (allJourneys.length === 0) return { ambiguous: false, journeys: [] }

  // ── Remove spurious Gatwick walking legs ──
  const cleanedJourneys = removeGatwickSpuriousWalks(allJourneys)

  return { ambiguous: false, journeys: cleanedJourneys }
}

export async function planJourneyWithPreference(from, to, timeOptions = {}, preference = null) {
  const resolvedFrom = await resolveStationId(from)
  const resolvedTo = await resolveStationId(to)

  const journeys = await fetchJourneys(resolvedFrom, resolvedTo, preference, timeOptions)

  if (!journeys.length) {
    return { ambiguous: false, journeys: [] }
  }

  const cleanedJourneys = removeGatwickSpuriousWalks(journeys)
  return { ambiguous: false, journeys: cleanedJourneys }
}

// ─────────────────────────────────────────────
// LINE ROUTE SEQUENCE — Used for realistic maps and stop lists
// ─────────────────────────────────────────────
export async function getLineRouteSequence(lineId) {
  if (!lineId) return null

  const directions = ['outbound', 'inbound']

  for (const direction of directions) {
    const response = await fetch(
      `${BASE_URL}/Line/${encodeURIComponent(lineId)}/Route/Sequence/${direction}?app_key=${API_KEY}`
    )

    if (!response.ok) continue

    const data = await response.json()
    const sequences = Array.isArray(data.stopPointSequences) ? data.stopPointSequences : []
    const stopPoints = sequences.flatMap((sequence) => {
      const points = Array.isArray(sequence?.stopPoint) ? sequence.stopPoint : []
      return points.flatMap((point) => {
        const lat = point?.lat ?? point?.latitude
        const lon = point?.lon ?? point?.lng ?? point?.longitude
        const name = point?.name || point?.stationName || point?.commonName
        if (!name || typeof lat !== 'number' || typeof lon !== 'number') return []
        return [{
          id: point?.id || point?.stationNaptan || name,
          name,
          lat,
          lon
        }]
      })
    })

    const lineStrings = Array.isArray(data.lineStrings) ? data.lineStrings : []

    if (stopPoints.length > 0 || lineStrings.length > 0) {
      return {
        stops: stopPoints,
        lineStrings
      }
    }
  }

  return null
}

// ─────────────────────────────────────────────
// STATION SEARCH — Used for the dropdown autocomplete
// ─────────────────────────────────────────────
export async function searchStations(query) {

  // ── Local scoring function ──
  function scoreStationName(name, q) {
    if (!name || !q) return 0
    const nameLower = name
      .replace(/ Underground Station$/i, '')
      .replace(/ Rail Station$/i, '')
      .replace(/ DLR Station$/i, '')
      .replace(/ Overground Station$/i, '')
      .replace(/ Elizabeth Line Station$/i, '')
      .replace(/ Tram Stop$/i, '')
      .replace(/ Bus Station$/i, '')
      .replace(/ Station$/i, '')
      .toLowerCase()
      .trim()
    const qLower = q.toLowerCase().trim()

    if (nameLower === qLower) return 5
    if (nameLower.startsWith(qLower)) return 4
    const firstWord = nameLower.split(/\s+/)[0]
    if (firstWord.startsWith(qLower)) return 3
    const words = nameLower.split(/\s+/)
    if (words.some(w => w.startsWith(qLower))) return 2
    if (nameLower.includes(qLower)) return 1
    return 0
  }

  // ── Sort helper — applied to all non-Heathrow station results ──
  function sortStops(stops, q) {
    return stops
      .map(s => ({ station: s, score: scoreStationName(s.name, q) }))
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score
        const aIsBus = a.station.modes?.includes('bus') &&
          !a.station.modes?.some(m => ['tube', 'elizabeth-line', 'overground', 'dlr', 'national-rail'].includes(m))
        const bIsBus = b.station.modes?.includes('bus') &&
          !b.station.modes?.some(m => ['tube', 'elizabeth-line', 'overground', 'dlr', 'national-rail'].includes(m))
        if (aIsBus && !bIsBus) return 1
        if (!aIsBus && bIsBus) return -1
        return (a.station.name || '').localeCompare(b.station.name || '')
      })
      .map(s => s.station)
  }

  const stopsResponse = await fetch(
    `${BASE_URL}/StopPoint/Search/${encodeURIComponent(query)}?modes=tube,elizabeth-line,overground,dlr,national-rail,bus,tram&app_key=${API_KEY}`
  )
  const stopsData = await stopsResponse.json()

  const queryLower = query.toLowerCase()
  const isHeathrowSearch = queryLower.includes('heathr')

  // ── Address search — shared by both paths ──
  async function fetchAddressResults(excludeHeathrow = false) {
    try {
      const addressResponse = await fetch(
        `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=3&bbox=-0.6,51.2,0.4,51.8&lang=en`
      )
      if (!addressResponse.ok) return []
      const addressData = await addressResponse.json()
      return (addressData.features || [])
        .filter(place => {
          const [lon, lat] = place.geometry?.coordinates || []
          if (!lat || !lon) return false
          if (lat < 51.2 || lat > 51.8 || lon < -0.6 || lon > 0.4) return false
          if (excludeHeathrow) {
            const name = place.properties?.name || ''
            if (name.toLowerCase().includes('heathrow')) return false
          }
          return true
        })
        .map(place => {
          const [lon, lat] = place.geometry.coordinates
          const props = place.properties
          const nameParts = [
            props.name,
            props.street && props.housenumber
              ? `${props.housenumber} ${props.street}`
              : props.street,
            props.district || props.suburb || props.city,
            props.postcode,
          ].filter(Boolean)
          return {
            id: `${lat.toFixed(6)},${lon.toFixed(6)}`,
            name: nameParts.length > 0 ? [...new Set(nameParts)].join(', ') : query,
            isAddress: true,
          }
        })
    } catch (err) {
      console.log('Address search unavailable:', err)
      return []
    }
  }

  // ─────────────────────────────────────────────
  // HEATHROW PATH
  // ─────────────────────────────────────────────
  if (isHeathrowSearch) {
    const matchingTerminals = (() => {
      const queryHasTerminal = queryLower.includes('terminal')

      if (!queryHasTerminal) {
        return [
          { id: 'HUBH13',      name: 'Heathrow Terminals 2 & 3' },
          { id: '940GZZLUHR4', name: 'Heathrow Terminal 4' },
          { id: '940GZZLUHR5', name: 'Heathrow Terminal 5' },
        ]
      }

      const matched = []
      if (queryLower.includes('terminal 2') || queryLower.includes('terminals 2')) {
        matched.push({ id: 'HUBHXC', name: 'Heathrow Terminals 2 & 3' })
      }
      if (queryLower.includes('terminal 4')) {
        matched.push({ id: 'HUBHX4', name: 'Heathrow Terminal 4' })
      }
      if (queryLower.includes('terminal 5')) {
        matched.push({ id: 'HUBHX5', name: 'Heathrow Terminal 5' })
      }
      if (matched.length === 0) {
        return [
          { id: 'HUBHXC', name: 'Heathrow Terminals 2 & 3' },
          { id: 'HUBHX4', name: 'Heathrow Terminal 4' },
          { id: 'HUBHX5', name: 'Heathrow Terminal 5' },
        ]
      }
      return matched
    })()

    const heathrowEntries = matchingTerminals.map(t => ({
      id: t.id,
      name: t.name,
      modes: ['tube', 'elizabeth-line', 'national-rail'],
      isAddress: false,
    }))

    const EXCLUDED_STOP_NAMES = [
      'heathrow airport terminal 4',
      'heathrow airport terminal 5',
      'heathrow airport terminals 1-3',
      'heathrow airport terminal 1',
    ]

    const seenNames = new Set()
    const seenIds = new Set()

    const nonHeathrowResults = (stopsData.matches || []).filter(station => {
      const nameLower = station.name?.toLowerCase() || ''
      if (nameLower.includes('heathrow')) return false
      if (EXCLUDED_STOP_NAMES.includes(nameLower)) return false
      if (seenIds.has(station.id)) return false
      seenIds.add(station.id)
      const isBusStop = station.modes?.includes('bus') &&
        !station.modes?.some(m => ['tube', 'elizabeth-line', 'overground', 'dlr', 'national-rail'].includes(m))
      if (isBusStop) return true
      if (seenNames.has(station.name)) return false
      seenNames.add(station.name)
      return true
    })

    const addressResults = await fetchAddressResults(true)

    // ── Heathrow terminals always first, then sorted non-Heathrow results ──
    return [
      ...heathrowEntries,
      ...sortStops(nonHeathrowResults, query),
      ...addressResults,
    ]
  }

  const addressResults = await fetchAddressResults(false)

  // ── King's Cross / St Pancras carveout ──
// TfL returns HUBKGX which mixes everything together
// Inject explicit separate entries for NR stations
const queryLowerKGX = query.toLowerCase()
const isKGXSearch = queryLowerKGX.includes('kin') || queryLowerKGX.includes('st pancras')
if (isKGXSearch) {
  const kgxEntries = []

  // ── Tube entry — always show when searching kings cross or st pancras ──
  kgxEntries.push({
    id: '940GZZLUKSX',
    name: "King's Cross St. Pancras (Underground)",
    modes: ['tube'],
    isAddress: false,
    modeCategory: 'tube',
  })

  // ── King's Cross NR + buses ──
  kgxEntries.push({
    id: ['910GKNGX', '490000129D', '490000129E', '490000129R'].join(','),
    name: "King's Cross",
    modes: ['national-rail', 'bus'],
    isAddress: false,
    modeCategory: 'rail',
  })

  // ── St Pancras International NR + buses ──
  kgxEntries.push({
    id: ['910GSTPX', '490001276S', '490004722A', '490004722M'].join(','),
    name: 'St Pancras International',
    modes: ['national-rail', 'bus'],
    isAddress: false,
    modeCategory: 'rail',
  })

  // ── Filter out HUBKGX and any KGX/STP related results from TfL ──
  const nonKGXResults = (stopsData.matches || []).filter(s => {
    const nameLower = (s.name || '').toLowerCase()
    return !nameLower.includes("king's cross") &&
           !nameLower.includes('kings cross') &&
           !nameLower.includes('st pancras') &&
           s.id !== 'HUBKGX'
  })

  const seenNames = new Set()
  const seenIds = new Set()
  const filteredOthers = nonKGXResults.filter(station => {
    if (seenIds.has(station.id)) return false
    seenIds.add(station.id)
    const isBusStop = station.modes?.includes('bus') &&
      !station.modes?.some(m => ['tube', 'elizabeth-line', 'overground', 'dlr', 'national-rail'].includes(m))
    if (isBusStop) return true
    if (seenNames.has(station.name)) return false
    seenNames.add(station.name)
    return true
  })

  return [...kgxEntries, ...filteredOthers, ...addressResults]
}

  // ─────────────────────────────────────────────
  // NORMAL PATH
  // ─────────────────────────────────────────────
  const EXCLUDED_STOP_NAMES = [
    'heathrow airport terminal 4',
    'heathrow airport terminal 5',
    'heathrow airport terminals 1-3',
    'heathrow airport terminal 1',
  ]

  const seenNames = new Set()
  const seenIds = new Set()

  const stops = (stopsData.matches || []).filter(station => {
    if (EXCLUDED_STOP_NAMES.includes(station.name?.toLowerCase())) return false
    if (seenIds.has(station.id)) return false
    seenIds.add(station.id)
    const isBusStop = station.modes?.includes('bus') &&
      !station.modes?.some(m => ['tube', 'elizabeth-line', 'overground', 'dlr', 'national-rail'].includes(m))
    if (isBusStop) return true
    if (seenNames.has(station.name)) return false
    seenNames.add(station.name)
    return true
  })

  return [...sortStops(stops, query), ...addressResults]
}

// ─────────────────────────────────────────────
// Get coordinates for a TfL StopPoint
// Used when a custom search result does not already
// contain lat/lon values.
// ─────────────────────────────────────────────
export async function getStopPointCoordinates(id) {
  if (!id) return null

  // Some custom entries contain several IDs separated by commas.
  // Use the first actual station ID for the coordinate lookup.
  const lookupId = String(id).split(',')[0].trim()

  // Do not send a coordinate string to the TfL StopPoint endpoint.
  if (/^-?\d+\.?\d*,-?\d+\.?\d*$/.test(lookupId)) {
    const [lat, lon] = lookupId.split(',').map(Number)

    return Number.isFinite(lat) && Number.isFinite(lon)
      ? [lat, lon]
      : null
  }

  try {
    const response = await fetch(
      `${BASE_URL}/StopPoint/${encodeURIComponent(lookupId)}?app_key=${API_KEY}`
    )

    if (!response.ok) {
      console.warn('Could not retrieve coordinates for StopPoint:', lookupId)
      return null
    }

    const data = await response.json()

    const lat = Number(data.lat)
    const lon = Number(data.lon ?? data.lng)

    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      return [lat, lon]
    }

    // Some hub/custom entries may only expose coordinates
    // on one of their child stop points.
    const childWithCoords = data.children?.find(child => {
      const childLat = Number(child.lat)
      const childLon = Number(child.lon ?? child.lng)

      return Number.isFinite(childLat) && Number.isFinite(childLon)
    })

    if (childWithCoords) {
      return [
        Number(childWithCoords.lat),
        Number(childWithCoords.lon ?? childWithCoords.lng),
      ]
    }

    console.warn('StopPoint had no usable coordinates:', lookupId)
    return null
  } catch (error) {
    console.warn('StopPoint coordinate lookup failed:', error)
    return null
  }
}

// ─────────────────────────────────────────────
// Reverse geocode lat/lng to a place name
// ─────────────────────────────────────────────
export async function reverseGeocode(lat, lng) {
  // Try multiple CORS-friendly geocoding services
  
  // Option 1 — Use TfL's StopPoint search to find nearest stop
  try {
    const response = await fetch(
      `${BASE_URL}/StopPoint/?lat=${lat}&lon=${lng}&stopTypes=NaptanMetroStation,NaptanRailStation,NaptanPublicBusCoachTram&radius=300&useStopPointHierarchy=true&modes=tube,dlr,overground,national-rail,elizabeth-line&app_key=${API_KEY}`
    )
    if (response.ok) {
      const data = await response.json()
      const nearest = data.stopPoints?.[0]
      if (nearest) {
        console.log('Nearest stop found:', nearest.commonName)
        return {
          name: nearest.commonName
            .replace(/ Underground Station$/i, '')
            .replace(/ Rail Station$/i, '')
            .replace(/ DLR Station$/i, '')
            .replace(/ Station$/i, '')
            .trim(),
          id: `${lat},${lng}`,
          naptanId: nearest.naptanId,
        }
      }
    }
  } catch (err) {
    console.log('TfL nearest stop lookup failed:', err)
  }

  // Option 2 — Nominatim reverse geocoding (free, no API key)
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
      {
        headers: {
          'Accept-Language': 'en',
          'User-Agent': 'LondonJourneyPlanner/1.0',
        }
      }
    )
    if (response.ok) {
      const data = await response.json()
      const name = data.address?.suburb ||
        data.address?.town ||
        data.address?.city ||
        data.address?.county ||
        `${lat.toFixed(4)}, ${lng.toFixed(4)}`
      return { name, id: `${lat},${lng}` }
    }
  } catch (err) {
    console.log('Nominatim geocoding failed:', err)
  }

  // Fallback — just use coordinates as name
  return {
    name: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    id: `${lat},${lng}`
  }
}

// ─────────────────────────────────────────────
// LIVE ARRIVALS — Get next arrivals at a stop
// ─────────────────────────────────────────────
export async function getArrivals(stopId) {
  const response = await fetch(
    `${BASE_URL}/StopPoint/${stopId}/Arrivals?app_key=${API_KEY}`
  )
  if (!response.ok) throw new Error('Failed to get arrivals')
  return response.json()
}

// ─────────────────────────────────────────────
// LINE STATUS — Get current tube line statuses
// ─────────────────────────────────────────────
export async function getLineStatus() {
  const response = await fetch(
    `${BASE_URL}/Line/Mode/tube/Status?app_key=${API_KEY}`
  )
  if (!response.ok) throw new Error('Failed to get line status')
  return response.json()
}

// ─────────────────────────────────────────────
// LIVE DEPARTURES — Get upcoming departures for
// a specific stop and line
// ─────────────────────────────────────────────
export async function getDepartures(stopId, lineId, limit = 20) {
  const response = await fetch(
    `${BASE_URL}/StopPoint/${stopId}/Arrivals?app_key=${API_KEY}`
  )
  if (!response.ok) throw new Error('Failed to get departures')
  const data = await response.json()

  const filtered = lineId
    ? data.filter(d => d.lineId?.toLowerCase() === lineId.toLowerCase())
    : data

  const sorted = filtered.sort((a, b) =>
    new Date(a.expectedArrival) - new Date(b.expectedArrival)
  )

  return sorted.slice(0, limit)
}

// ─────────────────────────────────────────────
// Get calling points for a specific vehicle
// to check if it stops at our destination
// ─────────────────────────────────────────────
export async function getVehicleStops(vehicleId, lineId) {
  const response = await fetch(
    `${BASE_URL}/Vehicle/${vehicleId}/Arrivals?app_key=${API_KEY}`
  )
  if (!response.ok) throw new Error('Failed to get vehicle stops')
  const data = await response.json()

  // Filter to only stops on our specific line
  // to avoid getting stops from other lines using same vehicle ID
  const filtered = lineId
    ? data.filter(s => s.lineId?.toLowerCase() === lineId.toLowerCase())
    : data

  return filtered.sort((a, b) => a.timeToStation - b.timeToStation)
}

// ─────────────────────────────────────────────
// HELPER — Resolve station ID based on journey mode
// Picks the correct NaPTAN ID when a HUB has
// multiple options (e.g. Canary Wharf DLR vs Tube)
// ─────────────────────────────────────────────
async function resolveToTfLNaptanForMode(id, mode) {
  // Already a specific stop ID — return as is
  if (!id.startsWith('HUB')) return id

  const response = await fetch(
    `${BASE_URL}/StopPoint/${id}?app_key=${API_KEY}`
  )
  if (!response.ok) throw new Error('Could not resolve station ID')
  const data = await response.json()

  const children = data.children || []

  console.log('Resolving', id, 'for mode', mode, '— children:',
    children.map(c => ({ id: c.id, name: c.commonName, modes: c.modes }))
  )

  const modeLower = (mode || '').toLowerCase()

  // ── National Rail ──
  if (
    modeLower === 'national-rail' ||
    modeLower === 'thameslink' ||
    modeLower === 'southeastern' ||
    modeLower === 'southern' ||
    modeLower === 'great northern' ||
    modeLower === 'c2c' ||
    modeLower === 'south western railway' ||
    modeLower === 'chiltern railways' ||
    modeLower === 'great western railway'
  ) {
    const railChild = children.find(c =>
      c.id.startsWith('910G') &&
      c.modes?.includes('national-rail')
    )
    if (railChild) return railChild.id
  }

  // ── DLR ──
  if (modeLower === 'dlr') {
    const dlrChild = children.find(c =>
      c.id.startsWith('940GZZLC') ||
      (c.id.startsWith('940G') && c.modes?.includes('dlr'))
    )
    if (dlrChild) return dlrChild.id
  }

  // ── Elizabeth line ──
  if (modeLower === 'elizabeth' || modeLower === 'elizabeth-line') {
    // If already a hub code — resolve to 910G Elizabeth line child
    if (id.startsWith('HUB')) {
      const elizabethChild = children.find(c =>
        c.id.startsWith('910G') &&
        (c.modes?.includes('elizabeth-line') || c.modes?.includes('national-rail'))
      )
      if (elizabethChild) return elizabethChild.id
      const railChild = children.find(c => c.id.startsWith('910G'))
      if (railChild) return railChild.id
    }

    const elizabethChild = children.find(c =>
      c.id.startsWith('910G') &&
      c.modes?.includes('elizabeth-line')
    )
    if (elizabethChild) return elizabethChild.id
    const railChild = children.find(c => c.id.startsWith('910G'))
    if (railChild) return railChild.id
  }

  // ── Tube / Overground ──
  if (
    modeLower === 'tube' ||
    modeLower === 'overground' ||
    modeLower === 'london-overground' ||
    modeLower === 'windrush' ||
    modeLower === 'lioness' ||
    modeLower === 'mildmay' ||
    modeLower === 'weaver' ||
    modeLower === 'suffragette' ||
    modeLower === 'liberty'
  ) {
    const tubeChild = children.find(c =>
      c.id.startsWith('940GZZLU') &&
      !c.id.startsWith('940GZZCR')
    )
    if (tubeChild) return tubeChild.id
  }

  // ── Fallback priority order ──
  // 1. Underground
  const underground = children.find(c => c.id.startsWith('940GZZLU'))
  if (underground) return underground.id

  // 2. National Rail
  const rail = children.find(c => c.id.startsWith('910G'))
  if (rail) return rail.id

  // 3. Any 940G except tram
  const anyTfL = children.find(c =>
    c.id.startsWith('940G') && !c.id.startsWith('940GZZCR')
  )
  if (anyTfL) return anyTfL.id

  // 4. naptanId on the stop itself
  if (data.naptanId && !data.naptanId.startsWith('HUB')) return data.naptanId

  // 5. Last resort
  return await resolveStationId(id)
}

// ─────────────────────────────────────────────
// FARES — Get all possible fares between two stops
// ─────────────────────────────────────────────
export async function getFaresBetweenStops(fromId, toId, fromMode, toMode) {
  const resolvedFrom = await resolveToTfLNaptanForMode(fromId, fromMode)
  const resolvedTo = await resolveToTfLNaptanForMode(toId, toMode)

  console.log('Fares API — from:', fromId, '(', fromMode, ') →', resolvedFrom)
  console.log('Fares API — to:', toId, '(', toMode, ') →', resolvedTo)

  const response = await fetch(
    `${BASE_URL}/StopPoint/${resolvedFrom}/FareTo/${resolvedTo}?app_key=${API_KEY}`
  )

  // If 404, the NaPTAN ID isn't recognised by fares API
  // Try looking up the hub and resolving differently
  if (response.status === 404) {
    console.log('Fares API 404 — trying hub resolution fallback')

    // Try to find hub code for these stations
    const hubFrom = await resolveToHubCode(resolvedFrom)
    const hubTo = await resolveToHubCode(resolvedTo)

    console.log('Hub fallback:', hubFrom, hubTo)

    const retryResponse = await fetch(
      `${BASE_URL}/StopPoint/${hubFrom}/FareTo/${hubTo}?app_key=${API_KEY}`
    )
    if (!retryResponse.ok) return []
    return retryResponse.json()
  }

  if (!response.ok) return []
  const data = await response.json()
  console.log('Fares API raw response length:', data.length)
  return data
}

// ─────────────────────────────────────────────
// HELPER — Find hub code for a NaPTAN ID
// by looking up the stop and getting hubNaptanCode
// ─────────────────────────────────────────────
async function resolveToHubCode(naptanId) {
  // ── Don't try to look up 940GZZLU NaPTANs — they 404 on the fares API ──
  // These should have been resolved to hub codes before reaching here
  if (naptanId.startsWith('940GZZLU')) {
    console.log('Skipping hub lookup for tube NaPTAN:', naptanId)
    return naptanId
  }

  try {
    const response = await fetch(
      `${BASE_URL}/StopPoint/${naptanId}?app_key=${API_KEY}`
    )
    if (!response.ok) return naptanId
    const data = await response.json()
    return data.hubNaptanCode || data.stationNaptan || naptanId
  } catch {
    return naptanId
  }
}

// ─────────────────────────────────────────────
// HELPER — Remove spurious walking legs at
// Gatwick Airport between the bus/coach stop
// and the rail station — these are internal
// airport transfers that confuse the display
// ─────────────────────────────────────────────
function removeGatwickSpuriousWalks(journeys) {
  return journeys.map(journey => {
    const removedLegs = []
    const filteredLegs = journey.legs.filter(leg => {
      if (leg.mode?.name !== 'walking') return true

      const from = (leg.departurePoint?.commonName || '').toLowerCase()
      const to = (leg.arrivalPoint?.commonName || '').toLowerCase()

      const isGatwick = (name) =>
        name.includes('gatwick')

      if (isGatwick(from) && isGatwick(to)) {
        console.log('Removing spurious Gatwick walk:', from, '→', to)
        removedLegs.push(leg)
        return false
      }

      return true
    })

    // ── If no legs were removed, return journey unchanged ──
    if (removedLegs.length === 0) return journey

    // ── Recalculate startDateTime and duration ──
    // Use the departure time of the first remaining leg
    const firstRemainingLeg = filteredLegs[0]
    const lastRemainingLeg = filteredLegs[filteredLegs.length - 1]

    const newStartDateTime = firstRemainingLeg?.departureTime || journey.startDateTime
    const newArrivalDateTime = lastRemainingLeg?.arrivalTime || journey.arrivalDateTime

    // Recalculate duration in minutes
    const newDuration = newStartDateTime && newArrivalDateTime
      ? Math.round(
          (new Date(newArrivalDateTime) - new Date(newStartDateTime)) / 60000
        )
      : journey.duration

    console.log('Adjusted journey start:', journey.startDateTime, '→', newStartDateTime)
    console.log('Adjusted journey duration:', journey.duration, '→', newDuration)

    return {
      ...journey,
      legs: filteredLegs,
      startDateTime: newStartDateTime,
      duration: newDuration,
    }
  })
}

// ─────────────────────────────────────────────
// HELPER — Resolve to TfL NaPTAN ID (940G preferred)
// ─────────────────────────────────────────────
async function resolveToTfLNaptan(id) {
  // Already a proper underground NaPTAN ID
  if (id.startsWith('940GZZLU')) return id

  const response = await fetch(
    `${BASE_URL}/StopPoint/${id}?app_key=${API_KEY}`
  )
  if (!response.ok) throw new Error('Could not resolve station ID')
  const data = await response.json()

  console.log('Resolving', id, '— all children:',
    data.children?.map(c => ({ id: c.id, name: c.commonName }))
  )

  // Priority 1 — Underground child (940GZZLU)
  const undergroundChild = data.children?.find(c =>
    c.id.startsWith('940GZZLU')
  )
  if (undergroundChild) return undergroundChild.id

  // Priority 2 — Any 940G child (DLR, Overground etc)
  const anyTfLChild = data.children?.find(c =>
    c.id.startsWith('940G') && !c.id.startsWith('940GZZCR')
  )
  if (anyTfLChild) return anyTfLChild.id

  // Priority 3 — naptanId on the stop itself
  if (data.naptanId?.startsWith('940GZZLU')) return data.naptanId
  if (data.naptanId?.startsWith('940G') && !data.naptanId.startsWith('940GZZCR')) {
    return data.naptanId
  }

  // Priority 4 — check stationNaptan field
  if (data.stationNaptan?.startsWith('940G')) return data.stationNaptan

  // Priority 5 — fall back to resolveStationId
  return await resolveStationId(id)
}

// ─────────────────────────────────────────────
// HELPER — Deduplicate journeys by route signature
// ─────────────────────────────────────────────
function deduplicateJourneys(journeys) {
  const seen = new Set()
  return journeys.filter(journey => {
    // Include departure time so later departures on same route
    // are NOT removed — only truly identical journeys are deduped
    const signature = journey.legs
      .map(leg =>
        `${leg.routeOptions?.[0]?.name || leg.mode?.name}-${leg.arrivalPoint?.commonName}`
      )
      .join('|') + `|${journey.startDateTime}`
    if (seen.has(signature)) return false
    seen.add(signature)
    return true
  })
}









