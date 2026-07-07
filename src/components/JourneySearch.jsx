import { useState } from 'react'
import { searchStations } from '../api/tfl'

function JourneySearch({ onSearch }) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [fromId, setFromId] = useState('')
  const [toId, setToId] = useState('')
  const [fromSuggestions, setFromSuggestions] = useState([])
  const [toSuggestions, setToSuggestions] = useState([])
  const [departureTime, setDepartureTime] = useState('now')

  const timeOptions = Array.from({ length: 48 }, (_, index) => {
    const hours = String(Math.floor(index / 2)).padStart(2, '0')
    const minutes = index % 2 === 0 ? '00' : '30'
    return `${hours}:${minutes}`
  })

  // Search stations as user types in From field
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

  // Search stations as user types in To field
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

  // When user clicks a suggestion from the dropdown
function selectFrom(station) {
  // Log what ID we're actually using
  console.log('Selected from station:', station.id, station.name)
  setFrom(station.name)
  setFromId(station.id)
  setFromSuggestions([])
}

function selectTo(station) {
  // Log what ID we're actually using
  console.log('Selected to station:', station.id, station.name)
  setTo(station.name)
  setToId(station.id)
  setToSuggestions([])
}

  function handleSubmit(e) {
    e.preventDefault()
    if (fromId && toId) {
      onSearch(fromId, toId, departureTime)
    } else {
      alert('Please select stations from the dropdown list!')
    }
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
                  {station.name}
                </li>
              ))}
            </ul>
          )}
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
                  {station.name}
                </li>
              ))}
            </ul>
          )}
        </div>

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