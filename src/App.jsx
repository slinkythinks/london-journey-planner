import { useState } from 'react'
import JourneySearch from './components/JourneySearch'
import { planJourney } from './api/tfl'

// ─────────────────────────────────────────────
// HELPER — Format time from ISO string to HH:MM
// ─────────────────────────────────────────────
function formatTime(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

// ─────────────────────────────────────────────
// HELPER — Detect if two journeys are the same route
// ─────────────────────────────────────────────
function isSameRoute(journeyA, journeyB) {
  // Must have same number of legs
  if (journeyA.legs.length !== journeyB.legs.length) return false

  // Each leg must use the same line
  return journeyA.legs.every((legA, i) => {
    const legB = journeyB.legs[i]
    const lineA = legA.routeOptions?.[0]?.name || legA.mode?.name
    const lineB = legB.routeOptions?.[0]?.name || legB.mode?.name
    return lineA === lineB
  })
}

// ─────────────────────────────────────────────
// HELPER — Group journeys by route
// ─────────────────────────────────────────────
function groupJourneys(journeys) {
  const groups = []

  journeys.forEach(journey => {
    // Try to find an existing group this journey belongs to
    const existingGroup = groups.find(group =>
      isSameRoute(group[0], journey)
    )

    if (existingGroup) {
      // Add to existing group as a later departure
      existingGroup.push(journey)
    } else {
      // Start a new group
      groups.push([journey])
    }
  })

  return groups
}

// ─────────────────────────────────────────────
// COMPONENT — Single journey leg (one train/walk)
// ─────────────────────────────────────────────
function JourneyLeg({ leg }) {
  const [showStops, setShowStops] = useState(false)

  const stops = leg.path?.stopPoints || []
  const isWalking = leg.mode?.name === 'walking'
  const isBus = leg.mode?.name === 'bus'

  const lineName = leg.routeOptions?.[0]?.name || leg.mode?.name || 'Unknown'
  const direction = leg.routeOptions?.[0]?.directions?.[0] || ''
  const departureTime = formatTime(leg.departureTime)
  const arrivalTime = formatTime(leg.arrivalTime)
  const duration = leg.duration || 0
  const departureStation = leg.departurePoint?.commonName || ''
  const arrivalStation = leg.arrivalPoint?.commonName || ''

  // Number of stops — subtract 1 because departure station is included
  const numberOfStops = stops.length > 1 ? stops.length - 1 : 0

  // ── Walking leg ──
  if (isWalking) {
    return (
      <div className="flex items-start gap-3 py-3 px-4 bg-gray-50 rounded-lg border border-gray-200">
        <span className="text-2xl">🚶</span>
        <div>
          <p className="font-semibold text-gray-700">
            Walk — {duration} min{duration !== 1 ? 's' : ''}
          </p>
          <p className="text-sm text-gray-500">
            {leg.instruction?.detailed || leg.instruction?.summary || ''}
          </p>
        </div>
      </div>
    )
  }

  // ── Transit leg ──
  return (
    <div className="rounded-lg border border-gray-200 overflow-hidden">

      {/* Leg header */}
      <div className="flex items-center justify-between p-4 bg-white">
        <div className="flex items-center gap-3">
          <span className="text-2xl">
            {isBus ? '🚌' : '🚇'}
          </span>
          <div>
            <p className="font-bold text-gray-800">
              {lineName}
              {direction ? (
                <span className="font-normal text-gray-500 text-sm ml-2">
                  → towards {direction}
                </span>
              ) : null}
            </p>
            <p className="text-sm text-gray-500">
              {departureTime && arrivalTime ? (
                <>{departureTime} → {arrivalTime} · {duration} min{duration !== 1 ? 's' : ''}</>
              ) : (
                <>{duration} min{duration !== 1 ? 's' : ''}</>
              )}
            </p>
          </div>
        </div>

        {/* Stops toggle button */}
        {numberOfStops > 0 && (
          <button
            onClick={() => setShowStops(!showStops)}
            className="text-sm text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1 transition-colors"
          >
            {numberOfStops} stop{numberOfStops !== 1 ? 's' : ''}
            <span className="text-xs">{showStops ? '▲' : '▼'}</span>
          </button>
        )}
      </div>

      {/* Departure station */}
      <div className="flex items-center gap-3 px-4 py-2 bg-gray-50 border-t border-gray-100">
        <div className="flex flex-col items-center">
          <div className="w-3 h-3 rounded-full bg-green-500 border-2 border-white shadow" />
          <div className="w-0.5 h-4 bg-gray-300" />
        </div>
        <div>
          <p className="font-semibold text-gray-800 text-sm">{departureStation}</p>
          {departureTime && (
            <p className="text-xs text-gray-400">Depart {departureTime}</p>
          )}
        </div>
      </div>

      {/* Expandable intermediate stops */}
      {showStops && stops.length > 0 && (
        <div className="bg-gray-50 border-t border-gray-100">
          {stops.slice(0, -1).map((stop, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-1.5">
              <div className="flex flex-col items-center">
                <div className="w-0.5 h-2 bg-gray-300" />
                <div className="w-2 h-2 rounded-full bg-gray-300 border border-gray-400" />
                <div className="w-0.5 h-2 bg-gray-300" />
              </div>
              <p className="text-sm text-gray-500">{stop.name}</p>
            </div>
          ))}
        </div>
      )}

      {/* Arrival station */}
      <div className="flex items-center gap-3 px-4 py-2 bg-gray-50 border-t border-gray-100">
        <div className="flex flex-col items-center">
          <div className="w-0.5 h-4 bg-gray-300" />
          <div className="w-3 h-3 rounded-full bg-red-500 border-2 border-white shadow" />
        </div>
        <div>
          <p className="font-semibold text-gray-800 text-sm">{arrivalStation}</p>
          {arrivalTime && (
            <p className="text-xs text-gray-400">Arrive {arrivalTime}</p>
          )}
        </div>
      </div>

    </div>
  )
}

// ─────────────────────────────────────────────
// COMPONENT — Expanded full screen journey view
// ─────────────────────────────────────────────
function ExpandedJourney({ journey, index, onClose }) {
  const totalDuration = journey.duration
  const departureTime = formatTime(journey.startDateTime)
  const arrivalTime = formatTime(journey.arrivalDateTime)
  const isDirect = journey.legs.filter(l => l.mode?.name !== 'walking').length === 1

  return (
    <div className="fixed inset-0 bg-gray-100 z-50 overflow-y-auto">
      <div className="max-w-2xl mx-auto p-4">

        {/* Expanded header */}
        <div className="bg-blue-600 rounded-xl text-white px-4 py-4 flex items-center justify-between mb-4 shadow-lg">
          <div>
            <p className="font-bold text-xl">Option {index + 1}</p>
            <div className="flex items-center gap-2 mt-0.5">
              {departureTime && arrivalTime && (
                <p className="text-blue-100 text-sm">
                  {departureTime} → {arrivalTime}
                </p>
              )}
              <span className="text-blue-200 text-sm">·</span>
              <span className="text-blue-100 text-sm">
                {isDirect ? '🟢 Direct' : `🔄 ${journey.legs.filter(l => l.mode?.name !== 'walking').length - 1} change(s)`}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="font-bold text-3xl">{totalDuration}</p>
              <p className="text-blue-100 text-sm">mins</p>
            </div>
            {/* Close button */}
            <button
              onClick={onClose}
              className="bg-white text-blue-600 hover:bg-blue-50 font-bold rounded-full w-9 h-9 flex items-center justify-center text-lg transition-colors shadow"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Back button */}
        <button
          onClick={onClose}
          className="flex items-center gap-2 text-blue-600 hover:text-blue-800 font-medium mb-4 transition-colors"
        >
          ← Back to all options
        </button>

        {/* All legs */}
        <div className="flex flex-col gap-3">
          {journey.legs.map((leg, i) => (
            <JourneyLeg key={i} leg={leg} />
          ))}
        </div>

        {/* Bottom back button */}
        <button
          onClick={onClose}
          className="w-full mt-6 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl transition-colors"
        >
          ← Back to all options
        </button>

      </div>
    </div>
  )
}

// ─────────────────────────────────────────────
// COMPONENT — Grouped journey card
// (handles same route with multiple departures)
// ─────────────────────────────────────────────
function JourneyGroup({ journeys, groupIndex, onSelect }) {
  const first = journeys[0]
  const totalDuration = first.duration
  const departureTime = formatTime(first.startDateTime)
  const arrivalTime = formatTime(first.arrivalDateTime)

  // Count non-walking legs to determine if direct
  const transitLegs = first.legs.filter(l => l.mode?.name !== 'walking')
  const isDirect = transitLegs.length === 1
  const changes = transitLegs.length - 1

  return (
    <div className="bg-white rounded-xl shadow-md overflow-hidden">

      {/* Blue header — clickable for expanded view */}
      <button
        onClick={() => onSelect(first, groupIndex)}
        className="w-full bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white px-4 py-3 flex items-center justify-between transition-colors cursor-pointer"
      >
        <div className="text-left">
          <p className="font-bold text-lg">Option {groupIndex + 1}</p>
          <div className="flex items-center gap-2 mt-0.5">
            {departureTime && arrivalTime && (
              <p className="text-blue-100 text-sm">
                {departureTime} → {arrivalTime}
              </p>
            )}
            <span className="text-blue-200 text-sm">·</span>
            <span className="text-blue-100 text-sm">
              {isDirect ? '🟢 Direct' : `🔄 ${changes} change${changes !== 1 ? 's' : ''}`}
            </span>
          </div>
        </div>
        <div className="text-right">
          <p className="font-bold text-2xl">{totalDuration}</p>
          <p className="text-blue-100 text-sm">mins</p>
        </div>
      </button>

      {/* Journey legs */}
      <div className="p-4 flex flex-col gap-3">
        {first.legs.map((leg, i) => (
          <JourneyLeg key={i} leg={leg} />
        ))}
      </div>

      {/* Multiple departures on same route */}
      {journeys.length > 1 && (
        <div className="border-t border-gray-100 px-4 py-3 bg-gray-50">
          <p className="text-xs text-gray-400 font-medium mb-2 uppercase tracking-wide">
            Later departures on this route
          </p>
          <div className="flex flex-wrap gap-2">
            {journeys.map((j, i) => (
              <button
                key={i}
                onClick={() => onSelect(j, groupIndex)}
                className="bg-blue-50 hover:bg-blue-100 text-blue-700 text-sm font-medium px-3 py-1 rounded-full border border-blue-100 transition-colors"
              >
                {formatTime(j.startDateTime)}
              </button>
            ))}
          </div>
        </div>
      )}

    </div>
  )
}

// ─────────────────────────────────────────────
// MAIN APP
// ─────────────────────────────────────────────
function App() {
  const [journeys, setJourneys] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [selectedJourney, setSelectedJourney] = useState(null)

  async function handleSearch(from, to) {
    setLoading(true)
    setError(null)
    setJourneys([])
    setSelectedJourney(null)
    try {
      const data = await planJourney(from, to)
      if (data.ambiguous) {
        setError('Location was ambiguous — please select from the dropdown!')
      } else {
        // Group journeys by route before storing
        const grouped = groupJourneys(data.journeys)
        setJourneys(grouped)
      }
    } catch (err) {
      setError('Could not find journeys. Please try again!')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-100 p-4 md:p-6">

      {/* Expanded journey overlay */}
      {selectedJourney && (
        <ExpandedJourney
          journey={selectedJourney.journey}
          index={selectedJourney.index}
          onClose={() => setSelectedJourney(null)}
        />
      )}

      <div className="max-w-7xl mx-auto">

        {/* Header */}
        <h1 className="text-4xl font-bold text-center text-blue-800 mb-8">
          🚇 London Journey Planner
        </h1>

        {/* Asymmetric layout — narrow search left, wide results right */}
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">

          {/* LEFT COLUMN — Search */}
          <div className="flex flex-col gap-6">
            <JourneySearch onSearch={handleSearch} />
          </div>

          {/* RIGHT COLUMN — Results */}
          <div className="flex flex-col gap-6">

            {/* Loading */}
            {loading && (
              <div className="text-center mt-8">
                <p className="text-gray-500 text-lg animate-pulse">
                  Finding journeys... ⏳
                </p>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                <p className="text-red-600 font-medium text-center">{error}</p>
              </div>
            )}

            {/* Results */}
            {journeys.length > 0 && (
              <div className="flex flex-col gap-4">
                <p className="text-gray-500 text-sm text-center">
                  {journeys.length} journey option{journeys.length !== 1 ? 's' : ''} found
                </p>

                {/* 1 col mobile, 2 col tablet, 3 col desktop */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {journeys.map((group, i) => (
                    <JourneyGroup
                      key={i}
                      journeys={group}
                      groupIndex={i}
                      onSelect={(journey, index) =>
                        setSelectedJourney({ journey, index })
                      }
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Empty state */}
            {!loading && !error && journeys.length === 0 && (
              <div className="bg-white rounded-xl shadow-md p-8 text-center text-gray-400">
                <p className="text-5xl mb-4">🚇</p>
                <p className="text-lg font-medium">
                  Your journey options will appear here
                </p>
                <p className="text-sm mt-2">
                  Search for a journey to get started!
                </p>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  )
}

export default App