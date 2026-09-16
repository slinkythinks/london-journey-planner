import { useEffect, useState } from 'react'
import { Lightbulb, Search, X } from 'lucide-react'
import { searchStations } from '../api/tfl'
import { searchOfflinePlatformTipStations } from '../data/platformTipStationIndex'
import { isNationalRailLikeValue } from '../utils/nationalRail'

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

function normaliseSearchText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9\s&-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function matchesSearchQuery(name, query, aliases = []) {
  const queryText = normaliseSearchText(query)
  if (!queryText) return true

  const candidates = [
    normaliseSearchText(name),
    ...aliases.map(normaliseSearchText),
  ].filter(Boolean)

  const queryWords = queryText.split(/\s+/).filter(Boolean)

  return candidates.some(candidate =>
    candidate.includes(queryText) ||
    queryWords.every(word => candidate.includes(word))
  )
}

function getStationSearchScore(name, query, aliases = []) {
  const nameLower = normaliseSearchText(cleanStationName(name))
  const queryLower = normaliseSearchText(query)
  const aliasTexts = aliases.map(alias => normaliseSearchText(alias))

  if (!nameLower || !queryLower) return 0

  const nameWords = nameLower.split(/\s+/)
  const queryWords = queryLower.split(/\s+/).filter(Boolean)
  const firstWord = nameWords[0] || ''

  const allCandidateTexts = [nameLower, ...aliasTexts]

  if (allCandidateTexts.some(text => text === queryLower)) return 10
  if (firstWord === queryLower && nameWords.length > 1) return 9
  if (allCandidateTexts.some(text => text.startsWith(queryLower + ' '))) return 8
  if (allCandidateTexts.some(text => text.startsWith(queryLower))) return 7

  if (
    queryWords.length > 1 &&
    allCandidateTexts.some(text => {
      const words = text.split(/\s+/)
      return queryWords.every(word => words.some(candidateWord => candidateWord.startsWith(word)))
    })
  ) {
    return 6
  }

  if (firstWord.startsWith(queryLower)) return 5
  if (nameWords.some(word => word.startsWith(queryLower))) return 4
  if (allCandidateTexts.some(text => queryWords.every(word => text.includes(word)))) return 3
  if (allCandidateTexts.some(text => text.includes(queryLower))) return 2

  return 0
}

// ── PLATFORM TIPS STATION MERGE WHITELIST ──
// This is intentionally scoped ONLY to the Platform Tips feature.
// Only add fully-reviewed station merges here.
const PLATFORM_TIPS_STATION_ALIASES = {
  blackfriars: {
    displayName: 'Blackfriars',
    aliases: ['blackfriars', 'london blackfriars'],
  },
  'cannon street': {
    displayName: 'Cannon Street',
    aliases: ['cannon street', 'london cannon street'],
  },
  victoria: {
    displayName: 'Victoria',
    aliases: ['victoria', 'london victoria'],
  },
  paddington: {
    displayName: 'Paddington',
    aliases: ['paddington', 'london paddington'],
  },
  euston: {
    displayName: 'Euston',
    aliases: ['euston', 'london euston'],
  },
  'liverpool street': {
    displayName: 'Liverpool Street',
    aliases: ['liverpool street', 'london liverpool street'],
  },
  waterloo: {
    displayName: 'Waterloo',
    aliases: ['waterloo', 'london waterloo'],
  },
  'gatwick airport': {
    displayName: 'Gatwick Airport',
    aliases: ['gatwick airport', 'london gatwick airport'],
  },
  'charing cross': {
    displayName: 'Charing Cross',
    aliases: ['charing cross', 'london charing cross'],
  },
  'waterloo east': {
    displayName: 'Waterloo East',
    aliases: ['waterloo east', 'london waterloo east'],
  },
  marylebone: {
    displayName: 'Marylebone',
    aliases: ['marylebone', 'london marylebone'],
  },
  'southend airport': {
    displayName: 'Southend Airport',
    aliases: ['southend airport', 'london southend airport'],
  },
  'stansted airport': {
    displayName: 'Stansted Airport',
    aliases: ['stansted airport', 'london stansted airport'],
  },

}

function normalisePlatformTipsStationName(name) {
  return cleanStationName(name).toLowerCase().trim()
}

function getCanonicalPlatformTipsStationKey(name) {
  const cleaned = normalisePlatformTipsStationName(name)

  for (const [canonicalKey, config] of Object.entries(PLATFORM_TIPS_STATION_ALIASES)) {
    if (config.aliases.some(alias => alias === cleaned)) {
      return canonicalKey
    }
  }

  return cleaned
}

function getPlatformTipsDisplayName(name) {
  const canonicalKey = getCanonicalPlatformTipsStationKey(name)
  return PLATFORM_TIPS_STATION_ALIASES[canonicalKey]?.displayName || cleanStationName(name)
}

function getPlatformTipsSearchAliases(name) {
  const canonicalKey = getCanonicalPlatformTipsStationKey(name)
  const whitelistAliases = PLATFORM_TIPS_STATION_ALIASES[canonicalKey]?.aliases || []

  return Array.from(new Set([
    normalisePlatformTipsStationName(name),
    ...whitelistAliases,
  ]))
}

function isKingsCrossHubPlatformTipsGroup(station) {
  const rawId = String(station?.id || '').trim().toUpperCase()
  const cleaned = normalisePlatformTipsStationName(station?.name || '')

  return (
    rawId === 'HUBKGX' ||
    cleaned === "king's cross & st pancras international" ||
    cleaned === 'kings cross & st pancras international'
  )
}

function isKingsCrossTubePlatformTipsGroup(station) {
  const cleaned = normalisePlatformTipsStationName(station?.name || '')
  const modes = station?.modes || []
  const hasTubeLikeMode = modes.some(mode =>
    ['tube', 'dlr', 'overground', 'elizabeth-line'].includes(String(mode || '').toLowerCase())
  )

  if (!hasTubeLikeMode) return false

  return (
    cleaned.includes("king's cross st. pancras") ||
    cleaned.includes("king's cross st pancras") ||
    cleaned.includes('kings cross st pancras') ||
    cleaned.includes("king's cross & st pancras intl") ||
    cleaned.includes('kings cross & st pancras intl')
  )
}

function isKingsCrossNationalRailPlatformTipsGroup(station) {
  const cleaned = normalisePlatformTipsStationName(station?.name || '')
  const modes = station?.modes || []
  const hasNationalRail = modes.some(mode =>
    isNationalRailLikeValue(mode) || String(mode || '').toLowerCase() === 'international-rail'
  )

  if (!hasNationalRail) return false

  return (
    cleaned === "king's cross" ||
    cleaned === 'kings cross' ||
    cleaned === "london king's cross" ||
    cleaned === 'london kings cross'
  )
}

function isStPancrasNationalRailPlatformTipsGroup(station) {
  const cleaned = normalisePlatformTipsStationName(station?.name || '')
  const modes = station?.modes || []
  const hasNationalRail = modes.some(mode =>
    isNationalRailLikeValue(mode) || String(mode || '').toLowerCase() === 'international-rail'
  )

  if (!hasNationalRail) return false

  return (
    cleaned === 'st pancras international' ||
    cleaned === 'london st pancras international' ||
    cleaned === 'st pancras'
  )
}

function createKingsCrossPlatformTipsSyntheticOptions(station) {
  const baseModes = Array.isArray(station?.modes) ? station.modes : []

  return [
    {
      ...station,
      name: "King's Cross St Pancras (Underground)",
      platformTipsCanonicalName: "king's cross st. pancras",
      platformTipsSelectionType: 'kings-cross-st-pancras-underground',
      platformTipsSearchAliases: [
        "king's cross st pancras",
        "king's cross st. pancras",
        'kings cross st pancras',
        "king's cross underground",
        'kings cross underground',
        'st pancras underground',
        "king's cross & st pancras international",
        'kings cross & st pancras international',
      ],
      modes: ['tube', 'dlr', 'overground', 'elizabeth-line'],
    },
    {
      ...station,
      name: "King's Cross",
      platformTipsCanonicalName: "king's cross",
      platformTipsSelectionType: 'kings-cross-national-rail',
      platformTipsSearchAliases: [
        "king's cross",
        'kings cross',
        "london king's cross",
        'london kings cross',
        "king's cross & st pancras international",
        'kings cross & st pancras international',
      ],
      modes: ['national-rail', 'bus'],
    },
    {
      ...station,
      name: 'St Pancras International',
      platformTipsCanonicalName: 'st pancras international',
      platformTipsSelectionType: 'st-pancras-international',
      platformTipsSearchAliases: [
        'st pancras international',
        'london st pancras international',
        'st pancras',
        "king's cross & st pancras international",
        'kings cross & st pancras international',
      ],
      modes: ['national-rail', 'international-rail'],
    },
  ].map(option => ({
    ...option,
    platformTipsSourceStations: [{
      originalName: station?.name || '',
      cleanedName: cleanStationName(station?.name || ''),
      normalisedName: normalisePlatformTipsStationName(station?.name || ''),
      id: station?.id || null,
      modes: baseModes,
      matchedSpecialGroup: option.platformTipsSelectionType,
    }],
  }))
}

function getSpecialPlatformTipsMergeMeta(station) {
  if (isKingsCrossTubePlatformTipsGroup(station)) {
    return {
      mergeKey: 'kings-cross-st-pancras-underground',
      displayName: "King's Cross St Pancras (Underground)",
      searchAliases: [
        "king's cross st pancras",
        "king's cross st. pancras",
        'kings cross st pancras',
        "king's cross underground",
        'kings cross underground',
        'st pancras underground',
      ],
      platformTipsSelectionType: 'kings-cross-st-pancras-underground',
      platformTipsCanonicalName: "king's cross st. pancras",
    }
  }

  if (isKingsCrossNationalRailPlatformTipsGroup(station)) {
    return {
      mergeKey: 'kings-cross-national-rail',
      displayName: "King's Cross",
      searchAliases: [
        "king's cross",
        'kings cross',
        "london king's cross",
        'london kings cross',
      ],
      platformTipsSelectionType: 'kings-cross-national-rail',
      platformTipsCanonicalName: "king's cross",
    }
  }

  if (isStPancrasNationalRailPlatformTipsGroup(station)) {
    return {
      mergeKey: 'st-pancras-international',
      displayName: 'St Pancras International',
      searchAliases: [
        'st pancras international',
        'london st pancras international',
        'st pancras',
      ],
      platformTipsSelectionType: 'st-pancras-international',
      platformTipsCanonicalName: 'st pancras international',
    }
  }

  return null
}

function buildMergedPlatformTipsSearchResults(stations, query) {
  const expandedStations = stations.flatMap(station => {
    if (isKingsCrossHubPlatformTipsGroup(station)) {
      return createKingsCrossPlatformTipsSyntheticOptions(station)
    }
    return [station]
  })

  const grouped = new Map()

  expandedStations.forEach(station => {
    const selectionTypeKey = station.platformTipsSelectionType || null

    if (selectionTypeKey) {
      const specialKey = `selection:${selectionTypeKey}`
      const existing = grouped.get(specialKey)

      if (existing) {
        grouped.set(specialKey, {
          ...existing,
          platformTipsSearchAliases: Array.from(new Set([
            ...(existing.platformTipsSearchAliases || []),
            ...(station.platformTipsSearchAliases || []),
          ])),
          platformTipsSourceStations: [
            ...(existing.platformTipsSourceStations || []),
            ...(station.platformTipsSourceStations || []),
          ],
        })
        return
      }

      grouped.set(specialKey, station)
      return
    }

    const specialMeta = getSpecialPlatformTipsMergeMeta(station)

    if (specialMeta) {
      const existing = grouped.get(specialMeta.mergeKey)
      const mergedAliases = Array.from(new Set([
        ...(existing?.platformTipsSearchAliases || []),
        ...specialMeta.searchAliases,
        normalisePlatformTipsStationName(station.name),
      ]))

      const mergedSources = [
        ...(existing?.platformTipsSourceStations || []),
        {
          originalName: station.name,
          cleanedName: cleanStationName(station.name),
          normalisedName: normalisePlatformTipsStationName(station.name),
          id: station.id || null,
          modes: station.modes || [],
          matchedSpecialGroup: specialMeta.platformTipsSelectionType,
        },
      ]

      grouped.set(specialMeta.mergeKey, {
        ...(existing || station),
        ...station,
        name: specialMeta.displayName,
        platformTipsCanonicalName: specialMeta.platformTipsCanonicalName,
        platformTipsSearchAliases: mergedAliases,
        platformTipsSelectionType: specialMeta.platformTipsSelectionType,
        platformTipsSourceStations: mergedSources,
      })
      return
    }

    const canonicalKey = getCanonicalPlatformTipsStationKey(station.name)
    const displayName = getPlatformTipsDisplayName(station.name)
    const aliases = getPlatformTipsSearchAliases(station.name)

    if (!grouped.has(canonicalKey)) {
      grouped.set(canonicalKey, {
        ...station,
        name: displayName,
        platformTipsCanonicalName: canonicalKey,
        platformTipsSearchAliases: aliases,
        platformTipsSourceStations: [{
          originalName: station.name,
          cleanedName: cleanStationName(station.name),
          normalisedName: normalisePlatformTipsStationName(station.name),
          id: station.id || null,
          modes: station.modes || [],
          matchedSpecialGroup: null,
        }],
      })
      return
    }

    const existing = grouped.get(canonicalKey)
    grouped.set(canonicalKey, {
      ...existing,
      platformTipsSearchAliases: Array.from(new Set([
        ...(existing.platformTipsSearchAliases || []),
        ...aliases,
      ])),
      platformTipsSourceStations: [
        ...(existing.platformTipsSourceStations || []),
        {
          originalName: station.name,
          cleanedName: cleanStationName(station.name),
          normalisedName: normalisePlatformTipsStationName(station.name),
          id: station.id || null,
          modes: station.modes || [],
          matchedSpecialGroup: null,
        },
      ],
    })
  })

  const queryLower = String(query || '').toLowerCase().trim()

  return Array.from(grouped.values())
    .filter(station =>
      matchesSearchQuery(
        station.name,
        query,
        station.platformTipsSearchAliases || []
      )
    )
    .sort((a, b) =>
      getStationSearchScore(b.name, query, b.platformTipsSearchAliases || []) -
      getStationSearchScore(a.name, query, a.platformTipsSearchAliases || [])
    )
}

function PlatformTipsSearch({ onSelection }) {
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [selectedStation, setSelectedStation] = useState(null)
  const [isOnline, setIsOnline] = useState(() => navigator.onLine)

  useEffect(() => {
    const markOnline = () => setIsOnline(true)
    const markOffline = () => setIsOnline(false)

    window.addEventListener('online', markOnline)
    window.addEventListener('offline', markOffline)

    return () => {
      window.removeEventListener('online', markOnline)
      window.removeEventListener('offline', markOffline)
    }
  }, [])

  const handleStationSearch = async (query) => {
    setSearchQuery(query)
    setSelectedStation(null)

    if (query.length < 2) {
      setSearchResults([])
      return
    }

    // Offline search is deliberately limited to stations that have authored
    // platform tips in platformTips.json. No TfL request is attempted.
    if (!isOnline) {
      const offlineResults = searchOfflinePlatformTipStations(query)
      setSearchResults(buildMergedPlatformTipsSearchResults(offlineResults, query))
      return
    }

    try {
      const results = await searchStations(query)
      const transitStations = results.filter(station =>
        !station.isAddress &&
        station.modes?.some(mode =>
          ['tube', 'elizabeth-line', 'overground', 'dlr', 'national-rail', 'international-rail']
            .includes(String(mode || '').toLowerCase())
        )
      )

      setSearchResults(buildMergedPlatformTipsSearchResults(transitStations, query))
    } catch (error) {
      console.error('Station search failed:', error)
      setSearchResults([])
    }
  }

  const handleSelectStation = (station) => {
    setSelectedStation(station)
    setSearchQuery(station.name)
    setSearchResults([])
  }

  const clearSearch = () => {
    setSearchQuery('')
    setSearchResults([])
    setSelectedStation(null)
  }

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
      <div className="bg-purple-600 text-white px-4 py-3 rounded-t-xl">
        <p className="font-bold text-lg flex items-center gap-2"><Lightbulb size={20} aria-hidden="true" />Platform Tips</p>
        <p className="text-purple-100 text-sm">Find the best carriage position</p>
      </div>

      {!isOnline ? (
        <div className="mx-4 mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <strong>Offline mode.</strong> Platform tips are available for stations in this guide. Live journeys, departures and maps need a connection.
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="p-4 flex flex-col gap-3">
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
                  key={`${station.platformTipsSelectionType || station.platformTipsCanonicalName || station.name}-${i}`}
                  onClick={() => handleSelectStation(station)}
                  className="p-2.5 hover:bg-purple-50 cursor-pointer border-b border-gray-100 last:border-0 text-sm text-gray-800"
                >
                  {station.name}
                </li>
              ))}
            </ul>
          )}
        </div>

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