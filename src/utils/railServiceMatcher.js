import { getCrsForNaptan, getCrsForStationName } from '../data/naptanToCrs'
import { isNationalRailLikeValue, normaliseNationalRailValue } from './nationalRail'

const DARWIN_ELIGIBLE_MODES = new Set([
  'national-rail',
  'elizabeth-line',
  'elizabeth',
  'overground',
  'windrush',
  'lioness',
  'mildmay',
  'weaver',
  'suffragette',
  'liberty',
])

const OPERATOR_ALIASES = {
  thameslink: ['thameslink', 'tl'],
  southern: ['southern', 'sn'],
  southeastern: ['southeastern', 'se'],
  'great northern': ['great northern', 'gn'],
  'greater anglia': ['greater anglia', 'ga'],
  'great western railway': ['great western railway', 'gwr', 'gw'],
  'south western railway': ['south western railway', 'swr', 'sw'],
  'chiltern railways': ['chiltern railways', 'chiltern', 'ch'],
  c2c: ['c2c'],
  'heathrow express': ['heathrow express', 'hx'],
  'gatwick express': ['gatwick express', 'gx'],
  'london overground': ['london overground', 'lo'],
  'elizabeth line': ['elizabeth line', 'elizabeth', 'xr'],
}

function normaliseText(value) {
  return String(value || '')
    .replace(/ Underground Station$/i, '')
    .replace(/ Rail Station$/i, '')
    .replace(/ Overground Station$/i, '')
    .replace(/ Elizabeth Line Station$/i, '')
    .replace(/ Station$/i, '')
    .replace(/[’']/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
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

function getClockMinutes(value) {
  const match = String(value || '').trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return null

  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour > 23 || minute > 59) return null
  return hour * 60 + minute
}

function signedClockDifference(candidateMinutes, targetMinutes) {
  if (candidateMinutes == null || targetMinutes == null) return null

  let difference = candidateMinutes - targetMinutes
  if (difference > 720) difference -= 1440
  if (difference < -720) difference += 1440
  return difference
}

function getLegOperator(leg) {
  return normaliseText(
    leg?.routeOptions?.[0]?.name ||
    leg?.routeOptions?.[0]?.lineIdentifier?.id ||
    ''
  )
}

function getOperatorKey(value) {
  const normalised = normaliseNationalRailValue(value)
  if (!normalised) return null

  return Object.entries(OPERATOR_ALIASES).find(([, aliases]) =>
    aliases.some(alias => normalised === alias || normalised.includes(alias))
  )?.[0] || normalised
}

function getDepartureDestinations(departure) {
  return Array.isArray(departure?.destinationDetails)
    ? departure.destinationDetails
    : []
}

function getAllCallingPoints(departure) {
  const flattened = Array.isArray(departure?.callingPoints)
    ? departure.callingPoints
    : []
  const branches = Array.isArray(departure?.destinationBranches)
    ? departure.destinationBranches.flatMap(branch => branch?.callingPoints || [])
    : []

  const seen = new Set()
  return [...flattened, ...branches].filter(point => {
    const key = `${point?.crs || ''}|${normaliseText(point?.name)}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function getTargetCallingPoint(departure, destinationCrs, destinationName) {
  const targetName = normaliseText(destinationName)

  return getAllCallingPoints(departure).find(point =>
    (Boolean(destinationCrs) && String(point?.crs || '').toUpperCase() === destinationCrs) ||
    (Boolean(targetName) && normaliseText(point?.name) === targetName)
  ) || null
}

function getTfLIntermediateStops(leg, destinationCrs, destinationName) {
  const targetName = normaliseText(destinationName)
  const points = Array.isArray(leg?.path?.stopPoints) ? leg.path.stopPoints : []

  const stops = points.map(point => ({
    crs: String(point?.crs || '').trim().toUpperCase() || null,
    name: normaliseText(point?.name || point?.commonName),
  })).filter(point => point.crs || point.name)

  const targetIndex = stops.findIndex(point =>
    (Boolean(destinationCrs) && point.crs === destinationCrs) ||
    (Boolean(targetName) && point.name === targetName)
  )

  return (targetIndex >= 0 ? stops.slice(0, targetIndex) : stops).slice(0, 12)
}

function getDarwinIntermediateStops(departure, destinationCrs, destinationName) {
  const targetName = normaliseText(destinationName)
  const points = getAllCallingPoints(departure)
  const targetIndex = points.findIndex(point =>
    (Boolean(destinationCrs) && String(point?.crs || '').toUpperCase() === destinationCrs) ||
    (Boolean(targetName) && normaliseText(point?.name) === targetName)
  )

  return (targetIndex >= 0 ? points.slice(0, targetIndex) : points).map(point => ({
    crs: String(point?.crs || '').trim().toUpperCase() || null,
    name: normaliseText(point?.name),
  }))
}

function getRouteEvidence(leg, departure, destinationCrs, destinationName) {
  const tflStops = getTfLIntermediateStops(leg, destinationCrs, destinationName)
  const darwinStops = getDarwinIntermediateStops(departure, destinationCrs, destinationName)

  if (!tflStops.length || !darwinStops.length) {
    return { matches: 0, checked: 0 }
  }

  let cursor = 0
  let matches = 0

  for (const expected of tflStops) {
    const foundIndex = darwinStops.findIndex((actual, index) => index >= cursor && (
      (expected.crs && actual.crs && expected.crs === actual.crs) ||
      (expected.name && actual.name && expected.name === actual.name)
    ))

    if (foundIndex >= 0) {
      matches += 1
      cursor = foundIndex + 1
    }
  }

  return { matches, checked: tflStops.length }
}

function targetIsServed(departure, destinationCrs, destinationName) {
  const targetName = normaliseText(destinationName)
  const destinations = getDepartureDestinations(departure)
  const callingPoints = getAllCallingPoints(departure)

  const destinationCrsMatch = Boolean(destinationCrs) && destinations.some(destination =>
    String(destination?.crs || '').toUpperCase() === destinationCrs
  )
  const callingPointCrsMatch = Boolean(destinationCrs) && callingPoints.some(point =>
    String(point?.crs || '').toUpperCase() === destinationCrs
  )
  const destinationNameMatch = Boolean(targetName) && destinations.some(destination =>
    normaliseText(destination?.name) === targetName
  )
  const callingPointNameMatch = Boolean(targetName) && callingPoints.some(point =>
    normaliseText(point?.name) === targetName
  )

  return {
    destinationCrsMatch,
    callingPointCrsMatch,
    destinationNameMatch,
    callingPointNameMatch,
    served: destinationCrsMatch || callingPointCrsMatch || destinationNameMatch || callingPointNameMatch,
  }
}

function isCancelledDeparture(departure) {
  return Boolean(departure?.isCancelled) ||
    String(departure?.status || '').trim().toLowerCase() === 'cancelled' ||
    String(departure?.etd || '').trim().toLowerCase() === 'cancelled'
}

function getPracticalDepartureMinutes(departure) {
  const scheduled = getClockMinutes(departure?.std)
  const expected = getClockMinutes(departure?.etd)
  const expectedDifference = signedClockDifference(expected, scheduled)

  return expected != null && expectedDifference != null && expectedDifference >= 0
    ? expected
    : scheduled
}

function rejectedCandidate(departure, reason, details = {}) {
  return {
    departure,
    score: 0,
    eligible: false,
    reasons: [reason],
    ...details,
  }
}

function getDepartureTimingScore(difference, hasScheduledBandMatch) {
  const absoluteDifference = difference == null ? null : Math.abs(difference)

  if (absoluteDifference === 0) {
    return { score: 42, reason: 'Scheduled departure exactly matches the TfL displayed time' }
  }
  if (absoluteDifference === 1) {
    return { score: 36, reason: 'Scheduled departure matches within one minute' }
  }
  if (absoluteDifference === 2) {
    return { score: 32, reason: 'Scheduled departure matches within two minutes' }
  }
  if (absoluteDifference === 3) {
    return { score: 28, reason: 'Scheduled departure matches within three minutes' }
  }
  if (hasScheduledBandMatch) {
    return {
      score: 15,
      reason: `Scheduled departure differs by ${difference} minutes but passes the corroborated TfL timing band`,
    }
  }

  return {
    score: 5,
    reason: `Scheduled departure differs by ${difference} minutes; live Darwin expected times provide the identity`,
  }
}

function getExpectedDepartureTimingScore(difference) {
  const absoluteDifference = difference == null ? null : Math.abs(difference)

  if (absoluteDifference === 0) return { score: 30, reason: 'Expected Darwin departure exactly matches the TfL displayed time' }
  if (absoluteDifference === 1) return { score: 27, reason: 'Expected Darwin departure matches within one minute' }
  if (absoluteDifference === 2) return { score: 24, reason: 'Expected Darwin departure matches within two minutes' }
  return { score: 21, reason: 'Expected Darwin departure matches within three minutes' }
}

function getArrivalTimingScore(difference, label) {
  const absoluteDifference = difference == null ? null : Math.abs(difference)

  if (absoluteDifference === 0) return { score: 18, reason: `${label} exactly matches the TfL arrival time` }
  if (absoluteDifference === 1) return { score: 16, reason: `${label} matches within one minute` }
  if (absoluteDifference <= 3) return { score: 14, reason: `${label} matches within three minutes` }
  return { score: 10, reason: `${label} matches within five minutes` }
}

export function isDarwinEligibleLeg(leg) {
  const mode = normaliseNationalRailValue(leg?.mode?.name || leg?.mode?.id)
  const lineId = normaliseNationalRailValue(
    leg?.routeOptions?.[0]?.lineIdentifier?.id
  )
  const lineName = normaliseNationalRailValue(
    leg?.routeOptions?.[0]?.name
  )

  return (
    DARWIN_ELIGIBLE_MODES.has(mode) ||
    DARWIN_ELIGIBLE_MODES.has(lineId) ||
    DARWIN_ELIGIBLE_MODES.has(lineName) ||
    isNationalRailLikeValue(mode) ||
    isNationalRailLikeValue(lineId) ||
    isNationalRailLikeValue(lineName)
  )
}

export function getLegCrs(leg) {
  const origin = leg?.departurePoint || {}
  const destination = leg?.arrivalPoint || {}

  return {
    originCrs:
      getCrsForNaptan(origin.naptanId) ||
      getCrsForStationName(origin.commonName),
    destinationCrs:
      getCrsForNaptan(destination.naptanId) ||
      getCrsForStationName(destination.commonName),
  }
}

export function scoreDarwinCandidate(leg, departure, options = {}) {
  const { originCrs, destinationCrs } = getLegCrs(leg)
  const targetDepartureMinutes = getLondonClockMinutes(leg?.departureTime)
  const targetArrivalMinutes = getLondonClockMinutes(leg?.arrivalTime)
  const scheduledDepartureMinutes = getClockMinutes(departure?.std)
  const expectedDepartureMinutes = getClockMinutes(departure?.etd)
  const practicalDepartureMinutes = getPracticalDepartureMinutes(departure)
  const timeDifference = signedClockDifference(scheduledDepartureMinutes, targetDepartureMinutes)
  const expectedTimeDifference = signedClockDifference(expectedDepartureMinutes, targetDepartureMinutes)
  const destinationName = leg?.arrivalPoint?.commonName
  const served = targetIsServed(departure, destinationCrs, destinationName)
  const targetCallingPoint = getTargetCallingPoint(departure, destinationCrs, destinationName)
  const routeEvidence = getRouteEvidence(leg, departure, destinationCrs, destinationName)
  const scheduledArrivalMinutes = getClockMinutes(targetCallingPoint?.st)
  const expectedArrivalMinutes = getClockMinutes(targetCallingPoint?.at || targetCallingPoint?.et)
  const arrivalDifference = signedClockDifference(scheduledArrivalMinutes, targetArrivalMinutes)
  const expectedArrivalDifference = signedClockDifference(expectedArrivalMinutes, targetArrivalMinutes)
  const earliestBoardingMinutes = getLondonClockMinutes(options.earliestBoardingTime)
  const cancelled = isCancelledDeparture(departure)

  const details = {
    originCrs,
    destinationCrs,
    timeDifference,
    expectedTimeDifference,
    arrivalDifference,
    expectedArrivalDifference,
    routeEvidence,
    cancelled,
  }

  if (!served.served) {
    return rejectedCandidate(departure, 'Does not serve the TfL leg destination', details)
  }

  if (
    options.filterCrs &&
    String(options.filterCrs).toUpperCase() === destinationCrs &&
    departure?.filterLocationCancelled
  ) {
    return rejectedCandidate(
      departure,
      'Filtered Darwin service is cancelled at the TfL leg destination',
      details
    )
  }

  const minimumScheduledDifference = options.minimumDepartureDifferenceMinutes ?? -10
  const maximumScheduledDifference = options.maximumDepartureDifferenceMinutes ?? 5
  const minimumLiveScheduledDifference = options.minimumLiveScheduledDifferenceMinutes ?? -20
  const hasScheduledBandMatch = timeDifference != null &&
    timeDifference >= minimumScheduledDifference &&
    timeDifference <= maximumScheduledDifference
  const hasLiveDiscoveryBand = timeDifference != null &&
    timeDifference >= minimumLiveScheduledDifference &&
    timeDifference <= maximumScheduledDifference

  const boardingDifference = signedClockDifference(
    practicalDepartureMinutes,
    earliestBoardingMinutes
  )
  if (boardingDifference != null && boardingDifference < 0) {
    return rejectedCandidate(
      departure,
      'Expected/scheduled departure is before the passenger reaches the rail origin',
      details
    )
  }

  const legOperator = getOperatorKey(getLegOperator(leg))
  const darwinOperator = getOperatorKey(
    `${departure?.operator || ''} ${departure?.operatorCode || ''}`
  )
  const operatorMatches = Boolean(legOperator && darwinOperator && legOperator === darwinOperator)

  const direction = normaliseText(leg?.routeOptions?.[0]?.directions?.[0])
  const destinationText = normaliseText(departure?.destination)
  const directionMatches = Boolean(direction && destinationText && (
    destinationText.includes(direction) || direction.includes(destinationText)
  ))

  const absoluteDepartureDifference = timeDifference == null ? null : Math.abs(timeDifference)
  const directDepartureTolerance = options.directDepartureToleranceMinutes ?? 3
  const hasDirectScheduledMatch = absoluteDepartureDifference != null &&
    absoluteDepartureDifference <= directDepartureTolerance
  const hasCloseScheduledArrival = arrivalDifference != null &&
    Math.abs(arrivalDifference) <= (options.extendedArrivalToleranceMinutes ?? 5)
  const hasCloseExpectedDeparture = expectedTimeDifference != null &&
    Math.abs(expectedTimeDifference) <= (options.expectedDepartureToleranceMinutes ?? 3)
  const hasCloseExpectedArrival = expectedArrivalDifference != null &&
    Math.abs(expectedArrivalDifference) <= (options.expectedArrivalToleranceMinutes ?? 5)
  const hasArrivalAgreement = hasCloseExpectedArrival || hasCloseScheduledArrival
  const hasRouteCorroboration = operatorMatches || directionMatches || routeEvidence.matches > 0

  if (cancelled) {
    const cancelledDepartureTolerance = options.cancelledDepartureToleranceMinutes ?? 2
    const cancelledArrivalTolerance = options.cancelledArrivalToleranceMinutes ?? 3
    const hasCancelledArrivalIdentity = arrivalDifference != null &&
      Math.abs(arrivalDifference) <= cancelledArrivalTolerance

    if (absoluteDepartureDifference == null || absoluteDepartureDifference > cancelledDepartureTolerance) {
      return rejectedCandidate(
        departure,
        `Cancelled service differs from TfL departure by ${timeDifference ?? 'unknown'} minutes; exact timetable identity is required`,
        details
      )
    }

    if (!hasCancelledArrivalIdentity) {
      return rejectedCandidate(
        departure,
        'Cancelled service does not have a sufficiently close scheduled arrival at the TfL destination',
        details
      )
    }
  } else {
    const hasScheduledIdentity = hasScheduledBandMatch && (
      hasDirectScheduledMatch || (hasCloseScheduledArrival && hasRouteCorroboration)
    )
    const hasLiveExpectedIdentity = hasLiveDiscoveryBand &&
      hasCloseExpectedDeparture &&
      hasArrivalAgreement &&
      hasRouteCorroboration

    if (!hasScheduledIdentity && !hasLiveExpectedIdentity) {
      return rejectedCandidate(
        departure,
        'Neither scheduled nor expected Darwin timing provides a sufficiently corroborated TfL service identity',
        details
      )
    }
  }

  const reasons = []
  let score = 0

  if (served.destinationCrsMatch) {
    score += 60
    reasons.push('TfL destination is the Darwin final destination')
  } else if (served.callingPointCrsMatch) {
    score += 55
    reasons.push('TfL destination appears in Darwin calling points')
  } else if (served.destinationNameMatch) {
    score += 40
    reasons.push('TfL destination name matches Darwin final destination')
  } else if (served.callingPointNameMatch) {
    score += 35
    reasons.push('TfL destination name appears in Darwin calling points')
  }

  const scheduledDepartureScore = getDepartureTimingScore(timeDifference, hasScheduledBandMatch)
  score += scheduledDepartureScore.score
  reasons.push(scheduledDepartureScore.reason)

  if (hasCloseExpectedDeparture) {
    const expectedDepartureScore = getExpectedDepartureTimingScore(expectedTimeDifference)
    score += expectedDepartureScore.score
    reasons.push(expectedDepartureScore.reason)
  }

  if (hasCloseExpectedArrival) {
    const expectedArrivalScore = getArrivalTimingScore(
      expectedArrivalDifference,
      'Expected/actual Darwin arrival at the TfL destination'
    )
    score += expectedArrivalScore.score
    reasons.push(expectedArrivalScore.reason)
  } else if (hasCloseScheduledArrival) {
    const scheduledArrivalScore = getArrivalTimingScore(
      arrivalDifference,
      'Scheduled Darwin arrival at the TfL destination'
    )
    score += scheduledArrivalScore.score
    reasons.push(scheduledArrivalScore.reason)
  }

  if (routeEvidence.matches > 0) {
    const routeScore = Math.min(routeEvidence.matches * 5, 20)
    score += routeScore
    reasons.push(
      `${routeEvidence.matches} intermediate TfL calling point${routeEvidence.matches === 1 ? '' : 's'} match Darwin route`
    )
  }

  if (operatorMatches) {
    score += 15
    reasons.push('Operator matches')
  }

  if (directionMatches) {
    score += 10
    reasons.push('TfL train direction matches Darwin destination')
  }

  if (cancelled) {
    reasons.unshift('Darwin reports this exact scheduled service as cancelled')
  }

  return {
    departure,
    score,
    eligible: true,
    reasons,
    timingBasis: hasCloseExpectedDeparture && !hasDirectScheduledMatch
      ? 'darwin-expected'
      : hasCloseExpectedDeparture
      ? 'scheduled-and-expected'
      : 'darwin-scheduled',
    ...details,
  }
}

export function matchDarwinDepartureToLeg(leg, departures = [], options = {}) {
  if (!isDarwinEligibleLeg(leg)) {
    return { status: 'not-eligible', confidence: 0, service: null, candidates: [] }
  }

  const { originCrs, destinationCrs } = getLegCrs(leg)
  if (!originCrs || !destinationCrs) {
    return {
      status: 'missing-crs',
      confidence: 0,
      service: null,
      candidates: [],
      originCrs,
      destinationCrs,
    }
  }

  const candidates = departures
    .map(departure => scoreDarwinCandidate(leg, departure, options))
    .sort((a, b) => b.score - a.score)

  const best = candidates[0]
  const minimumConfidence = options.minimumConfidence ?? 80
  const isConfident = Boolean(best?.eligible) && best.score >= minimumConfidence

  if (!isConfident) {
    return {
      status: 'not-found',
      confidence: best?.score || 0,
      service: null,
      originCrs,
      destinationCrs,
      candidates,
      reasons: best?.reasons || ['No sufficiently strong Darwin match'],
    }
  }

  return {
    status: 'matched',
    confidence: best.score,
    service: best.departure,
    originCrs,
    destinationCrs,
    candidates,
    reasons: best.reasons,
    timingBasis: best.timingBasis,
  }
}
