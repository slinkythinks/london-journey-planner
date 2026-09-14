import { LINE_COLOURS } from '../data/lineColours'

/**
 * Configured Tube corridors where the listed lines may be used
 * interchangeably between any two distinct stations in the corridor.
 * Reverse travel is also valid.
 *
 * Keep each corridor deliberately scoped. A journey is eligible only when the
 * complete Tube leg starts and ends at stations in the same corridor and uses
 * one of that corridor's configured lines.
 */
export const INTERCHANGEABLE_LINE_CORRIDORS = [
  {
    id: 'circle-district-gloucester-road-tower-hill',
    stations: [
      'Gloucester Road', 'South Kensington', 'Sloane Square', 'Victoria',
      'St James Park', 'Westminster', 'Embankment', 'Temple', 'Blackfriars',
      'Mansion House', 'Cannon Street', 'Monument', 'Tower Hill',
    ],
    lines: ['circle', 'district'],
  },
  {
    id: 'circle-district-high-street-kensington-edgware-road',
    stations: [
      'High Street Kensington', 'Notting Hill Gate', 'Bayswater',
      'Paddington', 'Edgware Road (Circle Line)',
    ],
    lines: ['circle', 'district'],
  },
  {
    id: 'circle-hammersmith-city-metropolitan-liverpool-street-baker-street',
    stations: [
      'Liverpool Street', 'Moorgate', 'Barbican', 'Farringdon',
      'King’s Cross St Pancras', 'Euston Square', 'Great Portland Street',
      'Baker Street',
    ],
    lines: ['circle', 'hammersmith-city', 'metropolitan'],
  },
  {
    id: 'circle-hammersmith-city-hammersmith-liverpool-street',
    stations: [
      'Hammersmith', 'Hammersmith (H&C Line)', 'Goldhawk Road',
      'Shepherd’s Bush Market', 'Wood Lane', 'Latimer Road',
      'Ladbroke Grove', 'Westbourne Park', 'Royal Oak',
      'Paddington (H&C Line)-Underground', 'Edgware Road (Circle Line)',
      'Baker Street', 'Great Portland Street', 'Euston Square',
      'King’s Cross St Pancras', 'Farringdon', 'Barbican', 'Moorgate',
      'Liverpool Street',
    ],
    lines: ['circle', 'hammersmith-city'],
  },
  {
    id: 'circle-metropolitan-baker-street-aldgate',
    stations: [
      'Baker Street', 'Great Portland Street', 'Euston Square',
      'King’s Cross St Pancras', 'Farringdon', 'Barbican', 'Moorgate',
      'Liverpool Street', 'Aldgate',
    ],
    lines: ['circle', 'metropolitan'],
  },
  {
    id: 'district-hammersmith-city-aldgate-east-barking',
    stations: [
      'Aldgate East', 'Whitechapel', 'Stepney Green', 'Mile End', 'Bow Road',
      'Bromley-by-Bow', 'West Ham', 'Plaistow', 'Upton Park', 'East Ham',
      'Barking',
    ],
    lines: ['district', 'hammersmith-city'],
  },
]

const MODE_ALIASES = {
  'hammersmith & city': 'hammersmith-city',
  'hammersmith-city': 'hammersmith-city',
  'national rail': 'national-rail',
}

const LINE_LABELS = {
  circle: 'Circle',
  district: 'District',
  'hammersmith-city': 'Hammersmith & City',
  metropolitan: 'Metropolitan',
}

const STATION_SUFFIXES = [
  'underground station',
  'rail station',
  'dlr station',
  'overground station',
  'elizabeth line station',
  'tram stop',
  'bus station',
]

function normaliseName(value) {
  let name = String(value || '')
    .replace(/[’']/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()

  STATION_SUFFIXES.forEach(suffix => {
    name = name.replace(new RegExp(`\\s+${suffix}$`, 'i'), '')
  })

  name = name
    .replace(/\s*st\.?\s+pancras\s*/i, ' st pancras ')
    .replace(/\s*\((?:circle|h&c|hammersmith\s*&\s*city)\s*line\)\s*/i, ' ')
    .replace(/\s*\(hammersmith\s*&\s*city\s*line\)\s*/i, ' ')
    .replace(/\s*\(circle\s*line\)\s*/i, ' ')
    .replace(/\s*\(h&c\s*line\)\s*/i, ' ')
    .replace(/\s*[-–—]\s*underground\s*$/i, '')
    .replace(/\s*underground\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()

  const aliases = {
    'st pancras international': 'kings cross st pancras',
    'kings cross st pancras': 'kings cross st pancras',
    'kings cross st pancras underground': 'kings cross st pancras',
    'hammersmith h&c line': 'hammersmith',
    'paddington h&c line': 'paddington',
    'edgware road circle line': 'edgware road',
  }

  return aliases[name] || name
}

function canonicaliseMode(value) {
  const mode = String(value || '').trim().toLowerCase()
  return MODE_ALIASES[mode] || mode
}

function canonicaliseLine(leg) {
  const lineId = String(leg?.routeOptions?.[0]?.lineIdentifier?.id || '')
    .trim()
    .toLowerCase()
  const lineName = String(leg?.routeOptions?.[0]?.name || '')
    .trim()
    .toLowerCase()
  const raw = lineId || lineName

  if (raw === 'hammersmith & city' || raw === 'hammersmith-city') {
    return 'hammersmith-city'
  }

  return raw
}

function pointName(point) {
  return normaliseName(point?.commonName || point?.name || '')
}

function getLegEndpoints(leg) {
  return {
    from: pointName(leg?.departurePoint),
    to: pointName(leg?.arrivalPoint),
  }
}

function getCorridorLineMatch(leg) {
  const mode = canonicaliseMode(leg?.mode?.name || leg?.mode?.id)
  if (mode !== 'tube') return null

  const line = canonicaliseLine(leg)
  const { from, to } = getLegEndpoints(leg)
  if (!from || !to) return null

  const matches = INTERCHANGEABLE_LINE_CORRIDORS.filter(corridor => {
    if (!corridor.lines.includes(line)) return false

    const stations = corridor.stations.map(normaliseName)
    const fromIndex = stations.indexOf(from)
    const toIndex = stations.indexOf(to)

    return fromIndex >= 0 && toIndex >= 0 && fromIndex !== toIndex
  })

  // Prefer the most permissive matching corridor. This is important for
  // Liverpool Street ↔ Baker Street, where the broader Circle/H&C/Met
  // corridor must win over a narrower overlapping corridor.
  return matches.sort((a, b) =>
    b.lines.length - a.lines.length || b.stations.length - a.stations.length
  )[0] || null
}

function isSameNonInterchangeableLeg(a, b) {
  if (canonicaliseMode(a?.mode?.name || a?.mode?.id) !==
      canonicaliseMode(b?.mode?.name || b?.mode?.id)) return false
  if (canonicaliseLine(a) !== canonicaliseLine(b)) return false

  const aEndpoints = getLegEndpoints(a)
  const bEndpoints = getLegEndpoints(b)
  return aEndpoints.from === bEndpoints.from && aEndpoints.to === bEndpoints.to
}

function findInterchangeableLegPairs(journeyA, journeyB) {
  const legsA = journeyA?.legs || []
  const legsB = journeyB?.legs || []
  if (legsA.length !== legsB.length) return null

  const differingPairs = []

  for (let index = 0; index < legsA.length; index += 1) {
    const legA = legsA[index]
    const legB = legsB[index]
    const corridorA = getCorridorLineMatch(legA)
    const corridorB = getCorridorLineMatch(legB)

    if (corridorA || corridorB) {
      if (!corridorA || !corridorB || corridorA.id !== corridorB.id) {
        return null
      }

      const endpointsA = getLegEndpoints(legA)
      const endpointsB = getLegEndpoints(legB)
      if (endpointsA.from !== endpointsB.from || endpointsA.to !== endpointsB.to) {
        return null
      }

      differingPairs.push({
        index,
        corridor: corridorA,
        lineA: canonicaliseLine(legA),
        lineB: canonicaliseLine(legB),
      })
      continue
    }

    if (!isSameNonInterchangeableLeg(legA, legB)) return null
  }

  if (differingPairs.length === 0) return null

  const allowedLines = new Set(
    differingPairs.flatMap(pair => pair.corridor.lines)
  )
  const actualLines = new Set(
    differingPairs.flatMap(pair => [pair.lineA, pair.lineB])
  )

  return [...actualLines].every(line => allowedLines.has(line))
    ? differingPairs
    : null
}

function getFareValue(journey) {
  const value = journey?.fare?.totalCost
  return value == null ? null : Number(value)
}

function faresAreCompatible(journeyA, journeyB) {
  const fareA = getFareValue(journeyA)
  const fareB = getFareValue(journeyB)
  return fareA == null || fareB == null ? fareA === fareB : fareA === fareB
}

function journeyStartMilliseconds(journey) {
  const value = journey?.startDateTime || journey?.legs?.[0]?.departureTime
  const milliseconds = new Date(value || '').getTime()
  return Number.isNaN(milliseconds) ? Number.POSITIVE_INFINITY : milliseconds
}

function sortJourneysByDeparture(journeys) {
  return [...journeys].sort((a, b) =>
    journeyStartMilliseconds(a) - journeyStartMilliseconds(b)
  )
}

function uniqueJourneys(journeys) {
  const seen = new Set()

  return sortJourneysByDeparture(journeys).filter(journey => {
    const key = [
      journey?.startDateTime || '',
      journey?.arrivalDateTime || '',
      journey?.duration ?? '',
      (journey?.legs || []).map(leg => [
        canonicaliseMode(leg?.mode?.name || leg?.mode?.id),
        canonicaliseLine(leg),
        pointName(leg?.departurePoint),
        pointName(leg?.arrivalPoint),
      ].join('~')).join('|'),
    ].join('||')

    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function getLineChoiceMetadataFromCorridor(corridor) {
  return corridor.lines.map(line => ({
    line,
    label: LINE_LABELS[line] || line,
    colour: LINE_COLOURS[line] || '#6B7280',
  }))
}

function getJourneyCorridorMatches(journey) {
  return (journey?.legs || [])
    .map((leg, index) => ({
      index,
      corridor: getCorridorLineMatch(leg),
      line: canonicaliseLine(leg),
    }))
    .filter(match => match.corridor)
}

function getJourneyDepartureKey(journey) {
  return journey?.startDateTime || journey?.legs?.[0]?.departureTime || ''
}

/**
 * Returns corridor metadata per leg. An empty array is deliberately stored for
 * non-matching legs so App.jsx can safely index by leg position without
 * accidentally applying choices from another corridor.
 */
function getJourneyCorridorMetadata(journey) {
  const legs = journey?.legs || []
  const choicesByLeg = legs.map(leg => {
    const corridor = getCorridorLineMatch(leg)
    return corridor ? getLineChoiceMetadataFromCorridor(corridor) : []
  })

  const corridorIdsByLeg = legs.map(leg => {
    const corridor = getCorridorLineMatch(leg)
    return corridor ? corridor.id : null
  })

  // Keep the old journey-level fields as compatibility metadata, but derive
  // all rendering data from the per-leg arrays. This prevents two separate
  // corridors in one journey from contaminating each other's colour bands.
  const allCorridors = [
    ...new Map(
      legs
        .map(leg => getCorridorLineMatch(leg))
        .filter(Boolean)
        .map(corridor => [corridor.id, corridor])
    ).values(),
  ]

  return {
    interchangeableLineChoicesByLeg: choicesByLeg,
    interchangeableLineCorridorIdsByLeg: corridorIdsByLeg,
    interchangeableLineChoices: allCorridors.length === 1
      ? choicesByLeg.find(choices => choices.length > 1) || []
      : [],
    interchangeableLineCorridorIds: allCorridors.map(corridor => corridor.id),
  }
}

function addInterchangeableMetadata(journeys) {
  const sorted = sortJourneysByDeparture(journeys)
  const representative = sorted[0]
  const metadata = getJourneyCorridorMetadata(representative)

  return sorted.map(journey => ({
    ...journey,
    ...metadata,
    interchangeableJourneyCount: sorted.length,
  }))
}

function groupsCanMerge(groupA, groupB) {
  return groupA.some(journeyA =>
    groupB.some(journeyB =>
      faresAreCompatible(journeyA, journeyB) &&
      Boolean(findInterchangeableLegPairs(journeyA, journeyB))
    )
  )
}

function deduplicateMatchedDepartures(journeys) {
  const departuresSeen = new Set()

  return sortJourneysByDeparture(uniqueJourneys(journeys)).filter(journey => {
    const key = getJourneyDepartureKey(journey)
    if (departuresSeen.has(key)) return false
    departuresSeen.add(key)
    return true
  })
}

/**
 * Merges configured interchangeable-line route groups.
 *
 * The representative is the earliest departure. Every journey in the merged
 * group receives the representative's per-leg corridor metadata, so opening
 * a later departure still shows the correct independent corridor choices.
 * Non-corridor Tube legs receive an empty choice array and remain unchanged.
 */
export function mergeInterchangeableLineGroups(groups) {
  if (!Array.isArray(groups) || groups.length === 0) return []

  const parent = groups.map((_, index) => index)
  const find = index => {
    let root = index
    while (parent[root] !== root) root = parent[root]
    while (parent[index] !== index) {
      const next = parent[index]
      parent[index] = root
      index = next
    }
    return root
  }
  const union = (a, b) => {
    const rootA = find(a)
    const rootB = find(b)
    if (rootA !== rootB) parent[rootB] = rootA
  }

  for (let a = 0; a < groups.length; a += 1) {
    for (let b = a + 1; b < groups.length; b += 1) {
      if (groupsCanMerge(groups[a], groups[b])) union(a, b)
    }
  }

  const components = new Map()
  groups.forEach((group, index) => {
    const root = find(index)
    if (!components.has(root)) components.set(root, [])
    components.get(root).push(...(Array.isArray(group) ? group : []))
  })

  return [...components.values()].map(component => {
    const deduplicated = deduplicateMatchedDepartures(component)
    return addInterchangeableMetadata(deduplicated)
  })
}

export function getInterchangeableLineChoices(journey) {
  return journey?.interchangeableLineChoices || []
}

export function getInterchangeableLineChoicesForLeg(journey, legIndex) {
  return journey?.interchangeableLineChoicesByLeg?.[legIndex] || []
}
