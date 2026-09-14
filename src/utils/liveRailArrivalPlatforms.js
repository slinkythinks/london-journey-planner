import { getDarwinArrivalBoard } from '../api/darwin'
import { normaliseDarwinArrivalBoard } from './normaliseDarwinBoard'
import { getCrsForNaptan, getCrsForStationName } from '../data/naptanToCrs'

const CACHE_TTL_MS = 30_000
const MAX_TIME_OFFSET_MINUTES = 119
const MAX_ARRIVAL_ROWS = 9
const ARRIVAL_WINDOW_MINUTES = 12
const ARRIVAL_EARLY_BUFFER_MINUTES = 3
const arrivalBoardCache = new Map()

function normaliseText(value) {
  return String(value || '')
    .replace(/[’']/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function getClockMinutes(value) {
  const match = String(value || '').trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return null

  const hours = Number(match[1])
  const minutes = Number(match[2])
  return hours <= 23 && minutes <= 59 ? hours * 60 + minutes : null
}

function signedClockDifference(candidate, target) {
  const candidateMinutes = getClockMinutes(candidate)
  const targetMinutes = getClockMinutes(target)
  if (candidateMinutes == null || targetMinutes == null) return null

  let difference = candidateMinutes - targetMinutes
  if (difference > 720) difference -= 1440
  if (difference < -720) difference += 1440
  return difference
}

function getLondonClockMinutes(isoString) {
  if (!isoString) return null
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return null

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)

  const hour = Number(parts.find(part => part.type === 'hour')?.value)
  const minute = Number(parts.find(part => part.type === 'minute')?.value)
  return Number.isInteger(hour) && Number.isInteger(minute)
    ? hour * 60 + minute
    : null
}

function getLegCrs(point) {
  return getCrsForNaptan(point?.naptanId) ||
    getCrsForStationName(point?.commonName || point?.name) ||
    null
}

function getTargetCallingPoint(service, destinationCrs, destinationName) {
  const targetName = normaliseText(destinationName)
  const points = Array.isArray(service?.callingPoints) ? service.callingPoints : []
  const branches = Array.isArray(service?.destinationBranches)
    ? service.destinationBranches.flatMap(branch => branch?.callingPoints || [])
    : []

  return [...points, ...branches].find(point =>
    (destinationCrs && String(point?.crs || '').toUpperCase() === destinationCrs) ||
    (targetName && normaliseText(point?.name) === targetName)
  ) || null
}

function getArrivalTargetTime(leg) {
  const service = leg?.liveRail?.service
  const point = getTargetCallingPoint(
    service,
    getLegCrs(leg?.arrivalPoint),
    leg?.arrivalPoint?.commonName
  )

  return {
    scheduled: point?.st || null,
    expected: point?.at || point?.reportedActualTime ||
      point?.reportedExpectedTime || point?.et || null,
  }
}

function getOffsetForTargetTime(targetTime, now = Date.now()) {
  const targetMinutes = getClockMinutes(targetTime)
  const nowMinutes = getLondonClockMinutes(new Date(now).toISOString())
  if (targetMinutes == null || nowMinutes == null) return null

  let difference = targetMinutes - nowMinutes
  if (difference < -720) difference += 1440
  if (difference > 720) difference -= 1440

  return Math.min(
    MAX_TIME_OFFSET_MINUTES,
    Math.max(0, difference - ARRIVAL_EARLY_BUFFER_MINUTES)
  )
}

/*
 * Get one or two narrow time slices. TfL can already reflect a Darwin delay,
 * so an arrival service may be visible around the expected time while its STA
 * remains materially earlier. Looking around both clocks is more reliable than
 * requesting one broad nine-row board at a busy terminus.
 */
function getArrivalBoardRequests(leg, now = Date.now()) {
  const target = getArrivalTargetTime(leg)
  const targetTimes = [target.expected, target.scheduled]
    .filter(value => getClockMinutes(value) != null)

  const requests = []
  const seenOffsets = new Set()

  for (const targetTime of targetTimes) {
    const timeOffset = getOffsetForTargetTime(targetTime, now)
    if (timeOffset == null || seenOffsets.has(timeOffset)) continue

    seenOffsets.add(timeOffset)
    requests.push({
      numRows: MAX_ARRIVAL_ROWS,
      timeOffset,
      timeWindow: ARRIVAL_WINDOW_MINUTES,
      targetTime,
    })
  }

  return requests.length > 0
    ? requests
    : [{
        numRows: MAX_ARRIVAL_ROWS,
        timeOffset: 0,
        timeWindow: ARRIVAL_WINDOW_MINUTES,
        targetTime: null,
      }]
}

function getArrivalBoardCacheKey(crs, request) {
  return [
    crs,
    request.numRows,
    request.timeOffset,
    request.timeWindow,
    request.filterCrs || 'none',
    request.filterType || 'none',
  ].join('|')
}

async function getCachedArrivalBoard(crs, request, forceRefresh) {
  const key = getArrivalBoardCacheKey(crs, request)
  const cached = arrivalBoardCache.get(key)
  const now = Date.now()

  if (!forceRefresh && cached && now - cached.createdAt < CACHE_TTL_MS) {
    return cached.promise
  }

  const promise = getDarwinArrivalBoard(crs, request)
    .then(normaliseDarwinArrivalBoard)
    .catch(error => ({
      crs,
      arrivals: [],
      empty: true,
      error: error instanceof Error ? error.message : String(error),
    }))

  arrivalBoardCache.set(key, { createdAt: now, promise })
  return promise
}

function locationsOverlap(left = [], right = []) {
  const leftLocations = Array.isArray(left) ? left : []
  const rightLocations = Array.isArray(right) ? right : []

  return leftLocations.some(first => rightLocations.some(second => {
    const firstCrs = String(first?.crs || '').trim().toUpperCase()
    const secondCrs = String(second?.crs || '').trim().toUpperCase()
    if (firstCrs && secondCrs) return firstCrs === secondCrs

    const firstName = normaliseText(first?.name)
    const secondName = normaliseText(second?.name)
    return Boolean(firstName && secondName && firstName === secondName)
  }))
}

function hasKnownOperator(service) {
  const code = String(service?.operatorCode || '').trim()
  const name = normaliseText(service?.operator)
  return Boolean(code || (name && name !== 'unknown operator'))
}

function getOperatorComparison(service, arrival) {
  const serviceCode = String(service?.operatorCode || '').trim().toUpperCase()
  const arrivalCode = String(arrival?.operatorCode || '').trim().toUpperCase()

  if (serviceCode && arrivalCode) {
    return serviceCode === arrivalCode ? 'match' : 'mismatch'
  }

  const serviceName = normaliseText(service?.operator)
  const arrivalName = normaliseText(arrival?.operator)
  if (serviceName && serviceName !== 'unknown operator' &&
      arrivalName && arrivalName !== 'unknown operator') {
    return serviceName === arrivalName ? 'match' : 'mismatch'
  }

  return 'unknown'
}

function serviceOriginMatchesArrival(service, arrival) {
  const sourceOrigins = [
    ...(Array.isArray(service?.currentOrigins) ? service.currentOrigins : []),
    ...(Array.isArray(service?.originDetails) ? service.originDetails : []),
  ]
  return locationsOverlap(sourceOrigins, arrival?.originDetails)
}

function serviceDestinationMatchesArrival(service, arrival) {
  const sourceDestinations = Array.isArray(service?.destinationDetails)
    ? service.destinationDetails
    : []
  return locationsOverlap(sourceDestinations, arrival?.destinationDetails)
}

function getSingleFinalDestinationCrs(service) {
  const destinations = Array.isArray(service?.destinationDetails)
    ? service.destinationDetails
    : []
  const crsValues = [...new Set(destinations
    .map(destination => String(destination?.crs || '').trim().toUpperCase())
    .filter(crs => /^[A-Z]{3}$/.test(crs)))]

  return crsValues.length === 1 ? crsValues[0] : null
}

function serviceOriginatesAtPassengerBoardingStation(service, originCrs) {
  if (!originCrs) return false
  const origins = [
    ...(Array.isArray(service?.currentOrigins) ? service.currentOrigins : []),
    ...(Array.isArray(service?.originDetails) ? service.originDetails : []),
  ]

  return origins.some(origin =>
    String(origin?.crs || '').trim().toUpperCase() === originCrs
  )
}

function arrivalKey(arrival) {
  return arrival?.rsid || arrival?.serviceId ||
    `${arrival?.sta}|${arrival?.operatorCode}|${arrival?.platform}|${arrival?.origin}`
}

function deduplicateArrivals(arrivals) {
  const seen = new Set()
  return arrivals.filter(arrival => {
    const key = arrivalKey(arrival)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function timingScore(difference, exactScore, tolerance, minimumScore) {
  if (difference == null || Math.abs(difference) > tolerance) return 0
  return Math.max(minimumScore, exactScore - Math.abs(difference) * 5)
}

function matchArrivalService(leg, arrivals) {
  const service = leg?.liveRail?.service
  if (!service) {
    return { arrival: null, confidence: 0, reasons: ['No matched origin service'], candidates: [] }
  }

  const originCrs = getLegCrs(leg.departurePoint)
  const target = getArrivalTargetTime(leg)

  const candidates = deduplicateArrivals(arrivals).map(arrival => {
    const reasons = []
    let score = 0

    const rsidMatch = Boolean(service.rsid && arrival.rsid && service.rsid === arrival.rsid)
    const scheduledDifference = signedClockDifference(arrival.sta, target.scheduled)
    const expectedTarget = getClockMinutes(target.expected) != null
      ? target.expected
      : target.scheduled
    const expectedDifference = signedClockDifference(
      arrival.ata || arrival.eta || arrival.sta,
      expectedTarget
    )

    const operatorComparison = getOperatorComparison(service, arrival)
    const sameServiceOrigin = serviceOriginMatchesArrival(service, arrival)
    const sameServiceDestination = serviceDestinationMatchesArrival(service, arrival)
    const boardingOriginMatches = Boolean(originCrs && locationsOverlap(
      [{ crs: originCrs, name: leg.departurePoint?.commonName }],
      arrival.originDetails
    ))

    if (rsidMatch) {
      score += 150
      reasons.push('RSID matches the already matched origin-board service')
    }

    const scheduledScore = timingScore(scheduledDifference, 45, 3, 30)
    if (scheduledScore > 0) {
      score += scheduledScore
      reasons.push(`Scheduled arrival aligns (${scheduledDifference === 0 ? 'exactly' : `${Math.abs(scheduledDifference)} min`})`)
    }

    const expectedScore = timingScore(expectedDifference, 40, 4, 20)
    if (expectedScore > 0) {
      score += expectedScore
      reasons.push(`Expected/actual arrival aligns (${expectedDifference === 0 ? 'exactly' : `${Math.abs(expectedDifference)} min`})`)
    }

    if (operatorComparison === 'match') {
      score += 15
      reasons.push('Operator matches')
    } else if (operatorComparison === 'mismatch') {
      score -= 50
      reasons.push('Operator conflicts')
    }

    if (sameServiceOrigin) {
      score += 25
      reasons.push('Service original origin matches')
    }

    if (sameServiceDestination) {
      score += 25
      reasons.push('Service final destination matches')
    }

    // This is only a bonus. A passenger can board a through service at an
    // intermediate station, so lack of this match must never reject it.
    if (boardingOriginMatches) {
      score += 10
      reasons.push('Passenger boarding station is listed as origin')
    }

    if (arrival.isCancelled) {
      score -= 40
      reasons.push('Arrival-board service is cancelled')
    }

    const timingAligned = scheduledScore > 0 || expectedScore > 0
    const routeIdentityAligned = sameServiceOrigin || sameServiceDestination || boardingOriginMatches
    const operatorCompatible = operatorComparison !== 'mismatch'
    const requiresOperatorEvidence = hasKnownOperator(service) && hasKnownOperator(arrival)

    const safe = rsidMatch || (
      timingAligned &&
      routeIdentityAligned &&
      operatorCompatible &&
      (!requiresOperatorEvidence || operatorComparison === 'match') &&
      !arrival.isCancelled &&
      score >= 80
    )

    return {
      arrival,
      score,
      safe,
      reasons,
      scheduledDifference,
      expectedDifference,
      operatorComparison,
      sameServiceOrigin,
      sameServiceDestination,
      boardingOriginMatches,
    }
  }).sort((a, b) => b.score - a.score)

  const best = candidates[0]
  if (!best) {
    return { arrival: null, confidence: 0, reasons: ['No destination arrival-board candidates'], candidates }
  }

  return best.safe
    ? { arrival: best.arrival, confidence: best.score, reasons: best.reasons, candidates }
    : { arrival: null, confidence: best.score, reasons: best.reasons, candidates }
}

async function findArrivalMatch(leg, destinationCrs, forceRefresh) {
  const service = leg.liveRail.service
  const requests = getArrivalBoardRequests(leg)
  const attempts = []
  let arrivals = []

  // Primary discovery: narrow unfiltered slices around expected and scheduled
  // arrival. This avoids a broad nine-row board being dominated by unrelated
  // arrivals at busy stations.
  for (const request of requests) {
    const board = await getCachedArrivalBoard(destinationCrs, request, forceRefresh)
    attempts.push({ request, count: board.arrivals?.length || 0, error: board.error || null, source: 'unfiltered' })
    if (!board.error) arrivals.push(...(board.arrivals || []))
  }

  let match = matchArrivalService(leg, arrivals)
  if (match.arrival) return { match, attempts }

  // A final-destination filter is a candidate-discovery fallback only. It is
  // safe to request because this value comes from the already matched origin
  // service. The normal RSID/timing/operator/route checks still decide whether
  // the result is the same train.
  const finalDestinationCrs = getSingleFinalDestinationCrs(service)
  if (finalDestinationCrs) {
    for (const baseRequest of requests) {
      const request = { ...baseRequest, filterCrs: finalDestinationCrs, filterType: 'to' }
      const board = await getCachedArrivalBoard(destinationCrs, request, forceRefresh)
      attempts.push({ request, count: board.arrivals?.length || 0, error: board.error || null, source: 'final-destination-filter' })
      if (!board.error) arrivals.push(...(board.arrivals || []))
    }

    match = matchArrivalService(leg, arrivals)
    if (match.arrival) return { match, attempts }
  }

  // A `from` filter is only valid when the service truly originates where the
  // passenger boards. Do not use it for a through service calling there.
  const passengerOriginCrs = getLegCrs(leg.departurePoint)
  if (passengerOriginCrs && serviceOriginatesAtPassengerBoardingStation(service, passengerOriginCrs)) {
    for (const baseRequest of requests) {
      const request = { ...baseRequest, filterCrs: passengerOriginCrs, filterType: 'from' }
      const board = await getCachedArrivalBoard(destinationCrs, request, forceRefresh)
      attempts.push({ request, count: board.arrivals?.length || 0, error: board.error || null, source: 'boarding-origin-filter' })
      if (!board.error) arrivals.push(...(board.arrivals || []))
    }

    match = matchArrivalService(leg, arrivals)
  }

  return { match, attempts }
}

export async function enrichJourneyWithArrivalPlatforms(journey, { forceRefresh = false } = {}) {
  const legs = Array.isArray(journey?.legs) ? journey.legs : []
  const debug = []

  const enrichedLegs = await Promise.all(legs.map(async (leg, index) => {
    if (leg?.liveRail?.status !== 'matched' || !leg?.liveRail?.service) return leg

    const destinationCrs = getLegCrs(leg.arrivalPoint)
    if (!destinationCrs) {
      debug.push({ index, status: 'skipped', reason: 'Destination CRS unavailable' })
      return leg
    }

    const { match, attempts } = await findArrivalMatch(leg, destinationCrs, forceRefresh)
    debug.push({
      index,
      status: match.arrival?.platform ? 'matched' : 'not-found',
      destinationCrs,
      confidence: match.confidence,
      reasons: match.reasons,
      attempts,
      candidates: match.candidates?.slice(0, 5).map(candidate => ({
        sta: candidate.arrival.sta,
        eta: candidate.arrival.eta,
        platform: candidate.arrival.platform,
        operator: candidate.arrival.operator,
        score: candidate.score,
        safe: candidate.safe,
        reasons: candidate.reasons,
      })) || [],
    })

    if (!match.arrival?.platform) return leg

    return {
      ...leg,
      liveRail: {
        ...leg.liveRail,
        service: {
          ...leg.liveRail.service,
          arrival: {
            platform: match.arrival.platform,
            scheduled: match.arrival.sta,
            expected: match.arrival.ata || match.arrival.eta || match.arrival.sta,
            actual: match.arrival.ata || null,
            matchedBy: match.arrival.rsid && match.arrival.rsid === leg.liveRail.service.rsid
              ? 'rsid'
              : 'timing-operator-route',
            confidence: match.confidence,
            checkedAt: new Date().toISOString(),
          },
        },
      },
    }
  }))

  return {
    journey: { ...journey, legs: enrichedLegs },
    debug,
  }
}
