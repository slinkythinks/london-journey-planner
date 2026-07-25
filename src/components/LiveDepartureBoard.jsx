import { cleanPlatformName, cleanStationName, formatTime } from './LiveDepartureSearch'

const PLATFORM_CARVEOUTS = {
  'Barbican': [
    {
      platformName: 'Eastbound - Platform 1',
      lineIds: ['hammersmith-city', 'metropolitan', 'circle'],
      displayLabel: 'Platform 1 Eastbound — H&C / Circle / Metropolitan',
    },
    {
      platformName: 'Westbound - Platform 2',
      lineIds: ['hammersmith-city', 'metropolitan', 'circle'],
      displayLabel: 'Platform 2 Westbound — H&C / Circle / Metropolitan',
    },
  ],
  'Moorgate': [
    {
      platformName: 'Eastbound - Platform 1',
      lineIds: ['hammersmith-city', 'metropolitan', 'circle'],
      displayLabel: 'Platform 1 Eastbound — H&C / Circle / Metropolitan',
    },
    {
      platformName: 'Westbound - Platform 2',
      lineIds: ['hammersmith-city', 'metropolitan', 'circle'],
      displayLabel: 'Platform 2 Westbound — H&C / Circle / Metropolitan',
    },
  ],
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

  // ── Check if this station has any carveout entries ──
  const stationCarveouts = PLATFORM_CARVEOUTS[stationName] || []

  // ── Track which departures have been claimed by a carveout ──
  // so they don't also appear in the default per-line grouping
  const claimedVehicleIds = new Set()

  // ── Build carveout groups first ──
  const carveoutGroups = stationCarveouts.map(carveout => {
    const matching = departures.filter(dep =>
      dep.platformName === carveout.platformName &&
      carveout.lineIds.includes(dep.lineId)
    )
    matching.forEach(dep => claimedVehicleIds.add(dep.vehicleId))
    return {
      displayLabel: carveout.displayLabel,
      departures: matching.sort((a, b) => a.timeToStation - b.timeToStation),
      isCarveout: true,
    }
  }).filter(group => group.departures.length > 0)

  // ── Build default per-line groups for unclaimed departures ──
  const remainingDepartures = departures.filter(
    dep => !claimedVehicleIds.has(dep.vehicleId)
  )

  const byLine = remainingDepartures.reduce((acc, dep) => {
    const line = dep.lineName || dep.lineId || 'Unknown'
    if (!acc[line]) acc[line] = {}
    const platform = cleanPlatformName(dep.platformName)
    if (!acc[line][platform]) acc[line][platform] = []
    acc[line][platform].push(dep)
    return acc
  }, {})

  const defaultGroups = Object.entries(byLine).map(([line, platforms]) => ({
    displayLabel: line,
    platforms,
    isCarveout: false,
  }))

  return (
    <div className="flex flex-col gap-6">
      <p className="text-gray-500 text-sm text-center">
        🕐 Live departures from <span className="font-semibold">{stationName}</span>
      </p>

      {/* ── Carveout groups — merged platform display ── */}
      {carveoutGroups.map((group, i) => (
        <div key={`carveout-${i}`} className="bg-white rounded-xl shadow-md overflow-hidden">

          {/* Header */}
          <div className="bg-gray-800 text-white px-4 py-3">
            <p className="font-bold text-base">🚇 {group.displayLabel}</p>
          </div>

          {/* All departures in one column */}
          <div className="p-3">
            <div className="flex flex-col gap-1.5">
              {group.departures.slice(0, 8).map((dep, j) => {
                const time = formatTime(dep.expectedArrival)
                const destination = cleanStationName(
                  dep.destinationName || dep.towards || ''
                )
                const minsAway = Math.round(dep.timeToStation / 60)

                return (
                  <div
                    key={j}
                    className="flex items-center justify-between gap-2"
                  >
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
              })}
            </div>
          </div>
        </div>
      ))}

      {/* ── Default per-line groups — unchanged from before ── */}
      {defaultGroups.map(({ displayLabel, platforms }, i) => (
        <div key={`line-${i}`} className="bg-white rounded-xl shadow-md overflow-hidden">

          {/* Line header */}
          <div className="bg-gray-800 text-white px-4 py-3">
            <p className="font-bold text-base">🚇 {displayLabel}</p>
          </div>

          {/* Platform columns */}
          <div className={`grid gap-0 divide-x divide-gray-100 ${
            Object.keys(platforms).length === 1
              ? 'grid-cols-1'
              : Object.keys(platforms).length === 2
              ? 'grid-cols-2'
              : 'grid-cols-3'
          }`}>
            {Object.entries(platforms).map(([platform, deps]) => (
              <div key={platform} className="p-3">

                {/* Platform header */}
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 pb-1.5 border-b border-gray-100">
                  {platform}
                </p>

                {/* Departures */}
                <div className="flex flex-col gap-1.5">
                  {deps.slice(0, 8).map((dep, j) => {
                    const time = formatTime(dep.expectedArrival)
                    const destination = cleanStationName(
                      dep.destinationName || dep.towards || ''
                    )
                    const minsAway = Math.round(dep.timeToStation / 60)

                    return (
                      <div
                        key={j}
                        className="flex items-center justify-between gap-2"
                      >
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
                  })}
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

