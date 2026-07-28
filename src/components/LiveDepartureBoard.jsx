import { cleanPlatformName, cleanStationName, formatTime } from './departureUtils'
import { LINE_COLOURS } from '../data/lineColours'

// ── Line display names ──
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

// ── Lines where background colour is light — needs dark text ──
const LIGHT_COLOUR_LINES = new Set([
  'circle',
  'hammersmith-city',
  'jubilee',
  'lioness',
  'waterloo-city',
])

function LinePill({ lineId }) {
  const colour = LINE_COLOURS[lineId?.toLowerCase()] || '#6B7280'
  const name = LINE_DISPLAY_NAMES[lineId?.toLowerCase()] || lineId
  const isLight = LIGHT_COLOUR_LINES.has(lineId?.toLowerCase())

  return (
    <span
      className="px-3 py-1.5 rounded-lg text-sm font-bold"
      style={{
        backgroundColor: colour,
        color: isLight ? '#1a1a1a' : '#ffffff',
      }}
    >
      {name}
    </span>
  )
}

// ── Platform carveouts ──
const PLATFORM_CARVEOUTS = {
  'Goldhawk Road': [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        {
          platformName: 'Eastbound - Platform 1',
          columnLabel: 'Platform 1 — Eastbound',
        },
        {
          platformName: 'Westbound - Platform 2',
          columnLabel: 'Platform 2 — Westbound',
        },
      ],
    },
  ],
  "Shepherd's Bush Market": [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        {
          platformName: 'Eastbound - Platform 1',
          columnLabel: 'Platform 1 — Eastbound',
        },
        {
          platformName: 'Westbound - Platform 2',
          columnLabel: 'Platform 2 — Westbound',
        },
      ],
    },
  ],
  'Wood Lane': [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        {
          platformName: 'Eastbound - Platform 1',
          columnLabel: 'Platform 1 — Eastbound',
        },
        {
          platformName: 'Westbound - Platform 2',
          columnLabel: 'Platform 2 — Westbound',
        },
      ],
    },
  ],
  'Latimer Road': [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        {
          platformName: 'Eastbound - Platform 1',
          columnLabel: 'Platform 1 — Eastbound',
        },
        {
          platformName: 'Westbound - Platform 2',
          columnLabel: 'Platform 2 — Westbound',
        },
      ],
    },
  ],
  'Ladbroke Grove': [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        {
          platformName: 'Eastbound - Platform 1',
          columnLabel: 'Platform 1 — Eastbound',
        },
        {
          platformName: 'Westbound - Platform 2',
          columnLabel: 'Platform 2 — Westbound',
        },
      ],
    },
  ],
  'Westbourne Park': [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Royal Oak': [
    {
      lineIds: ['hammersmith-city', 'circle'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],














  'Great Portland Street': [
    {
      lineIds: ['hammersmith-city', 'circle', 'metropolitan'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Euston Square': [
    {
      lineIds: ['hammersmith-city', 'circle', 'metropolitan'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  "King's Cross & St Pancras International": [
    {
      lineIds: ['hammersmith-city', 'circle', 'metropolitan'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Farringdon': [
    {
      lineIds: ['hammersmith-city', 'circle', 'metropolitan'],
      platforms: [
        {
          platformName: 'Eastbound - Platform 1',
          columnLabel: 'Platform 1 — Eastbound',
        },
        {
          platformName: 'Westbound - Platform 2',
          columnLabel: 'Platform 2 — Westbound',
        },
      ],
    },
  ],
  'Barbican': [
    {
      lineIds: ['hammersmith-city', 'circle', 'metropolitan'],
      platforms: [
        {
          platformName: 'Eastbound - Platform 1',
          columnLabel: 'Platform 1 — Eastbound',
        },
        {
          platformName: 'Westbound - Platform 2',
          columnLabel: 'Platform 2 — Westbound',
        },
      ],
    },
  ],
  'Moorgate': [
    {
      lineIds: ['hammersmith-city', 'circle', 'metropolitan'],
      platforms: [
        {
          platformName: 'Eastbound - Platform 1',
          columnLabel: 'Platform 1 — Eastbound',
        },
        {
          platformName: 'Westbound - Platform 2',
          columnLabel: 'Platform 2 — Westbound',
        },
      ],
    },
  ],
  'Liverpool Street': [
  {
    lineIds: ['hammersmith-city', 'circle', 'metropolitan'],
    platforms: [
      {
        platformName: 'Eastbound - Platform 1',
        columnLabel: 'Platform 1 — Eastbound',
      },
      {
        platformName: 'Westbound - Platform 2',
        columnLabel: 'Platform 2 — Westbound',
      },
    ],
  },
  ],










  'South Kensington': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Sloane Square': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Victoria': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 - Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2 ',
          columnLabel: 'Platform 2 - Eastbound',
        },
      ],
    },
  ],
  "St. James's Park": [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Westminster': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Embankment': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Temple': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Blackfriars': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Mansion House': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 3',
          columnLabel: 'Platform 3 — Eastbound',
        },
      ],
    },
  ],
  'Cannon Street': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Monument': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Tower Hill': [
    {
      lineIds: ['circle', 'district'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 3',
          columnLabel: 'Platform 3 — Eastbound',
        },
      ],
    },
  ],













  'Aldgate East': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Whitechapel': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        {
          platformName: 'Eastbound - Platform 1',
          columnLabel: 'Platform 1 — Eastbound',
        },
        {
          platformName: 'Westbound - Platform 2',
          columnLabel: 'Platform 2 — Westbound',
        },
      ],
    },
  ],
  'Stepney Green': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Mile End': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        {
          platformName: 'Westbound - Platform 2',
          columnLabel: 'Platform 2 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 3',
          columnLabel: 'Platform 3 — Eastbound',
        },
      ],
    },
  ],
  'Bow Road': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Bromley-by-Bow': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'West Ham': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Plaistow': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'Upton Park': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ],
  'East Ham': [
    {
      lineIds: ['district', 'hammersmith-city'],
      platforms: [
        {
          platformName: 'Westbound - Platform 1',
          columnLabel: 'Platform 1 — Westbound',
        },
        {
          platformName: 'Eastbound - Platform 2',
          columnLabel: 'Platform 2 — Eastbound',
        },
      ],
    },
  ]
}

function LiveDepartureBoard({ data }) {
  if (!data) return null

  const { stationName, departures, empty } = data

  if (empty || departures.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-md p-8 text-center text-gray-400">
        <p className="text-3xl mb-3">🕐</p>
        <p className="text-lg font-medium">No departures found</p>
        <p className="text-sm mt-1">for {stationName}</p>
      </div>
    )
  }

  const stationCarveouts = PLATFORM_CARVEOUTS[stationName] || []
  const claimedVehicleIds = new Set()

  // ── Build carveout groups ──
  const carveoutGroups = stationCarveouts.map(carveout => {
    const columns = carveout.platforms.map(platform => {
      const deps = departures
        .filter(dep =>
          dep.platformName === platform.platformName &&
          carveout.lineIds.includes(dep.lineId)
        )
        .sort((a, b) => a.timeToStation - b.timeToStation)

      deps.forEach(dep => claimedVehicleIds.add(dep.vehicleId))

      return {
        columnLabel: platform.columnLabel,
        departures: deps,
      }
    }).filter(col => col.departures.length > 0)

    return {
      lineIds: carveout.lineIds,
      columns,
    }
  }).filter(group => group.columns.length > 0)

  // ── Build default per-line groups for unclaimed departures ──
  const remainingDepartures = departures.filter(
    dep => !claimedVehicleIds.has(dep.vehicleId)
  )

  const byLine = remainingDepartures.reduce((acc, dep) => {
    const line = dep.lineName || dep.lineId || 'Unknown'
    if (!acc[line]) {
      acc[line] = { platforms: {}, lineId: dep.lineId }
    }
    const platform = cleanPlatformName(dep.platformName)
    if (!acc[line].platforms[platform]) acc[line].platforms[platform] = []
    acc[line].platforms[platform].push(dep)
    return acc
  }, {})

  const defaultGroups = Object.entries(byLine).map(([lineName, { platforms, lineId }]) => ({
    lineName,
    lineId,
    platforms,
  }))

  // ── Reusable departure row ──
  function DepartureRow({ dep }) {
    const time = formatTime(dep.expectedArrival)
    const destination = cleanStationName(dep.destinationName || dep.towards || '')
    const minsAway = Math.round(dep.timeToStation / 60)

    return (
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-bold text-gray-800 text-sm shrink-0 w-11">
            {time}
          </span>
          {destination && (
            <span className="text-gray-500 text-xs truncate">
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

  return (
    <div className="flex flex-col gap-6">
      <p className="text-gray-500 text-sm text-center">
        🕐 Live departures from <span className="font-semibold">{stationName}</span>
      </p>

      {/* ── Carveout groups ── */}
      {carveoutGroups.map((group, i) => (
        <div key={`carveout-${i}`} className="bg-white rounded-xl shadow-md overflow-hidden">
          <div className="bg-gray-200 border-b border-gray-300 px-4 py-3">
            <div className="flex flex-wrap gap-2">
              {group.lineIds.map(id => (
                <LinePill key={id} lineId={id} />
              ))}
            </div>
          </div>

          <div className={`grid gap-0 divide-x divide-gray-100 ${
            group.columns.length === 1
              ? 'grid-cols-1'
              : group.columns.length === 2
              ? 'grid-cols-2'
              : 'grid-cols-3'
          }`}>
            {group.columns.map((col, j) => (
              <div key={j} className="p-3">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 pb-1.5 border-b border-gray-100">
                  {col.columnLabel}
                </p>
                <div className="flex flex-col gap-1.5">
                  {col.departures.slice(0, 8).map((dep, k) => (
                    <DepartureRow key={k} dep={dep} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* ── Default per-line groups ── */}
      {defaultGroups.map(({ lineName, lineId, platforms }, i) => (
        <div key={`line-${i}`} className="bg-white rounded-xl shadow-md overflow-hidden">
          <div className="bg-gray-200 border-b border-gray-300 px-4 py-3">
            <div className="flex flex-wrap gap-2">
              <LinePill lineId={lineId || lineName} />
            </div>
          </div>

          <div className={`grid gap-0 divide-x divide-gray-100 ${
            Object.keys(platforms).length === 1
              ? 'grid-cols-1'
              : Object.keys(platforms).length === 2
              ? 'grid-cols-2'
              : 'grid-cols-3'
          }`}>
            {Object.entries(platforms).map(([platform, deps]) => (
              <div key={platform} className="p-3">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 pb-1.5 border-b border-gray-100">
                  {platform}
                </p>
                <div className="flex flex-col gap-1.5">
                  {deps.slice(0, 8).map((dep, j) => (
                    <DepartureRow key={j} dep={dep} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

    </div>
  )
}

export default LiveDepartureBoard