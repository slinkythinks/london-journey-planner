import { useState } from 'react'
import { Lightbulb, Search, X } from 'lucide-react'
import { searchStations } from '../api/tfl'
import platformTipsData from '../data/platformTips.json'

// ── HELPER — Clean up station names (same as PlatformTipsResults.jsx) ──
function cleanStationName(name) {
  if (!name) return ''

  let cleaned = name
    .replace(/ Underground Station$/i, '')
    .replace(/ Rail Station$/i, '')
    .replace(/ DLR Station$/i, '')
    .replace(/ Overground Station$/i, '')
    .replace(/ Elizabeth Line Station$/i, '')
    .replace(/ Tram Stop$/i, '')
    .replace(/ Ferry Terminal$/i, '')
    .replace(/ Bus Station$/i, '')

  const nonTransportWords = [
    'police', 'fire', 'petrol', 'power', 'pumping', 'signal',
    'tv', 'radio', 'space', 'weather', 'coast', 'lifeboat',
    'ambulance', 'army', 'naval', 'air', 'military', 'research',
    'service', 'filling', 'charging', 'base', 'work', 'works',
  ]

  const stationSuffix = / Station$/i
  if (stationSuffix.test(cleaned)) {
    const wordBeforeStation = cleaned
      .replace(/ Station$/i, '')
      .split(' ')
      .pop()
      ?.toLowerCase() || ''

    const isNonTransport = nonTransportWords.some(w =>
      wordBeforeStation.includes(w)
    )

    if (!isNonTransport) {
      cleaned = cleaned.replace(/ Station$/i, '')
    }
  }

  return cleaned.trim()
}

function PlatformTipsSearch({ onSelection }) {
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [selectedStation, setSelectedStation] = useState(null)

  // ── Search for stations ──
  const handleStationSearch = async (query) => {
    setSearchQuery(query)
    setSelectedStation(null)

    if (query.length < 2) {
      setSearchResults([])
      return
    }

    try {
      const results = await searchStations(query)
      const transitStations = results.filter(s =>
        !s.isAddress &&
        s.modes?.some(m =>
          ['tube', 'elizabeth-line', 'overground', 'dlr', 'national-rail'].includes(m)
        )
      )
      setSearchResults(transitStations)
    } catch (err) {
      console.error('Station search failed:', err)
      setSearchResults([])
    }
  }

  // ── Select a station from dropdown ──
  const handleSelectStation = (station) => {
    setSelectedStation(station)
    setSearchQuery(cleanStationName(station.name))
    setSearchResults([])
  }

  const clearSearch = () => {
    setSearchQuery('')
    setSearchResults([])
    setSelectedStation(null)
  }

  // ── Submit — show platform tips ──
  const handleSubmit = (e) => {
    e.preventDefault()
    if (!selectedStation) {
      alert('Please select a station from the dropdown!')
      return
    }
    if (onSelection) {
      onSelection(selectedStation)
    }
  }

  return (
    <div className="bg-white rounded-xl shadow-md overflow-visible">

      {/* Header */}
      <div className="bg-purple-600 text-white px-4 py-3 rounded-t-xl">
        <p className="font-bold text-lg flex items-center gap-2"><Lightbulb size={20} aria-hidden="true" />Platform Tips</p>
        <p className="text-purple-100 text-sm">Find the best carriage position</p>
      </div>

      <form onSubmit={handleSubmit} className="p-4 flex flex-col gap-3">

        {/* Search input */}
        <div className="relative z-50">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleStationSearch(e.target.value)}
            placeholder="Search station..."
            className={`w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 ${searchQuery ? 'pr-10' : ''}`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Clear station search"
              title="Clear station search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full border-0 bg-transparent p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
          {searchResults.length > 0 && (
            <ul className="absolute top-full left-0 right-0 bg-white border border-gray-200 rounded-lg shadow-lg mt-1 z-50 max-h-48 overflow-y-auto">
              {searchResults.map((station, i) => (
                <li
                  key={i}
                  onClick={() => handleSelectStation(station)}
                  className="p-2.5 hover:bg-purple-50 cursor-pointer border-b border-gray-100 last:border-0 text-sm text-gray-800"
                >
                  {cleanStationName(station.name)}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Submit button — only shown once a station is selected */}
         <button
          type="submit"
          className="bg-purple-600 text-white font-bold py-2.5 text-sm rounded-lg hover:bg-purple-700 transition-colors"
        >
          <Search size={17} className="inline mr-1.5 -mt-0.5" aria-hidden="true" />
          Show Platform Tips
        </button>

      </form>
    </div>
  )
}

export default PlatformTipsSearch
