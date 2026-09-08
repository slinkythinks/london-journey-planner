import { useState, useMemo, useEffect } from 'react'
import platformTipsData from '../data/platformTips.json'
import { LINE_COLOURS } from '../data/lineColours'

// ── HELPER — Clean up station names (same as App.jsx) ──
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

// ── HELPER — Normalise station name for tips lookup ──
// Collapses variants of the same physical location to one name
function normaliseStationName(name) {
  const cleaned = cleanStationName(name).toLowerCase()
  if (cleaned.includes('hammersmith')) return 'hammersmith'
  return cleaned
}

// ── Stations where separate single-line tips should be merged into
// a combined line group button, because they share the same platform
// and have identical positioning regardless of which line you arrive on.
// Key is normalised station name, value is an array of line sets to merge.
// Each entry in the array is a set of lineIds that should appear together.
const MERGED_LINE_GROUPS = {
  'high street kensington': [
    ['district', 'circle'],  // northbound platform shared
  ],
  // Add future stations here, e.g.:
  // 'some other station': [
  //   ['circle', 'district'],
  // ],
}

// ── Import all train images ──
import frontImg from '../assets/1995_stock_front.png'
import middleImg from '../assets/1995_stock_middle.png'
import endImg from '../assets/1995_stock_end.png'

import centralFrontImg from '../assets/1992stock_start.png'
import centralMiddleImg from '../assets/1992stock_middle.png'
import centralEndImg from '../assets/1992stock_end.png'

import victoriaFrontImg from '../assets/2009_stock_front.png'
import victoriaMiddleImg from '../assets/2009_stock_middle.png'
import victoriaEndImg from '../assets/2009_stock_end.png'

import elizabethFrontImg from '../assets/345_front.png'
import elizabethMiddleImg from '../assets/345_middle.png'
import elizabethEndImg from '../assets/345_back.png'

import sStockFrontImg from '../assets/sstock_front.png'
import sStockMiddleImg from '../assets/sstock_middle.png'
import sStockEndImg from '../assets/sstock_back.png'

import oldOverFrontImg from '../assets/378_front.png'
import oldOverMiddleImg from '../assets/378_middle.png'
import oldOverEndImg from '../assets/378_end.png'

import newOverFrontImg from '../assets/710_front.png'
import newOverMiddleImg from '../assets/710_middle.png'
import newOverEndImg from '../assets/710_end.png'

import piccFrontImg from '../assets/picc_front.jpeg'
import piccMiddleImg from '../assets/picc_middle.jpeg'
import piccEndImg from '../assets/picc_end.jpeg'

import dlrImg from '../assets/dlr.png'

import southernElectroFront from '../assets/southern377_front.png'
import southernElectroMiddle from '../assets/southern377_middle.png'
import southernElectroEnd from '../assets/southern377_end.png'

import bakerlooFrontImg from '../assets/bakerloo_start.png'
import bakerlooMiddleImg from '../assets/bakerloo_middle.png'
import bakerlooEndImg from '../assets/bakerloo_end.png'

// ── LINE STOCK IMAGES ──
const LINE_STOCK_IMAGES = {
  'northern': {
    front:  frontImg,
    middle: middleImg,
    end:    endImg,
  },
  'jubilee': {
    front:  frontImg,
    middle: middleImg,
    end:    endImg,
  },
  'victoria': {
    front:  victoriaFrontImg,
    middle: victoriaMiddleImg,
    end:    victoriaEndImg,
  },
  'elizabeth': {
    front:  elizabethFrontImg,
    middle: elizabethMiddleImg,
    end:    elizabethEndImg,
  },
  'central': {
    front:  centralFrontImg,
    middle: centralMiddleImg,
    end:    centralEndImg,
  },
  'circle': {
    front:  sStockFrontImg,
    middle: sStockMiddleImg,
    end:    sStockEndImg,
  },
  'district': {
    front:  sStockFrontImg,
    middle: sStockMiddleImg,
    end:    sStockEndImg,
  },
  'metropolitan': {
    front:  sStockFrontImg,
    middle: sStockMiddleImg,
    end:    sStockEndImg,
  },
  'hammersmith-city': {
    front:  sStockFrontImg,
    middle: sStockMiddleImg,
    end:    sStockEndImg,
  },
  'mildmay': {
    front:  oldOverFrontImg,
    middle: oldOverMiddleImg,
    end:    oldOverEndImg,
  },
  'windrush': {
    front:  oldOverFrontImg,
    middle: oldOverMiddleImg,
    end:    oldOverEndImg,
  },
  'lioness': {
    front:  newOverFrontImg,
    middle: newOverMiddleImg,
    end:    newOverEndImg,
  },
  'suffragette': {
    front:  newOverFrontImg,
    middle: newOverMiddleImg,
    end:    newOverEndImg,
  },
  'liberty': {
    front:  newOverFrontImg,
    middle: newOverMiddleImg,
    end:    newOverEndImg,
  },
  'weaver': {
    front:  newOverFrontImg,
    middle: newOverMiddleImg,
    end:    newOverEndImg,
  },
  'dlr': {
    front:  dlrImg,
    middle: dlrImg,
    end:    dlrImg,
  },
  'piccadilly': {
    front:  piccFrontImg,
    middle: piccMiddleImg,
    end:    piccEndImg,
  },
  'waterloo-city': {
    front:  centralFrontImg,
    middle: centralMiddleImg,    
    end:    centralEndImg,
  },
  'bakerloo': {
    front:  bakerlooFrontImg,
    middle: bakerlooMiddleImg,    
    end:    bakerlooEndImg,
  },
  'southern': {
    front:  southernElectroFront,
    middle: southernElectroMiddle,
    end:    southernElectroEnd,
  }
}

// ── Lines where background colour is light — needs dark text ──
const LIGHT_COLOUR_LINES = new Set([
  'circle',
  'hammersmith-city',
  'jubilee',
  'lioness',
  'waterloo-city',
])

// ── Get train image based on carriage position ──
function getTrainImage(carriage, totalCarriages, lineId) {
  const stock = LINE_STOCK_IMAGES[lineId?.toLowerCase()]
  if (!stock) return null

  if (carriage === 1) return stock.front
  if (carriage === totalCarriages) return stock.end
  return stock.middle
}

// ── Format line names for display ──
function formatLineName(lineId) {
  const lineId_lower = lineId.toLowerCase()

  const formattedNames = {
    'hammersmith-city': 'Hammersmith & City',
    'bakerloo':         'Bakerloo',
    'central':          'Central',
    'circle':           'Circle',
    'district':         'District',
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
    'national-rail':    'National Rail',
  }

  return formattedNames[lineId_lower] || (lineId.charAt(0).toUpperCase() + lineId.slice(1))
}

// ── Extract direction from tip ID ──
function getDirectionFromTipId(tipId) {
  if (!tipId) return null
  const id = tipId.toLowerCase()
  const directionMatch = id.match(/(eb|wb|nb|sb)/i)
  if (!directionMatch) return null
  const direction = directionMatch[1].toLowerCase()
  const directionMap = {
    'eb': 'Eastbound',
    'wb': 'Westbound',
    'nb': 'Northbound',
    'sb': 'Southbound',
  }
  return directionMap[direction] || null
}

function PlatformTipsResults({ selectedStation }) {
  const [selectedLine, setSelectedLine] = useState(null)
  const [selectedDirection, setSelectedDirection] = useState(null)

  // ── Reset line and direction when station changes ──
  useEffect(() => {
    setSelectedLine(null)
    setSelectedDirection(null)
  }, [selectedStation])

  // ── Get all line groups at this station ──
  const lineGroupsAtStation = useMemo(() => {
    if (!selectedStation) return []

    const normalisedStation = normaliseStationName(selectedStation.name)

    const stationTips = platformTipsData.tips.filter(tip =>
      normaliseStationName(tip.alightAt) === normalisedStation
    )

    const groupMap = new Map()
    stationTips.forEach(tip => {
      const lines = Array.isArray(tip.line) ? tip.line : [tip.line]
      const key = [...lines].sort().join('|')
      if (!groupMap.has(key)) groupMap.set(key, lines)
    })

    // ── Apply merged line group whitelist ──
    // If this station has entries in MERGED_LINE_GROUPS, collapse
    // individual single-line groups into the combined group
    const mergeRules = MERGED_LINE_GROUPS[normalisedStation] || []

    mergeRules.forEach(linesToMerge => {
      const mergedKey = [...linesToMerge].sort().join('|')

      // Check if all individual lines exist as separate groups
      const allExist = linesToMerge.every(lineId => groupMap.has(lineId))

      if (allExist) {
        // Add the merged group
        groupMap.set(mergedKey, linesToMerge)
        // Remove the individual single-line entries
        linesToMerge.forEach(lineId => groupMap.delete(lineId))
      }
    })

    return Array.from(groupMap.values())
  }, [selectedStation])

  // ── Get directions for selected line group ──
  const directionsForLine = useMemo(() => {
    if (!selectedLine || !selectedStation) return []

    const normalisedStation = normaliseStationName(selectedStation.name)
    const selectedLineIds = selectedLine.split('|')

    const stationTips = platformTipsData.tips.filter(tip => {
      const stationMatch = normaliseStationName(tip.alightAt) === normalisedStation

      const tipLines = Array.isArray(tip.line) ? tip.line : [tip.line]
      const tipKey = [...tipLines].sort().join('|')

      // ── Match exact key OR any individual line in the selected group ──
      const lineMatch =
        tipKey === selectedLine ||
        tipLines.some(l => selectedLineIds.includes(l))

      return stationMatch && lineMatch
    })

    // ── Euston Northern line special case ──
    const isEustonNorthern =
      normalisedStation === 'euston' && selectedLine === 'northern'

    if (isEustonNorthern) {
      const groups = {}
      stationTips.forEach(tip => {
        const dirPrefix = getDirectionFromTipId(tip.id)
        const prev = tip.previousStop?.toLowerCase() || ''

        let groupKey
        if (dirPrefix === 'Northbound' && prev.includes("king's cross")) {
          groupKey = 'Northbound-Bank'
        } else if (dirPrefix === 'Northbound' && prev.includes('warren street')) {
          groupKey = 'Northbound-Charing'
        } else if (dirPrefix === 'Southbound' && prev.includes('mornington')) {
          groupKey = 'Southbound-Charing'
        } else if (dirPrefix === 'Southbound' && prev.includes('camden town')) {
          groupKey = 'Southbound-Bank'
        } else {
          groupKey = dirPrefix || 'no-direction'
        }

        if (!groups[groupKey]) groups[groupKey] = []
        groups[groupKey].push(tip.previousStop)
      })

      const LABELS = {
        'Northbound-Bank':    'Northbound (Bank branch)',
        'Northbound-Charing': 'Northbound (Charing Cross branch)',
        'Southbound-Charing': 'Southbound (Charing Cross branch)',
        'Southbound-Bank':    'Southbound (Bank branch)',
        'no-direction':       'ERROR',
      }

      return Object.keys(groups).map(key => ({
        key,
        directionPrefix: LABELS[key] || key,
        previousStops: [...new Set(groups[key])],
      }))
    }

    // ── Default grouping ──
    const directionGroups = {}
    stationTips.forEach(tip => {
      const dirPrefix = getDirectionFromTipId(tip.id)
      const groupKey = dirPrefix || 'no-direction'
      if (!directionGroups[groupKey]) directionGroups[groupKey] = []
      directionGroups[groupKey].push(tip.previousStop)
    })

    return Object.keys(directionGroups).map(key => ({
      key,
      directionPrefix: key === 'no-direction' ? null : key,
      previousStops: [...new Set(directionGroups[key])],
    }))
  }, [selectedLine, selectedStation])

  // ── Auto-select line group if only one available ──
  useEffect(() => {
    if (lineGroupsAtStation.length === 1 && !selectedLine) {
      setSelectedLine([...lineGroupsAtStation[0]].sort().join('|'))
    }
  }, [lineGroupsAtStation, selectedLine])

  // ── Auto-select direction if only one available ──
  useEffect(() => {
    if (directionsForLine.length === 1 && !selectedDirection) {
      setSelectedDirection(directionsForLine[0].key)
    }
  }, [directionsForLine, selectedDirection])

  // ── Get tips for selected line + direction ──
  const tips = useMemo(() => {
    if (!selectedLine || !selectedDirection || !selectedStation) return []

    const normalisedStation = normaliseStationName(selectedStation.name)
    const isEustonNorthern =
      normalisedStation === 'euston' && selectedLine === 'northern'

    // ── Selected line IDs — handles both single and merged groups ──
    const selectedLineIds = selectedLine.split('|')

    return platformTipsData.tips.filter(tip => {
      const stationMatch = normaliseStationName(tip.alightAt) === normalisedStation
      if (!stationMatch) return false

      // ── Line matching — tip must belong to at least one selected line ──
      const tipLines = Array.isArray(tip.line) ? tip.line : [tip.line]
      const tipKey = [...tipLines].sort().join('|')

      const lineMatch =
        tipKey === selectedLine ||
        tipLines.some(l => selectedLineIds.includes(l))

      if (!lineMatch) return false

      const dirPrefix = getDirectionFromTipId(tip.id)
      const prev = tip.previousStop?.toLowerCase() || ''

      if (isEustonNorthern) {
        if (selectedDirection === 'Northbound-Bank') {
          return dirPrefix === 'Northbound' && prev.includes("king's cross")
        }
        if (selectedDirection === 'Northbound-Charing') {
          return dirPrefix === 'Northbound' && prev.includes('warren street')
        }
        return (dirPrefix || 'no-direction') === selectedDirection
      }

      return (dirPrefix || 'no-direction') === selectedDirection
    })
  }, [selectedLine, selectedDirection, selectedStation])

  // ── Deduplicate tips ──
  const uniqueTips = useMemo(() => {
    if (tips.length === 0) return []
    const seen = new Set()
    return tips.filter(tip => {
      const pos = Array.isArray(tip.position) ? tip.position[0] : tip.position
      const connectingLine = tip.connection?.connectingLine || 'none'
      const key = `${pos.carriage}-${pos.door}-${pos.side || 'any'}-${connectingLine}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }, [tips])

  if (!selectedStation) {
    return (
      <div className="bg-white rounded-xl shadow-md p-8 text-center">
        <p className="text-gray-400 text-lg">
          Search for a station to get started
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {lineGroupsAtStation.length === 0 ? (
        <div className="bg-white rounded-xl shadow-md p-8 text-center">
          <p className="text-gray-400 text-lg">
            No platform tips available for this station
          </p>
        </div>
      ) : (
        <>
          {/* Line Selection */}
          <div className="bg-white rounded-xl shadow-md overflow-hidden">
            <div className="bg-purple-600 text-white px-4 py-3">
              <p className="font-bold text-lg">📍 {selectedStation.name}</p>
              <p className="text-purple-100 text-sm">Select a line</p>
            </div>

            <div className="p-4">
              <div className="flex flex-wrap gap-2">
                {lineGroupsAtStation.map((lines) => {
                  const groupKey = [...lines].sort().join('|')
                  const isSelected = selectedLine === groupKey

                  return (
                    <button
                      key={groupKey}
                      onClick={() => {
                        setSelectedLine(groupKey)
                        setSelectedDirection(null)
                      }}
                      className={`flex items-center gap-1 transition-all ${
                        isSelected
                          ? 'ring-2 ring-offset-2 ring-purple-600 rounded-lg'
                          : 'hover:opacity-90'
                      }`}
                    >
                      {lines.map((lineId) => (
                        <span
                          key={lineId}
                          className="px-3 py-2 rounded-lg text-sm font-bold"
                          style={{
                            backgroundColor: LINE_COLOURS[lineId?.toLowerCase()] || '#6B7280',
                            color: LIGHT_COLOUR_LINES.has(lineId?.toLowerCase())
                              ? '#1a1a1a'
                              : '#ffffff',
                          }}
                        >
                          {formatLineName(lineId)}
                        </span>
                      ))}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Direction Selection */}
          {selectedLine && directionsForLine.length > 0 && (
            <div className="bg-white rounded-xl shadow-md overflow-hidden">
              <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
                <p className="font-medium text-gray-700 text-sm">Direction:</p>
              </div>
              <div className="p-4 flex flex-col gap-2">
                {directionsForLine.map((dirGroup) => {
                  const displayLabel = dirGroup.directionPrefix
                    ? `${dirGroup.directionPrefix} - from ${dirGroup.previousStops.join(' / ')}`
                    : `From ${dirGroup.previousStops.join(' / ')}`
                  return (
                    <button
                      key={dirGroup.key}
                      onClick={() => setSelectedDirection(dirGroup.key)}
                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left ${
                        selectedDirection === dirGroup.key
                          ? 'bg-purple-600 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {displayLabel}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Tips Display */}
          {selectedLine && selectedDirection && uniqueTips.length > 0 && (
            <div className="flex flex-col gap-4 items-center lg:items-stretch">
              {uniqueTips.map((tip, i) => (
                <div key={`${tip.id}-${i}`} className="w-full max-w-2xl lg:max-w-none">
                  <PlatformTipDisplay tip={tip} selectedLine={selectedLine} tips={uniqueTips} />
                </div>
              ))}
            </div>
          )}

          {/* No tips message */}
          {selectedLine && selectedDirection && uniqueTips.length === 0 && (
            <div className="bg-white rounded-xl shadow-md p-8 text-center">
              <p className="text-gray-400 text-lg">
                No platform tips available for this selection
              </p>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ── Platform Tip Display with Train Image ──
function PlatformTipDisplay({ tip, selectedLine, tips }) {
  if (!tip) return null

  const { position, reason, connection } = tip

  const isMultiple = Array.isArray(position)
  const positions = isMultiple ? position : [position]
  const isAny = !isMultiple && position.carriage === 'any'

  const firstPos = positions[0]
  const primaryLine = selectedLine.split('|')[0]

  const trainImage = (isMultiple || isAny)
    ? getTrainImage(2, firstPos.totalCarriages, primaryLine)
    : getTrainImage(firstPos.carriage, firstPos.totalCarriages, primaryLine)

  function carriageLabel(pos) {
    if (pos.carriage === 'any') return 'Any carriage'
    const positionHint = pos.carriage === 1
      ? 'front'
      : pos.carriage === pos.totalCarriages
      ? 'rear'
      : null
    return `Carriage ${pos.carriage} of ${pos.totalCarriages}${positionHint ? ` (${positionHint})` : ''}`
  }

  function sideLabel(pos) {
    if (!pos.side || pos.side === 'any') return null
    if (pos.side === 'either') return 'Either side'
    return pos.side === 'left' ? 'Left side' : 'Right side'
  }

  const getConnectionLabel = () => {
    if (!connection) return null
    const connectingLine = connection.connectingLine

    if (connectingLine === null || connectingLine === undefined) {
      return 'For any transfer or exit'
    }

    if (Array.isArray(connectingLine)) {
      const hasExit = connectingLine.some(l => l.toLowerCase() === 'exit')
      const lineNames = connectingLine.filter(l => l.toLowerCase() !== 'exit')

      if (lineNames.length === 0 && hasExit) return 'For exiting the station'

      const formattedLines = lineNames.map(l => formatLineName(l))

      if (lineNames.length > 0 && hasExit) {
        if (formattedLines.length === 1)
          return `For connecting to: ${formattedLines[0]} line or exiting the station`
        if (formattedLines.length === 2)
          return `For connecting to: ${formattedLines[0]} or ${formattedLines[1]} lines or exiting the station`
        const allButLast = formattedLines.slice(0, -1).join(', ')
        return `For connecting to: ${allButLast} or ${formattedLines[formattedLines.length - 1]} lines or exiting the station`
      }

      if (formattedLines.length === 1) return `For connecting to: ${formattedLines[0]} line`
      if (formattedLines.length === 2)
        return `For connecting to: ${formattedLines[0]} or ${formattedLines[1]} lines`
      const allButLast = formattedLines.slice(0, -1).join(', ')
      return `For connecting to: ${allButLast} or ${formattedLines[formattedLines.length - 1]} lines`
    }

    if (connectingLine.toLowerCase() === 'exit') return 'For exiting the station'

    return `For connecting to: ${formatLineName(connectingLine)} line`
  }

  const connectionLabel = getConnectionLabel()

  const hasOtherSpecificTips = tips.some(t =>
    t.id !== tip.id &&
    t.connection?.connectingLine !== null &&
    t.connection?.connectingLine !== undefined
  )

  const displayLabel = connectionLabel === 'For any transfer or exit' && hasOtherSpecificTips
    ? 'For any other transfer or exit'
    : connectionLabel

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden bg-white">
      <div className="p-4">
        <div className="platform-tips-display-main flex flex-col lg:flex-row gap-4">

        {/* LEFT — Text content */}
        <div className="platform-tips-display-details flex-1 lg:w-2/5 flex flex-col gap-3">
          {displayLabel && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
              <p className="text-xs font-semibold text-blue-700">{displayLabel}</p>
            </div>
          )}

          <div>
            <p className="text-xs font-bold text-gray-700 mb-2">📍 Best position</p>

            {!isMultiple && !isAny && (
              <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5 text-left">
                <p className="text-base font-bold text-gray-800 leading-tight">{carriageLabel(positions[0])}</p>
                <p className="mt-1.5 text-sm font-semibold text-blue-700">
                  Door {positions[0].door}
                  {sideLabel(positions[0]) ? <span className="font-medium text-gray-500"> · {sideLabel(positions[0])}</span> : ''}
                </p>
              </div>
            )}

            {/* ── Any carriage ── */}
            {!isMultiple && isAny && (
              <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5 text-left">
                <p className="text-base font-bold text-gray-800 leading-tight">Any carriage</p>
                {sideLabel(firstPos) && (
                  <p className="mt-1.5 text-sm font-semibold text-blue-700">{sideLabel(firstPos)}</p>
                )}
              </div>
            )}

            {isMultiple && (
              <div className="flex flex-col gap-2">
                {positions.map((pos, i) => (
                  <div key={`pos-${i}`} className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5 text-left">
                    {pos.label && (
                      <p className="text-xs font-semibold text-blue-600 mb-1">{pos.label}</p>
                    )}
                    <p className="text-base font-bold text-gray-800 leading-tight">{carriageLabel(pos)}</p>
                    <p className="mt-1.5 text-sm font-semibold text-blue-700">
                      Door {pos.door}
                      {sideLabel(pos) ? <span className="font-medium text-gray-500"> · {sideLabel(pos)}</span> : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* RIGHT — Train image */}
        {trainImage && (
          <div className="platform-tips-display-image flex items-center justify-center lg:w-3/5 shrink-0 w-full">
            <img
              src={trainImage}
              alt="Train diagram"
              className="w-full max-w-xs lg:max-w-none h-auto object-contain"
            />
          </div>
        )}

        </div>
        <p className="platform-tips-display-reason text-xs text-gray-400 leading-tight">{reason}</p>
      </div>
    </div>
  )
}

export default PlatformTipsResults
