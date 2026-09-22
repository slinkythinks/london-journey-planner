import { useState, useMemo, useEffect } from 'react'
import platformTipsData from '../data/platformTips.json'
import { LINE_COLOURS } from '../data/lineColours'
import { isNationalRailLikeTip } from '../utils/nationalRail'
import { CaretDoubleLeftIcon, CaretDoubleRightIcon } from '@phosphor-icons/react'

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
  const cleaned = cleanStationName(name).toLowerCase().trim()

  for (const [canonicalKey, config] of Object.entries(PLATFORM_TIPS_STATION_ALIASES)) {
    if (config.aliases.some(alias => alias === cleaned)) {
      return canonicalKey
    }
  }

  return cleaned
}

function matchesSelectedPlatformTipsStation(tipStationName, selectedStation) {
  const selectedType = selectedStation?.platformTipsSelectionType
  const cleanedTip = normalisePlatformTipsStationName(tipStationName)

  if (selectedType === 'kings-cross-st-pancras-underground') {
    return (
      cleanedTip === "king's cross st. pancras" ||
      cleanedTip === "king's cross st pancras" ||
      cleanedTip === 'kings cross st pancras'
    )
  }

  if (selectedType === 'kings-cross-national-rail') {
    return (
      cleanedTip === "king's cross" ||
      cleanedTip === 'kings cross' ||
      cleanedTip === "london king's cross" ||
      cleanedTip === 'london kings cross'
    )
  }

  if (selectedType === 'st-pancras-international') {
    return (
      cleanedTip === 'st pancras international' ||
      cleanedTip === 'london st pancras international' ||
      cleanedTip === 'st pancras'
    )
  }

  const normalisedSelectedStation = selectedStation?.platformTipsCanonicalName ||
    normalisePlatformTipsStationName(selectedStation?.name || '')

  return cleanedTip === normalisedSelectedStation
}

const MERGED_LINE_GROUPS = {
  'high street kensington': [
    ['district', 'circle'],
  ],
}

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

import thameslinkFrontImg from '../assets/700_front.png'
import thameslinkMiddleImg from '../assets/700_middle.png'
import thameslinkEndImg from '../assets/700_end.png'
import lnwrFrontImg from '../assets/350_front.png'
import lnwrMiddleImg from '../assets/350_middle.png'
import lnwrEndImg from '../assets/350_back.png'
import hexFrontImg from '../assets/hex387_front.png'
import hexMiddleImg from '../assets/hex387_middle.png'  
import hexEndImg from '../assets/hex387_end.png'
import gAFrontImg from '../assets/ga720_front.png'
import gAMiddleImg from '../assets/ga720_middle.png'
import gAEndImg from '../assets/ga720_end.png'

const LINE_STOCK_IMAGES = {
  northern: { front: frontImg, middle: middleImg, end: endImg },
  jubilee: { front: frontImg, middle: middleImg, end: endImg },
  victoria: { front: victoriaFrontImg, middle: victoriaMiddleImg, end: victoriaEndImg },
  elizabeth: { front: elizabethFrontImg, middle: elizabethMiddleImg, end: elizabethEndImg },
  central: { front: centralFrontImg, middle: centralMiddleImg, end: centralEndImg },
  circle: { front: sStockFrontImg, middle: sStockMiddleImg, end: sStockEndImg },
  district: { front: sStockFrontImg, middle: sStockMiddleImg, end: sStockEndImg },
  metropolitan: { front: sStockFrontImg, middle: sStockMiddleImg, end: sStockEndImg },
  'hammersmith-city': { front: sStockFrontImg, middle: sStockMiddleImg, end: sStockEndImg },
  mildmay: { front: oldOverFrontImg, middle: oldOverMiddleImg, end: oldOverEndImg },
  windrush: { front: oldOverFrontImg, middle: oldOverMiddleImg, end: oldOverEndImg },
  lioness: { front: newOverFrontImg, middle: newOverMiddleImg, end: newOverEndImg },
  suffragette: { front: newOverFrontImg, middle: newOverMiddleImg, end: newOverEndImg },
  liberty: { front: newOverFrontImg, middle: newOverMiddleImg, end: newOverEndImg },
  weaver: { front: newOverFrontImg, middle: newOverMiddleImg, end: newOverEndImg },
  dlr: { front: dlrImg, middle: dlrImg, end: dlrImg },
  piccadilly: { front: piccFrontImg, middle: piccMiddleImg, end: piccEndImg },
  'waterloo-city': { front: centralFrontImg, middle: centralMiddleImg, end: centralEndImg },
  bakerloo: { front: bakerlooFrontImg, middle: bakerlooMiddleImg, end: bakerlooEndImg },
  southern: { front: southernElectroFront, middle: southernElectroMiddle, end: southernElectroEnd },
  thameslink: { front: thameslinkFrontImg, middle: thameslinkMiddleImg, end: thameslinkEndImg },
  'lnr & wmr': { front: lnwrFrontImg, middle: lnwrMiddleImg, end: lnwrEndImg },
  'heathrow express': { front: hexFrontImg, middle: hexMiddleImg, end: hexEndImg },
  'greater anglia': { front:  gAFrontImg, middle: gAMiddleImg, end: gAEndImg },
}

const LIGHT_COLOUR_LINES = new Set([
  'circle',
  'hammersmith-city',
  'jubilee',
  'lioness',
  'waterloo-city',
])

function getTrainImage(carriage, totalCarriages, lineId) {
  const stock = LINE_STOCK_IMAGES[lineId?.toLowerCase()]
  if (!stock) return null

  if (carriage === 'rear') return stock.end
  if (carriage === 1) return stock.front
  if (Number.isFinite(totalCarriages) && carriage === totalCarriages) return stock.end
  return stock.middle
}

function formatLineName(lineId) {
  const lineId_lower = lineId.toLowerCase()

  const formattedNames = {
    'hammersmith-city': 'Hammersmith & City',
    bakerloo: 'Bakerloo',
    central: 'Central',
    circle: 'Circle',
    district: 'District',
    jubilee: 'Jubilee',
    metropolitan: 'Metropolitan',
    northern: 'Northern',
    piccadilly: 'Piccadilly',
    victoria: 'Victoria',
    'waterloo-city': 'Waterloo & City',
    elizabeth: 'Elizabeth',
    dlr: 'DLR',
    lioness: 'Lioness',
    mildmay: 'Mildmay',
    windrush: 'Windrush',
    weaver: 'Weaver',
    suffragette: 'Suffragette',
    liberty: 'Liberty',
    overground: 'Overground',
    'national-rail': 'National Rail',
    southern: 'Southern',
    thameslink: 'Thameslink',
    'west midlands trains': 'West Midlands Trains',
    'south western railway': 'South Western Railway',
    'london northwestern railway': 'London Northwestern Railway',
    'great northern': 'Great Northern',
    'southeastern': 'Southeastern',
    'great western railway': 'Great Western Railway',
    'greater anglia': 'Greater Anglia',
    'heathrow express': 'Heathrow Express',
    'gatwick express': 'Gatwick Express',
    'crosscountry': 'CrossCountry',
    'cross country': 'CrossCountry',
    'east midlands railway': 'East Midlands Railway',
    'avanti west coast': 'Avanti West Coast',
    'c2c': 'c2c',
    'chiltern railways': 'Chiltern Railways',
    'transport for wales': 'Transport for Wales',
    'london overground': 'London Overground',
    'lner': 'LNER',
    'london northeastern railway': 'LNER',
  }

  return formattedNames[lineId_lower] || (lineId.charAt(0).toUpperCase() + lineId.slice(1))
}

function getDirectionFromTipId(tipId) {
  if (!tipId) return null
  const id = tipId.toLowerCase()
  const directionMatch = id.match(/(eb|wb|nb|sb)/i)
  if (!directionMatch) return null
  const direction = directionMatch[1].toLowerCase()
  const directionMap = {
    eb: 'Eastbound',
    wb: 'Westbound',
    nb: 'Northbound',
    sb: 'Southbound',
  }
  return directionMap[direction] || null
}

function normalisePlatformValue(value) {
  return String(value || '')
    .trim()
    .replace(/^platform\s*/i, '')
    .replace(/\s+/g, '')
    .toUpperCase()
}

function parsePlatformNumber(value) {
  const cleaned = normalisePlatformValue(value)
  return /^\d+$/.test(cleaned) ? Number(cleaned) : null
}

function getNationalRailPlatforms(tip) {
  const platforms = tip?.arrivalPlatform ?? tip?.platforms

  if (platforms == null || platforms === '' || String(platforms).toLowerCase() === 'any') {
    return []
  }

  if (Array.isArray(platforms)) {
    return Array.from(new Set(
      platforms
        .map(normalisePlatformValue)
        .filter(Boolean)
    ))
  }

  const single = normalisePlatformValue(platforms)
  return single ? [single] : []
}

function formatPlatformGroupDisplayLabel(platforms, platformNote) {
  const baseLabel = formatPlatformGroupLabel(platforms)
  const note = String(platformNote || '').trim()

  return note ? `${baseLabel} - ${note}` : baseLabel
}

function formatPlatformGroupLabel(platforms) {
  if (!Array.isArray(platforms) || platforms.length === 0) {
    return 'Any platform'
  }

  const numeric = platforms.map(parsePlatformNumber)
  const allNumeric = numeric.every(value => Number.isFinite(value))

  if (platforms.length === 1) {
    return `Platform ${platforms[0]}`
  }

  if (allNumeric) {
    const sortedNumeric = [...numeric].sort((a, b) => a - b)
    const isConsecutive = sortedNumeric.every((value, index) =>
      index === 0 || value === sortedNumeric[index - 1] + 1
    )

    if (isConsecutive) {
      return `Platforms ${sortedNumeric[0]}-${sortedNumeric[sortedNumeric.length - 1]}`
    }
  }

  return `Platforms ${platforms.join(' / ')}`
}

function getFormationLabel(values) {
  const list = Array.isArray(values) ? values : [values]
  const cleaned = list
    .map(value => String(value || '').trim())
    .filter(Boolean)

  if (cleaned.length === 0) return null
  return cleaned.join('/')
}

function getPositionFormationLabel(pos, tip) {
  if (Array.isArray(pos?.formation) && pos.formation.length > 0) {
    return getFormationLabel(pos.formation)
  }

  if (pos?.formation && pos.formation !== 'any') {
    return getFormationLabel(pos.formation)
  }

  if (pos?.totalCarriages != null && pos.totalCarriages !== '') {
    return String(pos.totalCarriages)
  }

  if (Array.isArray(tip?.formation) && tip.formation.length > 0) {
    return getFormationLabel(tip.formation)
  }

  if (tip?.formation && tip.formation !== 'any') {
    return getFormationLabel(tip.formation)
  }

  return null
}

function getPositionFormationValues(pos, tip) {
  if (Array.isArray(pos?.formation) && pos.formation.length > 0) {
    return pos.formation
      .map(value => Number(value))
      .filter(value => Number.isFinite(value))
  }

  if (pos?.formation && pos.formation !== 'any') {
    const single = Number(pos.formation)
    return Number.isFinite(single) ? [single] : []
  }

  if (pos?.totalCarriages != null && pos.totalCarriages !== '') {
    const total = Number(pos.totalCarriages)
    return Number.isFinite(total) ? [total] : []
  }

  if (Array.isArray(tip?.formation)) {
    return tip.formation
      .map(value => Number(value))
      .filter(value => Number.isFinite(value))
  }

  const single = Number(tip?.formation)
  return Number.isFinite(single) ? [single] : []
}

function PlatformTipsResults({ selectedStation }) {
  const [selectedLine, setSelectedLine] = useState(null)
  const [selectedDirection, setSelectedDirection] = useState(null)

  useEffect(() => {
    setSelectedLine(null)
    setSelectedDirection(null)
  }, [selectedStation])

  const lineGroupsAtStation = useMemo(() => {
    if (!selectedStation) return []

    const stationTips = platformTipsData.tips.filter(tip =>
      matchesSelectedPlatformTipsStation(tip.alightAt, selectedStation)
    )

    const groupMap = new Map()
    stationTips.forEach(tip => {
      const lines = Array.isArray(tip.line) ? tip.line : [tip.line]
      const key = [...lines].sort().join('|')
      if (!groupMap.has(key)) groupMap.set(key, lines)
    })

    const normalisedStation = selectedStation.platformTipsCanonicalName ||
      normalisePlatformTipsStationName(selectedStation.name)

    const mergeRules = MERGED_LINE_GROUPS[normalisedStation] || []

    mergeRules.forEach(linesToMerge => {
      const mergedKey = [...linesToMerge].sort().join('|')
      const allExist = linesToMerge.every(lineId => groupMap.has(lineId))

      if (allExist) {
        groupMap.set(mergedKey, linesToMerge)
        linesToMerge.forEach(lineId => groupMap.delete(lineId))
      }
    })

    return Array.from(groupMap.values())
  }, [selectedStation])

  const directionsForLine = useMemo(() => {
    if (!selectedLine || !selectedStation) return []

    const selectedLineIds = selectedLine.split('|')

    const stationTips = platformTipsData.tips.filter(tip => {
      const stationMatch = matchesSelectedPlatformTipsStation(tip.alightAt, selectedStation)

      const tipLines = Array.isArray(tip.line) ? tip.line : [tip.line]
      const tipKey = [...tipLines].sort().join('|')

      const lineMatch =
        tipKey === selectedLine ||
        tipLines.some(l => selectedLineIds.includes(l))

      return stationMatch && lineMatch
    })

    const normalisedStation = selectedStation.platformTipsCanonicalName ||
      normalisePlatformTipsStationName(selectedStation.name)

    const isEustonNorthern =
      normalisedStation === 'euston' && selectedLine === 'northern'

    if (stationTips.every(isNationalRailLikeTip)) {
      const seen = new Set()
      const groups = []

      stationTips.forEach(tip => {
        const platforms = getNationalRailPlatforms(tip)
        const key = platforms.length > 0 ? platforms.join('|') : 'any-platform'

        if (seen.has(key)) return
        seen.add(key)

        groups.push({
          key,
          isNationalRail: true,
          platformLabel: formatPlatformGroupDisplayLabel(platforms, tip.platformNote),
        })
      })

      return groups
    }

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
        'Northbound-Bank': 'Northbound (Bank branch)',
        'Northbound-Charing': 'Northbound (Charing Cross branch)',
        'Southbound-Charing': 'Southbound (Charing Cross branch)',
        'Southbound-Bank': 'Southbound (Bank branch)',
        'no-direction': 'ERROR',
      }

      return Object.keys(groups).map(key => ({
        key,
        directionPrefix: LABELS[key] || key,
        previousStops: [...new Set(groups[key])],
        isNationalRail: false,
      }))
    }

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
      isNationalRail: false,
    }))
  }, [selectedLine, selectedStation])

  useEffect(() => {
    if (lineGroupsAtStation.length === 1 && !selectedLine) {
      setSelectedLine([...lineGroupsAtStation[0]].sort().join('|'))
    }
  }, [lineGroupsAtStation, selectedLine])

  useEffect(() => {
    if (directionsForLine.length === 1 && !selectedDirection) {
      setSelectedDirection(directionsForLine[0].key)
    }
  }, [directionsForLine, selectedDirection])

  const tips = useMemo(() => {
    if (!selectedLine || !selectedDirection || !selectedStation) return []

    const selectedLineIds = selectedLine.split('|')

    const normalisedStation = selectedStation.platformTipsCanonicalName ||
      normalisePlatformTipsStationName(selectedStation.name)

    const isEustonNorthern =
      normalisedStation === 'euston' && selectedLine === 'northern'

    return platformTipsData.tips.filter(tip => {
      const stationMatch = matchesSelectedPlatformTipsStation(tip.alightAt, selectedStation)
      if (!stationMatch) return false

      const tipLines = Array.isArray(tip.line) ? tip.line : [tip.line]
      const tipKey = [...tipLines].sort().join('|')

      const lineMatch =
        tipKey === selectedLine ||
        tipLines.some(l => selectedLineIds.includes(l))

      if (!lineMatch) return false

      if (isNationalRailLikeTip(tip)) {
        const platforms = getNationalRailPlatforms(tip)
        const platformKey = platforms.length > 0 ? platforms.join('|') : 'any-platform'
        return platformKey === selectedDirection
      }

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

  const uniqueTips = useMemo(() => {
    if (tips.length === 0) return []
    const seen = new Set()
    return tips.filter(tip => {
      const pos = Array.isArray(tip.position) ? tip.position[0] : tip.position
      const connectingLine = tip.connection?.connectingLine || 'none'
      const platformKey = getNationalRailPlatforms(tip).join('|') || 'any-platform'
      const key = `${platformKey}-${pos.carriage}-${pos.door}-${pos.side || 'any'}-${connectingLine}`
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
          <div className="bg-white rounded-xl shadow-md overflow-hidden">
            <div className="bg-purple-600 text-white px-4 py-3">
              <p className="font-bold text-lg">📍 {selectedStation.name || cleanStationName(selectedStation.name)}</p>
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

          {selectedLine && directionsForLine.length > 0 && (
            <div className="bg-white rounded-xl shadow-md overflow-hidden">
              <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
                <p className="font-medium text-gray-700 text-sm">
                  {directionsForLine[0]?.isNationalRail ? 'Platforms:' : 'Direction:'}
                </p>
              </div>
              <div className="p-4 flex flex-col gap-2">
                {directionsForLine.map((dirGroup) => {
                  const displayLabel = dirGroup.isNationalRail
                    ? dirGroup.platformLabel
                    : dirGroup.directionPrefix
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

          {selectedLine && selectedDirection && uniqueTips.length > 0 && (
            <div className="flex flex-col gap-4 items-center lg:items-stretch">
              {uniqueTips.map((tip, i) => (
                <div key={`${tip.id}-${i}`} className="w-full max-w-2xl lg:max-w-none">
                  <PlatformTipDisplay tip={tip} selectedLine={selectedLine} tips={uniqueTips} />
                </div>
              ))}
            </div>
          )}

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

function PlatformTipDisplay({ tip, selectedLine, tips }) {
  if (!tip) return null

  const { position, reason, connection } = tip

  const isMultiple = Array.isArray(position)
  const positions = isMultiple ? position : [position]
  const isAny = !isMultiple && position.carriage === 'any'
  const isNationalRail = isNationalRailLikeTip(tip)

  const firstPos = positions[0]
  const primaryLine = selectedLine.split('|')[0]
  const tipImageHint = String(tip?.trainImageHint || '').toLowerCase().trim()

  function resolveTrainImageHint(pos) {
  const posHint = String(pos?.trainImageHint || '')
    .toLowerCase()
    .trim()

  // An explicit position-level or tip-level hint is definitive.
  if (
    posHint === 'front' ||
    posHint === 'middle' ||
    posHint === 'rear'
  ) {
    return posHint
  }

  if (
    tipImageHint === 'front' ||
    tipImageHint === 'middle' ||
    tipImageHint === 'rear'
  ) {
    return tipImageHint
  }

  const carriage = Number(pos?.carriage)
  const totalCarriages = Number(pos?.totalCarriages)

  // Infer the train section only when no explicit image hint exists.
  if (
    Number.isFinite(carriage) &&
    Number.isFinite(totalCarriages) &&
    totalCarriages > 0 &&
    carriage === totalCarriages
  ) {
    return 'rear'
  }

  if (carriage === 1) {
    return 'front'
  }

  // There is only one image for a multi-position display, so retain the
  // existing middle-image fallback in that case.
  if (isMultiple) return 'middle'

  return 'middle'
}

  function getTrainImageForHint(hint, lineId) {
    const stock = LINE_STOCK_IMAGES[lineId?.toLowerCase()]
    if (!stock) return null

    if (hint === 'front') return stock.front
    if (hint === 'rear') return stock.end
    return stock.middle
  }

  const resolvedImageHint = resolveTrainImageHint(firstPos)
  const trainImage = getTrainImageForHint(resolvedImageHint, primaryLine)

  function getFormationDisplayLabel(pos, tip) {
    const posTotal = pos?.totalCarriages

    if (posTotal != null && posTotal !== '') {
      return String(posTotal)
    }

    const formation = pos?.formation ?? tip?.formation

    if (Array.isArray(formation) && formation.length > 0) {
      return formation.map(String).join('/')
    }

    if (formation != null && formation !== '' && formation !== 'any') {
      return String(formation)
    }

    return null
  }

  function getFormationVariantLabel(pos) {
    const formation = pos?.formation

    if (Array.isArray(formation) && formation.length > 0) {
      return `${formation.map(String).join('/')} car trains`
    }

    if (formation != null && formation !== '' && formation !== 'any') {
      return `${String(formation)} car trains`
    }

    return null
  }

    function carriageLabel(pos) {
    if (pos.carriage === 'any') return 'Any carriage'

    const formationLabel = getFormationDisplayLabel(pos, tip)

    const numericFormationValues = (() => {
      if (pos?.totalCarriages != null && pos.totalCarriages !== '') {
        const num = Number(pos.totalCarriages)
        return Number.isFinite(num) ? [num] : []
      }

      const posFormation = pos?.formation
      if (Array.isArray(posFormation) && posFormation.length > 0) {
        return posFormation
          .map(value => Number(value))
          .filter(value => Number.isFinite(value))
      }
      if (posFormation != null && posFormation !== '' && posFormation !== 'any') {
        const num = Number(posFormation)
        if (Number.isFinite(num)) return [num]
      }

      if (Array.isArray(tip?.formation)) {
        return tip.formation
          .map(value => Number(value))
          .filter(value => Number.isFinite(value))
      }

      const single = Number(tip?.formation)
      return Number.isFinite(single) ? [single] : []
    })()

    if (pos.carriage === 'rear') {
      if (formationLabel) {
        return numericFormationValues.length === 1
          ? `Carriage ${numericFormationValues[0]} of ${formationLabel} (rear)`
          : `Rear carriage of ${formationLabel}`
      }
      return 'Rear carriage'
    }

    const isFront = Number(pos.carriage) === 1
    const isRear =
      numericFormationValues.length > 0 &&
      numericFormationValues.every(total => Number(pos.carriage) === total)

    const positionHint = isFront
      ? 'front'
      : isRear
      ? 'rear'
      : null

    return `Carriage ${pos.carriage}${
      formationLabel ? ` of ${formationLabel}` : ''
    }${positionHint ? ` (${positionHint})` : ''}`
  }

function sideLabel(pos) {
    const side = String(pos?.side || '').toLowerCase()
    if (!side || side === 'any') return null

    if (side === 'either') {
      return (
        <span className="inline-flex items-center gap-1">
          <CaretDoubleLeftIcon size={11} weight="bold" className="inline-block leading-none" />
          Either side
          <CaretDoubleRightIcon size={11} weight="bold" className="inline-block leading-none" />        
        </span>
      )
    }

    if (side === 'left') {
      return (
        <span className="inline-flex items-center">
          <CaretDoubleLeftIcon size={11} weight="bold" className="mr-1 inline-block leading-none" />
          Left side
        </span>
      )
    }

    return (
      <span className="inline-flex items-center">
        Right side
        <CaretDoubleRightIcon size={10} weight="bold" className="ml-1 inline-block leading-none" />
      </span>
    )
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
        if (formattedLines.length === 1) return `For connecting to: ${formattedLines[0]} line or exiting the station`
        if (formattedLines.length === 2) return `For connecting to: ${formattedLines[0]} or ${formattedLines[1]} lines or exiting the station`
        const allButLast = formattedLines.slice(0, -1).join(', ')
        return `For connecting to: ${allButLast} or ${formattedLines[formattedLines.length - 1]} lines or exiting the station`
      }

      if (formattedLines.length === 1) return `For connecting to: ${formattedLines[0]} line`
      if (formattedLines.length === 2) return `For connecting to: ${formattedLines[0]} or ${formattedLines[1]} lines`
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

  const groupedNationalRailPositions = (() => {
    if (!isNationalRail || !isMultiple) return []

    const groups = new Map()

    positions.forEach((pos, index) => {
      const groupLabel = pos?.label || 'General'
      const existing = groups.get(groupLabel)

      const entry = {
        ...pos,
        _index: index,
      }

      if (!existing) {
        groups.set(groupLabel, [entry])
      } else {
        existing.push(entry)
      }
    })

    return Array.from(groups.entries()).map(([label, entries]) => ({
      label,
      entries,
    }))
  })()

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden bg-white">
      <div className="p-4">
        <div className="platform-tips-display-main flex flex-col lg:flex-row gap-4">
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
                  {getFormationVariantLabel(positions[0]) && (
                    <p className="text-xs font-semibold text-blue-600 mb-1">{getFormationVariantLabel(positions[0])}</p>
                  )}
                  {positions[0].label && (
                    <p className="text-xs font-semibold text-blue-600 mb-1">{positions[0].label}</p>
                  )}
                  <p className="text-base font-bold text-gray-800 leading-tight">{carriageLabel(positions[0])}</p>
                  <p className="mt-1.5 text-sm font-semibold text-blue-700">
                    Door {positions[0].door}
                    {sideLabel(positions[0]) ? <span className="font-medium text-gray-500"> · {sideLabel(positions[0])}</span> : ''}
                  </p>
                </div>
              )}

              {!isMultiple && isAny && (
                <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5 text-left">
                  <p className="text-base font-bold text-gray-800 leading-tight">Any carriage</p>
                  {sideLabel(firstPos) && (
                    <p className="mt-1.5 text-sm font-semibold text-blue-700">{sideLabel(firstPos)}</p>
                  )}
                </div>
              )}

              {isMultiple && !isNationalRail && (
                <div className="flex flex-col gap-2 mt-1">
                  {positions.map((pos, i) => (
                    <div
                      key={i}
                      className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5 text-left"
                    >
                      {getFormationVariantLabel(pos) && (
                        <p className="text-xs font-semibold text-blue-600 mb-1">{getFormationVariantLabel(pos)}</p>
                      )}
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

              {isMultiple && isNationalRail && (
                <div className="flex flex-col gap-3 mt-1">

                  {groupedNationalRailPositions.map((group, groupIndex) => (
                    <div key={`${group.label}-${groupIndex}`} className="flex flex-col gap-2">
                      {group.label && group.label !== 'General' && (
                        <p className="text-sm font-semibold text-blue-700 leading-snug">{group.label}</p>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {group.entries.map((pos) => (
                          <div
                            key={`pos-${pos._index}`}
                            className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5 text-left"
                          >
                            {getFormationVariantLabel(pos) && (
                              <p className="text-xs font-semibold text-blue-600 mb-1">{getFormationVariantLabel(pos)}</p>
                            )}
                            <p className="text-base font-bold text-gray-800 leading-tight">{carriageLabel(pos)}</p>
                            <p className="mt-1.5 text-sm font-semibold text-blue-700">
                              Door {pos.door}
                              {sideLabel(pos) ? <span className="font-medium text-gray-500"> · {sideLabel(pos)}</span> : ''}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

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

        {reason && (
          <p className="platform-tips-display-reason text-xs text-gray-400 leading-tight">{reason}</p>
        )}
      </div>
    </div>
  )
}
export default PlatformTipsResults