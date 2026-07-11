import { useState } from 'react'
import { searchStations } from '../api/tfl'

// ─────────────────────────────────────────────
// HELPER — Clean up station names from TfL data
// ─────────────────────────────────────────────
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

// ─────────────────────────────────────────────
// HELPER — Get today's date in YYYY-MM-DD format
// ─────────────────────────────────────────────
function getTodayDate() {
  return new Date().toISOString().split('T')[0]
}

// ─────────────────────────────────────────────
// HELPER — Get current time in HH:MM format
// ─────────────────────────────────────────────
function getCurrentTime() {
  const now = new Date()
  return now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function JourneySearch({ onSearch }) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [fromId, setFromId] = useState('')
  const [toId, setToId] = useState('')
  const [fromSuggestions, setFromSuggestions] = useState([])
  const [toSuggestions, setToSuggestions] = useState([])

  // Time options — default to "Leave now"
  const [timeType, setTimeType] = useState('now') // 'now' | 'departing' | 'arriving'
  const [date, setDate] = useState(getTodayDate())
  const [time, setTime] = useState(getCurrentTime())

  // ── Station search handlers ──
  async function handleFromChange(e) {
    const value = e.target.value
    setFrom(value)
    setFromId('')
    if (value.length > 2) {
      const results = await searchStations(value)
      setFromSuggestions(results)
    } else {
      setFromSuggestions([])
    }
  }

  async function handleToChange(e) {
    const value = e.target.value
    setTo(value)
    setToId('')
    if (value.length > 2) {
      const results = await searchStations(value)
      setToSuggestions(results)
    } else {
      setToSuggestions([])
    }
  }

  function selectFrom(station) {
    setFrom(cleanStationName(station.name))
    setFromId(station.id)
    setFromSuggestions([])
  }

  function selectTo(station) {
    setTo(cleanStationName(station.name))
    setToId(station.id)
    setToSuggestions([])
  }

  // ── Form submit ──
  function handleSubmit(e) {
    e.preventDefault()
    if (!fromId || !toId) {
      alert('Please select stations from the dropdown list!')
      return
    }

    // Build time options to pass to the API
    const timeOptions =
      timeType === 'now'
        ? { timeIs: 'Departing', date: null, time: null }
        : {
            timeIs: timeType === 'departing' ? 'Departing' : 'Arriving',
            date: date.replace(/-/g, ''),   // TfL wants YYYYMMDD
            time: time.replace(':', ''),     // TfL wants HHMM
          }

    onSearch(fromId, toId, timeOptions)
  }

  return (
    <div className="p-4 bg-white rounded-xl shadow-md">
      <h2 className="text-lg font-bold mb-3 text-blue-700">
        🚇 Plan Your Journey
      </h2>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">

        {/* FROM input */}
        <div className="relative">
          <input
            type="text"
            placeholder="From..."
            value={from}
            onChange={handleFromChange}
            className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {fromSuggestions.length > 0 && (
            <ul className="absolute z-10 w-full bg-white border border-gray-200 rounded-lg shadow-lg mt-1 max-h-48 overflow-y-auto">
              {fromSuggestions.map((station) => (
                <li
                  key={station.id}
                  onClick={() => selectFrom(station)}
                  className="p-2.5 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-0 text-sm"
                >
                  {cleanStationName(station.name)}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* SWAP button */}
        <div className="flex justify-center -my-1 relative z-0">
          <button
            type="button"
            onClick={() => {
              const tempName = from
              setFrom(to)
              setTo(tempName)
              const tempId = fromId
              setFromId(toId)
              setToId(tempId)
              setFromSuggestions([])
              setToSuggestions([])
            }}
            
            className="bg-white border border-gray-300 hover:border-blue-400 hover:bg-blue-50 text-gray-500 hover:text-blue-600 rounded-full w-8 h-8 flex items-center justify-center shadow-sm transition-colors"
            title="Swap stations"
          >
            ⇅
          </button>
        </div>

        {/* TO input */}
        <div className="relative">
          <input
            type="text"
            placeholder="To..."
            value={to}
            onChange={handleToChange}
            className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {toSuggestions.length > 0 && (
            <ul className="absolute z-10 w-full bg-white border border-gray-200 rounded-lg shadow-lg mt-1 max-h-48 overflow-y-auto">
              {toSuggestions.map((station) => (
                <li
                  key={station.id}
                  onClick={() => selectTo(station)}
                  className="p-2.5 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-0 text-sm"
                >
                  {cleanStationName(station.name)}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* ── Time selector ── */}
        <div className="flex flex-col gap-2">

          {/* Leave now / Departing / Arriving toggle */}
          <div className="grid grid-cols-3 gap-1 bg-gray-100 p-1 rounded-lg">
            {[
              { value: 'now', label: '🕐 Leave now' },
              { value: 'departing', label: '🚉 Departing' },
              { value: 'arriving', label: '🏁 Arriving' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setTimeType(option.value)}
                className={`text-xs font-medium py-1.5 px-1 rounded-md transition-colors ${
                  timeType === option.value
                    ? 'bg-white text-blue-700 shadow font-bold'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {/* Date and time pickers — only show if not "Leave now" */}
          {timeType !== 'now' && (
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-gray-400 font-medium">
                  Date
                </label>
                <input
                  type="date"
                  value={date}
                  min={getTodayDate()}
                  onChange={(e) => setDate(e.target.value)}
                  className="border border-gray-300 rounded-lg p-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-gray.400 font-medium">
                  Time
                </label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="border border-gray-300 rounded-lg p-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}

        </div>

        {/* Submit button */}
        <button
          type="submit"
          className="bg-blue-600 text-white font-bold py-2.5 text-sm rounded-lg hover:bg-blue-700 transition-colors"
        >
          Find Journeys 🔍
        </button>

      </form>
    </div>
  )
}

export default JourneySearch