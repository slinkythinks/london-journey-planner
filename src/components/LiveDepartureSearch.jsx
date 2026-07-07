import { useState } from 'react'
import { searchStations, getDepartures } from '../api/tfl'

function cleanStationName(name) {
  if (!name) return ''
  return name
    .replace(/ Underground Station$/i, '')
    .replace(/ Rail Station$/i, '')
    .replace(/ DLR Station$/i, '')
    .replace(/ Overground Station$/i, '')
    .replace(/ Elizabeth Line Station$/i, '')
    .replace(/ Tram Stop$/i, '')
    .replace(/ Bus Station$/i, '')
    .replace(/ Ferry Terminal$/i, '')
    .replace(/ Station$/i, '')
    .trim()
}

function formatTime(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function LiveDepartureSearch() {
  const [query, setQuery] = useState('')
  const [stationId, setStationId] = useState('')
  const [stationName, setStationName] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [departures, setDepartures] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [searched, setSearched] = useState(false)

  async function handleQueryChange(e) {
    const value = e.target.value
    setQuery(value)
    setStationId('')
    if (value.length > 2) {
      const results = await searchStations(value)
      setSuggestions(results)
    } else {
      setSuggestions([])
    }
  }

  function selectStation(station) {
    setQuery(cleanStationName(station.name))
    setStationName(cleanStationName(station.name))
    setStationId(station.id)
    setSuggestions([])
  }

  async function handleSearch(e) {
    e.preventDefault()
    if (!stationId) {
      alert('Please select a station from the dropdown!')
      return
    }
    setLoading(true)
    setError(null)
    setDepartures([])
    setSearched(true)
    try {
      const data = await getDepartures(stationId, null)
      setDepartures(data)
    } catch (err) {
      setError('Could not load departures. Please try again!')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  // Group departures by line
  const grouped = departures.reduce((acc, dep) => {
    const line = dep.lineName || dep.lineId || 'Unknown'
    if (!acc[line]) acc[line] = []
    acc[line].push(dep)
    return acc
  }, {})

  return (
    <div className="p-4 bg-white rounded-xl shadow-md">
      <h2 className="text-lg font-bold mb-3 text-blue-700">
        🕐 Live Departures
      </h2>

      <form onSubmit={handleSearch} className="flex flex-col gap-3">

        {/* Station search input */}
        <div className="relative">
          <input
            type="text"
            placeholder="Search station..."
            value={query}
            onChange={handleQueryChange}
            className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {suggestions.length > 0 && (
            <ul className="absolute z-10 w-full bg-white border border-gray-200 rounded-lg shadow-lg mt-1 max-h-48 overflow-y-auto">
              {suggestions.map((station) => (
                <li
                  key={station.id}
                  onClick={() => selectStation(station)}
                  className="p-2.5 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-0 text-sm"
                >
                  {cleanStationName(station.name)}
                </li>
              ))}
            </ul>
          )}
        </div>

        <button
          type="submit"
          className="bg-blue-600 text-white font-bold py-2.5 text-sm rounded-lg hover:bg-blue-700 transition-colors"
        >
          Show Departures 🔍
        </button>

      </form>

      {/* Loading */}
      {loading && (
        <p className="text-sm text-gray-400 animate-pulse mt-3 text-center">
          Loading departures...
        </p>
      )}

      {/* Error */}
      {error && (
        <p className="text-sm text-red-500 mt-3 text-center">{error}</p>
      )}

      {/* No results */}
      {searched && !loading && !error && departures.length === 0 && (
        <p className="text-sm text-gray-400 mt-3 text-center">
          No departures found for {stationName}
        </p>
      )}

      {/* Results grouped by line */}
      {!loading && Object.keys(grouped).length > 0 && (
        <div className="mt-4 flex flex-col gap-4">
          <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
            Departures from {stationName}
          </p>
          {Object.entries(grouped).map(([line, deps]) => (
            <div key={line}>
              <p className="text-sm font-bold text-gray-700 mb-1.5">
                🚇 {line}
              </p>
              <div className="flex flex-col gap-1.5">
                {deps.map((dep, i) => {
                  const time = formatTime(dep.expectedArrival)
                  const destination = cleanStationName(dep.destinationName || dep.towards || '')
                  const minsAway = Math.round(dep.timeToStation / 60)
                  return (
                    <div
                      key={i}
                      className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2 border border-gray-100"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-gray-800 text-sm w-12">
                          {time}
                        </span>
                        {destination && (
                          <span className="text-gray-500 text-sm">
                            → {destination}
                          </span>
                        )}
                      </div>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        minsAway <= 2
                          ? 'bg-red-100 text-red-600'
                          : minsAway <= 5
                          ? 'bg-orange-100 text-orange-600'
                          : 'bg-green-100 text-green-600'
                      }`}>
                        {minsAway === 0 ? 'Due' : `${minsAway} min`}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  )
}

export default LiveDepartureSearch