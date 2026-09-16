import { useState } from 'react'
import { Bus, Columns2, List } from 'lucide-react'
import { cleanPlatformName, cleanStationName, formatTime } from './departureUtils'
import { LINE_COLOURS } from '../data/lineColours'

const LINE_DISPLAY_NAMES = {
  'bakerloo':         'Bakerloo',
  'central':          'Central',
  'circle':           'Circle',
  'district':         'District',
  'hammersmith-city': 'Hammersmith & City',
  'jubilee':          'Jubilee',
  'metropolitan':     'Metropolitan',
  'northern':         'Northern',
  'piccadilly':       'Piccadilly',
  'victoria':         'Victoria',
  'waterloo-city':    'Waterloo & City',
  'elizabeth':        'Elizabeth',
  'dlr':              'DLR',
  'lioness':          'Lioness',
  'mildmay':          'Mildmay',
  'windrush':         'Windrush',
  'weaver':           'Weaver',
  'suffragette':      'Suffragette',
  'liberty':          'Liberty',
  'overground':       'Overground',
  'tram':             'Tram',
  'bus':              'Bus',
}

const LIGHT_COLOUR_LINES = new Set([
  'circle',
  'hammersmith-city',
  'jubilee',
  'lioness',
  'waterloo-city',
])

const RAIL_LINE_IDS = new Set([
  'bakerloo', 'central', 'circle', 'district', 'hammersmith-city',
  'jubilee', 'metropolitan', 'northern', 'piccadilly', 'victoria',
  'waterloo-city', 'elizabeth', 'dlr', 'lioness', 'mildmay',
  'windrush', 'weaver', 'suffragette', 'liberty', 'overground',
  'tram', 'national-rail', 'tramway tram',
])

// ── NaPTAN prefix helpers ──
function isBusNaptan(id) {
  return id?.startsWith('490')
}

function isTramNaptan(id) {
  return id?.startsWith('940GZZCR')
}

function isRailNaptan(id) {
  return id?.startsWith('940G') || id?.startsWith('910G')
}

function formatBusTowards(value) {
  return String(value || '')
    .replace(/\s+or\s+/gi, ' or ')
    .trim()
}

function getPlatformNumber(platformName) {
  const value = String(platformName || '').trim()

  const match = value.match(/\bplatform\s*(\d+)\b/i) ||
    value.match(/^(\d+)$/)

  return match ? Number(match[1]) : Number.POSITIVE_INFINITY
}

function sortPlatformsNumerically(platformEntries) {
  return platformEntries.slice().sort(([platformA], [platformB]) => {
    const numberA = getPlatformNumber(platformA)
    const numberB = getPlatformNumber(platformB)

    if (numberA !== numberB) {
      return numberA - numberB
    }

    // Preserve a stable alphabetical fallback for unknown/equal labels.
    return String(platformA).localeCompare(
      String(platformB),
      undefined,
      { numeric: true, sensitivity: 'base' }
    )
  })
}

function normaliseBoardStationName(value) {
  return String(value || '')
    .replace(/ Underground Station$/i, '')
    .replace(/ Rail Station$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function isPaddingtonCirclePlatform(platformName) {
  const platform = String(platformName || '')
    .trim()
    .toLowerCase()

  return (
    /outer rail\s*-\s*platform\s*2\b/.test(platform) ||
    /inner rail\s*-\s*platform\s*1\b/.test(platform)
  )
}

function isEdgwareRoadCirclePlatform(platformName) {
  const platform = String(platformName || '')
    .trim()
    .toLowerCase()

  return (
    /\bplatform\s*2\b/.test(platform) ||
    /\bplatform\s*3\b/.test(platform) ||
    /^2$/.test(platform) ||
    /^3$/.test(platform)
  )
}

function correctPaddingtonCircleDeparture(dep, stationName) {
  const normalisedStation = normaliseBoardStationName(stationName)

  const isPaddington =
    normalisedStation === 'paddington'

  const isBayswater =
    normalisedStation === 'bayswater'

  const isNottingHillGate =
    normalisedStation === 'notting hill gate'

  const isEdgwareRoadCircle =
    normalisedStation.includes('edgware road') &&
    normalisedStation.includes('circle line')

  // Paddington, Bayswater and Notting Hill Gate use the same
  // Outer Rail / Inner Rail platform correction.
  const usesOuterInnerRailCorrection =
    isPaddington || isBayswater || isNottingHillGate

  const isKnownCirclePlatform =
    usesOuterInnerRailCorrection
      ? isPaddingtonCirclePlatform(dep?.platformName)
      : isEdgwareRoadCircle &&
        isEdgwareRoadCirclePlatform(dep?.platformName)

  if (!isKnownCirclePlatform) {
    return dep
  }

  const lineId = String(dep?.lineId || '').trim().toLowerCase()
  const lineName = String(dep?.lineName || '').trim().toLowerCase()

  const isReportedAsHammersmithAndCity =
    lineId === 'hammersmith-city' ||
    lineId === 'hammersmith & city' ||
    lineName === 'hammersmith & city' ||
    lineName === 'hammersmith and city'

  if (!isReportedAsHammersmithAndCity) {
    return dep
  }

  console.info(
    '[LiveDepartureBoard] Correcting Circle departure reported as Hammersmith & City:',
    {
      stationName,
      platform: dep.platformName,
      originalLineId: dep.lineId,
      originalLineName: dep.lineName,
      correctedLine: 'circle',
    }
  )

  return {
    ...dep,
    lineId: 'circle',
    lineName: 'Circle',
  }
}

function LinePill({ lineId, label, compact = false }) {
  const colour = LINE_COLOURS[lineId?.toLowerCase()] || '#E8251F'
  const rawName = label || LINE_DISPLAY_NAMES[lineId?.toLowerCase()] || lineId
  const name = label ? rawName?.toUpperCase() : rawName
  const isLight = LIGHT_COLOUR_LINES.has(lineId?.toLowerCase())

  return (
    <span
      className={
        compact
          ? 'rounded-md px-2 py-0.5 text-xs font-bold'
          : 'rounded-lg px-3 py-1.5 text-sm font-bold'
      }
      style={{
        backgroundColor: colour,
        color: isLight ? '#1a1a1a' : '#ffffff',
      }}
    >
      {name}
    </span>
  )
}

const PLATFORM_CARVEOUTS = {
  'Hammersmith': [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        { platformName: 'Eastbound - Platform 1', columnLabel: 'Platform 1 — Eastbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
        { platformName: 'Eastbound - Platform 3', columnLabel: 'Platform 3 — Eastbound' },
      ],
    },
  ],
  'Goldhawk Road': [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        { platformName: 'Eastbound - Platform 1', columnLabel: 'Platform 1 — Eastbound' },
        { platformName: 'Westbound - Platform 2', columnLabel: 'Platform 2 — Westbound' },
      ],
    },
  ],
  "Shepherd's Bush Market": [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        { platformName: 'Eastbound - Platform 1', columnLabel: 'Platform 1 — Eastbound' },
        { platformName: 'Westbound - Platform 2', columnLabel: 'Platform 2 — Westbound' },
      ],
    },
  ],
  'Wood Lane': [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        { platformName: 'Eastbound - Platform 1', columnLabel: 'Platform 1 — Eastbound' },
        { platformName: 'Westbound - Platform 2', columnLabel: 'Platform 2 — Westbound' },
      ],
    },
  ],
  'Latimer Road': [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        { platformName: 'Eastbound - Platform 1', columnLabel: 'Platform 1 — Eastbound' },
        { platformName: 'Westbound - Platform 2', columnLabel: 'Platform 2 — Westbound' },
      ],
    },
  ],
  'Ladbroke Grove': [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        { platformName: 'Eastbound - Platform 1', columnLabel: 'Platform 1 — Eastbound' },
        { platformName: 'Westbound - Platform 2', columnLabel: 'Platform 2 — Westbound' },
      ],
    },
  ],
  'Westbourne Park': [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Royal Oak': [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Paddington': [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        { platformName: 'Westbound - Platform 15', columnLabel: 'Platform 15 — Westbound' },
        { platformName: 'Eastbound - Platform 16', columnLabel: 'Platform 16 — Eastbound' },
      ],
    },
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Outer Rail - Platform 2', columnLabel: 'Platform 2 — to Edgware Road only' },
        { platformName: 'Inner Rail - Platform 1', columnLabel: 'Platform 1 - Southbound' },
      ],
    },
  ],
  'Edgware Road (Circle Line)': [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        { platformName: 'Eastbound - Platform 1', columnLabel: 'Platform 1 — Eastbound' },
        { platformName: 'Westbound - Platform 4', columnLabel: 'Platform 4 — Westbound' },
      ],
    },
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Platform 2', columnLabel: 'Platform 2 — Southbound' },
        { platformName: 'Platform 3', columnLabel: 'Platform 3 - Southbound' },
      ],
    },
  ],
  'Baker Street': [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        { platformName: 'Westbound - Platform 6', columnLabel: 'Platform 6 — Westbound' },
        { platformName: 'Eastbound - Platform 5', columnLabel: 'Platform 5 — Eastbound' },
      ],
    },
  ],
  'Great Portland Street': [
    {
      lineIds: ['hammersmith-city', 'circle', 'metropolitan'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Euston Square': [
    {
      lineIds: ['hammersmith-city', 'circle', 'metropolitan'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  "King's Cross & St Pancras Intl": [
    {
      lineIds: ['hammersmith-city', 'circle', 'metropolitan'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Farringdon': [
    {
      lineIds: ['hammersmith-city', 'circle', 'metropolitan'],
      platforms: [
        { platformName: 'Eastbound - Platform 1', columnLabel: 'Platform 1 — Eastbound' },
        { platformName: 'Westbound - Platform 2', columnLabel: 'Platform 2 — Westbound' },
      ],
    },
  ],
  'Barbican': [
    {
      lineIds: ['hammersmith-city', 'circle', 'metropolitan'],
      platforms: [
        { platformName: 'Eastbound - Platform 1', columnLabel: 'Platform 1 — Eastbound' },
        { platformName: 'Westbound - Platform 2', columnLabel: 'Platform 2 — Westbound' },
      ],
    },
  ],
  'Moorgate': [
    {
      lineIds: ['hammersmith-city', 'circle', 'metropolitan'],
      platforms: [
        { platformName: 'Eastbound - Platform 1', columnLabel: 'Platform 1 — Eastbound' },
        { platformName: 'Westbound - Platform 2', columnLabel: 'Platform 2 — Westbound' },
      ],
    },
  ],
  'Liverpool Street': [
    {
      lineIds: ['hammersmith-city', 'circle', 'metropolitan'],
      platforms: [
        { platformName: 'Eastbound - Platform 1', columnLabel: 'Platform 1 — Eastbound' },
        { platformName: 'Westbound - Platform 2', columnLabel: 'Platform 2 — Westbound' },
      ],
    },
  ],

  'Bayswater': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Inner Rail - Platform 1', columnLabel: 'Platform 1 - Southbound' },
        { platformName: 'Outer Rail - Platform 2', columnLabel: 'Platform 2 - towards Paddington' },
      ],
    },
  ],
  'Notting Hill Gate': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Inner Rail - Platform 1', columnLabel: 'Platform 1 - Southbound' },
        { platformName: 'Outer Rail - Platform 2', columnLabel: 'Platform 2 - towards Paddington' },
      ],
    },
  ],
  'High Street Kensington': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 - Southbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 - towards Paddington' },
        { platformName: 'Westbound - Platform 3', columnLabel: 'Platform 3 - Southbound' },
        { platformName: 'Westbound - Platform 4', columnLabel: 'Platform 4 - Southbound' },
      ],
    },
  ],

  'Gloucester Road': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Westbound - Platform 2', columnLabel: 'Platform 2 — Westbound' },
        { platformName: 'Eastbound - Platform 3', columnLabel: 'Platform 3 — Eastbound' },
      ],
    },
  ],
  'South Kensington': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Sloane Square': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Victoria': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 - Westbound' },
        { platformName: 'Eastbound - Platform 2 ', columnLabel: 'Platform 2 - Eastbound' },
      ],
    },
  ],
  "St. James's Park": [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Westminster': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Embankment': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Temple': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Blackfriars': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Mansion House': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 3', columnLabel: 'Platform 3 — Eastbound' },
      ],
    },
  ],
  'Cannon Street': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Monument': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Tower Hill': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Westbound - Platform 2', columnLabel: 'Platform 2 — Westbound' },
        { platformName: 'Eastbound - Platform 3', columnLabel: 'Platform 3 — Eastbound' },
      ],
    },
  ],
  'Aldgate East': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Whitechapel': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        { platformName: 'Eastbound - Platform 1', columnLabel: 'Platform 1 — Eastbound' },
        { platformName: 'Westbound - Platform 2', columnLabel: 'Platform 2 — Westbound' },
      ],
    },
  ],
  'Stepney Green': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Mile End': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        { platformName: 'Westbound - Platform 2', columnLabel: 'Platform 2 — Westbound' },
        { platformName: 'Eastbound - Platform 3', columnLabel: 'Platform 3 — Eastbound' },
      ],
    },
  ],
  'Bow Road': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Bromley-by-Bow': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'West Ham': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Plaistow': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'Upton Park': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
  'East Ham': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        { platformName: 'Westbound - Platform 1', columnLabel: 'Platform 1 — Westbound' },
        { platformName: 'Eastbound - Platform 2', columnLabel: 'Platform 2 — Eastbound' },
      ],
    },
  ],
}

function LiveDepartureBoard({ data }) {
  const [busView, setBusView] = useState('grouped')

  if (!data) return null

  const { stationName, stationId, departures, empty } = data

  const correctedDepartures = departures.map(dep =>
    correctPaddingtonCircleDeparture(dep, stationName)
  )

  if (empty || departures.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-md p-8 text-center text-gray-400">
        <p className="text-3xl mb-3">🕐</p>
        <p className="text-lg font-medium">No departures found</p>
        <p className="text-sm mt-1">for {stationName}</p>
      </div>
    )
  }

  // ── Three-way split by NaPTAN prefix ──
  const busDepartures = correctedDepartures.filter(dep => isBusNaptan(dep._stopId))
  const tramDepartures = correctedDepartures.filter(dep => isTramNaptan(dep._stopId))
  const railDepartures = correctedDepartures.filter(dep =>
    !isBusNaptan(dep._stopId) && !isTramNaptan(dep._stopId)
  )

  const hasBus = busDepartures.length > 0
  const hasTram = tramDepartures.length > 0
  const hasRail = railDepartures.length > 0

  // ── Header emoji — built from what's actually present ──
  const headerEmoji = [
    hasRail && '🚇',
    hasTram && '🚊',
    hasBus && '🚌',
  ].filter(Boolean).join('')

  // ── Reusable departure row ──
  function DepartureRow({ dep, showDestination = true, showLineDot = false }) {
    const time = formatTime(dep.expectedArrival)
    const destination = cleanStationName(dep.destinationName || dep.towards || '')
    const minsAway = Math.round(dep.timeToStation / 60)

    // ── Line colour dot — shown in carveout groups where multiple lines share a platform ──
    const lineDotColour = showLineDot
      ? LINE_COLOURS[dep.lineId?.toLowerCase()] || null
      : null

    return (
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {/* ── Coloured line dot ── */}
          {lineDotColour && (
            <div
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: lineDotColour }}
            />
          )}
          <span className="font-bold text-gray-800 text-sm shrink-0 w-11">
            {time}
          </span>
          {showDestination && destination && (
            <span className="text-gray-500 text-xs whitespace-normal break-words">
              → {destination}
            </span>
          )}
        </div>
        <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
          minsAway <= 2
            ? 'bg-red-100 text-red-600'
            : minsAway <= 5
            ? 'bg-orange-100 text-orange-600'
            : 'bg-green-100 text-green-600'
        }`}>
          {minsAway === 0 ? 'Due' : `${minsAway}m`}
        </span>
      </div>
    )
  }

  // ─────────────────────────────────────────────
  // TRAM RENDERING
  // Group by platform (direction), show all departures
  // with destination — tram green via LinePill
  // ─────────────────────────────────────────────
  function TramBoard({ deps }) {
    const byPlatform = deps.reduce((acc, dep) => {
      const platform = dep.platformName || 'Unknown'
      if (!acc[platform]) acc[platform] = []
      acc[platform].push(dep)
      return acc
    }, {})

    const sortedPlatforms = Object.keys(byPlatform).sort()

    return (
      <>
        {sortedPlatforms.map(platform => {
          const platformDeps = byPlatform[platform]
            .sort((a, b) => a.timeToStation - b.timeToStation)
            .slice(0, 8)

          return (
            <div key={platform} className="bg-white rounded-xl shadow-md overflow-hidden">
              <div className="bg-gray-200 border-b border-gray-300 px-4 py-3">
                <div className="flex items-center gap-3">
                  <LinePill lineId="tram" />
                  {platform !== 'Unknown' && (
                    <span className="text-xs text-gray-500 self-center">
                      {platform}
                    </span>
                  )}
                </div>
              </div>
              <div className="p-3 flex flex-col gap-1.5">
                {platformDeps.map((dep, i) => (
                  <DepartureRow key={i} dep={dep} showDestination={true} />
                ))}
              </div>
            </div>
          )
        })}
      </>
    )
  }

  // ─────────────────────────────────────────────
  // BUS RENDERING
  // Group by stopId then by route within each stop
  // ─────────────────────────────────────────────
  function BusBoard({ deps }) {
    const byStop = deps.reduce((acc, dep) => {
      const stopId = dep._stopId || 'unknown'
      if (!acc[stopId]) acc[stopId] = []
      acc[stopId].push(dep)
      return acc
    }, {})

    const stops = Object.entries(byStop).map(([stopId, stopDeps]) => {
      const rawPlatformLetter = String(stopDeps[0]?.platformName || '').trim()
      const platformLetter =
        rawPlatformLetter &&
        rawPlatformLetter.toLowerCase() !== 'null' &&
        rawPlatformLetter.toLowerCase() !== 'undefined'
          ? rawPlatformLetter
          : ''

      const stopTowards = formatBusTowards(
        stopDeps[0]?._stopTowards || ''
      )

      const byRoute = stopDeps.reduce((acc, dep) => {
        const route = dep.lineId || dep.lineName || 'Unknown'
        if (!acc[route]) acc[route] = []
        acc[route].push(dep)
        return acc
      }, {})

      const sortedRoutes = Object.keys(byRoute).sort((a, b) => {
        const aNum = parseInt(a)
        const bNum = parseInt(b)
        const aIsNum = !isNaN(aNum)
        const bIsNum = !isNaN(bNum)
        if (aIsNum && bIsNum) return aNum - bNum
        if (aIsNum && !bIsNum) return -1
        if (!aIsNum && bIsNum) return 1
        return a.localeCompare(b)
      })

      return { stopId, platformLetter, stopTowards, byRoute, sortedRoutes }
    })

    stops.sort((a, b) => a.platformLetter.localeCompare(b.platformLetter))

    if (busView === 'chronological') {
      return (
        <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-2">
          {stops.map(({ stopId, platformLetter, stopTowards, byRoute }) => {
            const chronologicalDepartures = Object.values(byRoute)
              .flat()
              .sort((a, b) => a.timeToStation - b.timeToStation)

            return (
              <div key={stopId} className="w-full bg-white rounded-xl shadow-md overflow-hidden">
                <div className="bg-gray-200 border-b border-gray-300 px-4 py-3 flex items-center justify-between gap-3">
                  <p className="font-bold text-gray-700 text-base">
                    Bus Stop{platformLetter ? ` ${platformLetter}` : ''}
                    {stopTowards && <span className="font-medium text-sm text-gray-500"> · towards {stopTowards}</span>}
                  </p>
                  <button
                    type="button"
                    onClick={() => setBusView('grouped')}
                    className="w-8 h-8 rounded-lg border border-gray-300 bg-white text-gray-600 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 transition-colors flex items-center justify-center"
                    title="Group departures by route"
                    aria-label="Group departures by route"
                    aria-pressed="true"
                  >
                    <Columns2 size={16} aria-hidden="true" />
                  </button>
                </div>
                <div className="divide-y divide-gray-100">
                  {chronologicalDepartures.map((dep, index) => {
                    const route = dep.lineId || dep.lineName || 'Unknown'
                    const destination = cleanStationName(dep.destinationName || dep.towards || 'Unknown destination')
                    const minsAway = Math.max(0, Math.round(dep.timeToStation / 60))

                    return (
                      <div
                        key={`${dep.vehicleId || route}-${dep.expectedArrival || index}`}
                        className="grid grid-cols-[auto_minmax(0,1fr)_3.5rem] items-center gap-2 px-3 py-1.5"
                      >
                        {/* Route */}
                        <LinePill
                          lineId="bus"
                          label={route}
                          compact
                        />

                        {/* Destination — right-aligned in the flexible middle column */}
                        <span className="min-w-0 text-right text-sm leading-tight text-gray-600 whitespace-normal break-words">
                          {destination}
                        </span>

                        {/* Time/status — narrow fixed right-hand column */}
                        <span
                          className={`w-14 justify-self-end rounded-full px-1.5 py-1 text-center text-xs font-bold ${
                            minsAway <= 2
                              ? 'bg-red-100 text-red-600'
                              : minsAway <= 5
                              ? 'bg-orange-100 text-orange-600'
                              : 'bg-green-100 text-green-600'
                          }`}
                        >
                          {minsAway === 0 ? 'Due' : `${minsAway}m`}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )
    }

    return (
      <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-2">
        {stops.map(({ stopId, platformLetter, stopTowards, byRoute, sortedRoutes }) => (
          <div key={stopId} className="w-full bg-white rounded-xl shadow-md overflow-hidden">
            <div className="bg-gray-200 border-b border-gray-300 px-4 py-3 flex items-center justify-between gap-3">
              <Bus size={18} aria-hidden="true" />
              <p className="font-bold text-gray-700 text-base mr-auto">
                Bus Stop{platformLetter ? ` ${platformLetter}` : ''}
                {stopTowards && <span className="font-medium text-sm text-gray-500"> · towards {stopTowards}</span>}
              </p>
              <button
                type="button"
                onClick={() => setBusView('chronological')}
                className="w-8 h-8 rounded-lg border border-gray-300 bg-white text-gray-600 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 transition-colors flex items-center justify-center"
                title="Show departures in time order"
                aria-label="Show departures in time order"
                aria-pressed="false"
              >
                <List size={16} aria-hidden="true" />
              </button>
            </div>
            <div className={`grid grid-cols-1 gap-0 divide-y divide-gray-100 md:divide-y-0 md:divide-x ${
              sortedRoutes.length === 1 ? 'md:grid-cols-1'
              : sortedRoutes.length === 2 ? 'md:grid-cols-2'
              : 'md:grid-cols-3'
            }`}>
              {sortedRoutes.map(route => {
                const routeDeps = byRoute[route]
                  .sort((a, b) => a.timeToStation - b.timeToStation)
                  .slice(0, 6)
                const towards = routeDeps[0]?.destinationName || routeDeps[0]?.towards || ''

                return (
                  <div key={route} className="p-3">
                    <div className="flex items-start gap-2 mb-2 pb-1.5 border-b border-gray-100">
                      <LinePill lineId="bus" label={route} />
                      {towards && (
                        <span className="flex-1 min-w-0 text-xs text-gray-500 leading-snug break-words">
                          {cleanStationName(towards)}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {routeDeps.map((dep, i) => (
                        <DepartureRow key={i} dep={dep} showDestination={false} />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    )
  }

  // ─────────────────────────────────────────────
  // RAIL RENDERING
  // ─────────────────────────────────────────────
  function RailBoard({ deps }) {
    const stationCarveouts = PLATFORM_CARVEOUTS[stationName] || []
    const claimedVehicleIds = new Set()

    const carveoutGroups = stationCarveouts.map(carveout => {
      const columns = carveout.platforms.map(platform => {
        const platformDeps = deps
          .filter(dep =>
            dep.platformName === platform.platformName &&
            carveout.lineIds.includes(dep.lineId)
          )
          .sort((a, b) => a.timeToStation - b.timeToStation)
        platformDeps.forEach(dep => claimedVehicleIds.add(dep.vehicleId))
        return { columnLabel: platform.columnLabel, departures: platformDeps }
      }).filter(col => col.departures.length > 0)
      return { lineIds: carveout.lineIds, columns }
    }).filter(group => group.columns.length > 0)

    const remainingDeps = deps.filter(dep => !claimedVehicleIds.has(dep.vehicleId))

    const byLine = remainingDeps.reduce((acc, dep) => {
      const line = dep.lineName || dep.lineId || 'Unknown'
      if (!acc[line]) acc[line] = { platforms: {}, lineId: dep.lineId }
      const platform = cleanPlatformName(dep.platformName)
      if (!acc[line].platforms[platform]) acc[line].platforms[platform] = []
      acc[line].platforms[platform].push(dep)
      return acc
    }, {})

    const defaultGroups = Object.entries(byLine).map(([lineName, { platforms, lineId }]) => ({
      lineName, lineId, platforms,
    }))

    return (
      <>
        {carveoutGroups.map((group, i) => (
          <div key={`carveout-${i}`} className="bg-white rounded-xl shadow-md overflow-hidden">
            <div className="bg-gray-200 border-b border-gray-300 px-4 py-3">
              <div className="flex flex-wrap gap-2">
                {group.lineIds.map(id => <LinePill key={id} lineId={id} />)}
              </div>
            </div>
            <div className={`grid grid-cols-1 gap-0 divide-y divide-gray-100 md:divide-y-0 md:divide-x ${
              group.columns.length === 1 ? 'md:grid-cols-1'
              : group.columns.length === 2 ? 'md:grid-cols-2'
              : 'md:grid-cols-3'
            }`}>
              {group.columns.map((col, j) => (
                <div key={j} className="p-3">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 pb-1.5 border-b border-gray-100">
                    {col.columnLabel}
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {col.departures.slice(0, 6).map((dep, k) => (
                      <DepartureRow key={k} dep={dep} showLineDot={true} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}

        {defaultGroups.map(({ lineName, lineId, platforms }, i) => (
          <div key={`line-${i}`} className="bg-white rounded-xl shadow-md overflow-hidden">
            <div className="bg-gray-200 border-b border-gray-300 px-4 py-3">
              <div className="flex flex-wrap gap-2">
                <LinePill lineId={lineId || lineName} />
              </div>
            </div>
            <div className={`grid grid-cols-1 gap-0 divide-y divide-gray-100 md:divide-y-0 md:divide-x ${
              Object.keys(platforms).length === 1 ? 'md:grid-cols-1'
              : Object.keys(platforms).length === 2 ? 'md:grid-cols-2'
              : 'md:grid-cols-3'
            }`}>
              {sortPlatformsNumerically(Object.entries(platforms)).map(
                ([platform, platformDeps]) => (
                  <div key={platform} className="p-3">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 pb-1.5 border-b border-gray-100">
                      {platform}
                    </p>

                    <div className="flex flex-col gap-1.5">
                      {platformDeps
                        .slice()
                        .sort((a, b) => a.timeToStation - b.timeToStation)
                        .slice(0, 6)
                        .map((dep, j) => (
                          <DepartureRow key={j} dep={dep} />
                        ))}
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        ))}
      </>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-gray-500 text-sm text-center">
        {headerEmoji} Live departures from{' '}
        <span className="font-semibold">{stationName}</span>
      </p>

      {hasRail && <RailBoard deps={railDepartures} />}
      {hasTram && <TramBoard deps={tramDepartures} />}
      {hasBus && <BusBoard deps={busDepartures} />}
    </div>
  )
}

export default LiveDepartureBoard