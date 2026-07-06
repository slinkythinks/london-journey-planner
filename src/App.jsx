import { useState } from 'react'
import JourneySearch from './components/JourneySearch'
import { planJourney } from './api/tfl'

function App() {
  const [journeys, setJourneys] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  async function handleSearch(from, to) {
  setLoading(true)
  setError(null)
  try {
    const data = await planJourney(from, to)
    if (data.ambiguous) {
      setError('Location was ambiguous — please select from the dropdown!')
    } else {
      setJourneys(data.journeys)
    }
  } catch (err) {
    setError('Could not find journeys. Please try again!')
  } finally {
    setLoading(false)
  }
}

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-2xl mx-auto">

        {/* Header */}
        <h1 className="text-4xl font-bold text-center text-blue-800 mb-8">
          🚇 London Journey Planner
        </h1>

        {/* Search Box */}
        <JourneySearch onSearch={handleSearch} />

        {/* Loading */}
        {loading && (
          <p className="text-center text-gray-500 mt-6 text-lg">
            Finding journeys... ⏳
          </p>
        )}

        {/* Error */}
        {error && (
          <p className="text-center text-red-500 mt-6 text-lg">{error}</p>
        )}

        {/* Results */}
        {journeys.length > 0 && (
          <div className="mt-6 flex flex-col gap-4">
            {journeys.map((journey, i) => (
              <div key={i} className="bg-white rounded-xl shadow p-4">
                <p className="font-bold text-lg text-blue-700">
                  Option {i + 1} — {journey.duration} mins
                </p>
                <ul className="mt-2 text-gray-600">
                  {journey.legs.map((leg, j) => (
                    <li key={j} className="mt-1">
                      → {leg.instruction.summary}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  )
}

export default App