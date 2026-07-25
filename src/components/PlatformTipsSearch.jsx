import { useState } from 'react'
import { searchStations } from '../api/tfl'
import platformTipsData from '../data/platformTips.json'

function PlatformTipsSearch({ onSelection }) {
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [selectedStation, setSelectedStation] = useState(null)
  const [linesAtStation, setLinesAtStation] = useState([])

  // ── Search for stations ──
  const handleStationSearch = async (query) => {
    setSearchQuery(query)
    if (query.length < 2) {
      setSearchResults([])
      return
    }

    try {
      const results = await searchStations(query)
      // Filter to only transit stations (not bus stops or addresses)
      const transitStations = results.filter(s => 
        !s.isAddress && 
        s.modes?.some(m => ['tube', 'elizabeth-line', 'overground', 'dlr', 'national-rail'].includes(m))
      )
      setSearchResults(transitStations)
    } catch (err) {
      console.error('Station search failed:', err)
      setSearchResults([])
    }
  }

  // ── Select a station and show available lines ──
  const handleSelectStation = (station) => {
  setSelectedStation(station)
  setSearchQuery(station.name)
  setSearchResults([])

  // Find all tips for this station (as alightAt)
  const stationTips = platformTipsData.tips.filter(tip => {
    const tipStation = tip.alightAt.toLowerCase().trim()
    const selectedStationName = station.name.toLowerCase().trim()
    
    // Exact match or very close match (within 2 chars for typos)
    const similarity = (str1, str2) => {
      if (str1 === str2) return true
      // Check if one is a complete substring but not a partial match
      if (str1.length > str2.length) {
        return str1.startsWith(str2 + ' ') || str1.endsWith(' ' + str2)
      }
      if (str2.length > str1.length) {
        return str2.startsWith(str1 + ' ') || str2.endsWith(' ' + str1)
      }
      return false
    }
    
    return similarity(tipStation, selectedStationName) || similarity(selectedStationName, tipStation)
  })

    // Extract unique lines at this station
    const uniqueLines = [...new Set(
      stationTips.flatMap(tip => 
        Array.isArray(tip.line) ? tip.line : [tip.line]
      )
    )]

    setLinesAtStation(uniqueLines)
    
    // Notify parent that station was selected
    if (onSelection) {
      onSelection(station, null, null, [])
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-white rounded-xl shadow-md overflow-visible">
        <div className="bg-purple-600 text-white px-4 py-3">
          <p className="font-bold text-lg">🚇 Platform Tips</p>
          <p className="text-purple-100 text-sm">Find the best carriage position</p>
        </div>

        <div className="p-4 flex flex-col gap-4">
          {/* Station Search */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Search Station
            </label>
            <div className="relative z-50">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleStationSearch(e.target.value)}
                placeholder="e.g. King's Cross..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
              {searchResults.length > 0 && (
                <div className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded-lg shadow-lg mt-1 z-50 max-h-48 overflow-y-auto">
                  {searchResults.map((station, i) => (
                    <button
                      key={i}
                      onClick={() => handleSelectStation(station)}
                      className="w-full text-left px-3 py-2 hover:bg-purple-50 border-b border-gray-100 last:border-b-0 transition-colors"
                    >
                      <p className="text-sm font-medium text-gray-800">{station.name}</p>
                      {station.modes && (
                        <p className="text-xs text-gray-500">
                          {station.modes.join(', ')}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Selected station display */}
          {selectedStation && (
            <div className="bg-purple-50 rounded-lg p-3 border border-purple-200">
              <p className="text-sm font-medium text-purple-900">
                ✓ {selectedStation.name}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default PlatformTipsSearch