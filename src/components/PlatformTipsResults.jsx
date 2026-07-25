import { useState, useMemo, useEffect } from 'react'
import platformTipsData from '../data/platformTips.json'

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

// ── Import all train images ──
import frontImg from '../assets/1995_stock_front.png'
import middleImg from '../assets/1995_stock_middle.png'
import endImg from '../assets/1995_stock_end.png'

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
  'southern': {
    front:  southernElectroFront,
    middle: southernElectroMiddle,
    end:    southernElectroEnd,
  }
}

// ── Get train image based on carriage position ──
function getTrainImage(carriage, totalCarriages, lineId) {
  const stock = LINE_STOCK_IMAGES[lineId?.toLowerCase()]
  if (!stock) return null

  if (carriage === 1) return stock.front
  if (carriage === totalCarriages) return stock.end
  return stock.middle
}

function PlatformTipsResults({ selectedStation }) {
  const [selectedLine, setSelectedLine] = useState(null)
  const [selectedDirection, setSelectedDirection] = useState(null)

  // ── Reset line and direction when station changes ──
  useEffect(() => {
    setSelectedLine(null)
    setSelectedDirection(null)
  }, [selectedStation])

  if (!selectedStation) {
    return (
      <div className="bg-white rounded-xl shadow-md p-8 text-center">
        <p className="text-gray-400 text-lg">
          Search for a station to get started
        </p>
      </div>
    )
  }

  // Get all lines at this station
  const linesAtStation = useMemo(() => {
    const cleanedStationName = cleanStationName(selectedStation.name).toLowerCase()
    
    const stationTips = platformTipsData.tips.filter(tip => {
      const tipStation = cleanStationName(tip.alightAt).toLowerCase()
      return tipStation === cleanedStationName
    })

    return [...new Set(
      stationTips.flatMap(tip => 
        Array.isArray(tip.line) ? tip.line : [tip.line]
      )
    )]
  }, [selectedStation])

  // Get directions for selected line
  const directionsForLine = useMemo(() => {
    if (!selectedLine) return []

    const cleanedStationName = cleanStationName(selectedStation.name).toLowerCase()

    const stationTips = platformTipsData.tips.filter(tip => {
      const tipStation = cleanStationName(tip.alightAt).toLowerCase()
      const stationMatch = tipStation === cleanedStationName

      const lineMatch = (() => {
        if (Array.isArray(tip.line)) {
          return tip.line.map(l => l.toLowerCase()).includes(selectedLine.toLowerCase())
        }
        return tip.line.toLowerCase() === selectedLine.toLowerCase()
      })()

      return stationMatch && lineMatch
    })

    return [...new Set(
      stationTips.map(tip => tip.previousStop)
    )]
  }, [selectedLine, selectedStation])

  // ── Auto-select line if only one available ──
  useEffect(() => {
    if (linesAtStation.length === 1 && !selectedLine) {
      setSelectedLine(linesAtStation[0])
    }
  }, [linesAtStation, selectedLine])

  // Auto-select direction if only one available
  useEffect(() => {
    if (directionsForLine.length === 1 && !selectedDirection) {
      setSelectedDirection(directionsForLine[0])
    }
  }, [directionsForLine, selectedDirection])

  // Get tips for selected line + direction
  const tips = useMemo(() => {
    if (!selectedLine || !selectedDirection) return []

    const cleanedStationName = cleanStationName(selectedStation.name).toLowerCase()

    return platformTipsData.tips.filter(tip => {
      const tipStation = cleanStationName(tip.alightAt).toLowerCase()
      const stationMatch = tipStation === cleanedStationName

      const lineMatch = (() => {
        if (Array.isArray(tip.line)) {
          return tip.line.map(l => l.toLowerCase()).includes(selectedLine.toLowerCase())
        }
        return tip.line.toLowerCase() === selectedLine.toLowerCase()
      })()

      const directionMatch = tip.previousStop.toLowerCase() === selectedDirection.toLowerCase()

      return stationMatch && lineMatch && directionMatch
    })
  }, [selectedLine, selectedDirection, selectedStation])

  // ── Get line colour ──
  const getLineColour = (lineId) => {
    const colours = {
      'bakerloo': '#B36305',
      'central': '#E32017',
      'circle': '#FFD300',
      'district': '#00782A',
      'hammersmith-city': '#F3A9BB',
      'jubilee': '#A0A5A9',
      'metropolitan': '#9B0056',
      'northern': '#000000',
      'piccadilly': '#003688',
      'victoria': '#0098D4',
      'waterloo-city': '#95CDBA',
      'elizabeth': '#6950A1',
      'dlr': '#00A4A7',
      'lioness': '#FDD008',
      'mildmay': '#0270AD',
      'windrush': '#EE2E24',
      'weaver': '#7B2D8B',
      'suffragette': '#5E9E3E',
      'liberty': '#6B6B6B',
      'overground': '#EE7C0E',
    }
    return colours[lineId?.toLowerCase()] || '#6B7280'
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Line Selection — Always visible */}
      <div className="bg-white rounded-xl shadow-md overflow-hidden">
        <div className="bg-purple-600 text-white px-4 py-3">
          <p className="font-bold text-lg">
            📍 {selectedStation.name}
          </p>
          <p className="text-purple-100 text-sm">Select a line</p>
        </div>

        <div className="p-4">
          <div className="flex flex-wrap gap-2">
            {linesAtStation.map((line) => (
              <button
                key={line}
                onClick={() => {
                  setSelectedLine(line)
                  setSelectedDirection(null)
                }}
                className={`px-3 py-2 rounded-lg font-medium text-sm transition-all ${
                  selectedLine === line
                    ? 'ring-2 ring-offset-2 ring-purple-600 text-white'
                    : 'text-white hover:opacity-90'
                }`}
                style={{
                  backgroundColor: getLineColour(line),
                }}
              >
                {line.charAt(0).toUpperCase() + line.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Direction Selection */}
      {selectedLine && directionsForLine.length > 0 && (
        <div className="bg-white rounded-xl shadow-md overflow-hidden">
          <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
            <p className="font-medium text-gray-700 text-sm">Previous stop:</p>
          </div>

          <div className="p-4 flex flex-col gap-2">
            {directionsForLine.map((direction, i) => (
              <button
                key={i}
                onClick={() => setSelectedDirection(direction)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left ${
                  selectedDirection === direction
                    ? 'bg-purple-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                ← From {direction}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Tips Display */}
      {selectedLine && selectedDirection && tips.length > 0 && (
        <div className="bg-white rounded-xl shadow-md overflow-hidden">
          <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
            <p className="font-medium text-gray-700 text-sm">
              {tips.length} tip{tips.length !== 1 ? 's' : ''} available
            </p>
          </div>

          <div className="p-4 flex flex-col gap-4">
            {tips.map((tip, i) => (
              <PlatformTipDisplay key={tip.id} tip={tip} selectedLine={selectedLine} tips={tips} />
            ))}
          </div>
        </div>
      )}

      {/* No tips message — only show if user has selected both line AND direction */}
      {selectedLine && selectedDirection && tips.length === 0 && (
        <div className="bg-white rounded-xl shadow-md p-8 text-center">
          <p className="text-gray-400 text-lg">
            No platform tips available for this selection
          </p>
        </div>
      )}
    </div>
  )
}

// ── Platform Tip Display with Train Image ──
function PlatformTipDisplay({ tip, selectedLine, tips }) {
  if (!tip) return null

  const { position, reason, connection } = tip

  // ── Handle multiple positions (array) ──
  const isMultiple = Array.isArray(position)
  const positions = isMultiple ? position : [position]
  const isAny = !isMultiple && position.carriage === 'any'

  // Get train image
  const firstPos = positions[0]
  const trainImage = (isMultiple || isAny)
    ? getTrainImage(2, firstPos.totalCarriages, selectedLine)
    : getTrainImage(firstPos.carriage, firstPos.totalCarriages, selectedLine)

  // Human readable labels
  function carriageLabel(pos) {
    if (pos.carriage === 'any') return 'Any carriage'
    if (pos.carriage === 1) return 'Front carriage'
    if (pos.carriage === pos.totalCarriages) return 'Rear carriage'
    return `Carriage ${pos.carriage} of ${pos.totalCarriages}`
  }

  function sideLabel(pos) {
    if (!pos.side || pos.side === 'any') return null
    if (pos.side === 'either') return 'Either side'
    return pos.side === 'left' ? 'Left side' : 'Right side'
  }

  // Format connecting line info
  const getConnectionLabel = () => {
    if (!connection) return null

    const connectingLine = connection.connectingLine
    
    if (connectingLine === null || connectingLine === undefined) {
      return 'For any transfer or exit'
    }

    if (Array.isArray(connectingLine)) {
      if (connectingLine.includes('exit')) {
        return 'For exiting the station'
      }
      
      // Format multiple lines with proper grammar
      const formattedLines = connectingLine.map(l => 
        l.charAt(0).toUpperCase() + l.slice(1)
      )
      
      if (formattedLines.length === 1) {
        return `For connecting to: ${formattedLines[0]} line`
      } else if (formattedLines.length === 2) {
        return `For connecting to: ${formattedLines[0]} or ${formattedLines[1]} lines`
      } else {
        const allButLast = formattedLines.slice(0, -1).join(', ')
        const last = formattedLines[formattedLines.length - 1]
        return `For connecting to: ${allButLast} or ${last} lines`
      }
    }

    if (connectingLine.toLowerCase() === 'exit') {
      return 'For exiting the station'
    }

    // Single line (not array)
    const formattedLine = connectingLine.charAt(0).toUpperCase() + connectingLine.slice(1)
    return `For connecting to: ${formattedLine} line`
  }

  const connectionLabel = getConnectionLabel()

  // ── Check if there are other tips with specific connecting lines ──
  const hasOtherSpecificTips = tips.some(t => 
    t.id !== tip.id && t.connection?.connectingLine !== null && t.connection?.connectingLine !== undefined
  )

  // ── Adjust label if this is a null tip and others have specific connections ──
  const displayLabel = connectionLabel === 'For any transfer or exit' && hasOtherSpecificTips
    ? 'For any other transfer or exit'
    : connectionLabel

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      {/* Responsive layout: side-by-side on wide, stacked on narrow */}
      <div className="flex flex-col lg:flex-row gap-4 p-4">
        {/* LEFT — Text content (left-aligned) — 40% on wide, 100% on narrow */}
        <div className="flex-1 lg:w-2/5 flex flex-col gap-3">
          {/* Connection context */}
          {displayLabel && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
              <p className="text-xs font-semibold text-blue-700">
                {displayLabel}
              </p>
            </div>
          )}

          {/* Best position heading */}
          <div>
            <p className="text-xs font-bold text-gray-700 mb-2">
              📍 Best position
            </p>

            {/* ── Single position ── */}
            {!isMultiple && !isAny && (
              <div className="text-left">
                <p className="text-xs text-gray-600">
                  {carriageLabel(positions[0])}
                </p>
                <p className="text-xs text-gray-600">
                  Door {positions[0].door}
                  {sideLabel(positions[0]) ? ` · ${sideLabel(positions[0])}` : ''}
                </p>
              </div>
            )}

            {/* ── Any carriage ── */}
            {!isMultiple && isAny && (
              <p className="text-xs text-gray-600">
                Any carriage
              </p>
            )}

            {/* ── Multiple positions ── */}
            {isMultiple && (
              <div className="flex flex-col gap-2">
                {positions.map((pos, i) => (
                  <div key={i} className="bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 text-left">
                    {pos.label && (
                      <p className="text-xs font-semibold text-blue-600 mb-0.5">
                        {pos.label}
                      </p>
                    )}
                    <p className="text-xs text-gray-600">
                      {carriageLabel(pos)}
                    </p>
                    <p className="text-xs text-gray-600">
                      Door {pos.door}
                      {sideLabel(pos) ? ` · ${sideLabel(pos)}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Reason */}
          <p className="text-xs text-gray-400 leading-tight">
            {reason}
          </p>
        </div>

        {/* RIGHT — Train image — 60% on wide, 100% on narrow */}
        {trainImage && (
          <div className="flex items-center justify-center lg:w-3/5 shrink-0">
            <img
              src={trainImage}
              alt="Train diagram"
              className="w-full max-w-xs lg:max-w-none h-auto object-contain"
            />
          </div>
        )}
      </div>
    </div>
  )
}

export default PlatformTipsResults