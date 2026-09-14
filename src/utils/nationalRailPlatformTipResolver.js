import { cleanStationName } from '../components/departureUtils'

function normalise(value) {
  return cleanStationName(String(value || ''))
    .replace(/[’']/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function normalisePlatform(value) {
  return String(value || '')
    .trim()
    .replace(/^platform\s*/i, '')
    .replace(/\s+/g, '')
    .toUpperCase()
}

function asArray(value) {
  return Array.isArray(value) ? value : value == null ? [] : [value]
}

function includesNormalised(values, actual) {
  const target = normalise(actual)
  return asArray(values).some(value => normalise(value) === target)
}

function includesAnyNormalised(values, actualValues) {
  return asArray(actualValues).some(actual => includesNormalised(values, actual))
}

function getLivePreviousStop(leg) {
  const service = leg?.liveRail?.service
  const targetName = normalise(leg?.arrivalPoint?.commonName)
  const targetCrs = String(leg?.arrivalPoint?.crs || '').toUpperCase()
  const points = Array.isArray(service?.callingPoints) ? service.callingPoints : []
  const index = points.findIndex(point =>
    (targetCrs && String(point?.crs || '').toUpperCase() === targetCrs) ||
    normalise(point?.name) === targetName
  )

  return index > 0 ? points[index - 1]?.name || null : null
}

/*
 * `connectingLine` in platformTips.json is an onward route condition, not
 * merely a transport-mode condition. For example, a Tube leg has
 * mode.name === 'tube', but a tip for the Northern line must see 'northern'.
 *
 * Retain the generic mode as a compatibility key as well. Thus a next
 * Northern leg yields ['northern', 'tube']; a next Mildmay leg yields
 * ['mildmay', 'overground']. National Rail intentionally remains the generic
 * 'national-rail' key until a separate `connectingOperator` condition exists.
 */
function getConnectionKeys(nextLeg) {
  if (!nextLeg) return ['exit']

  const mode = normalise(nextLeg?.mode?.name)
  const lineId = normalise(nextLeg?.routeOptions?.[0]?.lineIdentifier?.id)
  const lineName = normalise(nextLeg?.routeOptions?.[0]?.name)

  if (mode === 'national rail' || mode === 'national-rail') {
    return ['national-rail']
  }

  return [...new Set([lineId, lineName, mode].filter(Boolean))]
}

function serviceTerminatesAtLegDestination(leg) {
  const service = leg?.liveRail?.service
  const destinationName = normalise(leg?.arrivalPoint?.commonName)
  const destinationCrs = String(leg?.arrivalPoint?.crs || '').toUpperCase()

  return Array.isArray(service?.destinationDetails) && service.destinationDetails.some(destination =>
    (destinationCrs && String(destination?.crs || '').toUpperCase() === destinationCrs) ||
    normalise(destination?.name) === destinationName
  )
}

function getArrivalPlatformConditions(tip) {
  // `arrivalPlatform` is preferred for new data. `platforms` remains a
  // compatibility alias because the manual Platform Tips browser uses it.
  return [...new Set(
    asArray(tip?.arrivalPlatform ?? tip?.platforms)
      .map(normalisePlatform)
      .filter(Boolean)
  )]
}

function isNationalRailTip(tip) {
  const lines = asArray(tip?.line).map(normalise)
  return lines.includes('national rail') || lines.some(line => [
    'thameslink', 'southern', 'southeastern', 'south western railway',
    'great northern', 'greater anglia', 'great western railway',
    'chiltern railways', 'c2c', 'gatwick express', 'heathrow express',
  ].includes(line)) || Boolean(
    tip?.formation || tip?.arrivalPlatform || tip?.platforms || tip?.service
  )
}

function tipMatchesLine(tip, service) {
  const lines = asArray(tip?.line)
  if (!lines.length) return true

  const operator = normalise(service?.operator)
  const operatorCode = normalise(service?.operatorCode)
  return lines.some(line => {
    const expected = normalise(line)
    return expected === 'national rail' || expected === operator || expected === operatorCode
  })
}

function getCoachCount(service) {
  const count = Number(service?.formation?.coachCount || service?.carriageCount || service?.length || 0)
  return count > 0 ? count : null
}

function getCounts(value) {
  return asArray(value).map(Number).filter(count => Number.isInteger(count) && count > 0)
}

function getRequiredCoachCounts(tip) {
  return getCounts(tip?.formation?.coachCounts)
}

function positionsOf(tip) {
  return asArray(tip?.position)
}

function getPositionCoachCounts(position) {
  return getCounts(position?.formation?.coachCounts ?? position?.formation)
}

function isCarriageSpecific(tip) {
  return positionsOf(tip).some(position =>
    position?.carriage != null && position.carriage !== 'any'
  )
}

function formationLabel(counts) {
  if (counts.length === 1) return `For ${counts[0]} carriages`
  if (counts.length === 2) return `For ${counts[0]} or ${counts[1]} carriages`
  return `For ${counts.slice(0, -1).join(', ')} or ${counts.at(-1)} carriages`
}

function materialisePosition(position, coachCount, tipRequiresFormation) {
  const positionCounts = getPositionCoachCounts(position)
  const formationRequired = tipRequiresFormation || positionCounts.length > 0
  const applicableLiveCount = coachCount != null && formationRequired ? coachCount : null

  return {
    ...position,
    formation: undefined,
    totalCarriages: applicableLiveCount ?? (
      formationRequired ? undefined : coachCount ?? undefined
    ),
    label: position?.label || (
      coachCount == null && positionCounts.length > 0
        ? formationLabel(positionCounts)
        : undefined
    ),
  }
}

function materialiseTipWithLiveFormation(tip, coachCount) {
  const tipCounts = getRequiredCoachCounts(tip)
  const tipRequiresFormation = tipCounts.length > 0
  const originalPositions = positionsOf(tip)
  const applicablePositions = originalPositions.filter(position => {
    const positionCounts = getPositionCoachCounts(position)
    if (coachCount == null) return true
    if (tipRequiresFormation && !tipCounts.includes(coachCount)) return false
    return positionCounts.length === 0 || positionCounts.includes(coachCount)
  })

  if (!applicablePositions.length) return null

  const materialisedPositions = applicablePositions.map(position =>
    materialisePosition(position, coachCount, tipRequiresFormation)
  )

  return {
    ...tip,
    arrivalPlatform: getArrivalPlatformConditions(tip),
    position: Array.isArray(tip?.position)
      ? materialisedPositions
      : materialisedPositions[0],
    liveFormation: {
      known: coachCount != null,
      coachCount,
      requiredByTip: tipRequiresFormation || originalPositions.some(position =>
        getPositionCoachCounts(position).length > 0
      ),
    },
  }
}

function createSamePlatformTip({ leg, service, coachCount, connection, arrivalPlatform }) {
  return {
    id: `automatic-same-platform-${service?.serviceId || service?.rsid || 'rail-service'}`,
    line: service?.operator || 'national rail',
    alightAt: leg?.arrivalPoint?.commonName || 'Interchange station',
    connection: {
      type: 'interchange',
      connectingLine: connection,
      samePlatform: true,
    },
    position: {
      carriage: 'any',
      door: null,
      totalCarriages: coachCount,
      side: 'any',
    },
    reason: 'Any carriage is fine — wait for your next train on the same platform.',
    automatic: true,
    liveFormation: {
      known: coachCount != null,
      coachCount,
      requiredByTip: false,
    },
    livePlatforms: { arrival: arrivalPlatform },
  }
}

export function resolveNationalRailPlatformTips({ leg, nextLeg, tips = [] }) {
  const service = leg?.liveRail?.service
  if (leg?.liveRail?.status !== 'matched' || !service) {
    return { tips: [], formationKnown: false, coachCount: null, reason: 'No matched Darwin service' }
  }

  const alightAt = leg?.arrivalPoint?.commonName
  const previousStop = getLivePreviousStop(leg) || leg?.path?.stopPoints?.at(-2)?.name || null
  const connectionKeys = getConnectionKeys(nextLeg)
  const connection = connectionKeys[0]
  const coachCount = getCoachCount(service)
  const formationKnown = coachCount != null
  const arrivalPlatform = normalisePlatform(service?.arrival?.platform) || null
  const onwardPlatform = normalisePlatform(nextLeg?.liveRail?.service?.platform) || null
  const samePlatform = arrivalPlatform && onwardPlatform
    ? arrivalPlatform === onwardPlatform
    : null
  const terminatesAtAlight = serviceTerminatesAtLegDestination(leg)
  const unsafeFormation = Boolean(service?.isReverseFormation || service?.detachFront)

  if (samePlatform === true) {
    return {
      tips: [createSamePlatformTip({ leg, service, coachCount, connection, arrivalPlatform })],
      formationKnown,
      coachCount,
      arrivalPlatform,
      onwardPlatform,
      samePlatform,
      previousStop,
      connectionKeys,
      terminatesAtAlight,
      reason: null,
    }
  }

  const matches = tips.flatMap(tip => {
    if (!isNationalRailTip(tip)) return []
    if (normalise(tip?.alightAt) !== normalise(alightAt)) return []
    if (!tipMatchesLine(tip, service)) return []
    if (tip?.previousStop && !includesNormalised(tip.previousStop, previousStop)) return []

    // This check deliberately happens before the no-arrival-platform
    // exception. `allowWithoutArrivalPlatform` only bypasses the arrival
    // platform requirement; it never makes an incompatible connection match.
    const requiredConnection = tip?.connection?.connectingLine
    if (requiredConnection != null && !includesAnyNormalised(requiredConnection, connectionKeys)) {
      return []
    }

    const platformConditions = getArrivalPlatformConditions(tip)

    // Authored National Rail position tips are platform-dependent unless the
    // author has explicitly verified a platform-independent exception.
    if (!arrivalPlatform && tip?.allowWithoutArrivalPlatform !== true) return []
    if (arrivalPlatform && platformConditions.length > 0 && !platformConditions.includes(arrivalPlatform)) return []

    if (tip?.service?.terminatesAtAlight != null &&
        Boolean(tip.service.terminatesAtAlight) !== terminatesAtAlight) return []

    if (tip?.connection?.samePlatform != null && samePlatform != null &&
        Boolean(tip.connection.samePlatform) !== samePlatform) return []

    if (unsafeFormation && isCarriageSpecific(tip) &&
        tip?.serviceFlags?.allowReverseFormation !== true &&
        tip?.serviceFlags?.allowSplitService !== true) return []

    const materialised = materialiseTipWithLiveFormation(tip, coachCount)
    return materialised ? [materialised] : []
  })

  const scored = matches.map(tip => {
    let score = 0
    if (tip.previousStop) score += 20
    if (getArrivalPlatformConditions(tip).length && arrivalPlatform) score += 25
    if (tip.connection?.samePlatform != null && samePlatform != null) score += 25
    if (tip.service?.terminatesAtAlight != null) score += 15
    if (getRequiredCoachCounts(tip).length && formationKnown) score += 15
    if (tip.connection?.connectingLine != null) score += 10
    return { tip, score }
  }).sort((left, right) => right.score - left.score)

  return {
    tips: scored.map(item => item.tip),
    formationKnown,
    coachCount,
    arrivalPlatform,
    onwardPlatform,
    samePlatform,
    previousStop,
    connectionKeys,
    terminatesAtAlight,
    reason: scored.length ? null : arrivalPlatform
      ? 'No compatible National Rail platform tip'
      : 'Arrival platform is not available',
  }
}
