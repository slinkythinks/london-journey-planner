const API_KEY = import.meta.env.VITE_TFL_API_KEY;
const BASE_URL = 'https://api.tfl.gov.uk';

// ─────────────────────────────────────────────
// INTERNAL HELPER — Resolves HUB codes to real NaPTAN IDs
// ─────────────────────────────────────────────
async function resolveStationId(id) {
  // Already a valid NaPTAN ID — return as is
  if (!id.startsWith('HUB')) {
    return id
  }

  // It's a HUB code — look up the real NaPTAN ID underneath it
  console.log('Resolving HUB code:', id)

  const response = await fetch(
    `${BASE_URL}/StopPoint/${id}?app_key=${API_KEY}`
  )
  if (!response.ok) throw new Error('Could not resolve station ID')

  const data = await response.json()
  console.log('Hub resolution data:', data)

  // Find the first child stop with a valid NaPTAN ID
  const validChild = data.children?.find(child =>
    child.id.startsWith('940G') || child.id.startsWith('910G')
  )

  if (validChild) {
    console.log('Resolved to:', validChild.id)
    return validChild.id
  }

  // Fallback — try the naptanId field directly on the stop
  if (data.naptanId) {
    console.log('Resolved via naptanId:', data.naptanId)
    return data.naptanId
  }

  throw new Error(`Could not resolve hub code: ${id}`)
}

// ─────────────────────────────────────────────
// JOURNEY PLANNING
// ─────────────────────────────────────────────
export async function planJourney(from, to, timeOptions = {}) {
  const resolvedFrom = await resolveStationId(from)
  const resolvedTo = await resolveStationId(to)

  console.log('Resolved IDs — From:', resolvedFrom, '| To:', resolvedTo)

  // Build query string
  let query = `app_key=${API_KEY}`

  // Add time parameters if not "leave now"
  if (timeOptions.date && timeOptions.time) {
    query += `&date=${timeOptions.date}`
    query += `&time=${timeOptions.time}`
    query += `&timeIs=${timeOptions.timeIs}`
  }

  const url = `${BASE_URL}/Journey/JourneyResults/${encodeURIComponent(resolvedFrom)}/to/${encodeURIComponent(resolvedTo)}?${query}`

  console.log('Calling URL:', url)

  const response = await fetch(url)
  console.log('Response status:', response.status)

  const data = await response.json()
  console.log('Full response:', data)

  // TEMPORARY — log fare data
data.journeys?.forEach((journey, i) => {
  console.log(`Journey ${i + 1} fares:`, journey.fare)
  console.log(`Journey ${i + 1} fare breakdown:`, journey.fare?.fares)
})

  if (response.status === 300) {
    return {
      ambiguous: true,
      fromOptions: data.fromLocationDisambiguation?.disambiguationOptions || [],
      toOptions: data.toLocationDisambiguation?.disambiguationOptions || []
    }
  }

  if (!response.ok) throw new Error('Journey planning failed')

  if (!data.journeys || data.journeys.length === 0) {
    throw new Error('No journeys found')
  }

  return { ambiguous: false, journeys: data.journeys }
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
  const response = await fetch(
    `${BASE_URL}/StopPoint/Search/${encodeURIComponent(query)}?modes=tube,elizabeth-line,overground,dlr&app_key=${API_KEY}`
  )
  if (!response.ok) throw new Error('Station search failed')

  const data = await response.json()

  // Remove duplicate station names
  // Keep all ID formats — HUB codes get resolved later in planJourney
  const seen = new Set()
  const filtered = (data.matches || []).filter(station => {
    if (seen.has(station.name)) return false
    seen.add(station.name)
    return true
  })

  console.log('Station search results:', filtered)
  return filtered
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