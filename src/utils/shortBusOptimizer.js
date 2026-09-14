const MAX_STRAIGHT_LINE_DISTANCE_METRES = 300

function getModeName(leg) {
  return String(leg?.mode?.name || leg?.mode?.id || '').toLowerCase()
}

function isWalkingLeg(leg) {
  return getModeName(leg) === 'walking'
}

function isBusLeg(leg) {
  return getModeName(leg) === 'bus'
}

function getLineId(leg) {
  return String(
    leg?.routeOptions?.[0]?.lineIdentifier?.id ||
    leg?.routeOptions?.[0]?.name ||
    ''
  ).trim().toUpperCase()
}

export function isSuperloopLeg(leg) {
  return getLineId(leg).startsWith('SL')
}

function isExpressOrCoachLeg(leg) {
  const mode = getModeName(leg)
  const lineName = String(leg?.routeOptions?.[0]?.name || '').toLowerCase()

  return mode === 'coach' ||
    mode === 'express bus' ||
    lineName.startsWith('express bus') ||
    lineName.includes('national express')
}

function getPointCoordinates(point) {
  const lat = Number(point?.lat)
  const lon = Number(point?.lon ?? point?.lng)

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  return [lat, lon]
}

function haversineDistanceMetres(a, b) {
  if (!a || !b) return null

  const earthRadius = 6_371_000
  const lat1 = a[0] * Math.PI / 180
  const lat2 = b[0] * Math.PI / 180
  const deltaLat = (b[0] - a[0]) * Math.PI / 180
  const deltaLon = (b[1] - a[1]) * Math.PI / 180

  const value = Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2

  return 2 * earthRadius * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value))
}

function getLegStops(leg) {
  return Array.isArray(leg?.path?.stopPoints)
    ? leg.path.stopPoints
    : []
}

function hasIntermediateStops(leg) {
  // In this app, zero or one stopPoint represents a direct/one-stop bus.
  // Two or more entries indicate at least one intermediate calling point.
  return getLegStops(leg).length > 1
}

function getJourneyPointName(point) {
  return point?.commonName || point?.name || ''
}

function getTransitLegIndices(journey) {
  return (journey?.legs || [])
    .map((leg, index) => ({ leg, index }))
    .filter(({ leg }) => !isWalkingLeg(leg))
}

function getEdgeCandidate(journey, side) {
  const transit = getTransitLegIndices(journey)
  if (transit.length === 0) return null

  const selected = side === 'first' ? transit[0] : transit[transit.length - 1]
  if (!selected || !isBusLeg(selected.leg)) return null

  const busLeg = selected.leg

  if (isSuperloopLeg(busLeg)) return null
  if (isExpressOrCoachLeg(busLeg)) return null
  if (hasIntermediateStops(busLeg)) return null

  const busFrom = getPointCoordinates(busLeg.departurePoint)
  const busTo = getPointCoordinates(busLeg.arrivalPoint)
  const distance = haversineDistanceMetres(busFrom, busTo)

  if (distance == null || distance > MAX_STRAIGHT_LINE_DISTANCE_METRES) {
    return null
  }

  return {
    side,
    busIndex: selected.index,
    busLeg,
    distance,
  }
}

/**
 * Finds eligible first/last-edge bus legs for an experimental coordinate
 * search. This function does not call the API or resolve endpoint
 * coordinates. The caller should use the existing getStopPointCoordinates()
 * helper from api/tfl.js.
 */
export function getEdgeBusCoordinateProbeTargets(journey) {
  if (!journey?.legs?.length) return []

  return ['first', 'last']
    .map(side => {
      const candidate = getEdgeCandidate(journey, side)
      if (!candidate) return null

      return {
        side,
        line: getLineId(candidate.busLeg),
        busFrom: getJourneyPointName(candidate.busLeg.departurePoint),
        busTo: getJourneyPointName(candidate.busLeg.arrivalPoint),
        distance: candidate.distance,
        candidate,
      }
    })
    .filter(Boolean)
}

export { MAX_STRAIGHT_LINE_DISTANCE_METRES }
