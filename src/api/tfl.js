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

// ─────────────────────────────────────────────
// JOURNEY PLANNING
// ─────────────────────────────────────────────
export async function planJourney(from, to, timeOptions = {}) {
  const resolvedFrom = await resolveStationId(from)
  const resolvedTo = await resolveStationId(to)

  async function fetchWithPreference(preference, opts = timeOptions) {
    let query = `app_key=${API_KEY}&includeFare=true`
    if (preference) query += `&journeyPreference=${preference}`
    if (opts.date && opts.time) {
      query += `&date=${opts.date}`
      query += `&time=${opts.time}`
      query += `&timeIs=${opts.timeIs}`
    }
    const url = `${BASE_URL}/Journey/JourneyResults/${encodeURIComponent(resolvedFrom)}/to/${encodeURIComponent(resolvedTo)}?${query}`
    const response = await fetch(url)
    if (!response.ok) return []
    const data = await response.json()
    if (response.status === 300) return []
    return data.journeys || []
  }

  // Make 2 parallel calls — fastest and least interchanges
  const [fastestJourneys, leastInterchangeJourneys] = await Promise.all([
    fetchWithPreference(null),
    fetchWithPreference('leastinterchange'),
  ])

  // Combine and deduplicate by route signature
  const allJourneys = deduplicateJourneys([
    ...fastestJourneys,
    ...leastInterchangeJourneys,
  ])

  if (allJourneys.length === 0) {
    return { ambiguous: false, journeys: [] }
  }

  return { ambiguous: false, journeys: allJourneys }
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
  // Search TfL stops including National Rail and bus
  const stopsResponse = await fetch(
    `${BASE_URL}/StopPoint/Search/${encodeURIComponent(query)}?modes=tube,elizabeth-line,overground,dlr,national-rail,bus&app_key=${API_KEY}`
  )
  const stopsData = await stopsResponse.json()

  // Deduplicate TfL stops
  // Bus stops can share names with rail stations so deduplicate by id, not name
  // Rail/tube stations are deduplicated by name as before
  const seenNames = new Set()
  const seenIds = new Set()

  const stops = (stopsData.matches || []).filter(station => {
    // Always deduplicate by id first
    if (seenIds.has(station.id)) return false
    seenIds.add(station.id)

    // For bus stops — allow multiple stops with same name
    // (e.g. "Oxford Street" has many bus stops)
    // but limit to avoid flooding the list
    const isBusStop = station.modes?.includes('bus') &&
      !station.modes?.some(m => ['tube', 'elizabeth-line', 'overground', 'dlr', 'national-rail'].includes(m))

    if (isBusStop) return true

    // For rail/tube — deduplicate by name
    if (seenNames.has(station.name)) return false
    seenNames.add(station.name)
    return true
  })

  // Address search via BigDataCloud
  let addressResults = []
  try {
    const addressResponse = await fetch(
      `https://api.bigdatacloud.net/data/forward-geocode?query=${encodeURIComponent(query)}&countryCode=GB&localityLanguage=en`
    )
    if (addressResponse.ok) {
      const addressData = await addressResponse.json()
      addressResults = (addressData.results || [])
        .filter(place =>
          place.latitude &&
          place.longitude &&
          place.latitude > 51.2 &&
          place.latitude < 51.8 &&
          place.longitude > -0.6 &&
          place.longitude < 0.4
        )
        .slice(0, 3)
        .map(place => ({
          id: `${place.latitude},${place.longitude}`,
          name: place.locality || place.city || place.addressLine1 || query,
          isAddress: true,
        }))
    }
  } catch (err) {
    console.log('Address search unavailable:', err)
  }

  return [...stops, ...addressResults]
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

  // Option 2 — Use BigDataCloud free reverse geocoding (CORS friendly)
  try {
    const response = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
    )
    if (response.ok) {
      const data = await response.json()
      const name = data.locality || data.city || data.principalSubdivision || `${lat.toFixed(4)}, ${lng.toFixed(4)}`
      return { name, id: `${lat},${lng}` }
    }
  } catch (err) {
    console.log('BigDataCloud geocoding failed:', err)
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
    const elizabethChild = children.find(c =>
      c.id.startsWith('910G') &&
      c.modes?.includes('elizabeth-line')
    )
    if (elizabethChild) return elizabethChild.id
    // Fall back to any 910G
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
  try {
    const response = await fetch(
      `${BASE_URL}/StopPoint/${naptanId}?app_key=${API_KEY}`
    )
    if (!response.ok) return naptanId
    const data = await response.json()
    // Return hub code if available, otherwise return original
    return data.hubNaptanCode || data.stationNaptan || naptanId
  } catch {
    return naptanId
  }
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