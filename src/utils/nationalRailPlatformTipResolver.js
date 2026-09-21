import { cleanStationName } from '../components/departureUtils'
import { isNationalRailLikeTip, normaliseNationalRailValue } from './nationalRail'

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

// ─────────────────────────────────────────────
// NEW — All live calling-point names strictly BEFORE the leg's alighting
// station, taken from the live Darwin service itself (not the planned
// route). Used to check a tip's `requiredStations` condition against what
// this specific live service actually did — proving the route pattern
// even when the arrival platform itself has not been confirmed yet.
// Fails safe (returns []) if the alighting point can't be located in the
// live calling points, so it never wrongly satisfies a requiredStations
// check.
// ─────────────────────────────────────────────
function getLiveCallingPointNamesBeforeAlight(leg) {
  const service = leg?.liveRail?.service
  const targetName = normalise(leg?.arrivalPoint?.commonName)
  const targetCrs = String(leg?.arrivalPoint?.crs || '').toUpperCase()
  const points = Array.isArray(service?.callingPoints) ? service.callingPoints : []
  const index = points.findIndex(point =>
    (targetCrs && String(point?.crs || '').toUpperCase() === targetCrs) ||
    normalise(point?.name) === targetName
  )

  if (index <= 0) return []

  return points.slice(0, index).map(point => normalise(point?.name)).filter(Boolean)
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

// ─────────────────────────────────────────────
// NEW — Efficiently format a list of possible platforms for display.
// Used only for the grey informational "Expected platform(s)" text line —
// never for matching logic, which continues to use the raw list from
// `getArrivalPlatformConditions`.
//   1 platform   → "2"
//   2 platforms  → "10/11"
//   3+ consecutive numeric → "2-5"
//   3+ non-consecutive or non-numeric → "2/4/7"
// ─────────────────────────────────────────────
function isNumericPlatformValue(value) {
  return /^\d+$/.test(value)
}

function formatPlatformsDisplay(platforms) {
  const unique = [...new Set(asArray(platforms).map(normalisePlatform).filter(Boolean))]
  if (unique.length === 0) return null
  if (unique.length === 1) return unique[0]
  if (unique.length === 2) return unique.join('/')

  const allNumeric = unique.every(isNumericPlatformValue)
  if (allNumeric) {
    const nums = unique.map(Number).sort((a, b) => a - b)
    const isConsecutive = nums.every((n, i) => i === 0 || n === nums[i - 1] + 1)
    if (isConsecutive) return `${nums[0]}-${nums[nums.length - 1]}`
    return nums.join('/')
  }

  return unique.join('/')
}

function isNationalRailTip(tip) {
  return isNationalRailLikeTip(tip) || Boolean(
    tip?.formation || tip?.arrivalPlatform || tip?.platforms || tip?.service
  )
}

function tipMatchesLine(tip, service) {
  const lines = asArray(tip?.line)
  if (!lines.length) return true

  const operator = normaliseNationalRailValue(service?.operator)
  const operatorCode = normaliseNationalRailValue(service?.operatorCode)
  return lines.some(line => {
    const expected = normaliseNationalRailValue(line)
    return expected === 'national rail' || expected === 'national-rail' || expected === operator || expected === operatorCode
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

// ── Compact "4/5" style join for folding formation counts directly into
// the "Carriage X of Y" line, instead of a separate "For N carriages" label.
function formationCountsDisplay(counts) {
  if (!counts.length) return null
  return counts.join('/')
}

// ─────────────────────────────────────────────
// CHANGE (this round): when live formation is unknown but a position is
// only valid for certain train lengths, fold that constraint directly into
// a `totalCarriagesDisplay` string (e.g. "4/5") instead of leaving
// `totalCarriages` blank and relying on a separate auto-generated `label`
// line ("For 4 or 5 carriages"). The UI now reads `totalCarriagesDisplay`
// to render "Carriage 4 of 4/5" as one line. Positions valid on ANY
// formation (no coach-count constraint at all) are completely unaffected —
// they still get neither field, so the UI correctly shows plain
// "Carriage 4" with nothing appended. Author-provided `label` values are
// left untouched; only the auto-generated formation label is removed here.
// ─────────────────────────────────────────────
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
    // Only set when the live count is unknown AND the position is
    // constrained to specific formation lengths — e.g. "4/5".
    totalCarriagesDisplay: applicableLiveCount == null && positionCounts.length > 0
      ? formationCountsDisplay(positionCounts)
      : undefined,
    // Preserve an author-provided label as-is. No longer auto-generate a
    // "For N carriages" label — that information now lives inline in
    // `totalCarriagesDisplay` instead of a separate line.
    label: position?.label || undefined,
  }
}

function materialiseTipWithLiveFormation(tip, coachCount) {
  const tipCounts = getRequiredCoachCounts(tip)
  const tipRequiresFormation = tipCounts.length > 0
  const originalPositions = positionsOf(tip)
  const applicablePositions = originalPositions.filter(position => {
    const positionCounts = getPositionCoachCounts(position)
    const numericCarriage = Number(position?.carriage)

    // Rare fallback for a 3-carriage service when authored advice assumes a
    // 4/5-carriage or longer formation. The displayed position is rewritten
    // below to the rearmost possible carriage and door 2.
    const isThreeCarriageFallback = coachCount === 3 && (
      numericCarriage >= 4 ||
      positionCounts.includes(4) ||
      positionCounts.includes(5)
    )

    if (coachCount == null) return true

    if (
      tipRequiresFormation &&
      !tipCounts.includes(coachCount) &&
      !isThreeCarriageFallback
    ) {
      return false
    }

    if (
      positionCounts.length > 0 &&
      !positionCounts.includes(coachCount) &&
      !isThreeCarriageFallback
    ) {
      return false
    }

    return true
  })

  if (!applicablePositions.length) return null

  const materialisedPositions = applicablePositions.map(position => {
    const numericCarriage = Number(position?.carriage)
    const positionCounts = getPositionCoachCounts(position)
    const isThreeCarriageFallback = coachCount === 3 && (
      numericCarriage >= 4 ||
      positionCounts.includes(4) ||
      positionCounts.includes(5)
    )

    if (isThreeCarriageFallback) {
      return materialisePosition(
        {
          ...position,
          carriage: 3,
          door: 2,
          formation: [3],
        },
        coachCount,
        true
      )
    }

    return materialisePosition(position, coachCount, tipRequiresFormation)
  })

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
    reason: 'Any carriage is fine - wait for your next train on the same platform.',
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

  console.log('Darwin service operator debug:', {
  operator: service?.operator,
  operatorCode: service?.operatorCode,
  rsid: service?.rsid,
})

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
  const livePriorCallingPoints = getLiveCallingPointNamesBeforeAlight(leg)

  // Only a directly adjacent next leg can be a same-platform interchange.
  // It must itself be a Darwin-confirmed service: a platform value without
  // a matched live service must never create an automatic tip.
  const onwardService = nextLeg?.liveRail?.status === 'matched'
    ? nextLeg.liveRail.service
    : null

  const onwardPlatform = normalisePlatform(onwardService?.platform) || null

  const samePlatform = Boolean(
    arrivalPlatform &&
    onwardPlatform &&
    arrivalPlatform === onwardPlatform
  )
  const terminatesAtAlight = serviceTerminatesAtLegDestination(leg)
  const unsafeFormation = Boolean(service?.isReverseFormation || service?.detachFront)

    // Live Darwin information is more specific than any authored generic tip.
  // When two directly consecutive Darwin-confirmed services use the same
  // platform, passengers do not need carriage-position advice: they simply
  // remain where they are. This intentionally overrides tips with a null
  // connectingLine, exit tips, and any other authored carriage tip.
  if (samePlatform) {
    return {
      tips: [createSamePlatformTip({
        leg,
        service,
        coachCount,
        connection: connectionKeys[0] || 'national-rail',
        arrivalPlatform,
      })],
      formationKnown,
      coachCount,
      arrivalPlatform,
      onwardPlatform,
      samePlatform: true,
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

    // ── NEW — infer the platform from `requiredStations` ──
    // When the live arrival platform is not yet known, a tip can still be
    // shown if its `requiredStations` condition is satisfied by this
    // service's ACTUAL live calling points (proving the specific route
    // pattern) AND the live formation is known (collapsing the tip's
    // position list to a single, unambiguous entry). This is only ever a
    // bypass of the "unknown platform" gate — every other condition below
    // (line, previousStop, connection, terminatesAtAlight, samePlatform,
    // unsafeFormation) still applies as normal.
    let inferredFromRequiredStations = false

    if (!arrivalPlatform) {
      const canInferFromRequiredStations =
        formationKnown &&
        Array.isArray(tip?.requiredStations) &&
        tip.requiredStations.length > 0 &&
        includesAnyNormalised(tip.requiredStations, livePriorCallingPoints)

      if (canInferFromRequiredStations) {
        inferredFromRequiredStations = true
      } else if (tip?.allowWithoutArrivalPlatform !== true) {
        return []
      }
    }

    // Authored National Rail position tips are platform-dependent unless the
    // author has explicitly verified a platform-independent exception.
    if (arrivalPlatform && platformConditions.length > 0 && !platformConditions.includes(arrivalPlatform)) return []

    if (tip?.service?.terminatesAtAlight != null &&
        Boolean(tip.service.terminatesAtAlight) !== terminatesAtAlight) return []

    if (tip?.connection?.samePlatform != null && samePlatform != null &&
        Boolean(tip.connection.samePlatform) !== samePlatform) return []

    if (unsafeFormation && isCarriageSpecific(tip) &&
        tip?.serviceFlags?.allowReverseFormation !== true &&
        tip?.serviceFlags?.allowSplitService !== true) return []

        const materialised = materialiseTipWithLiveFormation(tip, coachCount)
    if (!materialised) return []

    if (inferredFromRequiredStations) {
      const arrivalPlatformDisplay = formatPlatformsDisplay(platformConditions)
      return [{
        ...materialised,
        platformInferredFromRequiredStations: true,
        arrivalPlatformDisplay: arrivalPlatformDisplay || undefined,
        arrivalPlatformIsSingle: platformConditions.length === 1,
      }]
    }

    return [materialised]
  })

    // A null `connectingLine` is the generic fallback. If an authored tip
  // explicitly matches the actual onward connection, do not also return
  // generic/null tips: they are intended only for every other connection,
  // exit, bus, walking transfer, or unmatched onward line.
  const connectionSpecificMatches = matches.filter(
    tip => tip?.connection?.connectingLine != null
  )

  const preferredMatches = connectionSpecificMatches.length > 0
    ? connectionSpecificMatches
    : matches

  const scored = preferredMatches.map(tip => {
    let score = 0
    if (tip.previousStop) score += 20
    if (getArrivalPlatformConditions(tip).length && arrivalPlatform) score += 25
    if (tip.platformInferredFromRequiredStations) score += 25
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

// ─────────────────────────────────────────────
// NEW — Schedule-verified fallback (no live Darwin match required)
//
// Used when there is no live Darwin service to match against yet (a
// future-dated search, or a same-day search before Darwin has matched).
// Unlike `resolveNationalRailPlatformTips`, this NEVER looks at
// `leg.liveRail` — it only uses the *planned* calling points already
// present on the leg (`leg.departurePoint` + `leg.path.stopPoints`),
// which TfL's journey planner returns for any date, live or not.
//
// A tip becomes eligible for this fallback only if it carries a new
// `requiredStations` condition — an array of station names where, if the
// planned service calls at ANY ONE of them before reaching `alightAt`, the
// platform constraint is guaranteed regardless of which specific service
// runs (e.g. Farringdon northbound Thameslink is always platform 4 for any
// service that has called at Blackfriars or City Thameslink). This is an
// OR match, deliberately distinct from the existing `previousStop` field
// (which matches only the immediately preceding stop).
//
// Formation/carriage count can never be trusted this far ahead, so this
// always calls `materialiseTipWithLiveFormation(tip, null)` — the same
// "unknown formation" code path the live resolver already uses — which
// returns every formation-specific position variant rather than guessing
// one. Each returned tip is flagged `scheduleVerified: true` and gets a
// short, honest caveat appended to its `reason` text so the UI never
// implies this was confirmed live.
//
// Fails safe: if `leg.path.stopPoints` is missing/empty, or no tip's
// `requiredStations` matches, this simply returns no tips — same as if no
// tip existed at all. It never guesses.
// ─────────────────────────────────────────────
function getPlannedCallingPointNames(leg) {
  const names = [
    leg?.departurePoint?.commonName,
    ...(Array.isArray(leg?.path?.stopPoints)
      ? leg.path.stopPoints.map(point => point?.name)
      : []),
  ]

  return names.map(normalise).filter(Boolean)
}

export function resolveScheduledNationalRailPlatformTips({ leg, nextLeg, tips = [] }) {
  const alightAt = leg?.arrivalPoint?.commonName
  const plannedCallingPoints = getPlannedCallingPointNames(leg)
  const connectionKeys = getConnectionKeys(nextLeg)

  if (plannedCallingPoints.length === 0) {
    return {
      tips: [],
      reason: 'No planned calling points available for this leg',
    }
  }

  const eligibleTips = tips.filter(tip => {
    const hasRequiredStations = Array.isArray(tip?.requiredStations) && tip.requiredStations.length > 0
    const allowsWithoutArrivalPlatform = tip?.allowWithoutArrivalPlatform === true

    return hasRequiredStations || allowsWithoutArrivalPlatform
  })

  const matches = eligibleTips.flatMap(tip => {
    if (!isNationalRailTip(tip)) return []
    if (normalise(tip?.alightAt) !== normalise(alightAt)) return []

    // `line` here is matched against the leg's own route metadata (there is
    // no live Darwin `service.operator`/`operatorCode` available yet).
    const tipLines = asArray(tip?.line)
    if (tipLines.length) {
      const legLineId = normalise(leg?.routeOptions?.[0]?.lineIdentifier?.id)
      const legLineName = normalise(leg?.routeOptions?.[0]?.name)
      const lineMatches = tipLines.some(line => {
        const expected = normalise(line)
        return expected === legLineId || expected === legLineName
      })
      if (!lineMatches) return []
    }

        const hasRequiredStations = Array.isArray(tip?.requiredStations) && tip.requiredStations.length > 0

    // OR match — the planned service only needs to have called at ONE of
    // the listed required stations before reaching `alightAt`.
    //
    // Tips authored with `allowWithoutArrivalPlatform: true` do not need
    // `requiredStations`; they are already explicitly marked as valid even
    // when the arrival platform is unknown.
    if (hasRequiredStations) {
      const requiredStationMatch = includesAnyNormalised(
        tip.requiredStations,
        plannedCallingPoints
      )

      if (!requiredStationMatch) return []
    }

    if (tip?.previousStop) {
      const scheduledPreviousStop = normalise(
        leg?.path?.stopPoints?.at(-2)?.name || leg?.departurePoint?.commonName
      )
      if (!includesNormalised(tip.previousStop, scheduledPreviousStop)) return []
    }

    const requiredConnection = tip?.connection?.connectingLine
    if (requiredConnection != null && !includesAnyNormalised(requiredConnection, connectionKeys)) {
      return []
    }

    // Formation is never known this far ahead — always materialise with
    // `coachCount = null`, which returns every formation-specific position
    // variant instead of guessing one.
    const materialised = materialiseTipWithLiveFormation(tip, null)
    if (!materialised) return []

    const arrivalPlatformConditions = getArrivalPlatformConditions(tip)
    const arrivalPlatformDisplay = formatPlatformsDisplay(arrivalPlatformConditions)

    return [{
      ...materialised,
      scheduleVerified: true,
      arrivalPlatformDisplay: arrivalPlatformDisplay || undefined,
      arrivalPlatformIsSingle: arrivalPlatformConditions.length === 1,
      reason: materialised.reason || undefined,
    }]
  })

    const connectionSpecificMatches = matches.filter(
    tip => tip?.connection?.connectingLine != null
  )

  const preferredMatches = connectionSpecificMatches.length > 0
    ? connectionSpecificMatches
    : matches

  return {
    tips: preferredMatches,
    reason: preferredMatches.length ? null : 'No schedule-verified National Rail platform tip',
  }
}
