import { useState } from 'react'
import JourneySearch from './components/JourneySearch'
import LiveDepartureSearch from './components/LiveDepartureSearch'
import { planJourney } from './api/tfl'

import platformTipsData from './data/platformTips.json'
import frontImg from './assets/1995_stock_front.png'
import middleImg from './assets/1995_stock_middle.png'
import endImg from './assets/1995_stock_end.png'

import victoriaFrontImg from './assets/2009_stock_front.png'
import victoriaMiddleImg from './assets/2009_stock_middle.png'
import victoriaEndImg from './assets/2009_stock_end.png'

import elizabethFrontImg from './assets/345_front.png'
import elizabethMiddleImg from './assets/345_middle.png'
import elizabethEndImg from './assets/345_back.png'

import sStockFrontImg from './assets/sstock_front.png'
import sStockMiddleImg from './assets/sstock_middle.png'
import sStockEndImg from './assets/sstock_back.png'

import oldOverFrontImg from './assets/378_front.png'
import oldOverMiddleImg from './assets/378_middle.png'
import oldOverEndImg from './assets/378_end.png'

import newOverFrontImg from './assets/710_front.png'
import newOverMiddleImg from './assets/710_middle.png'
import newOverEndImg from './assets/710_end.png'

import busImg from './assets/bus.png'
import superloopImg from './assets/superloop.png'

import dlrImg from './assets/dlr.png'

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
// HELPER — Format time from ISO string to HH:MM
// ─────────────────────────────────────────────
function formatTime(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

// ─────────────────────────────────────────────
// HELPER — Format pence to pounds
// ─────────────────────────────────────────────
function formatFare(pence) {
  if (!pence && pence !== 0) return null
  return `£${(pence / 100).toFixed(2)}`
}

// ─────────────────────────────────────────────
// HELPER — Extract fare info from a journey
// ─────────────────────────────────────────────
function getFareInfo(journey) {
  // Use totalCost for accuracy across multi-mode journeys
  const totalCost = journey.fare?.totalCost
  if (!totalCost) return null

  // Still grab zones from first fare entry if available
  const firstFare = journey.fare?.fares?.[0]

  return {
    cost: formatFare(totalCost),
    rawCost: totalCost,
    lowZone: firstFare?.lowZone || null,
    highZone: firstFare?.highZone || null,
  }
}
// ─────────────────────────────────────────────
// HELPER — Detect if two journeys are same route
// ─────────────────────────────────────────────
function isSameRoute(journeyA, journeyB) {
  if (journeyA.legs.length !== journeyB.legs.length) return false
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
    const existingGroup = groups.find(group =>
      isSameRoute(group[0], journey)
    )
    if (existingGroup) {
      existingGroup.push(journey)
    } else {
      groups.push([journey])
    }
  })
  return groups
}

// ─────────────────────────────────────────────
// TfL LINE COLOURS
// ─────────────────────────────────────────────
const LINE_COLOURS = {
  // ── Core Tube lines ──
  'bakerloo':             '#B36305',
  'central':              '#E32017',
  'circle':               '#FFD300',
  'district':             '#00782A',
  'hammersmith-city':     '#F3A9BB',
  'jubilee':              '#A0A5A9',
  'metropolitan':         '#9B0056',
  'northern':             '#000000',
  'piccadilly':           '#003688',
  'victoria':             '#0098D4',
  'waterloo-city':        '#95CDBA',

  // ── Elizabeth line ──
  'elizabeth':            '#6950A1',
  'elizabeth line':       '#6950A1',

  // ── DLR ──
  'dlr':                  '#00A4A7',

  // ── London Overground — new named lines  ^1^  ^2^  ──
  'lioness':              '#FDD008',  // Yellow — Euston to Watford Junction
  'mildmay':              '#0270AD',  // Blue — Stratford to Richmond/Clapham Junction
  'windrush':             '#EE2E24',  // Red — Highbury & Islington to Clapham Junction etc
  'weaver':               '#7B2D8B',  // Maroon/Purple — Liverpool Street to Cheshunt etc
  'suffragette':          '#5E9E3E',  // Green — Gospel Oak to Barking Riverside
  'liberty':              '#6B6B6B',  // Grey — Romford to Upminster

  // ── Fallback for old generic overground ID ──
  'london-overground':    '#EE7C0E',  // Original orange — fallback only
  'overground':           '#EE7C0E',

  // ── Other modes ──
  'tram':                 '#84B817',
  'cable-car':            '#E21836',
  'bus':                  '#E8251F',
  'walking':              '#9CA3AF',
}

function getLineColour(lineName, mode) {
  if (!mode && !lineName) return '#6B7280'
  
  // If mode is bus — always return bus red
  // regardless of route number
  if (mode === 'bus') return '#E8251F'

  const key = (lineName || mode || '').toLowerCase().trim()
  return LINE_COLOURS[key] || '#6B7280'
}

// ─────────────────────────────────────────────
// HELPER — Get correct train image based on carriage position
// ─────────────────────────────────────────────
function getTrainImage(carriage, totalCarriages, lineId) {
  // Check if we have images for this line
  const stock = LINE_STOCK_IMAGES[lineId?.toLowerCase()]

  // No images for this line yet — return null
  // PlatformTip will handle this gracefully
  if (!stock) return null

  if (carriage === 1) return stock.front
  if (carriage === totalCarriages) return stock.end
  return stock.middle
}

// ─────────────────────────────────────────────
// LINE STOCK IMAGES
// Maps each line to its set of train images
// Add new entries as you get more PNG files
// ─────────────────────────────────────────────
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
}

// ─────────────────────────────────────────────
// HELPER — Get previous stop from leg data
// ─────────────────────────────────────────────
function getPreviousStop(leg) {
  const stops = leg.path?.stopPoints || []
  if (stops.length < 2) {
    // Only 1 stop — use departure station as reference
    return cleanStationName(leg.departurePoint?.commonName || '')
  }
  const secondToLast = stops[stops.length - 2]
  return cleanStationName(secondToLast?.name || '')
}

// ─────────────────────────────────────────────
// HELPER — Find platform tip for a leg
// ─────────────────────────────────────────────
function findPlatformTip(leg, nextLeg) {

  console.log('platformTipsData:', platformTipsData)
  console.log('tips array:', platformTipsData?.tips)


  const tips = platformTipsData.tips
  const lineId = (
    leg.routeOptions?.[0]?.lineIdentifier?.id || ''
  ).toLowerCase()
  const alightAt = cleanStationName(
    leg.arrivalPoint?.commonName || ''
  ).toLowerCase()
  const previousStop = getPreviousStop(leg).toLowerCase()
  const connectingLine = nextLeg
    ? (nextLeg.routeOptions?.[0]?.lineIdentifier?.id || '').toLowerCase()
    : null

  console.log('Looking for tip:', { lineId, previousStop, alightAt, connectingLine })

  // Filter to all matching tips first
  const matchingTips = tips.filter(tip => {
    const lineMatch = (() => {
      const tipLine = tip.line
      // Array of lines
      if (Array.isArray(tipLine)) {
        return tipLine.map(l => l.toLowerCase()).includes(lineId)
      }
      // Single line string
      return tipLine.toLowerCase() === lineId
    })()

    const alightMatch = tip.alightAt.toLowerCase() === alightAt
    const prevStopMatch = tip.previousStop.toLowerCase() === previousStop

      const connectionMatch = (() => {
      const tipConnection = tip.connection?.connectingLine

      // ── No connecting line in tip — matches absolutely anything ──
      if (tipConnection === null || tipConnection === undefined) return true

      // ── Array of connecting lines ──
      if (Array.isArray(tipConnection)) {
        const lowerCased = tipConnection.map(l => l.toLowerCase())

        // User has no connecting line (just exiting the station)
        // check if "exit" is listed in the array
        if (!connectingLine) {
          return lowerCased.includes('exit')
        }

        // User is connecting to a line —
        // check if that line is listed in the array
        // also allow if "exit" is in array alongside line names
        return lowerCased.includes(connectingLine.toLowerCase())
      }

      // ── Single string connecting line ──
      // If tip has "exit" and user has no connecting line
      if (tipConnection.toLowerCase() === 'exit' && !connectingLine) return true

      // Direct line name match
      if (!connectingLine) return false
      return tipConnection.toLowerCase() === connectingLine.toLowerCase()
      })()

    return lineMatch && alightMatch && prevStopMatch && connectionMatch
  })

  if (matchingTips.length === 0) return null

  // Sort so specific connectingLine tips take priority over null ones
  // e.g. a tip for "central" beats a tip for null at the same station
  const sorted = matchingTips.sort((a, b) => {
    const aSpecific = a.connection?.connectingLine ? 1 : 0
    const bSpecific = b.connection?.connectingLine ? 1 : 0
    return bSpecific - aSpecific
  })

  console.log('Tip found:', sorted[0])

  return sorted[0]
}

// ─────────────────────────────────────────────
// COMPONENT — Platform position tip with train diagram
// ─────────────────────────────────────────────
function PlatformTip({ tip }) {
  if (!tip) return null

  const { position, reason } = tip

  // ── Handle multiple positions (array) ──
  const isMultiple = Array.isArray(position)

  // ── Handle single position (object) ──
  const positions = isMultiple ? position : [position]

  // Check if first position is "any"
  const isAny = !isMultiple && position.carriage === 'any'

  // Get image — always middle for multiple or any
  const firstPos = positions[0]

  // Get the line ID for image lookup
  // If array, use the first matching line that has images
  const tipLineId = (() => {
  if (Array.isArray(tip.line)) {
    // Find first line in array that has stock images defined
    return tip.line.find(l => LINE_STOCK_IMAGES[l.toLowerCase()]) || tip.line[0]
  }
  return tip.line
  })()

  const trainImage = (isMultiple || isAny)
    ? getTrainImage(2, firstPos.totalCarriages, tipLineId)
    : getTrainImage(firstPos.carriage, firstPos.totalCarriages, tipLineId)

  // Human readable carriage label for single position
  function carriageLabel(pos) {
    if (pos.carriage === 'any') return 'Any carriage'
    if (pos.carriage === 1) return 'Front carriage'
    if (pos.carriage === pos.totalCarriages) return 'Rear carriage'
    return `Carriage ${pos.carriage} of ${pos.totalCarriages}`
  }

  // Human readable side label
  function sideLabel(pos) {
    if (!pos.side || pos.side === 'any') return null
    return pos.side === 'left' ? 'Left side' : 'Right side'
  }

  return (
    <div className="flex flex-col items-center gap-2">

      {/* Train diagram image */}
      {trainImage && (
        <img
          src={trainImage}
          alt="Train diagram"
          className="w-full max-w-[180px] object-contain"
        />
      )}

      {/* Position text */}
      <div className="text-center w-full">
        <p className="text-xs font-bold text-gray-700 mb-1">
          📍 Best position
        </p>

        {/* ── Single position ── */}
        {!isMultiple && !isAny && (
          <>
            <p className="text-xs text-gray-600">
              {carriageLabel(firstPos)}
            </p>
            <p className="text-xs text-gray-600">
              Door {firstPos.door}
              {sideLabel(firstPos) ? ` · ${sideLabel(firstPos)}` : ''}
            </p>
          </>
        )}

        {/* ── Any carriage ── */}
        {!isMultiple && isAny && (
          <p className="text-xs text-gray-600">
            Any carriage
          </p>
        )}

        {/* ── Multiple positions ── */}
        {isMultiple && (
          <div className="flex flex-col gap-1.5 mt-1">
            {positions.map((pos, i) => (
              <div
                key={i}
                className="bg-white border border-gray-200 rounded-lg px-2 py-1.5 text-left"
              >
                {/* Option label */}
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

        {/* Reason */}
        <p className="text-xs text-gray-400 mt-1.5 leading-tight">
          {reason}
        </p>

      </div>
    </div>
  )
}

// ─────────────────────────────────────────────
// COMPONENT — Single journey leg (one train/walk)
// ─────────────────────────────────────────────
function JourneyLeg({ leg, tip, showBusImage, isSuperloop }) {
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
  const numberOfStops = stops.length
  const intermediateStops = stops.slice(0, -1)
  const isDirect = numberOfStops <= 1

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
    const lineColour = getLineColour(
    leg.routeOptions?.[0]?.lineIdentifier?.id || lineName,
    leg.mode?.name
    )
  return (
    <div className="rounded-lg border border-gray-200 overflow-hidden">

      {/* Colour bar at top */}
      <div
        style={{ backgroundColor: lineColour }}
        className="h-1.5 w-full"
      />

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
                  → towards {cleanStationName(direction)}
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

        {/* Stops indicator */}
        <div className="text-sm text-right shrink-0 ml-2">
          {isDirect ? (
            <span className="text-gray-400 font-medium">
              1 stop
            </span>
          ) : (
            <button
              onClick={() => setShowStops(!showStops)}
              className="text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1 transition-colors"
            >
              {numberOfStops} stops
              <span className="text-xs">{showStops ? '▲' : '▼'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Two column layout — stations left, tip right */}
<div className="flex border-t border-gray-100">

  {/* LEFT — Departure, intermediate stops, arrival */}
  <div className="flex flex-col w-1/4">

    {/* Departure station */}
    <div className="flex items-center gap-3 px-4 py-2 bg-gray-50">
      <div className="flex flex-col items-center">
        <div className="w-3 h-3 rounded-full bg-green-500 border-2 border-white shadow" />
        <div className="w-0.5 h-4 bg-gray-300" />
      </div>
      <div>
        <p className="font-semibold text-gray-800 text-sm">
          {cleanStationName(departureStation)}
        </p>
        {departureTime && (
          <p className="text-xs text-gray-400">Depart {departureTime}</p>
        )}
      </div>
    </div>

      {/* Expandable intermediate stops */}
      {!isDirect && showStops && intermediateStops.length > 0 && (
        <div className="bg-gray-50">
          {intermediateStops.map((stop, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-1.5">
              <div className="flex flex-col items-center">
                <div className="w-0.5 h-2 bg-gray-300" />
                <div className="w-2 h-2 rounded-full bg-gray-300 border border-gray-400" />
                <div className="w-0.5 h-2 bg-gray-300" />
              </div>
              <p className="text-sm text-gray-500">
                {cleanStationName(stop.name)}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Arrival station */}
      <div className="flex items-center gap-3 px-4 py-2 bg-gray-50">
        <div className="flex flex-col items-center">
          <div className="w-0.5 h-4 bg-gray-300" />
          <div className="w-3 h-3 rounded-full bg-red-500 border-2 border-white shadow" />
        </div>
        <div>
          <p className="font-semibold text-gray-800 text-sm">
            {cleanStationName(arrivalStation)}
          </p>
          {arrivalTime && (
            <p className="text-xs text-gray-400">Arrive {arrivalTime}</p>
          )}
        </div>
      </div>

    </div>

    {/* RIGHT — Platform tip, bus or superloop image */}
        {(tip || showBusImage) && (
          <div className="w-3/4 shrink-0 bg-gray-50 border-l border-gray-100 px-3 py-3 flex items-center justify-center">
            {showBusImage ? (
              <img
                src={isSuperloop ? superloopImg : busImg}
                alt={isSuperloop ? 'Superloop bus' : 'Bus'}
                className="w-full max-w-[180px] object-contain"
              />
            ) : (
              <PlatformTip tip={tip} />
            )}
          </div>
        )}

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
  const fareInfo = getFareInfo(journey)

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
                {isDirect
                  ? '🟢 Direct'
                  : `🔄 ${journey.legs.filter(l => l.mode?.name !== 'walking').length - 1} change(s)`
                }
              </span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="font-bold text-3xl">{totalDuration}</p>
              <p className="text-blue-100 text-sm">mins</p>
            </div>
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

        {/* Fare info */}
        {fareInfo && (
          <div className="bg-white rounded-xl shadow-sm px-4 py-3 mb-3 flex items-center justify-between">
            <span className="text-sm text-gray-600 font-medium uppercase tracking-wide">
              💳 Oyster PAYG
            </span>
            <div className="flex items-center gap-2">
              {fareInfo.lowZone && fareInfo.highZone && (
                <span className="text-xs text-gray-400">
                  Zone {fareInfo.lowZone}{fareInfo.highZone !== fareInfo.lowZone ? `–${fareInfo.highZone}` : ''}
                </span>
              )}
              <span className="bg-blue-50 text-blue-700 text-base font-bold px-3 py-1.5 rounded-full border border-blue-100">
                {fareInfo.cost}
              </span>
            </div>
          </div>
        )}

        {/* All legs with platform tips */}
        <div className="flex flex-col gap-3">
                    {journey.legs.map((leg, i) => {
            const nextLeg = journey.legs[i + 1] || null
            const isBusLeg = leg.mode?.name === 'bus'

            // Check if this is a Superloop service (SL1, SL2, SL3 etc)
            const lineId = leg.routeOptions?.[0]?.lineIdentifier?.id || ''
            const isSuperloopLeg = isBusLeg && lineId.toUpperCase().startsWith('SL')

            const tip = leg.mode?.name !== 'walking' && !isBusLeg
              ? findPlatformTip(leg, nextLeg)
              : null

            return (
              <JourneyLeg
                key={i}
                leg={leg}
                tip={tip}
                showBusImage={isBusLeg}
                isSuperloop={isSuperloopLeg}
              />
            )
          })}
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
// ─────────────────────────────────────────────
function JourneyGroup({ journeys, groupIndex, onSelect }) {
  const first = journeys[0]
  const totalDuration = first.duration
  const departureTime = formatTime(first.startDateTime)
  const arrivalTime = formatTime(first.arrivalDateTime)
  const transitLegs = first.legs.filter(l => l.mode?.name !== 'walking')
  const isDirect = transitLegs.length === 1
  const changes = transitLegs.length - 1
  const fareInfo = getFareInfo(first)

  return (
    <div className="bg-white rounded-xl shadow-md overflow-hidden">

      {/* Blue header — clickable */}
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
              {isDirect
                ? '🟢 Direct'
                : `🔄 ${changes} change${changes !== 1 ? 's' : ''}`
              }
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

      {/* Fare section */}
      {fareInfo && (
        <div className="border-t border-gray-100 px-4 py-3 bg-gray-50 flex items-center justify-between">
          <span className="text-sm text-gray-600 font-medium uppercase tracking-wide">
            💳 Oyster PAYG
          </span>
          <div className="flex items-center gap-2">
            {fareInfo.lowZone && fareInfo.highZone && (
              <span className="text-xs text-gray-400">
                Zone {fareInfo.lowZone}{fareInfo.highZone !== fareInfo.lowZone ? `–${fareInfo.highZone}` : ''}
              </span>
            )}
            <span className="bg-blue-50 text-blue-700 text-base font-bold px-2.5 py-1 rounded-full border border-blue-100">
              {fareInfo.cost}
            </span>
          </div>
        </div>
      )}

      {/* Later departures on same route */}
      {journeys.length > 1 && (
        <div className="border-t border-gray-100 px-4 py-3 bg-gray-50">
          <p className="text-xs text-gray-400 font-medium mb-2 uppercase tracking-wide">
            Later departures on this route
          </p>
          <div className="flex flex-wrap gap-2">
            {journeys.map((j, i) => {
              const thisFare = getFareInfo(j)
              const isCheaper =
                fareInfo &&
                thisFare &&
                thisFare.rawCost < fareInfo.rawCost

              return (
                <button
                  key={i}
                  onClick={() => onSelect(j, groupIndex)}
                  className={`text-sm font-medium px-3 py-1 rounded-full border transition-colors ${
                    isCheaper
                      ? 'bg-green-50 hover:bg-green-100 text-green-700 border-green-200'
                      : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-100'
                  }`}
                >
                  {formatTime(j.startDateTime)}
                  {isCheaper && thisFare && (
                    <span className="ml-1 text-xs">
                      · {thisFare.cost}
                    </span>
                  )}
                </button>
              )
            })}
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

  async function handleSearch(from, to, timeOptions) {
    setLoading(true)
    setError(null)
    setJourneys([])
    setSelectedJourney(null)
    try {
      const data = await planJourney(from, to, timeOptions)
      if (data.ambiguous) {
        setError('Location was ambiguous — please select from the dropdown!')
      } else {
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

        {/* Asymmetric layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">

          {/* LEFT COLUMN — Search + Live Departures */}
          <div className="flex flex-col gap-6">
            <JourneySearch onSearch={handleSearch} />
            <LiveDepartureSearch />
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