import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Analytics } from "@vercel/analytics/react"
import { Clock3, CreditCard, Lightbulb, MapPinned, TrainFront, Bus, Signal,  Wifi, } from 'lucide-react'
import { CaretDoubleLeftIcon , CaretDoubleRightIcon, BoatIcon, BusIcon, TramIcon, TrainIcon, TrainRegionalIcon, TrainSimpleIcon, SubwayIcon, CoinsIcon, ContactlessPaymentIcon } from '@phosphor-icons/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPersonWalking } from '@fortawesome/free-solid-svg-icons'
import JourneySearch from './components/JourneySearch'
import LiveDepartureSearch from './components/LiveDepartureSearch'
import LiveDepartureBoard from './components/LiveDepartureBoard'
import { planJourney, planJourneyWithPreference, getFaresBetweenStops, reverseGeocode, searchStations, getStopPointCoordinates, resolveNationalRailUndergroundStops,} from './api/tfl'
import osiData from './data/osiPairs.json'
import { findPinkFareRoute } from './utils/pinkFareRouteFinder'
import JourneyMap from './components/JourneyMap'
import PlatformTipsSearch from './components/PlatformTipsSearch'
import PlatformTipsResults from './components/PlatformTipsResults'
import MapSelector from './components/MapSelector'
import { LINE_COLOURS } from './data/lineColours'
import platformTipsData from './data/platformTips.json'
import DarwinDepartureBoard from './components/DarwinDepartureBoard'
import { enrichJourneyGroupsWithLiveRail, enrichJourneysWithLiveRail, isWithinLiveRailSearchHorizon } from './api/liveRail'
import { isDarwinEligibleLeg } from './utils/railServiceMatcher'
import RailLiveStatus from './components/RailLiveStatus'
import { getLiveCallingPoint, RailCallingPointLiveTime, RailDepartureLiveTime } from './components/RailCallingPointLiveTime'
import { enrichJourneyWithArrivalPlatforms } from './utils/liveRailArrivalPlatforms'
import { resolveNationalRailPlatformTips, resolveScheduledNationalRailPlatformTips } from './utils/nationalRailPlatformTipResolver'
import { getEdgeBusCoordinateProbeTargets } from './utils/shortBusOptimizer'
import { mergeInterchangeableLineGroups } from './utils/interchangeableLineGroups'
import { getBusAppearanceFlags, isDefaultBusImageLine } from './utils/busAppearance'
import { isNationalRailLikeLeg } from './utils/nationalRail'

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
import piccFrontImg from './assets/picc_front.jpeg'
import piccMiddleImg from './assets/picc_middle.jpeg'
import piccEndImg from './assets/picc_end.jpeg'
import busImg from './assets/bus.jpg'
import superloopImg from './assets/superloop.png'
import bakerloopImg from './assets/bakerloop.png'
import streetdeckImg from './assets/streetdeck.png'
import geminiDdImg from './assets/geminidd.png'
import enviro200SdImg from './assets/enviro200sd.png'
import electric200MmcImg from './assets/electric200mmc.png'
import singleDeckImg from './assets/singledeck.jpg'
import enviro400CityImg from './assets/enviro400city.jpg'
import enviro400MmcImg from './assets/enviro400mmc.jpg'
import newRoutemasterImg from './assets/newroutemaster.jpg'
import dlrImg from './assets/dlr.png'
import southernElectroFront from './assets/southern377_front.png'
import southernElectroMiddle from './assets/southern377_middle.png'
import southernElectroEnd from './assets/southern377_end.png'
import centralFrontImg from './assets/1992stock_start.png'
import centralMiddleImg from './assets/1992stock_middle.png'
import centralEndImg from './assets/1992stock_end.png'
import bakerlooFrontImg from './assets/bakerloo_start.png'
import bakerlooMiddleImg from './assets/bakerloo_middle.png'
import bakerlooEndImg from './assets/bakerloo_end.png'
import tramImg from './assets/tram.png'
import thameslinkFrontImg from './assets/700_front.png'
import thameslinkMiddleImg from './assets/700_middle.png'
import thameslinkEndImg from './assets/700_end.png'
import lnwrFrontImg from './assets/350_front.png'
import lnwrMiddleImg from './assets/350_middle.png'
import lnwrEndImg from './assets/350_back.png'
import boatImg from './assets/boat.jpg'
import hexFrontImg from './assets/hex387_front.png'
import hexMiddleImg from './assets/hex387_middle.png'  
import hexEndImg from './assets/hex387_end.png'
import gAFrontImg from './assets/ga720_front.png'
import gAMiddleImg from './assets/ga720_middle.png'
import gAEndImg from './assets/ga720_end.png'
import avantiImg from './assets/avanti.jpg'
import lnerImg from './assets/lner.png'

import {
  MOBILE_SIGNAL_SECTIONS,
  MOBILE_SIGNAL_WHOLE_LINES,
} from './data/mobileSignalCoverage'

// ─────────────────────────────────────────────
// HELPER — Clean up station names from TfL data
// ─────────────────────────────────────────────
function cleanStationName(name) {
  if (!name) return ''

  let cleaned = String(name).trim()

  // TfL's Heathrow bus-stop name is abbreviated and includes a
  // parenthetical Rail-Air descriptor. Preserve it as a proper bus
  // station name for display.
  cleaned = cleaned.replace(
    /^Heathrow Central Bus Stn\s*\(Rail-Air\)$/i,
    'Heathrow Central Bus Station'
  )

  cleaned = cleaned.replace(
    /^Paddington\s*\(H&C Line\)-Underground$/i,
    'Paddington (H&C Line)'
  )

  cleaned = cleaned.replace(
    /^Royal Horticultural\s*,\s*RHS Gardens$/i,
    'RHS Garden Wisley'
  )

  const isBusStation = / Bus Station$/i.test(cleaned)

  cleaned = cleaned
    .replace(/ Underground Station$/i, '')
    .replace(/ Rail Station$/i, '')
    .replace(/ DLR Station$/i, '')
    .replace(/ Overground Station$/i, '')
    .replace(/ Elizabeth Line Station$/i, '')
    .replace(/ Tram Stop$/i, '')
    .replace(/ Ferry Terminal$/i, '')
    .replace(/ ELL$/i, '')

  const nonTransportWords = [
    'police', 'fire', 'petrol', 'power', 'pumping', 'signal',
    'tv', 'radio', 'space', 'weather', 'coast', 'lifeboat',
    'ambulance', 'army', 'naval', 'air', 'military', 'research',
    'service', 'filling', 'charging', 'base', 'work', 'works',
    'coach',
  ]

  const stationSuffix = / Station$/i

  if (!isBusStation && stationSuffix.test(cleaned)) {
    const wordBeforeStation = cleaned
      .replace(/ Station$/i, '')
      .split(' ')
      .pop()
      ?.toLowerCase() || ''

    const isNonTransport = nonTransportWords.some(word =>
      wordBeforeStation.includes(word)
    )

    if (!isNonTransport) {
      cleaned = cleaned.replace(/ Station$/i, '')
    }
  }

  return cleaned.trim()
}

function cleanBusDisplayName(name) {
  let cleaned = String(name || '').trim()

  cleaned = cleaned.replace(
    /^Heathrow Central Bus Stn\s*\(Rail-Air\)$/i,
    'Heathrow Central Bus Station'
  )

  cleaned = cleaned.replace(
    /^Royal Horticultural\s*,\s*RHS Gardens$/i,
    'RHS Garden Wisley'
  )

  return cleaned
}

// ─────────────────────────────────────────────
// HELPER — Clean up destination / towards text
// Removes redundant "Station" and trailing bracketed
// route descriptors, but preserves important "via ..."
// text for branches like Northern line services.
// ─────────────────────────────────────────────
function cleanTowardsText(value) {
  if (!value) return ''

  return String(value)
    .replace(/\bPower Station\b/gi, '__POWER_STATION__')
    .replace(/\bBus Station\b/gi, '__BUS_STATION__')
    .replace(/\(Olympia\)/gi, '__OLYMPIA__')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\bStation\b/gi, '')
    .replace(/\bUnderground\b/gi, '')
    .replace(/\bRail\b/gi, '')
    .replace(/\bDLR\b/gi, '')
    .replace(/__BUS_STATION__/g, 'Bus Station')
    .replace(/__POWER_STATION__/g, 'Power Station')
    .replace(/__OLYMPIA__/g, '(Olympia)')
    .replace(/\s+/g, ' ')
    .trim()
}

function cleanCoachTowardsText(value) {
  const cleaned = cleanTowardsText(value)
  if (!cleaned) return ''
  // Only remove the prefix when there is a clearly spaced separator with
  // meaningful text on both sides. Otherwise preserve the original text.
  const match = cleaned.match(/^.+\s+-\s+(.+)$/)

  return match?.[1]?.trim() || cleaned
}

// ─────────────────────────────────────────────
// HELPER — Format time from ISO string to HH:MM
// ─────────────────────────────────────────────
function formatTime(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function formatJourneyDurationParts(totalMinutes) {
  const mins = Number(totalMinutes)

  if (!Number.isFinite(mins) || mins < 0) {
    return { hours: null, minutes: null, underOneHour: true }
  }

  if (mins < 60) {
    return {
      hours: null,
      minutes: mins,
      underOneHour: true,
    }
  }

  return {
    hours: Math.floor(mins / 60),
    minutes: mins % 60,
    underOneHour: false,
  }
}

// ─────────────────────────────────────────────
// HELPER — Format pence to pounds
// ─────────────────────────────────────────────
function formatFare(pence) {
  if (!pence && pence !== 0) return null
  if (pence === 0) return 'Free'
  return `£${(pence / 100).toFixed(2)}`
}

// ─────────────────────────────────────────────
// HELPER — Find pink reader station for a journey
// Returns the validator station name if the journey
// qualifies for a cheaper fare via pink reader
// ─────────────────────────────────────────────
function findPinkReaderStation(journey, allExtractedFares) {
  if (journey.fare?.validatorStation) {
    return journey.fare.validatorStation
  }

  if (!allExtractedFares || allExtractedFares.length === 0) return null
  if (!journey.fare?.totalCost) return null

  const nonWalkingLegs = journey.legs.filter(l => l.mode?.name !== 'walking')

  const interchangeStations = []
  nonWalkingLegs.forEach((leg, idx) => {
    if (idx > 0) {
      interchangeStations.push(
        cleanStationName(leg.departurePoint?.commonName || '').toLowerCase()
      )
    }
    if (idx < nonWalkingLegs.length - 1) {
      const nextLeg = nonWalkingLegs[idx + 1]
      const nextIsFlatFare = nextLeg && isFlatFareMode(nextLeg)
      if (!nextIsFlatFare) {
        interchangeStations.push(
          cleanStationName(leg.arrivalPoint?.commonName || '').toLowerCase()
        )
      }
    }
  })

  console.log('Pink reader check — interchange stations:', interchangeStations)

  // ── Build full list of ALL stations the journey passes through ──
  // Same as matchFareFromExtracted — needed for route waypoint validation
  const allJourneyStations = [
    ...interchangeStations,
    ...nonWalkingLegs.flatMap(leg => [
      cleanStationName(leg.departurePoint?.commonName || '').toLowerCase(),
      cleanStationName(leg.arrivalPoint?.commonName || '').toLowerCase(),
      ...(leg.path?.stopPoints || []).map(s =>
        cleanStationName(s.name || '').toLowerCase()
      ),
    ])
  ].filter(Boolean)

  const journeyPassesThrough = (stationName) =>
    allJourneyStations.some(s =>
      s.includes(stationName) || stationName.includes(s)
    )

  // ── Helper — validate all route waypoints are present ──
  const checkRouteWaypoints = (desc) => {
    const viaIndex = desc.indexOf('via')
    if (viaIndex === -1) return null

    const waypointsSection = desc
      .substring(viaIndex + 3)
      .replace(/\(/g, '')
      .replace(/\)/g, '')

    const waypointGroups = waypointsSection
      .split(/,\s*|\s+and\s+/)
      .map(group => group.trim())
      .filter(g => g.length > 2)

    if (waypointGroups.length === 0) return null

    return waypointGroups.every(group => {
      const alternatives = group
        .split(/\s+or\s+/)
        .map(s => s.trim())
        .filter(Boolean)
      return alternatives.some(alt => journeyPassesThrough(alt))
    })
  }

  const validatorFares = allExtractedFares.filter(f =>
    f.validatorInformation &&
    f.ticketTime === 'Off Peak' &&
    f.cost <= journey.fare.totalCost
  )

  for (const fare of validatorFares) {
    // ── Validate route waypoints before showing pink reader warning ──
    // A validator tap is only valid if the journey passes through
    // ALL waypoints in the route description
    if (fare.routeDescription) {
      const waypointsOk = checkRouteWaypoints(
        fare.routeDescription.toLowerCase()
      )
      // waypointsOk === false means route not valid for this journey
      if (waypointsOk === false) continue
    }

    const validators = fare.validatorInformation
      .toLowerCase()
      .split(/\s+or\s+|\s+and\s+|\/|,\s*/)
      .map(v => v.trim())
      .filter(Boolean)

    const matchedValidator = validators.find(validator =>
      interchangeStations.some(station =>
        station.includes(validator) || validator.includes(station)
      )
    )

    if (matchedValidator) {
      const originalValidators = fare.validatorInformation
        .split(/\s+or\s+|\s+and\s+|\/|,\s*/i)
        .map(v => v.trim())
      const idx = validators.indexOf(matchedValidator)
      return originalValidators[idx] || matchedValidator
    }
  }

  return null
}

// ─────────────────────────────────────────────
// HELPER — Extract fare info from a journey
// ─────────────────────────────────────────────
function getFareInfo(journey) {
  const totalCost = journey.fare?.totalCost
  if (totalCost === null || totalCost === undefined) return null

  const firstFare = journey.fare?.fares?.[0]
  const rawCrossedOutFare = journey.fare?.crossedOutFare
  const crossedOutFare = rawCrossedOutFare != null && rawCrossedOutFare !== totalCost
    ? rawCrossedOutFare
    : null
  const requiresContactless = journeyRequiresContactless(journey)

  // ── Only show zone if it's a valid positive integer ──
  const lowZone = firstFare?.lowZone
  const highZone = firstFare?.highZone
  const validZone = (
    lowZone != null &&
    highZone != null &&
    Number.isInteger(lowZone) &&
    Number.isInteger(highZone) &&
    lowZone >= 1 &&
    highZone >= 1
  )

  return {
    cost: formatFare(totalCost),
    rawCost: totalCost,
    crossedOutCost: crossedOutFare ? formatFare(crossedOutFare) : null,
    hasMismatch: !!crossedOutFare,
    lowZone: validZone ? lowZone : null,
    highZone: validZone ? highZone : null,
    paymentMethod: journey.fare?.paymentMethod === 'CONTACTLESS' || requiresContactless
    ? 'CONTACTLESS'
    : 'OYSTER',
  }
}

// ─────────────────────────────────────────────
// HELPER — Check if a leg is a flat fare mode
// (bus or tram)
// ─────────────────────────────────────────────
function isFlatFareMode(leg) {
  if (isRailReplacementBusLeg(leg)) return false
  const mode = leg.mode?.name?.toLowerCase() || ''
  const id = leg.mode?.id?.toLowerCase() || ''
  return (
    mode === 'bus' ||
    mode === 'tram' ||
    mode.includes('tram') ||
    id === 'bus' ||
    id === 'tram' ||
    id.includes('tram')
  )
}

function isRiverBusLeg(leg) {
  const mode = leg.mode?.name?.toLowerCase() || ''
  const lineId = (leg.routeOptions?.[0]?.lineIdentifier?.id || '').toLowerCase()
  return mode === 'river-bus' || lineId.startsWith('rb')
}

function isRailReplacementBusLeg(leg) {
  const modeName = String(leg?.mode?.name || '').toLowerCase().trim()
  const modeId = String(leg?.mode?.id || '').toLowerCase().trim()

  return modeName === 'replacement-bus' || modeId === 'replacement-bus'
}

const LUTON_AIRPORT_DART_FARE_PENCE = 490

function isLutonAirportDartLeg(leg) {
  const modeName = String(leg?.mode?.name || '').toLowerCase().trim()
  const modeId = String(leg?.mode?.id || '').toLowerCase().trim()
  const lineName = String(leg?.routeOptions?.[0]?.name || '').toLowerCase().trim()
  const lineId = String(leg?.routeOptions?.[0]?.lineIdentifier?.id || '').toLowerCase().trim()
  const instructionSummary = String(leg?.instruction?.summary || '').toLowerCase().trim()
  const instructionDetailed = String(leg?.instruction?.detailed || '').toLowerCase().trim()
  const departureName = cleanStationName(leg?.departurePoint?.commonName || '').toLowerCase().trim()
  const arrivalName = cleanStationName(leg?.arrivalPoint?.commonName || '').toLowerCase().trim()

  return (
    lineName === 'luton airport dart' ||
    lineId === 'luton airport dart' ||
    instructionSummary.includes('luton airport dart') ||
    instructionDetailed.includes('luton airport dart') ||
    departureName === 'london luton airport dart' ||
    arrivalName === 'london luton airport dart' ||
    (
      (modeName === 'national-rail' || modeId === 'national-rail') &&
      (
        departureName.includes('luton airport') ||
        arrivalName.includes('luton airport')
      ) &&
      (
        departureName.includes('dart') ||
        lineName.includes('dart') ||
        instructionSummary.includes('dart')
      )
    )
  )
}

function isCoachLeg(leg) {
  const modeName = String(leg?.mode?.name || '')
    .toLowerCase()
    .trim()

  const modeId = String(leg?.mode?.id || '')
    .toLowerCase()
    .trim()

  const lineName = String(leg?.routeOptions?.[0]?.name || '')
    .toLowerCase()
    .trim()

  const lineId = String(
    leg?.routeOptions?.[0]?.lineIdentifier?.id || ''
  )
    .toLowerCase()
    .trim()

  return (
    modeName === 'coach' ||
    modeId === 'coach' ||
    modeName === 'express-bus' ||
    modeId === 'express-bus' ||
    modeName === 'express bus' ||
    modeId === 'express bus' ||
    lineName.startsWith('express bus') ||
    lineId === 'express-bus' ||
    lineName.includes('national express')
  )
}

function getDisplayedServiceName(leg) {
  const rawName = String(
    leg?.routeOptions?.[0]?.name ||
    leg?.mode?.name ||
    'Unknown'
  ).trim()

  if (!isCoachLeg(leg)) {
    return rawName
  }

  // Preserve the coach/service number:
  // Express Bus 940 → Coach 940
  // Express Bus 230 → Coach 230
  const coachName = rawName.replace(
    /^express\s+bus\b/i,
    'Coach'
  )

  // If the API only supplies `express-bus` without a route name,
  // provide the clean fallback label.
  return coachName === rawName &&
    /^(express[-\s]?bus|coach)$/i.test(rawName)
    ? 'Coach'
    : coachName
}

function isExitConnectingLeg(leg) {
  const mode = String(
    leg?.mode?.name || leg?.mode?.id || ''
  ).toLowerCase().trim()

  return (
    mode === 'bus' ||
    mode === 'river-bus' ||
    isRailReplacementBusLeg(leg) ||
    isCoachLeg(leg)
  )
}

// Add only destination/calling-point names which conclusively identify a
// non-TfL bus or coach service. Values are compared exactly after case and
// whitespace normalisation; they are intentionally not substring matches.
// Carefully reviewed exact destination/calling-point names which conclusively
// identify an unpriced non-TfL bus or coach. These use exact equality after
// normalisation. Keep your existing reviewed distant-location entries here.
const NON_TFL_BUS_LOCATION_NAMES = new Set([
  'tilbury',
  'basildon',
  'basildon, ashdon way',
  'pitsea, broadway',
  'billericay, railway station',
  'chelmsford, bus station',
  'hemel hempstead, riverside',
  'st albans, hospital',
  'st albans, st albans city railway station',
  'st albans, st albans abbey railway station',
  'langley, parlaunt road',
  'langley (slough), harrow market',
  'chalvey, windsor road mcdonalds',
  'egham, high street',
  'datchet, the green',
  'windsor, albert road',
  'poyle road',
  'woking, woking railway station',
  'royal horticultural, rhs gardens',
  'ripley, post office',
  'guildford (surrey), guildford station',
  'guildford (surrey), friary bus station',
  'cobham, waitrose',
  'ripley, ockham park turn',
  'bedmond, high street',
  'hatfield, town centre',
  'leavesden, ashfields'
])

// MANUAL PRICE CHANGE POINT:
// In December 2026, change only 300 to 200 when the verified external-bus
// contactless fare changes from £3.00 to £2.00 per leg.
const VERIFIED_NON_TFL_CONTACTLESS_BUS_FARE_PENCE_DECEMBER_2026 = 300


const VERIFIED_NON_TFL_CONTACTLESS_BUS_ROUTES = {
  '7': {
    locations: ['heathrow', 'langley', 'slough'],
  },
  '302': {
    locations: ['hatfield', 'st albans', 'welwyn'],
  },
  '702': {
    locations: ['windsor', 'legoland', 'langley', 'slough'],
  },
  '701': {
    locations: ['windsor', 'legoland', 'langley', 'reading'],
  },
  '703': {
    locations: ['windsor', 'legoland', 'langley', 'slough'],
  },
  '704': {
    locations: ['heathrow terminal 5', 'slough', 'maidenhead'],
  },
  '8': {
    locations: ['heathrow', 'slough', 'windsor', 'staines'],
  },
  '5': {
    locations: ['heathrow', 'poyle', 'cippenham', 'moor bridge'],
  },
  '10': {
    locations: [ 'slough', 'windsor', 'staines', 'datchet'],
  },
  '714': {
    locations: [ 'wisley', 'cobham', 'esher'],
  },
  '715': {
    locations: [ 'guildford', 'cobham', 'esher', 'ripley'],
  },
  '461': {
    locations: [ 'kingston', 'weybridge', 'chertsey', 'hampton court'],
  },
  '479': {
    locations: [ 'leatherhead', 'epsom', 'guildford'],
  },
  '408': {
    locations: [ 'leatherhead', 'epsom', 'cobham'],
  },
  '514': {
    locations: [ 'kingston', 'weybridge', 'surbiton'],
  },
  '515': {
    locations: [ 'kingston', 'weybridge', 'surbiton'],
  },
  'RA3': {
    locations: [ 'heathrow', 'watford'],
  },
  '724': {
    locations: [ 'heathrow', 'watford', 'st albans', 'hatfield', 'harlow'],
  },
  '725': {
    locations: [ 'heathrow', 'watford', 'st albans', 'hatfield', 'stevenage'],
  },
  '420': {
    locations: [ 'sutton', 'banstead', 'tadworth', 'reigate', 'redhill', 'gatwick', 'crawley'],
  },
  '460': {
    locations: [ 'epsom', 'banstead', 'tadworth', 'reigate', 'redhill', 'gatwick', 'crawley'],
  },
  '400': {
    locations: [ 'epsom', 'banstead', 'tadworth', 'reigate', 'redhill', 'gatwick', 'crawley'],
  },
  '480': {
    locations: [ 'epsom', 'banstead', 'tadworth', 'reigate', 'redhill', 'gatwick', 'crawley'],
  },
}

const VERIFIED_NON_TFL_CONTACTLESS_BUS_FARE_PENCE_FOUR_POUND = 400

const VERIFIED_FOUR_POUND_CONTACTLESS_BUS_ROUTES = {
  '462': {
    locations: ['woking', 'guildford', 'wisley', 'clandon', 'ripley'],
  },
  '463': {
    locations: ['woking', 'guildford', 'wisley', 'clandon', 'ripley'],
  },
}
function normaliseNonTfLBusLocation(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function isKnownNonTfLBusLocation(value) {
  const normalised = normaliseNonTfLBusLocation(value)
  return Boolean(normalised && NON_TFL_BUS_LOCATION_NAMES.has(normalised))
}

function getBusRouteNumber(leg) {
  return String(
    leg?.routeOptions?.[0]?.lineIdentifier?.id ||
    leg?.routeOptions?.[0]?.name ||
    ''
  ).trim()
}

function getNonTfLBusLocationTexts(leg) {
  return [
    leg?.arrivalPoint?.commonName || leg?.arrivalPoint?.name,
    ...(Array.isArray(leg?.path?.stopPoints)
      ? leg.path.stopPoints.map(stop => stop?.commonName || stop?.name)
      : []),
  ]
    .map(normaliseNonTfLBusLocation)
    .filter(Boolean)
}

function hasKnownNonTfLBusLocation(leg) {
  // Called only after confirming the leg is a bus. Destination is first,
  // followed by a short synchronous calling-point scan.
  return getNonTfLBusLocationTexts(leg).some(location =>
    NON_TFL_BUS_LOCATION_NAMES.has(location)
  )
}

function getVerifiedNonTfLContactlessBusFare(leg) {
  const mode = String(
    leg?.mode?.name || leg?.mode?.id || ''
  ).toLowerCase()

  if (mode !== 'bus') return null

  const routeNumber = getBusRouteNumber(leg)

  const threePoundRoute =
    VERIFIED_NON_TFL_CONTACTLESS_BUS_ROUTES[routeNumber] || null

  const fourPoundRoute =
    VERIFIED_FOUR_POUND_CONTACTLESS_BUS_ROUTES[routeNumber] || null

  const configuredRoute = fourPoundRoute || threePoundRoute
  if (!configuredRoute) return null

  const locationTerms = (configuredRoute.locations || [])
    .map(normaliseNonTfLBusLocation)
    .filter(Boolean)

  if (locationTerms.length === 0) return null

  const matchedLocation = getNonTfLBusLocationTexts(leg).some(location =>
    locationTerms.some(term => location.includes(term))
  )

  if (!matchedLocation) return null

  return {
    routeNumber,
    farePence: fourPoundRoute
      ? VERIFIED_NON_TFL_CONTACTLESS_BUS_FARE_PENCE_FOUR_POUND
      : VERIFIED_NON_TFL_CONTACTLESS_BUS_FARE_PENCE_DECEMBER_2026,
  }
}

function getVerifiedFlatFarePillLabelForLeg(leg) {
  // The pill belongs on an individual verified external bus leg, not on the
  // entire journey. This safely returns nothing for TfL buses, trains,
  // walking, coaches, unknown external buses, and the Luton DART.
  const verifiedFare = getVerifiedNonTfLContactlessBusFare(leg)

  if (!verifiedFare) return null

  return `£${verifiedFare.farePence / 100}`
}

// ─────────────────────────────────────────────
// HELPER — Detect non-TfL bus/coach services
// ─────────────────────────────────────────────
function isNonTfLBusLeg(leg) {
  const mode = String(leg?.mode?.name || '').toLowerCase()
  const id = String(leg?.mode?.id || '').toLowerCase()
  const isBus = mode === 'bus' || id === 'bus'

  if (isCoachLeg(leg)) return true

  // The broad exact-location list identifies unpriced external buses. The
  // much narrower configured number-plus-location rule identifies verified
  // priced external buses. Neither is evaluated for a non-bus transit leg.
  return isBus && (
    hasKnownNonTfLBusLocation(leg) ||
    Boolean(getVerifiedNonTfLContactlessBusFare(leg))
  )
}

// ─────────────────────────────────────────────
// HELPER — Check if a leg is a through fare mode
// (tube, rail, DLR, overground, elizabeth)
// ─────────────────────────────────────────────
function isThroughFareMode(leg) {
  if (isLutonAirportDartLeg(leg)) return false

  const mode = leg.mode?.name
  return [
    'tube',
    'national-rail',
    'dlr',
    'overground',
    'elizabeth-line',
    'elizabeth',
  ].includes(mode)
}

// ─────────────────────────────────────────────
// HELPER — Get off peak PAYG fare from fares data
// ─────────────────────────────────────────────
// ─────────────────────────────────────────────
// HELPER — Zone 1 interchange stations
// that trigger higher fares
// ─────────────────────────────────────────────
const ZONE1_INTERCHANGE_STATIONS = [
  'blackfriars',
  'cannon street',
  'charing cross',
  'london bridge',
  'victoria',
  'waterloo',
  'waterloo east',
  'city thameslink',
  'farringdon',
  'city',
  'bank',
  'moorgate',
  'liverpool street',
  'paddington',
  'london paddington',
  'kings cross',
  "king's cross",
  'euston',
  'st pancras',
]

// ── Check for cheaper non-default fare ──
// Only apply if the journey genuinely avoids Zone 1
// Some journeys pass through Zone 1 stations that also appear
// in "Avoiding Zone 1" route descriptions — these should use default fare
const ZONE1_STATIONS = [
  'aldgate', 'aldgate east', 'angel', 'baker street', 'bank',
  'barbican', 'blackfriars', 'bond street', 'cannon street',
  'chancery lane', 'charing cross', 'city thameslink',
  'embankment', 'euston', 'euston square',
  'farringdon', 'fenchurch street', 'gloucester road',
  'goodge street', 'great portland street', 'green park',
  'holborn', 'hyde park corner',
  'king\'s cross', 'kings cross', 'knightsbridge',
  'lambeth north', 'lancaster gate', 'leicester square',
  'liverpool street', 'london bridge', 'mansion house',
  'marble arch', 'marylebone', 'monument', 'moorgate',
  'old street', 'oxford circus', 'paddington', 'pimlico',
  'queensway', 'regent\'s park', 'russell square',
  'st james\'s park', 'st paul\'s', 'southwark',
  'temple', 'tottenham court road', 'tower gateway',
  'tower hill', 'vauxhall', 'victoria', 'warren street',
  'waterloo', 'westminster',
]

// ─────────────────────────────────────────────
// HELPER — Stations where fares are contactless-only
// These are typically outer London and National Rail
// stations beyond the Oyster PAYG boundary
// ─────────────────────────────────────────────
const CONTACTLESS_ONLY_STATIONS = [
  // ── National Rail outer stations ──
  'reading','twyford', 'henley-on-thames', 'shiplake', 'wargrave','maidenhead', 'marlow', 'bourne end', 'cookham', 'furze platt',
  'taplow','burnham', 'slough', 'windsor & eton central','iver','langley',
  'shoeburyness','thorpe bay','southend east','southend central','westcliff', 'chalkwell','leigh-on-sea','benfleet','pitsea',
  'basildon','laindon','west horndon','stanford-le-hope','east tilbury','tilbury town','grays',
  'stansted airport','stansted mountfitchet','bishops stortford','sawbridgeworth','harlow mill','harlow town','roydon','witham',
  'hatfield peverel','beaulieu park','chelmsford','ingatestone','billericay','wickford','rayleigh','hockley','rochford','southend airport','prittlewell','southend victoria',
  'st albans city','harpenden', 'luton airport parkway', 'luton airport','luton', 'harlington','leagrave',
  'Baldock', 'Hitchin', 'Knebworth', 'Letchworth Garden City', 'Stevenage',
  'Watton-at-Stone', 'Welwyn North', 'Welwyn Garden City', 'Hatfield', 'Potters Bar', 'Welham Green', 'Brookmans Park',
  'Ashtead', 'Leatherhead', 'Box Hill & Westhumble','Dorking',
  'Dormans','East Grinstead', 'Hurst Green','Lingfield', 'Oxted', 'Woldingham',
  'Reigate',
  'Dunton Green', 'Sevenoaks', 'Bat & Ball', 'Otford', 'Shoreham', 'Eynsford',
  'Kempton Park', 'Sunbury', 'Upper Halliford', 'Shepperton', 'Staines', 'Ashford (Surrey)', 'Egham', 'Virginia Water', 
  'Wraysbury', 'Sunnymeads', 'Datchet', 'Windsor & Eton Riverside',
  'Denham', 'Denham Golf Club', 'Gerrards Cross', 'Seer Green & Jordans', 'Beaconsfield', 'High Wycombe', 'Saunderton', 'Princes Risborough', 'Monks Risborough', 'Great Missenden', 'Little Kimble', 'Wendover', 'Aylesbury Vale Parkway', 'Aylesbury', 'Stoke Mandeville',
  'Watford North', 'Garston (Herts)', 'Bricket Wood', 'How Wood (Herts)', 'Park Street', 'St Albans Abbey', 
  'Kings Langley', 'Apsley', 'Hemel Hempstead', 'Berkhamsted', 'Tring', 'Cheddington', 'Leighton Buzzard', 'Bletchley'
]

function journeyRequiresContactless(journey) {
  if (!journey || !journey.legs) return false

  const nonWalkingLegs = journey.legs.filter(l => l.mode?.name !== 'walking')
  if (nonWalkingLegs.length === 0) return false

  const firstLeg = nonWalkingLegs[0]
  const lastLeg = nonWalkingLegs[nonWalkingLegs.length - 1]

  const origin = cleanStationName(
    firstLeg.departurePoint?.commonName || ''
  ).toLowerCase().trim()

  const destination = cleanStationName(
    lastLeg.arrivalPoint?.commonName || ''
  ).toLowerCase().trim()

  const normalisedContactlessOnly = CONTACTLESS_ONLY_STATIONS.map(station =>
    String(station || '').toLowerCase().trim()
  )

  const originMatch = normalisedContactlessOnly.find(station => station === origin) || null
  const destinationMatch = normalisedContactlessOnly.find(station => station === destination) || null

  return Boolean(originMatch || destinationMatch)
}

function journeyPassesThroughZone1(normalisedStations) {
  return normalisedStations.some(station =>
    ZONE1_STATIONS.some(z1 =>
      station.includes(z1) || z1.includes(station)
    )
  )
}

function fareRequiresZone1Avoidance(routeDescription) {
  // Covers wording including “Avoiding Zone 1”, “Avoiding Zone 2”,
  // and “Avoiding Zones 1 and 2”. Until a Zone 2 station list is added,
  // every avoidance fare is conservatively checked against known Zone 1
  // calling points.
  return /\bavoiding\s+zones?\b/i.test(String(routeDescription || ''))
}

// ─────────────────────────────────────────────
// NEW — Detect the "Changing between National Rail and London
// Underground at X (or Y or Z...)" fare family by wording. Shared by both
// fare-matching paths below so a single definition covers all four phrasing
// variants already used elsewhere in the file (findHigherModalChangeFare /
// findHigherNrLuChangeFare).
// ─────────────────────────────────────────────
function isNrLuModalChangeFareDescription(routeDescription) {
  const desc = String(routeDescription || '').toLowerCase()
  return (
    desc.includes('changing between london underground and national rail at') ||
    desc.includes('changing between national rail and london underground at') ||
    desc.includes('travelling on london underground and national rail in zone 1 changing at') ||
    desc.includes('travelling on national rail and london underground in zone 1 changing at')
  )
}

// ─────────────────────────────────────────────
// NEW — A "changing between..." fare row names one or more stations
// (e.g. "...at Elephant & Castle (or Battersea Park or Vauxhall)"). That
// wording is only actually true for THIS journey if a real National
// Rail ↔ Underground interchange happened at one of those named stations —
// not merely because the station's name appears somewhere in the journey's
// calling points (a train can call at a station without anyone changing
// mode there). `hasModalChangeAt` checks real leg departure/arrival points,
// so this reuses it rather than the crude substring matching that was
// previously relied on for this fare family.
// ─────────────────────────────────────────────
function nrLuChangeFareIsGenuinelyTriggered(routeDescription, normalisedStations, legs) {
  const desc = String(routeDescription || '').toLowerCase()
  return (normalisedStations || []).some(station => {
    if (!station || !desc.includes(station)) return false
    return hasModalChangeAt(station, legs)
  })
}

// ─────────────────────────────────────────────
// HELPER — Detect a fare row that REQUIRES Zone 1
// (e.g. "Via Zone 1", "Zone 1 / London Terminals").
// This is the positive counterpart to fareRequiresZone1Avoidance.
// These fares are common on contactless-only (outer) stations and can
// be MORE expensive than the default route — when the journey genuinely
// passes through Zone 1 (checked via the existing
// journeyPassesThroughZone1 helper against the journey's stations), this
// fare must be used instead of the default fare.
// ─────────────────────────────────────────────
function fareRequiresZone1Usage(routeDescription) {
  const desc = String(routeDescription || '')
  if (!desc) return false

  const lower = desc.toLowerCase()

  // Already handled by their own dedicated modal-change-specific logic —
  // do not double-handle here based on generic "zone 1" wording alone.
  const isNrLuChangeFare =
    lower.includes('changing between london underground and national rail at') ||
    lower.includes('changing between national rail and london underground at') ||
    lower.includes('travelling on london underground and national rail in zone 1 changing at') ||
    lower.includes('travelling on national rail and london underground in zone 1 changing at')
  if (isNrLuChangeFare) return false

  // "Avoiding Zone X" fares are the negative counterpart — never
  // treat them as requiring Zone 1.
  if (fareRequiresZone1Avoidance(desc)) return false

  return /\bzone\s*1\b/i.test(lower) || /\blondon\s+terminals\b/i.test(lower)
}

function getCorrectPAYGFare(faresData, interchangeStations, allExtractedFares = [], legs = [], isPeak = false) {
  const normalisedStations = interchangeStations.map(s =>
    cleanStationName(s).toLowerCase()
  )

  console.log('Checking fare for interchanges:', normalisedStations)

  const fareRows = []

  faresData.forEach(section => {
    section.rows?.forEach(row => {
      console.log('Raw row in getCorrectPAYGFare:', {
        routeDescription: row.routeDescription,
        tickets: row.ticketsAvailable?.map(t => ({
          ticketType: t.ticketType?.type,
          ticketTime: t.ticketTime?.type,
          cost: t.cost,
        }))
      })

      const ticket = isPeak
        ? row.ticketsAvailable?.find(t =>
            t.ticketType?.type === 'Pay as you go' &&
            t.ticketTime?.type?.trim() === 'Peak'
          ) || row.ticketsAvailable?.find(t =>
            t.ticketType?.type === 'Pay as you go' &&
            t.ticketTime?.type?.trim() === 'Off Peak'
          ) || row.ticketsAvailable?.find(t =>
            t.ticketType?.type === 'Pay as you go' &&
            t.ticketTime?.type?.trim() === 'Anytime'
          )
        : row.ticketsAvailable?.find(t =>
            t.ticketType?.type === 'Pay as you go' &&
            t.ticketTime?.type?.trim() === 'Off Peak'
          ) || row.ticketsAvailable?.find(t =>
            t.ticketType?.type === 'Pay as you go' &&
            t.ticketTime?.type?.trim() === 'Anytime'
          )

      if (!ticket) return

      fareRows.push({
        routeDescription: row.routeDescription || '',
        cost: Math.round(parseFloat(ticket.cost) * 100),
        isDefault: row.routeDescription?.toLowerCase().includes('default'),
      })
    })
  })

  console.log('All fare rows:', fareRows)
  console.log('getCorrectPAYGFare debug:', {
    isPeak,
    fareRows: fareRows.map(r => ({ desc: r.routeDescription, cost: r.cost, isDefault: r.isDefault })),
    normalisedStations,
  })

  const defaultCost = fareRows.find(r => r.isDefault)?.cost || null

    // ── Check for higher fare triggered by modal change ──
    const findHigherModalChangeFare = (rows) => {
      for (const row of rows) {
        if (!row || row.isDefault) continue

        const desc = String(row.routeDescription || '').toLowerCase()

        // Only consider NR/LU change fare families here
        const isNrLuChangeFare =
          desc.includes('changing between london underground and national rail at') ||
          desc.includes('changing between national rail and london underground at') ||
          desc.includes('travelling on london underground and national rail in zone 1 changing at') ||
          desc.includes('travelling on national rail and london underground in zone 1 changing at')

        if (!isNrLuChangeFare) continue

        const triggersThisFare = normalisedStations.some(station => {
          if (!desc.includes(station)) return false
          return hasModalChangeAt(station, legs)
        })

        if (triggersThisFare && row.cost > (defaultCost || 0)) {
          return row
        }
      }

      return null
    }

    const segmentUsesZone1 = journeyPassesThroughZone1(normalisedStations)

    const higherLocalFare = findHigherModalChangeFare(fareRows)
    if (higherLocalFare) {
      console.log(
        'Higher fare triggered by modal change (local fare rows):',
        higherLocalFare.routeDescription,
        formatFare(higherLocalFare.cost)
      )
      return higherLocalFare.cost
    }

    // Fallback: sometimes grouped/local fareRows omit the higher NR/LU change row
    const higherExtractedFare = findHigherModalChangeFare(
      (allExtractedFares || []).filter((fare) =>
        fare.ticketTime === (isPeak ? 'Peak' : 'Off Peak')
      )
    )

    if (higherExtractedFare) {
      console.log(
        'Higher fare triggered by modal change (extracted fares fallback):',
        higherExtractedFare.routeDescription,
        formatFare(higherExtractedFare.cost)
      )
      return higherExtractedFare.cost
    }

    // ── Check for a fare that REQUIRES Zone 1 ──
    // e.g. "Via Zone 1", "Zone 1 / London Terminals". Common on
    // contactless-only (outer) stations, and can cost MORE than the
    // default fare. If the journey genuinely passes through Zone 1
    // (per the existing journeyPassesThroughZone1 station check), the
    // default fare must not be used — this fare applies instead,
    // regardless of whether it is higher or lower than default.
    if (segmentUsesZone1) {
      const zone1RequiredRow =
        fareRows.find(row => !row.isDefault && fareRequiresZone1Usage(row.routeDescription)) ||
        (allExtractedFares || [])
          .filter(fare => fare.ticketTime === (isPeak ? 'Peak' : 'Off Peak'))
          .find(fare => fareRequiresZone1Usage(fare.routeDescription))

      if (zone1RequiredRow) {
        console.log(
          'Zone 1 required fare (journey passes through Zone 1):',
          zone1RequiredRow.routeDescription,
          formatFare(zone1RequiredRow.cost)
        )
        return zone1RequiredRow.cost
      }
    }

    const cheaperRows = fareRows.filter(row => {
    if (row.isDefault || !defaultCost || row.cost >= defaultCost) {
      return false
    }

    const invalidAvoidanceFare =
      fareRequiresZone1Avoidance(row.routeDescription) &&
      segmentUsesZone1

    if (invalidAvoidanceFare) {
      console.log(
        'Rejecting avoidance fare because this fare segment passes Zone 1:',
        row.routeDescription
      )
      return false
    }

    // ── NEW — reject an NR/LU "changing between..." fare row unless a
    // genuine modal change happened at one of its named stations. Without
    // this, a station the train merely calls at (with nobody interchanging
    // there) could falsely satisfy the wording and undercharge the fare.
    const isUnverifiedNrLuChangeFare =
      isNrLuModalChangeFareDescription(row.routeDescription) &&
      !nrLuChangeFareIsGenuinelyTriggered(row.routeDescription, normalisedStations, legs)

    if (isUnverifiedNrLuChangeFare) {
      console.log(
        'Rejecting NR/LU change fare — named station is only a calling point, not a genuine interchange:',
        row.routeDescription
      )
      return false
    }

    return true
  })

  if (cheaperRows.length > 0) {
    const scoredRows = cheaperRows.map(row => {
      const desc = row.routeDescription.toLowerCase()

      const descStations = desc
        .split(/\bvia\b|\bor\b|\band\b|\/|\(|\)|,/)
        .map(s => s.trim())
        .filter(s => s.length > 2)

      const score = descStations.reduce((total, descStation) => {
        const matched = normalisedStations.some(station =>
          station.includes(descStation) || descStation.includes(station)
        )
        return total + (matched ? 1 : 0)
      }, 0)

      return { row, score }
    })

    const bestMatch = scoredRows
      .filter(item => item.score > 0)
      .sort((left, right) =>
        right.score - left.score || left.row.cost - right.row.cost
      )[0]

    if (bestMatch) {
      console.log(
        'Cheaper route-matched fare (score:', bestMatch.score, '):',
        bestMatch.row.routeDescription,
        formatFare(bestMatch.row.cost)
      )
      return bestMatch.row.cost
    }
  }

  // ── Check validator station cheaper fare from global extracted fares ──
  const departureForSegment =
  legs.find(l => l.mode?.name !== 'walking')?.departureTime || null

const validatorMatch = matchFareFromExtracted(
  allExtractedFares,
  interchangeStations,
  departureForSegment,
  legs
)
  if (validatorMatch && defaultCost && validatorMatch < defaultCost) {
    console.log('Cheaper validator fare:', formatFare(validatorMatch))
    return validatorMatch
  }

  if (defaultCost) {
    console.log('Using default fare:', formatFare(defaultCost))
    return defaultCost
  }

  const sorted = fareRows.sort((a, b) => a.cost - b.cost)
  return sorted[0]?.cost || null
}

// ─────────────────────────────────────────────
// HELPER — Check if a walking leg is an OSI
// (Out of Station Interchange)
// Uses a predefined list of known OSI pairs
// ─────────────────────────────────────────────
function isOSIWalk(leg, index = -1, legs = []) {
  if (leg.mode?.name !== 'walking') return false
  if (!Array.isArray(legs) || index < 0 || index >= legs.length) return false

  // OSI only valid in the middle of a journey
  if (index === 0 || index === legs.length - 1) return false

  const fromName = cleanStationName(
    leg.departurePoint?.commonName || ''
  ).toLowerCase()
  const toName = cleanStationName(
    leg.arrivalPoint?.commonName || ''
  ).toLowerCase()

  console.log('Checking OSI walk:', fromName, '→', toName)

  const isOSI = osiData.osiPairs.some(pair => {
    const s1 = pair.station1.toLowerCase()
    const s2 = pair.station2.toLowerCase()

    return (
      (fromName.includes(s1) && toName.includes(s2)) ||
      (fromName.includes(s2) && toName.includes(s1))
    )
  })

  if (isOSI) {
    console.log('OSI detected:', fromName, '→', toName)
  }

  return isOSI
}

// ─────────────────────────────────────────────
// HELPER — Find the best fare from allExtractedFares
// by checking if the journey passes through any
// validator stations listed in the fare data
// ─────────────────────────────────────────────
function matchFareFromExtracted(allExtractedFares, interchangeStations, departureTime = null, legs = []) {
  if (!allExtractedFares || allExtractedFares.length === 0) return null

  const normalisedStations = interchangeStations.map(s =>
    cleanStationName(s).toLowerCase()
  )

  // Build full list of all stations the journey passes through
  const allJourneyStations = [
    ...normalisedStations,
    ...legs.flatMap(leg => [
      cleanStationName(leg.departurePoint?.commonName || '').toLowerCase(),
      cleanStationName(leg.arrivalPoint?.commonName || '').toLowerCase(),
      ...(leg.path?.stopPoints || []).map(s =>
        cleanStationName(s.name || '').toLowerCase()
      ),
    ])
  ].filter(Boolean)

  const journeyUsesZone1 = journeyPassesThroughZone1(allJourneyStations)

  console.log('Matching fare for stations:', normalisedStations, 'departureTime:', departureTime)

  const journeyHasTube = legs.some(l => {
    const mode = l.mode?.name?.toLowerCase() || ''
    return [
      'tube', 'dlr', 'overground', 'elizabeth-line',
      'elizabeth', 'windrush', 'lioness', 'mildmay',
      'weaver', 'suffragette', 'liberty'
    ].includes(mode)
  })

  const journeyPassesThrough = (stationName) =>
    allJourneyStations.some(s =>
      s.includes(stationName) || stationName.includes(s)
    )

    const matchedFares = allExtractedFares.filter(fare => {
    if (
      fareRequiresZone1Avoidance(fare.routeDescription) &&
      journeyUsesZone1
    ) {
      return false
    }

    // ── NEW — same genuine-interchange guard as getCorrectPAYGFare. Applied
    // before the validator/waypoint checks below so neither can accept this
    // fare family based on a station that was merely called at, rather than
    // actually changed at.
    if (
      isNrLuModalChangeFareDescription(fare.routeDescription) &&
      !nrLuChangeFareIsGenuinelyTriggered(fare.routeDescription, normalisedStations, legs)
    ) {
      return false
    }

    if (!journeyHasTube) {
      const desc = String(fare.routeDescription || '').toLowerCase()
      if (
        desc.includes('london underground') ||
        desc.includes('underground') ||
        desc.includes('changing between national rail and london')
      ) {
        return false
      }
    }

    const checkRouteWaypoints = (desc) => {
      const viaIndex = desc.indexOf('via')
      if (viaIndex === -1) return null

      const waypointsSection = desc
        .substring(viaIndex + 3)
        .replace(/\(/g, '')
        .replace(/\)/g, '')

      const waypointGroups = waypointsSection
        .split(/,\s*|\s+and\s+/)
        .map(group => group.trim())
        .filter(g => g.length > 2)

      if (waypointGroups.length === 0) return null

      return waypointGroups.every(group => {
        const alternatives = group
          .split(/\s+or\s+/)
          .map(s => s.trim())
          .filter(Boolean)

        return alternatives.some(alt => journeyPassesThrough(alt))
      })
    }

    if (fare.validatorInformation) {
      const validators = fare.validatorInformation
        .toLowerCase()
        .split(/\s+or\s+|\s+and\s+|\/|,\s*/)
        .map(v => v.trim())
        .filter(Boolean)

      const validatorMatch = validators.some(validator =>
        normalisedStations.some(station =>
          station.includes(validator) || validator.includes(station)
        )
      )

      if (validatorMatch) {
        if (fare.routeDescription) {
          const waypointsOk = checkRouteWaypoints(
            fare.routeDescription.toLowerCase()
          )
          if (waypointsOk === null || waypointsOk === true) return true
          return false
        }
        return true
      }
    }

    if (fare.routeDescription) {
      const waypointsOk = checkRouteWaypoints(
        fare.routeDescription.toLowerCase()
      )
      if (waypointsOk === true) return true
    }

    return false
  })

  console.log('Matched fares:', matchedFares)

  if (matchedFares.length === 0) return null

  // Group matched fares by route+validator, then choose applicable row per group
  const grouped = new Map()
  matchedFares.forEach(fare => {
    const key = [
      String(fare.routeDescription || '').trim().toLowerCase(),
      String(fare.validatorInformation || '').trim().toLowerCase(),
    ].join('|')

    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key).push(fare)
  })

  const applicableRows = [...grouped.values()]
    .map(group => chooseApplicableFareRowForMatchedSet(group, departureTime))
    .filter(Boolean)

  if (applicableRows.length === 0) return null

  return applicableRows.sort((a, b) => a.cost - b.cost)[0].cost
}

function seedJourneyLiveRailLoading(journey) {
  if (!journey?.legs) return journey

  return {
    ...journey,
    legs: journey.legs.map(leg => {
      if (!isDarwinEligibleLeg(leg) || isRailReplacementBusLeg(leg) || isLutonAirportDartLeg(leg)) {
        return leg
      }

      return {
        ...leg,
        liveRail: leg.liveRail?.status
          ? leg.liveRail
          : { status: 'loading' },
      }
    }),
  }
}

function ensureJourneyLiveRailTerminalStatuses(journey) {
  if (!journey?.legs) return journey

  return {
    ...journey,
    legs: journey.legs.map(leg => {
      if (!isDarwinEligibleLeg(leg) || isRailReplacementBusLeg(leg) || isLutonAirportDartLeg(leg)) {
        return leg.liveRail?.status
          ? leg
          : { ...leg, liveRail: { status: 'ineligible' } }
      }

      const status = leg.liveRail?.status || null

      // `loading` is only a temporary seeded UI state.
      // Once enrichment has finished, any still-loading Darwin leg must be
      // converted to a terminal non-match so the UI stops showing a spinner.
      if (status === 'matched' || status === 'unmatched') {
        return leg
      }

      return {
        ...leg,
        liveRail: {
          ...leg.liveRail,
          status: 'unmatched',
        },
      }
    }),
  }
}

// ─────────────────────────────────────────────
// HELPER — Check if journey involves
// Woolwich Arsenal DLR specifically
// ─────────────────────────────────────────────
function isWoolwichDLRJourney(journey) {
  const nonWalkingLegs = journey.legs.filter(l => l.mode?.name !== 'walking')
  if (nonWalkingLegs.length === 0) return false

  const firstLeg = nonWalkingLegs[0]
  const lastLeg = nonWalkingLegs[nonWalkingLegs.length - 1]

  const isDLRWoolwich = (leg, isDepart) => {
    const mode = leg.mode?.name?.toLowerCase()
    const station = cleanStationName(
      isDepart
        ? leg.departurePoint?.commonName || ''
        : leg.arrivalPoint?.commonName || ''
    ).toLowerCase()
    return mode === 'dlr' && station === 'woolwich arsenal'
  }

  return (
    isDLRWoolwich(firstLeg, true) ||   // departs from Woolwich Arsenal DLR
    isDLRWoolwich(lastLeg, false)       // arrives at Woolwich Arsenal DLR
  )
}

// ─────────────────────────────────────────────
// HELPER — Check if journey changes mode
// at a specific station
// Only returns true if changing between
// National Rail and Tube/DLR/Underground
// ─────────────────────────────────────────────
function hasModalChangeAt(stationName, legs) {
  const stationLower = stationName.toLowerCase()

  // Find which legs arrive/depart at this station
  const arrivingLegs = legs.filter(leg =>
    cleanStationName(
      leg.arrivalPoint?.commonName || ''
    ).toLowerCase().includes(stationLower)
  )

  const departingLegs = legs.filter(leg =>
    cleanStationName(
      leg.departurePoint?.commonName || ''
    ).toLowerCase().includes(stationLower)
  )

  if (arrivingLegs.length === 0 || departingLegs.length === 0) return false

  const nationalRailModes = [
    'national-rail', 'thameslink', 'southeastern', 'west-midlands-trains', 'lnr & wmr',
    'southern', 'c2c', 'great northern', 'london north eastern railway', 'lumo', 'avanti west coast',
    'south western railway', 'chiltern railways', 'east midlands railway', 'crosscountry',
    'great western railway', 'gatwick express', 'heathrow express', 'greater anglia'
  ]

  const tubeModes = [
    'tube', 'dlr', 'overground', 'elizabeth-line', 'jubilee', 'waterloo & city', 'central',
    'elizabeth', 'windrush', 'lioness', 'mildmay', 'northern', 'bakerloo',
    'weaver', 'suffragette', 'liberty', 'piccadilly', 'victoria', 'circle', 'hammersmith & city', 'district', 'metropolitan'
  ]

  const arrivingModes = arrivingLegs.map(l => l.mode?.name?.toLowerCase() || '')
  const departingModes = departingLegs.map(l => l.mode?.name?.toLowerCase() || '')
  const allModesAtStation = [...arrivingModes, ...departingModes]

  const hasNationalRail = allModesAtStation.some(m =>
    nationalRailModes.includes(m)
  )
  const hasTube = allModesAtStation.some(m =>
    tubeModes.includes(m)
  )

  console.log('Modal change check at', stationName, ':', {
    arrivingModes,
    departingModes,
    hasNationalRail,
    hasTube,
    isModalChange: hasNationalRail && hasTube,
  })

  // ── Guard — if all modes are national rail variants, not a modal change ──
  // Changing between NR operators at the same station is not a modal change
  const allNationalRail = allModesAtStation.every(m =>
    nationalRailModes.includes(m)
  )
  if (allNationalRail) return false

  // Only a modal change if switching between national rail and tube
  return hasNationalRail && hasTube
}

// ─────────────────────────────────────────────
// HELPER — Check if a departure time is peak
// Prefer the fare API's explicit validity window when available.
// ─────────────────────────────────────────────
function parseFareTime(value) {
  const compactTime = String(value).match(/\b(\d{3,4})\b/)
  if (compactTime) {
    const digits = compactTime[1].padStart(4, '0')
    return Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2))
  }

  const clockTime = String(value).match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i)
  if (!clockTime) return null

  let hours = Number(clockTime[1])
  const minutes = Number(clockTime[2] || 0)
  const meridiem = clockTime[3]?.toLowerCase()
  if (meridiem === 'pm' && hours < 12) hours += 12
  if (meridiem === 'am' && hours === 12) hours = 0
  if (hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

function isPeakTime(isoString, extractedFares = []) {
  if (!isoString) return false
  const date = new Date(isoString)
  const day = date.getDay() // 0 = Sunday, 6 = Saturday
  const hours = date.getHours()
  const mins = date.getMinutes()
  const totalMins = hours * 60 + mins

  const fallbackPeak = day !== 0 && day !== 6 && (
    (totalMins >= 390 && totalMins < 570) ||
    (totalMins >= 960 && totalMins < 1140)
  )

  const defaultPeakDescriptions = extractedFares
    .filter(fare =>
      fare.ticketTime === 'Peak' &&
      String(fare.routeDescription || '').toLowerCase().includes('default')
    )
    .map(fare => fare.peakTimeDescription)
    .filter(Boolean)

  const peakDescriptions = defaultPeakDescriptions.length > 0
    ? defaultPeakDescriptions
    : extractedFares
        .filter(fare => fare.ticketTime === 'Peak')
        .map(fare => fare.peakTimeDescription)
        .filter(Boolean)

  const explicitWindows = peakDescriptions
    .map(description => {
      const times = [...String(description).matchAll(
        /\b(?:\d{1,2}:?\d{2}|\d{1,2}\s*(?:am|pm))\b/gi
      )].map(match => parseFareTime(match[0]))
      if (times.length < 2) return null

      const isWeekdayOnly = /monday\s*(?:to|-|–)\s*friday|weekdays?/i.test(description)
      if (isWeekdayOnly && (day === 0 || day === 6)) return false

      return times.some((start, index) => {
        const end = times[index + 1]
        return index % 2 === 0 && end != null &&
          totalMins >= start && totalMins < end
      })
    })
    .filter(result => result !== null)

  return explicitWindows.length > 0
    ? explicitWindows.some(Boolean)
    : fallbackPeak
}

function getJourneyDepartureMinutes(isoString) {
  if (!isoString) return null
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return null
  return date.getHours() * 60 + date.getMinutes()
}

function descriptionImpliesWeekdayOnly(text) {
  return /monday\s*(?:to|-|–)\s*friday|weekdays?/i.test(String(text || ''))
}

function extractFareValidityWindows(description) {
  const text = String(description || '')
  const times = [...text.matchAll(/\b(?:\d{1,2}:?\d{2}|\d{1,2}\s*(?:am|pm))\b/gi)]
    .map(match => parseFareTime(match[0]))
    .filter(value => value != null)

  const windows = []
  for (let i = 0; i + 1 < times.length; i += 2) {
    windows.push({
      start: times[i],
      end: times[i + 1],
    })
  }

  return {
    weekdayOnly: descriptionImpliesWeekdayOnly(text),
    windows,
  }
}

function timeFallsWithinWindow(totalMins, start, end) {
  if (totalMins == null || start == null || end == null) return false

  if (start <= end) {
    return totalMins >= start && totalMins < end
  }

  // Overnight fallback
  return totalMins >= start || totalMins < end
}

function isWithinBroadPeakCandidateWindow(isoString) {
  if (!isoString) return false
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return false

  const day = date.getDay()
  if (day === 0 || day === 6) return false

  const totalMins = getJourneyDepartureMinutes(isoString)
  if (totalMins == null) return false

  return (
    (totalMins >= 390 && totalMins < 570) ||
    (totalMins >= 960 && totalMins < 1140)
  )
}

function journeyMatchesFareTimeDescription(isoString, description) {
  if (!isoString) return false
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return false

  const { weekdayOnly, windows } = extractFareValidityWindows(description)

  if (weekdayOnly) {
    const day = date.getDay()
    if (day === 0 || day === 6) return false
  }

  if (windows.length === 0) {
    return false
  }

  const totalMins = getJourneyDepartureMinutes(isoString)
  return windows.some(window =>
    timeFallsWithinWindow(totalMins, window.start, window.end)
  )
}

function chooseApplicablePinkFareRow(fares, routeDescription, departureTime) {
  const sameRouteRows = (fares || []).filter(fare =>
    String(fare.routeDescription || '').trim().toLowerCase() ===
    String(routeDescription || '').trim().toLowerCase()
  )

  if (sameRouteRows.length === 0) return null
  if (sameRouteRows.length === 1) return sameRouteRows[0]

  const peakRow = sameRouteRows.find(fare => fare.ticketTime === 'Peak') || null
  const offPeakRow = sameRouteRows.find(fare => fare.ticketTime === 'Off Peak') || null
  const anytimeRow = sameRouteRows.find(fare => fare.ticketTime === 'Anytime') || null

  // If the journey is outside the only realistic peak candidate bands,
  // do not treat it as peak unless there is only a single row.
  if (!isWithinBroadPeakCandidateWindow(departureTime)) {
    return offPeakRow || anytimeRow || peakRow || sameRouteRows[0]
  }

  if (peakRow && journeyMatchesFareTimeDescription(departureTime, peakRow.peakTimeDescription)) {
    return peakRow
  }

  return offPeakRow || anytimeRow || peakRow || sameRouteRows[0]
}

function getPeakDescriptionsFromFareRows(fares = []) {
  return (fares || [])
    .filter(fare => fare && fare.ticketTime === 'Peak')
    .map(fare => fare.peakTimeDescription)
    .filter(Boolean)
}

function stageShouldUsePeakFare(departureTime, faresForStage = []) {
  if (!departureTime) return false

  const stagePeakDescriptions = getPeakDescriptionsFromFareRows(faresForStage)

  // Prefer the actual stage's own peak validity wording when available.
  if (stagePeakDescriptions.length > 0) {
    return stagePeakDescriptions.some(description =>
      journeyMatchesFareTimeDescription(departureTime, description)
    )
  }

  // Fallback only when the stage's fare rows do not give explicit wording.
  // This is intentionally broad and safer than inheriting an off-peak result
  // from an earlier unrelated fare family.
  return isWithinBroadPeakCandidateWindow(departureTime)
}

function chooseApplicableFareRowForMatchedSet(fares, departureTime) {
  if (!Array.isArray(fares) || fares.length === 0) return null
  if (fares.length === 1) return fares[0]

  const peakRow =
    fares.find(f => f.ticketTime === 'Peak') || null
  const offPeakRow =
    fares.find(f => f.ticketTime === 'Off Peak') || null
  const anytimeRow =
    fares.find(f => f.ticketTime === 'Anytime') || null

  // If we're clearly outside broad peak windows, prefer off-peak/anytime.
  if (!isWithinBroadPeakCandidateWindow(departureTime)) {
    return offPeakRow || anytimeRow || peakRow || fares[0]
  }

  // If peak row explicitly says this departure is peak, use it.
  if (
    peakRow &&
    journeyMatchesFareTimeDescription(
      departureTime,
      peakRow.peakTimeDescription || peakRow.ticketTimeDescription || ''
    )
  ) {
    return peakRow
  }

  // Otherwise prefer off-peak, then anytime.
  return offPeakRow || anytimeRow || peakRow || fares[0]
}

function applyMatchedPinkFareToJourney(journey, matchedFare) {
  if (!journey || !matchedFare) return journey

  return {
    ...journey,
    fare: {
      ...(journey.fare || {}),
      totalCost: matchedFare.cost ?? null,
      crossedOutFare: null,
      faresMatch: true,
      calculated: true,
      validatorStation: matchedFare.validatorInformation || null,
      pinkReaderMatchedFare: matchedFare,
    },
  }
}

// ─────────────────────────────────────────────
// HELPER — Check if a through fare is valid
// by verifying the origin-destination pair
// exists in OSI data or is a direct connection
// ─────────────────────────────────────────────
function isThroughFareValid(fromStation, toStation, legs) {
  const fromClean = cleanStationName(fromStation).toLowerCase()
  const toClean = cleanStationName(toStation).toLowerCase()

  // Check if this pair exists in OSI data
  const isOSI = osiData.osiPairs.some(pair => {
    const s1 = pair.station1.toLowerCase()
    const s2 = pair.station2.toLowerCase()
    return (
      (fromClean.includes(s1) && toClean.includes(s2)) ||
      (fromClean.includes(s2) && toClean.includes(s1))
    )
  })

  if (isOSI) return true

  // Check if there's a direct through-fare leg connecting them
  // (no intermediate stations that would require separate charging)
  const directLeg = legs.find(leg => {
    const legFrom = cleanStationName(leg.departurePoint?.commonName || '').toLowerCase()
    const legTo = cleanStationName(leg.arrivalPoint?.commonName || '').toLowerCase()
    return (
      (legFrom.includes(fromClean) && legTo.includes(toClean)) ||
      (legFrom.includes(toClean) && legTo.includes(fromClean))
    )
  })

  return !!directLeg
}

// ─────────────────────────────────────────────
// HELPER — Calculate total fare for a journey
// by grouping legs into fare segments
//
// FIX: non-OSI walking legs are dropped from `relevantLegs` (as before),
// but the transit leg immediately AFTER a dropped non-OSI walk is now
// tagged with `_fareChainBreak: true`. This tells the through-fare
// grouping logic "the passenger tapped out here and tapped back in
// somewhere else — do NOT silently bridge this into the previous
// through-fare group." Without this, two genuinely separate PAYG
// journey stages (e.g. rail leg → walk between different stations →
// tube leg) could get merged into one fare lookup and massively
// undercharge (falls back to a generic "Default route" fare for the
// whole span instead of pricing each stage).
// ─────────────────────────────────────────────
async function calculateJourneyFare(journey, allExtractedFares = []) {
  const BUS_TRAM_FARE = 175
  const HOPPER_WINDOW_MS = 60 * 60 * 1000

  // ── Free Heathrow intra-terminal transfer ──
  if (isHeathrowFreeTransfer(journey)) {
    console.log('Heathrow free intra-terminal transfer — £0.00')
    return 0
  }

  // ── Rail replacement bus — fare unknown ──
  if (journey.legs.some(isRailReplacementBusLeg)) {
    console.log('Journey contains rail replacement bus leg — fare unknown')
    return null
  }

  // ── Unknown external bus/coach means the whole fare is unavailable ──
  const nonTfLBusLegs = journey.legs.filter(isNonTfLBusLeg)
  const hasUnknownNonTfLBus = nonTfLBusLegs.some(leg =>
    !getVerifiedNonTfLContactlessBusFare(leg)
  )

  // A configured route-number-plus-location service is the sole exception:
  // its independently verified contactless per-leg price is charged below.
  if (hasUnknownNonTfLBus) {
    console.log('Journey contains an unpriced non-TfL bus/coach — fare unknown')
    return null
  }

  // ── Bail out early if journey contains a river bus leg ──
  // River bus fares are not part of TfL PAYG — fare unknown
  const hasRiverBus = journey.legs.some(l => isRiverBusLeg(l))
  if (hasRiverBus) {
    console.log('Journey contains river bus leg — fare unknown')
    return null
  }

  const relevantLegs = []
  let pendingFareChainBreak = false

  journey.legs.forEach((l, idx) => {
    if (l.mode?.name === 'walking') {
      if (isOSIWalk(l, idx, journey.legs)) {
        relevantLegs.push(l)
      } else {
        pendingFareChainBreak = true
      }
      return
    }

    if (pendingFareChainBreak) {
      relevantLegs.push({ ...l, _fareChainBreak: true })
      pendingFareChainBreak = false
    } else {
      relevantLegs.push(l)
    }
  })

  const hasFareChainBreak = relevantLegs.some(l => l._fareChainBreak)

  // ── Out-of-zone Gatwick Express — no PAYG fare ──
  // GEX continues to Brighton which is outside contactless zone
  const hasOutOfZoneGEX = relevantLegs.some(l => isOutOfZoneGatwickExpressLeg(l))
  if (hasOutOfZoneGEX) {
    console.log('Out-of-zone Gatwick Express leg — no PAYG fare available')
    return null
  }

    const firstTransitLeg = relevantLegs.find(l => isThroughFareMode(l))

    console.log('Journey fare stage setup:', {
      firstTransitLegMode: firstTransitLeg?.mode?.name,
      firstTransitLegDeparture: firstTransitLeg?.departureTime,
      relevantLegModes: relevantLegs.map(l => ({
        mode: l.mode?.name,
        departure: l.departureTime,
        isThroughFare: isThroughFareMode(l),
      }))
    })

    const hasFlatFareLegs = relevantLegs.some(l => isFlatFareMode(l))
  const hasExpressLegs = relevantLegs.some(l =>
    isHeathrowExpressLeg(l) ||
    isGatwickExpressLeg(l) ||
    isSoutheasternHighSpeedLeg(l)
  )
  const hasLutonDartLegs = relevantLegs.some(l => isLutonAirportDartLeg(l))

  // FIX: also require `!hasFareChainBreak` — a journey with a non-OSI
  // walk in the middle (even with no bus/tram legs) must NOT be priced
  // as one single origin→destination through fare via the fast path.
    if (!hasFlatFareLegs && !hasExpressLegs && !hasFareChainBreak && !hasLutonDartLegs && allExtractedFares.length > 0) {
      console.log('Pure through fare journey — using allExtractedFares')

    console.log('All fares for matching:', allExtractedFares.map(f => ({
      cost: f.cost,
      routeDescription: f.routeDescription,
      validatorInformation: f.validatorInformation,
      ticketTime: f.ticketTime,
    })))

    const interchangeStations = []

    relevantLegs.forEach((leg, idx) => {
      if (leg.mode?.name === 'walking') return

      const prevLeg = relevantLegs[idx - 1]
      const isAfterOSI = prevLeg?.mode?.name === 'walking' &&
        isOSIWalk(prevLeg, idx - 1, relevantLegs)

      if (idx > 0 || isAfterOSI) {
        interchangeStations.push(leg.departurePoint?.commonName || '')
      }

      const nextLeg = relevantLegs[idx + 1]
      const isBeforeOSI = nextLeg?.mode?.name === 'walking' &&
        isOSIWalk(nextLeg, idx + 1, relevantLegs)

      if (idx < relevantLegs.length - 1 || isBeforeOSI) {
        interchangeStations.push(leg.arrivalPoint?.commonName || '')
      }
    })

    const cleanedInterchanges = interchangeStations
      .filter(Boolean)
      .map(s => cleanStationName(s).toLowerCase())

    console.log('Interchange stations for validator matching:', cleanedInterchanges)

    const nonWalkingLegs = relevantLegs.filter(l => l.mode?.name !== 'walking')

    const stageDepartureTime = nonWalkingLegs[0]?.departureTime || firstTransitLeg?.departureTime || null
    const stagePeak = stageShouldUsePeakFare(stageDepartureTime, allExtractedFares)

    console.log('Pure through fare peak determination:', {
      stageDepartureTime,
      stagePeak,
      faresConsidered: allExtractedFares.map(f => ({
        routeDescription: f.routeDescription,
        ticketTime: f.ticketTime,
        peakTimeDescription: f.peakTimeDescription,
      })),
    })

    const findHigherNrLuChangeFare = () => {
      const relevant = allExtractedFares.filter(f =>
        f.ticketTime === (stagePeak ? 'Peak' : 'Off Peak')
      )

      for (const fare of relevant) {
        const desc = String(fare.routeDescription || '').toLowerCase()

        const isNrLuChangeFare =
          desc.includes('changing between london underground and national rail at') ||
          desc.includes('changing between national rail and london underground at') ||
          desc.includes('travelling on london underground and national rail in zone 1 changing at') ||
          desc.includes('travelling on national rail and london underground in zone 1 changing at')

        if (!isNrLuChangeFare) continue

        const triggerStations = [
          'blackfriars',
          'cannon street',
          'charing cross',
          'london bridge',
          'victoria',
          'waterloo',
          'waterloo east',
        ]

        const matches = triggerStations.some((station) => {
          if (!desc.includes(station)) return false

          const journeyPassesThrough = cleanedInterchanges.some((s) =>
            s.includes(station) || station.includes(s)
          )
          if (!journeyPassesThrough) return false

          return hasModalChangeAt(station, nonWalkingLegs)
        })

        if (matches) return fare
      }

      return null
    }

    const zone1Fare = findHigherNrLuChangeFare()

    if (zone1Fare) {
      console.log('Zone 1 modal change fare:', formatFare(zone1Fare.cost))
      return zone1Fare.cost
    }

     const validatorFare = matchFareFromExtracted(
    allExtractedFares,
    cleanedInterchanges,
    stageDepartureTime,
    nonWalkingLegs
  )
    console.log('Validator fare found:', validatorFare)

    if (validatorFare) {
      console.log('Validator matched fare:', formatFare(validatorFare))
      return validatorFare
    }

    // ── Check for a fare that REQUIRES Zone 1 ──
    // Same rule as the through-fare group pricing path: a "Via Zone 1" /
    // "Zone 1 / London Terminals" fare is common on contactless-only
    // (outer) stations and can cost MORE than the default fare. If the
    // journey genuinely passes through Zone 1, the default fare must not
    // be used — this fare applies instead.
    const fullStageStations = nonWalkingLegs
      .flatMap(leg => [
        leg.departurePoint?.commonName || '',
        leg.arrivalPoint?.commonName || '',
        ...(leg.path?.stopPoints || []).map(s => s.name || ''),
      ])
      .filter(Boolean)
      .map(s => cleanStationName(s).toLowerCase())

    if (journeyPassesThroughZone1(fullStageStations)) {
      const zone1RequiredFare = allExtractedFares.find(f =>
        f.ticketTime === (stagePeak ? 'Peak' : 'Off Peak') &&
        fareRequiresZone1Usage(f.routeDescription)
      )

      if (zone1RequiredFare) {
        console.log(
          'Zone 1 required fare (pure through fare, journey passes through Zone 1):',
          zone1RequiredFare.routeDescription,
          formatFare(zone1RequiredFare.cost)
        )
        return zone1RequiredFare.cost
      }
    }

    const defaultFare =
      allExtractedFares.find(f =>
        f.routeDescription?.toLowerCase().includes('default') &&
        f.ticketTime === (stagePeak ? 'Peak' : 'Off Peak')
      ) ||
      (stagePeak && allExtractedFares.find(f =>
        f.routeDescription?.toLowerCase().includes('default') &&
        f.ticketTime === 'Off Peak'
      ))

    if (defaultFare) {
      console.log(
        'Using default fare:',
        formatFare(defaultFare.cost),
        stagePeak && defaultFare.ticketTime === 'Off Peak' ? '(no peak fare available, using off peak)' : ''
      )
      return defaultFare.cost
    }
  }

  let totalFare = 0
  let i = 0
  let lastFlatFareTime = null

  while (i < relevantLegs.length) {
    const leg = relevantLegs[i]

    // ── OSI walking leg — skip ──
    if (leg.mode?.name === 'walking' && isOSIWalk(leg, i, relevantLegs)) {
      console.log('OSI walk — skipping for fare purposes')
      i++
      continue
    }

        // ── Luton Airport DART — fixed fare, priced independently ──
    if (isLutonAirportDartLeg(leg)) {
      totalFare += LUTON_AIRPORT_DART_FARE_PENCE
      console.log('Luton Airport DART leg — fare:', formatFare(LUTON_AIRPORT_DART_FARE_PENCE))
      i++
      continue
    }

    // ── Verified non-TfL contactless bus — independent per-leg price ──
    const verifiedNonTfLBusFare = getVerifiedNonTfLContactlessBusFare(leg)
    if (verifiedNonTfLBusFare) {
      totalFare += verifiedNonTfLBusFare.farePence
      console.log(
        'Verified non-TfL contactless bus fare:',
        verifiedNonTfLBusFare.routeNumber,
        formatFare(verifiedNonTfLBusFare.farePence)
      )
      i++
      continue
    }

    // ── Normal TfL flat fare leg (bus or tram) ──
    if (isFlatFareMode(leg)) {
      const legDepartureTime = new Date(leg.departureTime).getTime()
      if (
        lastFlatFareTime &&
        legDepartureTime - lastFlatFareTime < HOPPER_WINDOW_MS
      ) {
        console.log('Hopper fare applied — free bus/tram leg')
      } else {
        totalFare += BUS_TRAM_FARE
        lastFlatFareTime = legDepartureTime
        console.log('Bus/tram fare: £1.75')
      }
      i++
      continue
    }

    // ── Heathrow Express — fixed fare, priced independently ──
    if (isHeathrowExpressLeg(leg)) {
      // ── Free inter-terminal transfer check ──
      const hexFrom = cleanStationName(
        leg.departurePoint?.commonName || ''
      ).toLowerCase()
      const hexTo = cleanStationName(
        leg.arrivalPoint?.commonName || ''
      ).toLowerCase()

      const heathrowTerminalStations = [
        'heathrow terminal 5',
        'heathrow terminal 4',
        'heathrow terminals 2 & 3',
        'heathrow terminal 2',
        'heathrow terminal 3',
        'hatton cross',
      ]

      const fromIsTerminal = heathrowTerminalStations.some(s =>
        hexFrom.includes(s) || s.includes(hexFrom)
      )
      const toIsTerminal = heathrowTerminalStations.some(s =>
        hexTo.includes(s) || s.includes(hexTo)
      )

      if (fromIsTerminal && toIsTerminal) {
        console.log('Heathrow Express inter-terminal transfer — free')
        i++
        continue
      }

            let hexFare = null

      try {
        const hexFromNaptan = resolveNaptanFromName(
          leg.departurePoint?.naptanId,
          leg.departurePoint?.commonName,
          leg.mode?.name
        )

        const hexToNaptan = resolveNaptanFromName(
          leg.arrivalPoint?.naptanId,
          leg.arrivalPoint?.commonName,
          leg.mode?.name
        )

        if (hexFromNaptan && hexToNaptan) {
          const hexFaresData = await getFaresBetweenStops(
            hexFromNaptan,
            hexToNaptan,
            leg.mode?.name,
            leg.mode?.name
          )

          const localHexFares = extractAllFares(hexFaresData)
          hexFare = getHeathrowExpressFareFromStageRows(
            localHexFares,
            leg.departureTime
          )

          console.log('Heathrow Express stage fare lookup:', {
            from: leg.departurePoint?.commonName,
            to: leg.arrivalPoint?.commonName,
            departureTime: leg.departureTime,
            localHexFares: localHexFares.map(f => ({
              routeDescription: f.routeDescription,
              ticketTime: f.ticketTime,
              ticketTimeDescription: f.ticketTimeDescription,
              peakTimeDescription: f.peakTimeDescription,
              cost: f.cost,
            })),
            hexFare,
          })
        }
      } catch (err) {
        console.log('Heathrow Express fares API lookup failed, falling back to fixed fare:', err)
      }

      if (hexFare == null) {
        const hexPeak = stageShouldUsePeakFare(leg.departureTime, [])
        hexFare = getHeathrowExpressFare(leg, hexPeak)
      }

      console.log('Heathrow Express leg — fare:', formatFare(hexFare))
      totalFare += hexFare
      i++
      continue
    }

    // ── Gatwick Express — check for bundled fare from actual origin ──
    if (isGatwickExpressLeg(leg)) {
      const legPeak = isPeakTime(leg.departureTime)

      const firstRelevantLeg = relevantLegs.find(l =>
        l.mode?.name !== 'walking' || isOSIWalk(l, i, relevantLegs)
      )
      const journeyOriginNaptan = resolveNaptanFromName(
        firstRelevantLeg?.departurePoint?.naptanId,
        firstRelevantLeg?.departurePoint?.commonName,
        firstRelevantLeg?.mode?.name
      )

      const gexDestNaptan = resolveNaptanFromName(
        leg.arrivalPoint?.naptanId,
        leg.arrivalPoint?.commonName,
        leg.mode?.name
      )

      console.log('GEX — checking bundled fare from origin:', {
        origin: firstRelevantLeg?.departurePoint?.commonName,
        originNaptan: journeyOriginNaptan,
        gexDest: leg.arrivalPoint?.commonName,
        gexDestNaptan,
      })

      let usedBundledFare = false

      if (journeyOriginNaptan && gexDestNaptan) {
        try {
          const bundledFaresData = await getFaresBetweenStops(
            journeyOriginNaptan,
            gexDestNaptan,
            firstRelevantLeg?.mode?.name,
            leg.mode?.name
          )

          const bundledGexFare = getGatwickExpressFareFromData(bundledFaresData, legPeak)

          if (bundledGexFare) {
            console.log('GEX bundled fare from origin:', formatFare(bundledGexFare))
            totalFare = bundledGexFare
            usedBundledFare = true
          }
        } catch (err) {
          console.log('GEX bundled fare lookup failed:', err)
        }
      }

      if (!usedBundledFare) {
        const gexFromNaptan = resolveNaptanFromName(
          leg.departurePoint?.naptanId,
          leg.departurePoint?.commonName,
          leg.mode?.name
        )

        if (gexFromNaptan && gexDestNaptan) {
          try {
            const gexFaresData = await getFaresBetweenStops(
              gexFromNaptan,
              gexDestNaptan,
              leg.mode?.name,
              leg.mode?.name
            )

            const gexFare = getGatwickExpressFareFromData(gexFaresData, legPeak)

            if (gexFare) {
              console.log('GEX leg fare from API:', formatFare(gexFare))
              totalFare += gexFare
            } else {
              console.log('No GEX PAYG fare found — returning null')
              return null
            }
          } catch (err) {
            console.log('GEX fares API error:', err)
            return null
          }
        } else {
          console.log('Missing NaPTANs for GEX leg')
          return null
        }
      }

      i++
      continue
    }

    // ── Southeastern High Speed — per-leg peak, fixed fare ──
    if (isSoutheasternHighSpeedLeg(leg)) {
      const legPeak = isWithinBroadPeakCandidateWindow(leg.departureTime)
      const shsFare = getSoutheasternHighSpeedFare(legPeak)
      console.log(
        'Southeastern High Speed leg — fare:', formatFare(shsFare),
        legPeak ? '(peak)' : '(off peak)'
      )
      totalFare += shsFare
      i++
      continue
    }

    // ── Free Heathrow inter-terminal transfer (Elizabeth line or Piccadilly) ──
    if (isThroughFareMode(leg) && isHeathrowInterTerminalLeg(leg)) {
      console.log('Free Heathrow inter-terminal transfer (in-loop) — skipping fare')
      i++
      continue
    }

    // ── Through fare group (consecutive tube/rail/DLR legs) ──
    if (isThroughFareMode(leg)) {
      const groupStart = i

      while (i < relevantLegs.length) {
        const currentLeg = relevantLegs[i]

        // FIX: a non-OSI walk was dropped just before this leg — the
        // passenger tapped out and back in here, so this leg MUST start
        // a new fare group. Stop the current group without consuming it.
        if (currentLeg._fareChainBreak && i > groupStart) {
          console.log('Fare chain break (non-OSI walk) — ending through fare group here')
          break
        }

        if (isThroughFareMode(currentLeg)) {
          // Stop group at any independently-priced service
          if (
            isHeathrowExpressLeg(currentLeg) ||
            isGatwickExpressLeg(currentLeg) ||
            isSoutheasternHighSpeedLeg(currentLeg)
          ) {
            break
          }
          i++
          continue
        }

        if (
          currentLeg.mode?.name === 'walking' &&
          isOSIWalk(currentLeg, i, relevantLegs) &&
          i + 1 < relevantLegs.length &&
          isThroughFareMode(relevantLegs[i + 1]) &&
          !isHeathrowExpressLeg(relevantLegs[i + 1]) &&
          !isGatwickExpressLeg(relevantLegs[i + 1]) &&
          !isSoutheasternHighSpeedLeg(relevantLegs[i + 1])
        ) {
          console.log('OSI walk included in through fare group')
          i++
          continue
        }

        break
      }

      const groupEnd = i - 1
      const groupLegs = relevantLegs.slice(groupStart, groupEnd + 1)
      const nonWalkingGroupLegs = groupLegs.filter(l => l.mode?.name !== 'walking')
      const groupDepartureTime = nonWalkingGroupLegs[0]?.departureTime || null
      const firstLeg = nonWalkingGroupLegs[0]
      const lastLeg = nonWalkingGroupLegs[nonWalkingGroupLegs.length - 1]

      // ── Check if this through fare group is a free Heathrow transfer ──
      const fromStation = cleanStationName(
        firstLeg?.departurePoint?.commonName || ''
      ).toLowerCase()
      const toStation = cleanStationName(
        lastLeg?.arrivalPoint?.commonName || ''
      ).toLowerCase()
      const groupLineId = (
        firstLeg?.routeOptions?.[0]?.lineIdentifier?.id || ''
      ).toLowerCase()

      const isHeathrowFreeGroup = (() => {
        const freeLineIds = ['piccadilly', 'elizabeth']
        const isFreeLineGroup = freeLineIds.some(id => groupLineId.includes(id))
        if (!isFreeLineGroup) return false

        const heathrowStations = [
          'heathrow terminal 5',
          'heathrow terminal 4',
          'heathrow terminals 2 & 3',
          'heathrow terminal 2',
          'heathrow terminal 3',
          'hatton cross',
        ]
        const fromIsFree = heathrowStations.some(s =>
          fromStation.includes(s) || s.includes(fromStation)
        )
        const toIsFree = heathrowStations.some(s =>
          toStation.includes(s) || s.includes(toStation)
        )
        return fromIsFree && toIsFree
      })()

      if (isHeathrowFreeGroup) {
        console.log('Free Heathrow intra-terminal transfer — skipping fare')
        continue
      }

      const fromNaptan = (() => {
        const raw = firstLeg?.departurePoint?.naptanId
        const mode = firstLeg?.mode?.name
        if (mode === 'elizabeth-line' || mode === 'elizabeth') {
          if (raw && !raw.startsWith('HUB') && !raw.startsWith('490')) return raw
        }
        return resolveNaptanFromName(raw, firstLeg?.departurePoint?.commonName, mode)
      })()

      const toNaptan = (() => {
        const raw = lastLeg?.arrivalPoint?.naptanId
        const mode = lastLeg?.mode?.name
        if (mode === 'elizabeth-line' || mode === 'elizabeth') {
          if (raw && !raw.startsWith('HUB') && !raw.startsWith('490')) return raw
        }
        return resolveNaptanFromName(raw, lastLeg?.arrivalPoint?.commonName, mode)
      })()

      const interchangeStations = groupLegs.flatMap(l => [
        l.departurePoint?.commonName || '',
        l.arrivalPoint?.commonName || '',
        ...(l.path?.stopPoints?.map(s => s.name) || []),
      ]).filter(Boolean)

      console.log('Through fare group NaPTANs:', {
        fromNaptan,
        toNaptan,
        fromStation: firstLeg?.departurePoint?.commonName,
        toStation: lastLeg?.arrivalPoint?.commonName,
        fromMode: firstLeg?.mode?.name,
        toMode: lastLeg?.mode?.name,
      })

      if (fromNaptan && toNaptan) {
        const looksValid = (id) =>
          id && (
            id.startsWith('940G') ||
            id.startsWith('910G') ||
            id.startsWith('9100') ||
            id.startsWith('HUB') ||
            /^-?\d+\.?\d*,-?\d+\.?\d*$/.test(id)
          )

        if (!looksValid(fromNaptan) || !looksValid(toNaptan)) {
          console.log('Invalid NaPTAN format — skipping fare lookup:', { fromNaptan, toNaptan })
          return null
        }

        try {
          const faresData = await getFaresBetweenStops(
            fromNaptan,
            toNaptan,
            firstLeg?.mode?.name,
            lastLeg?.mode?.name
          )

          const localExtractedFares = extractAllFares(faresData)
          const groupPeak = stageShouldUsePeakFare(
            groupDepartureTime,
            localExtractedFares
          )

          console.log('Through fare group peak determination:', {
            from: firstLeg?.departurePoint?.commonName,
            to: lastLeg?.arrivalPoint?.commonName,
            groupDepartureTime,
            groupPeak,
            localExtractedFares: localExtractedFares.map(f => ({
              routeDescription: f.routeDescription,
              ticketTime: f.ticketTime,
              peakTimeDescription: f.peakTimeDescription,
            })),
          })

          faresData.forEach(section => {
            section.rows?.forEach(row => {
              console.log('Fare row:', {
                routeDescription: row.routeDescription,
                tickets: row.ticketsAvailable?.map(t => ({
                  type: t.ticketTime?.type,
                  cost: t.cost,
                }))
              })
            })
          })

          const fare = getCorrectPAYGFare(
            faresData,
            interchangeStations,
            localExtractedFares.length > 0 ? localExtractedFares : allExtractedFares,
            groupLegs,
            groupPeak
          )

          if (fare) {
            console.log(`Through fare found: ${formatFare(fare)}`)
            totalFare += fare
          } else {
            console.log('No through fare found for this group')
            return null
          }
        } catch (err) {
          console.log('Fares API error:', err)
          return null
        }
      } else {
        console.log('Missing NaPTAN IDs for through fare group')
        return null
      }

      continue
    }

    // Unknown mode — skip
    i++
  }

  console.log('Total calculated fare:', formatFare(totalFare))
  return totalFare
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

    const departureA = legA.departurePoint?.commonName || ''
    const departureB = legB.departurePoint?.commonName || ''
    const arrivalA = legA.arrivalPoint?.commonName || ''
    const arrivalB = legB.arrivalPoint?.commonName || ''

    return (
      lineA === lineB &&
      departureA === departureB &&
      arrivalA === arrivalB
    )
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

function getCurrentLondonHHMM() {
  const now = new Date()

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)

  const hour = parts.find(part => part.type === 'hour')?.value
  const minute = parts.find(part => part.type === 'minute')?.value

  if (!hour || !minute) return null
  return `${hour}${minute}`
}

function getPeakBoundarySnapTimeOptions(timeOptions) {
  const explicitTime = String(timeOptions?.time || '').trim()
  const derivedNowTime = getCurrentLondonHHMM()

  // Use explicit search time when present; otherwise fall back to "leave now".
  const baseTime = explicitTime || derivedNowTime
  if (!baseTime || !/^\d{4}$/.test(baseTime)) return null

  const hours = parseInt(baseTime.substring(0, 2), 10)
  const mins = parseInt(baseTime.substring(2, 4), 10)
  const totalMins = hours * 60 + mins

  const morningBoundary = totalMins >= 540 && totalMins <= 570   // 09:00–09:30
  const eveningBoundary = totalMins >= 1110 && totalMins <= 1140 // 18:30–19:00

  if (!morningBoundary && !eveningBoundary) return null

  const boundaryTime = morningBoundary ? '0930' : '1900'

  // If the explicit/manual time is already exactly at the boundary,
  // or "leave now" happens exactly on it, do not duplicate the search.
  if (boundaryTime === baseTime) return null

  return {
    ...timeOptions,
    time: boundaryTime,
  }
}

// ─────────────────────────────────────────────
// HELPER — Check if journey is bus only
// ─────────────────────────────────────────────
function isBusOnlyJourney(journey) {
  const nonWalkingLegs = journey.legs.filter(l => l.mode?.name !== 'walking')
  return nonWalkingLegs.every(l => l.mode?.name === 'bus')
}

// ─────────────────────────────────────────────
// HELPER — Find cheapest fare from fares API
// ─────────────────────────────────────��───────
function extractAllFares(faresData) {
  if (!faresData || !Array.isArray(faresData) || faresData.length === 0) return []

    // ── TEMP DEBUG ──
    faresData.forEach((section, si) => {
      section.rows?.forEach((row, ri) => {
        console.log(`Raw fare row [${si}][${ri}]:`, {
          routeDescription: row.routeDescription,
          tickets: row.ticketsAvailable?.map(t => ({
            type: t.ticketType?.type,
            timeType: t.ticketTime?.type,
            timeDescription: t.ticketTime?.description,
            cost: t.cost,
          }))
        })
      })
    })
    // ── END TEMP DEBUG ──

  const allFares = []

  faresData.forEach(section => {
    const rows = section.rows || []
    rows.forEach(row => {
      const tickets = row.ticketsAvailable || []
      const payg = tickets.filter(t => t.ticketType?.type === 'Pay as you go')

      const offPeak = payg.find(t => t.ticketTime?.type?.trim() === 'Off Peak')
      const peak = payg.find(t => t.ticketTime?.type?.trim() === 'Peak')
      const anytime = payg.find(t => t.ticketTime?.type?.trim() === 'Anytime')

      // ── Treat Anytime as both peak and off peak ──
      const effectiveOffPeak = offPeak || anytime
      const effectivePeak = peak || anytime

      if (!effectiveOffPeak && !effectivePeak) return

      const offPeakCost = effectiveOffPeak
        ? Math.round(parseFloat(effectiveOffPeak.cost) * 100)
        : null
      const peakCost = effectivePeak
        ? Math.round(parseFloat(effectivePeak.cost) * 100)
        : null

      // ── Store off peak entry ──
      if (offPeakCost) {
        allFares.push({
          cost: offPeakCost,
          offPeakCost,
          peakCost,
          routeDescription: row.routeDescription || row.displayName || '',
          validatorInformation: row.validatorInformation || null,
          ticketTime: 'Off Peak',
          ticketTimeDescription: effectiveOffPeak?.ticketTime?.description || '',
          peakTimeDescription: effectivePeak?.ticketTime?.description || null,
          messages: section.messages?.map(m => m.messageText) || [],
        })
      }

      // ── Store peak entry separately ──
      if (peakCost) {
        allFares.push({
          cost: peakCost,
          offPeakCost,
          peakCost,
          routeDescription: row.routeDescription || row.displayName || '',
          validatorInformation: row.validatorInformation || null,
          ticketTime: 'Peak',
          ticketTimeDescription: effectiveOffPeak?.ticketTime?.description || '',
          peakTimeDescription: effectivePeak?.ticketTime?.description || null,
          messages: section.messages?.map(m => m.messageText) || [],
        })
      }
    })
  })

  // Deduplicate by routeDescription + ticketTime
  // (same route/time combo shouldn't appear twice from different sections)
  const seen = new Set()
  const deduplicated = allFares.filter(fare => {
    const key = `${fare.routeDescription}|${fare.ticketTime}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })

  // Sort by cost ascending
  return deduplicated.sort((a, b) => a.cost - b.cost)
}

// ─────────────────────────────────────────────
// HELPER — Deduplicate journeys by route signature
// ─────────────────────────────────────────────
function deduplicateJourneys(journeys) {
  const seen = new Set()
  return journeys.filter(journey => {
    // Include departure time in signature so later departures
    // on the same route are NOT deduplicated
    const signature = journey.legs
      .map(leg =>
        `${leg.routeOptions?.[0]?.name || leg.mode?.name}-${leg.arrivalPoint?.commonName}`
      )
      .join('|') + `|${journey.startDateTime}`
    if (seen.has(signature)) return false
    seen.add(signature)
    return true
  })
}

function getLineColour(lineId, lineName, mode, useNeutralBusColour = false) {
  const cleanedLineId = String(lineId || '').toLowerCase().trim()
  const cleanedLineName = String(lineName || '').toLowerCase().trim()
  const cleanedMode = String(mode || '').toLowerCase().trim()

  if (!cleanedLineId && !cleanedLineName && !cleanedMode) {
    return '#6B7280'
  }

  if (cleanedMode === 'bus') {
    return useNeutralBusColour ? '#6B7280' : '#E8251F'
  }

  return (
    LINE_COLOURS[cleanedLineId] ||
    LINE_COLOURS[cleanedLineName] ||
    LINE_COLOURS[cleanedMode] ||
    '#6B7280'
  )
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
  'piccadilly': {
    front:  piccFrontImg,
    middle: piccMiddleImg,
    end:    piccEndImg,
  },
  'central': {
    front:  centralFrontImg,
    middle: centralMiddleImg,
    end:    centralEndImg,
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
  },
  'thameslink': {
    front:  thameslinkFrontImg,
    middle: thameslinkMiddleImg,
    end:    thameslinkEndImg,
  },
  'lnr & wmr': {
    front:  lnwrFrontImg,
    middle: lnwrMiddleImg,
    end:    lnwrEndImg,
  },
  'heathrow express': {
    front:  hexFrontImg,
    middle: hexMiddleImg,
    end:    hexEndImg,
  },
  'greater anglia': {
    front:  gAFrontImg,
    middle: gAMiddleImg,
    end:    gAEndImg,
  },
}

// ─────────────────────────────────────────────
// HELPER — Get previous stop from leg data
// ────────────────────────────────────────────
function getPreviousStop(leg) {
  const stops = leg.path?.stopPoints || []
  if (stops.length < 2) {
    // Only 1 stop — use departure station as reference
    return cleanStationName(leg.departurePoint?.commonName || '')
  }
  const secondToLast = stops[stops.length - 2]
  return cleanStationName(secondToLast?.name || '')
}

function combineNationalRailTipsForDisplay(tips) {
  const usableTips = Array.isArray(tips) ? tips.filter(Boolean) : []
  if (usableTips.length === 0) return null
  if (usableTips.length === 1) return usableTips[0]

  const positions = usableTips.flatMap(tip => {
    if (Array.isArray(tip.position)) return tip.position
    return tip.position ? [tip.position] : []
  })

  return {
    ...usableTips[0],
    position: positions.length > 1 ? positions : positions[0] || null,
    reason: usableTips[0].reason,
    liveFormation: {
      ...(usableTips[0].liveFormation || {}),
      known: usableTips.every(tip => tip.liveFormation?.known === true),
    },
  }
}

// ─────────────────────────────────────────────
// HELPER — Find platform tip for a leg
//
// CHANGE: National Rail legs now have a two-tier lookup instead of only
// working when Darwin has a live matched service:
//
//   Tier 1 — LIVE (unchanged): if `leg.liveRail.status === 'matched'`,
//   use `resolveNationalRailPlatformTips`, which can give the richest,
//   most specific answer (confirmed arrival platform, live formation/
//   carriage count, confirmed same-platform interchange, etc).
//
//   Tier 2 — SCHEDULE-VERIFIED (new): only tried when tier 1 didn't
//   return anything — e.g. a future-dated search where Darwin has no
//   live service to match yet, or a same-day search before Darwin has
//   matched. This uses `resolveScheduledNationalRailPlatformTips`,
//   which relies only on the *planned* calling points (safe for any
//   date) and a tip's new `requiredStations` condition. It deliberately
//   cannot use live formation/platform data, so it only ever returns
//   tips that are true regardless of formation (or lists every
//   formation variant when the tip is carriage-specific), with an
//   honest "not live-confirmed yet" caveat appended to the reason.
//
// Non-National-Rail legs (tube, DLR, overground, Elizabeth line, etc)
// are completely unaffected — same matching logic as before.
// ─────────────────────────────────────────────
function findPlatformTip(leg, nextLeg, options = {}) {
  if (isLutonAirportDartLeg(leg)) {
    return null
  }

    console.log('[findPlatformTip] called for leg:', {
    modeName: leg?.mode?.name,
    rawLineId: leg?.routeOptions?.[0]?.lineIdentifier?.id,
    rawLineName: leg?.routeOptions?.[0]?.name,
    alightAt: leg?.arrivalPoint?.commonName,
    isNationalRailLike: isNationalRailLikeLeg(leg),
    liveStatus: leg?.liveRail?.status,
    liveRailSearchExpected: options?.liveRailSearchExpected,
  })

  if (isNationalRailLikeLeg(leg)) {
    const liveStatus = String(leg?.liveRail?.status || '').toLowerCase()
    const liveRailSearchExpected = Boolean(options?.liveRailSearchExpected)
    const arrivalPlatformResolutionPending = Boolean(
      options?.arrivalPlatformResolutionPending
    )
    const liveRailPending =
      liveRailSearchExpected &&
      (!liveStatus || liveStatus === 'loading')

    // Do not show schedule-verified formation alternatives while Darwin is
    // actively being queried. The platform area will show its own loading text.
    if (liveRailPending || arrivalPlatformResolutionPending) {
      return { platformTipLoading: true }
    }

    // A matched Darwin service is authoritative. With a known formation the
    // resolver returns one exact position; with unknown formation it returns
    // all compatible formation alternatives.
    if (liveStatus === 'matched') {
      const result = resolveNationalRailPlatformTips({
        leg,
        nextLeg,
        tips: platformTipsData.tips,
      })

      return combineNationalRailTipsForDisplay(result.tips)
    }

    // If Darwin was expected and has definitively completed without a match,
    // do not fall back to schedule-only formation advice for this same-day
    // service. This avoids presenting unconfirmed advice after live lookup.
    if (
      liveRailSearchExpected &&
      ['not-found', 'unavailable', 'missing-crs', 'unmatched'].includes(liveStatus)
    ) {
      return null
    }

    // Darwin was not being queried, normally because the journey is outside
    // the live search horizon. Schedule-verified advice is appropriate here.
    const scheduled = resolveScheduledNationalRailPlatformTips({
      leg,
      nextLeg,
      tips: platformTipsData.tips,
    })

    return combineNationalRailTipsForDisplay(scheduled.tips)
  }

    const tips = platformTipsData.tips
  const lineId = (
    leg.routeOptions?.[0]?.lineIdentifier?.id || ''
  ).toLowerCase()
  const alightAt = cleanStationName(
    leg.arrivalPoint?.commonName || ''
  ).toLowerCase()
  const previousStop = getPreviousStop(leg).toLowerCase()

  // For ordinary connection matching, use the next relevant transit leg.
  // When the immediate next leg is walking, App.jsx supplies the transit
  // leg after the walk through options.connectionLeg.
  const connectionLeg = options.connectionLeg || nextLeg
  const followingLegIsExitTransfer = isExitConnectingLeg(connectionLeg)

  const connectingLine = followingLegIsExitTransfer
    ? null
    : connectionLeg
      ? (
          connectionLeg.routeOptions?.[0]?.lineIdentifier?.id ||
          connectionLeg.routeOptions?.[0]?.name ||
          connectionLeg.mode?.name ||
          ''
        ).toLowerCase()
      : null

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
    // `previousStop` is optional for generic National Rail tips.
    // When omitted, the tip is safe from any approach direction.
    const prevStopMatch = !tip.previousStop || (() => {
      const tipPreviousStops = Array.isArray(tip.previousStop)
        ? tip.previousStop
        : [tip.previousStop]

      return tipPreviousStops.some(stop =>
        String(stop).toLowerCase() === previousStop
      )
    })()

          const connectionMatch = (() => {
      const tipConnection = tip.connection?.connectingLine

            if (followingLegIsExitTransfer) {
        if (Array.isArray(tipConnection)) {
          return tipConnection.some(
            value => String(value || '').toLowerCase() === 'exit'
          )
        }

        if (String(tipConnection || '').toLowerCase() === 'exit') {
          return true
        }

        // A tip authored as `{ type: 'exit', connectingLine: null }` uses
        // null purely as shorthand for "no specific onward line" — the
        // same generic-exit convention used elsewhere in the platform
        // tips data (e.g. National Rail exit tips). Recognise that here
        // too, rather than only accepting the literal string "exit".
        // A tip with a real connecting line (e.g. "Piccadilly") still
        // correctly falls through to `false` below, since a bus/coach
        // onward leg can never satisfy a specific-line requirement.
        if (
          (tipConnection === null || tipConnection === undefined) &&
          String(tip.connection?.type || '').toLowerCase() === 'exit'
        ) {
          return true
        }

        return false
      }

      // No connecting line in the tip — matches absolutely anything when
      // the onward leg is not one of the special bus-like cases.
      if (tipConnection === null || tipConnection === undefined) {
        return true
      }

      // Array of connecting lines.
      if (Array.isArray(tipConnection)) {
        const lowerCased = tipConnection.map(value =>
          String(value || '').toLowerCase()
        )

        if (!connectingLine) {
          return lowerCased.includes('exit')
        }

        return lowerCased.includes(connectingLine)
      }

      // Single string connecting line.
      const lowerTipConnection = String(tipConnection).toLowerCase()

      if (lowerTipConnection === 'exit' && !connectingLine) {
        return true
      }

      if (!connectingLine) {
        return false
      }

      return lowerTipConnection === connectingLine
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

function journeyHasPendingArrivalPlatformResolution(journey, now = Date.now()) {
  const legs = Array.isArray(journey?.legs) ? journey.legs : []

  return legs.some(leg => {
    if (!isNationalRailLikeLeg(leg)) return false
    if (isRailReplacementBusLeg(leg)) return false
    if (isLutonAirportDartLeg(leg)) return false

    const liveRailSearchExpected = isWithinLiveRailSearchHorizon(journey, now)
    const liveStatus = String(leg?.liveRail?.status || '').toLowerCase()

    return liveRailSearchExpected && (!liveStatus || liveStatus === 'loading')
  })
}

// Generate a unique route signature for a journey
function journeySignature(journey) {
  return journey.legs
    .map(leg =>
      `${leg.mode?.name}-${leg.departurePoint?.commonName}-${leg.arrivalPoint?.commonName}`
    )
    .join('|')
}

function getSelectedJourneyKey(journey) {
  if (!journey) return null

  if (journey._selectedJourneyKey) {
    return journey._selectedJourneyKey
  }

  return [
    journeySignature(journey),
    journey.startDateTime || '',
    journey.arrivalDateTime || '',
  ].join('|')
}

// ─────────────────────────────────────────────
// HELPER — Resolve which train diagram image to show
// Prefers an explicit `trainImageHint` (on the position, or on the tip
// itself) over inferring purely from a numeric carriage number — required
// because "rear"/"front" carriage values are strings, never equal to `1`
// or `totalCarriages` in a numeric comparison, and previously always fell
// through to the "middle" image regardless of what the tip said.
// ─────────────────────────────────────────────
function resolveTrainImagePart(pos, totalCarriages, tipLevelHint) {
  const explicitHint = pos?.trainImageHint || tipLevelHint || null

  if (explicitHint === 'front') return 'front'
  if (explicitHint === 'rear' || explicitHint === 'end') return 'end'
  if (explicitHint === 'middle') return 'middle'

  if (pos?.carriage === 'front') return 'front'
  if (pos?.carriage === 'rear') return 'end'
  if (pos?.carriage === 'any') return 'middle'

  const carriage = Number(pos?.carriage)
  const total = Number(totalCarriages)
  if (carriage === 1) return 'front'
  if (Number.isFinite(total) && carriage === total) return 'end'
  return 'middle'
}

function getTrainImageForPart(part, lineId) {
  const stock = LINE_STOCK_IMAGES[lineId?.toLowerCase()]
  if (!stock) return null
  if (part === 'front') return stock.front
  if (part === 'end') return stock.end
  return stock.middle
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

      function groupPositionsForDisplay(items) {
    const groups = []

    items.forEach((pos, index) => {
      const label = String(pos?.label || '').trim()

      if (!label) {
        groups.push({
          key: `unlabelled-${index}`,
          label: null,
          positions: [pos],
        })
        return
      }

      const existingGroup = groups.find(group => group.label === label)

      if (existingGroup) {
        existingGroup.positions.push(pos)
        return
      }

      groups.push({
        key: `labelled-${index}`,
        label,
        positions: [pos],
      })
    })

    return groups
  }

    // Get the line ID for image lookup
    // If array, use the first matching line that has images
    const tipLineId = (() => {
    if (Array.isArray(tip.line)) {
      // Find first line in array that has stock images defined
      return tip.line.find(l => LINE_STOCK_IMAGES[l.toLowerCase()]) || tip.line[0]
    }
    return tip.line
    })()

    const trainImagePart = resolveTrainImagePart(firstPos, firstPos.totalCarriages, tip.trainImageHint)
    const trainImage = getTrainImageForPart(trainImagePart, tipLineId)

      const groupedPositions = isMultiple
    ? groupPositionsForDisplay(positions)
    : []

    function carriageLabel(pos) {
    if (pos.carriage === 'any') return 'Any carriage'

    const total = Number(pos.totalCarriages)
    const hasKnownTotal = Number.isFinite(total) && total > 0
    // Prefer the exact live number when known; otherwise fall back to the
    // "4/5" style range the resolver now attaches for formation-constrained
    // positions. Left `null` entirely for positions valid on any formation.
    const totalDisplay = hasKnownTotal ? String(total) : (pos.totalCarriagesDisplay || null)

    if (pos.carriage === 'rear') {
      return hasKnownTotal ? `Carriage ${total} of ${total} (rear)` : 'Rear carriage'
    }
    if (pos.carriage === 'front') {
      return hasKnownTotal ? `Carriage 1 of ${total} (front)` : 'Front carriage'
    }

    const positionHint = pos.carriage === 1
      ? 'front'
      : hasKnownTotal && pos.carriage === total
      ? 'rear'
      : null

    return `Carriage ${pos.carriage}${
      totalDisplay ? ` of ${totalDisplay}` : ''
    }${positionHint ? ` (${positionHint})` : ''}`
  }

  // Human readable side label
  function sideLabel(pos) {
  const side = String(pos?.side || '').toLowerCase();
  if (!side || side === 'any') return null;

  if (side === 'either') {
    return (
      <span className="inline-flex items-center gap-1">
        <CaretDoubleLeftIcon size={11} weight="bold" className="inline-block" />
        Either side
        <CaretDoubleRightIcon size={11} weight="bold" className="inline-block" />
      </span>
    );
  }

  if (side === 'left') {
    return (
      <span className="inline-flex items-center">
        <CaretDoubleLeftIcon size={11} weight="bold" className="mr-1 inline-block" />
        Left side
      </span>
    );
  }

  // right
  return (
    <span className="inline-flex items-center">
      Right side
      <CaretDoubleRightIcon size={11} weight="bold" className="ml-1 inline-block" />
    </span>
  );
}

  return (
    <div className="platform-tip flex flex-col items-center gap-2">

      <div className="platform-tip-main flex flex-col items-center gap-2 w-full">
        {/* Train diagram image */}
        {trainImage && (
          <img
            src={trainImage}
            alt="Train diagram"
            className="platform-tip-train-image w-full max-w-[180px] object-contain"
          />
        )}

        {/* Position text */}
        <div className="platform-tip-details text-center w-full">
          <p className="text-xs font-bold text-gray-700 mb-1">
            📍 Best position
          </p>

          {/* ── Single position ── */}
          {!isMultiple && !isAny && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5 text-left">
              <p className="text-base font-bold text-gray-800 leading-tight">
                {carriageLabel(firstPos)}
              </p>
              <p className="mt-1.5 text-sm font-semibold text-blue-700">
                Door {firstPos.door}
                {sideLabel(firstPos) ? <span className="font-medium text-gray-500"> · {sideLabel(firstPos)}</span> : ''}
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

          {/* ── Multiple positions ── */}
                    {isMultiple && (
            <div className="mt-1 flex flex-col gap-2">
              {groupedPositions.map(group => (
                <div
                  key={group.key}
                  className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5 text-left"
                >
                  {group.label && (
                    <p className="mb-1 text-xs font-semibold text-blue-600">
                      {group.label}
                    </p>
                  )}

                  <div className="flex flex-col gap-2">
                    {group.positions.map((pos, index) => (
                      <div key={index}>
                        <p className="text-base font-bold text-gray-800 leading-tight">
                          {carriageLabel(pos)}
                        </p>
                        <p className="mt-1.5 text-sm font-semibold text-blue-700">
                          Door {pos.door}
                          {sideLabel(pos) ? (
                            <span className="font-medium text-gray-500"> · {sideLabel(pos)}</span>
                          ) : ''}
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

      {/* Reason */}
      <p className="platform-tip-reason text-xs text-gray-400 mt-1.5 leading-tight">
        {reason}
      </p>

    </div>
  )
}

// ─────────────────────────────────────────────
// COMPONENT — Single journey leg (one train/walk)
// ─────────────────────────────────────────────
function getBusStopLetter(stop) {
  const rawValue = [
    stop?.stopLetter,
    stop?.letter,
    stop?.platformName,
    stop?.indicator,
    stop?.stopIndicator,
  ].find(value => typeof value === 'string' && value.trim())

  const value = String(rawValue || '').trim()
  const match = value.match(/^(?:bus\s+)?stop\s+([a-z])$/i) || value.match(/^([a-z])$/i)
  return match ? match[1].toUpperCase() : null
}

function getBusStopLetterForPoint(point, stops) {
  const directLetter = getBusStopLetter(point)
  if (directLetter) return directLetter

  const pointId = String(point?.id || point?.naptanId || '').trim()
  const pointName = cleanStationName(point?.name || point?.commonName || '').toLowerCase()
  const matchingStop = stops.find(stop => {
    const stopId = String(stop?.id || stop?.naptanId || '').trim()
    const stopName = cleanStationName(stop?.name || stop?.commonName || '').toLowerCase()
    return (pointId && stopId && pointId === stopId) ||
      (pointName && stopName && pointName === stopName)
  })

  return getBusStopLetter(matchingStop)
}

function canonicaliseJourneyLine(leg) {
  const lineId = String(
    leg?.routeOptions?.[0]?.lineIdentifier?.id || ''
  ).trim().toLowerCase()
  const lineName = String(
    leg?.routeOptions?.[0]?.name || ''
  ).trim().toLowerCase()

  const raw = lineId || lineName

  if (raw === 'hammersmith & city' || raw === 'hammersmith-city') {
    return 'hammersmith-city'
  }

  return raw
}

function normaliseMobileSignalStationName(name) {
  return cleanStationName(name)
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

function isRailLegWithMobileSignalAtStop(leg, stop) {
  const mode = String(leg?.mode?.name || leg?.mode?.id || '').toLowerCase()
  const isRailLike = [
    'tube',
    'underground',
    'overground',
    'dlr',
    'elizabeth',
    'elizabeth-line',
    'national-rail',
  ].includes(mode)

  if (!isRailLike) return false

  const line = canonicaliseJourneyLine(leg)
  if (!line) return false

  // The complete Elizabeth line is covered; no individual-station records.
  if (MOBILE_SIGNAL_WHOLE_LINES.has(line)) return true

  const stopName = normaliseMobileSignalStationName(stop?.name || stop?.commonName || '')
  if (!stopName) return false

  return MOBILE_SIGNAL_SECTIONS.some(section => {
    if (section.line !== line) return false

    return section.stations.some(station =>
      normaliseMobileSignalStationName(station) === stopName
    )
  })
}

function isNationalRailLeg(leg) {
  const mode = String(
    leg?.mode?.name || leg?.mode?.id || ''
  )
    .toLowerCase()
    .trim()

  return mode === 'national-rail'
}

function isRailLegWithMobileSignalBetweenStops(leg, fromStop, toStop) {
  const mode = String(
    leg?.mode?.name || leg?.mode?.id || ''
  ).toLowerCase()

  const isRailLike = [
    'tube',
    'underground',
    'overground',
    'dlr',
    'elizabeth',
    'elizabeth-line',
    'national-rail',
  ].includes(mode)

  if (!isRailLike) return false

  const line = canonicaliseJourneyLine(leg)
  if (!line) return false

  // Every section of the Elizabeth line is covered.
  if (MOBILE_SIGNAL_WHOLE_LINES.has(line)) return true

  const fromName = normaliseMobileSignalStationName(
    fromStop?.name || fromStop?.commonName || ''
  )
  const toName = normaliseMobileSignalStationName(
    toStop?.name || toStop?.commonName || ''
  )

  if (!fromName || !toName) return false

  // Both ends must appear in the SAME configured coverage section.
  return MOBILE_SIGNAL_SECTIONS.some(section => {
    if (section.line !== line) return false

    const stations = section.stations.map(normaliseMobileSignalStationName)

    return stations.includes(fromName) && stations.includes(toName)
  })
}

// ─────────────────────────────────────────────
// NEW — Background image preloading
//
// Warms the browser's image cache for a search's train/bus diagrams
// ahead of time, so ExpandedJourney can render them instantly instead of
// triggering a fresh network fetch the moment the user opens a journey.
// This never touches the DOM and never affects what's actually rendered —
// it's a pure `new Image()` cache-warm, using the exact same image
// selection logic already used by JourneyLeg/ExpandedJourney.
// ─────────────────────────────────────────────

function getBusLegImageUrlForPreload(leg) {
  if (leg?.mode?.name !== 'bus') return null

  const nonTfLBusLeg = isNonTfLBusLeg(leg)
  const lineId = leg.routeOptions?.[0]?.lineIdentifier?.id || ''

  const busAppearance = !nonTfLBusLeg
    ? getBusAppearanceFlags(lineId)
    : {
        isSuperloop: false,
        isBakerloop: false,
        isStreetdeck: false,
        isGeminiDd: false,
        isEnviro200Sd: false,
        isElectric200Mmc: false,
        isSingleDeck: false,
        isEnviro400City: false,
        isEnviro400Mmc: false,
        isNewRoutemaster: false,
      }

  return busAppearance.isNewRoutemaster ? newRoutemasterImg
    : busAppearance.isEnviro400Mmc ? enviro400MmcImg
    : busAppearance.isEnviro400City ? enviro400CityImg
    : busAppearance.isSingleDeck ? singleDeckImg
    : busAppearance.isElectric200Mmc ? electric200MmcImg
    : busAppearance.isEnviro200Sd ? enviro200SdImg
    : busAppearance.isGeminiDd ? geminiDdImg
    : busAppearance.isStreetdeck ? streetdeckImg
    : busAppearance.isBakerloop ? bakerloopImg
    : busAppearance.isSuperloop ? superloopImg
    : busImg
}

function getRailLegStockImageUrlsForPreload(leg) {
  const mode = leg?.mode?.name
  const isRailLike = [
    'tube', 'national-rail', 'dlr', 'overground', 'elizabeth-line', 'elizabeth',
  ].includes(mode)
  if (!isRailLike) return []

  const lineId = canonicaliseJourneyLine(leg)
  const stock = LINE_STOCK_IMAGES[lineId]
  if (!stock) return []

  return [stock.front, stock.middle, stock.end].filter(Boolean)
}

function getJourneyGroupsImageUrlsForPreload(groups) {
  const urls = new Set()

  ;(groups || []).forEach(group => {
    const representative = Array.isArray(group) ? group[0] : null
    if (!representative?.legs) return

    representative.legs.forEach(leg => {
      if (!leg || leg.mode?.name === 'walking') return

      if (leg.mode?.name === 'bus') {
        const busUrl = getBusLegImageUrlForPreload(leg)
        if (busUrl) urls.add(busUrl)
        return
      }

      if (leg.mode?.name === 'tram' || String(leg.mode?.name || '').includes('tram')) {
        urls.add(tramImg)
        return
      }

      if (isRiverBusLeg(leg)) {
        urls.add(boatImg)
        return
      }

      getRailLegStockImageUrlsForPreload(leg).forEach(url => urls.add(url))
    })
  })

  return [...urls]
}

function preloadImageUrls(urls) {
  urls.forEach(url => {
    if (!url) return
    const img = new Image()
    img.decoding = 'async'
    img.src = url
  })
}

function preloadJourneyImagesInBackground(groups) {
  try {
    const urls = getJourneyGroupsImageUrlsForPreload(groups)
    if (urls.length === 0) return

    preloadImageUrls(urls)
    console.info(`[ImagePreload] Warmed cache for ${urls.length} journey image asset(s)`)
  } catch (error) {
    console.warn('[ImagePreload] Failed to preload journey images:', error)
  }
}

// ─────────────────────────────────────────────
// COMPONENT — Single journey leg (one train/walk)
//
// CHANGE (this version — round 16):
//
//   1. NEW — grey "platform" line under the departure and arrival
//      station names, independent of whether a platform tip exists:
//
//        • Departure row: if `leg.liveRail.service.platform` is known
//          (a live Darwin match), shows "Departs platform X". There is
//          no schedule-only equivalent for a departure platform (the
//          tip data model only ever encodes the *alighting* platform),
//          so for a future/unmatched journey this line is simply
//          omitted — fails clean exactly like every other optional
//          line here.
//
//        • Arrival row: if `leg.liveRail.service.arrival.platform` is
//          known (live-confirmed), keeps the existing "Arrives
//          platform X" wording, unchanged. Otherwise, if the schedule-
//          verified fallback tip (`tip.scheduleVerified`) carries a
//          resolved `arrivalPlatformDisplay` (e.g. "4"), shows
//          "Expected platform 4" instead — clearly flagged as expected
//          rather than confirmed, using the exact wording requested.
//          The equivalent caveat sentence that used to be appended to
//          the tip's `reason` text has been removed now that this is
//          shown structurally instead.
//
//      Both lines are computed directly off `leg`/`tip` with simple
//      fallback-to-null chains, so they degrade gracefully to "show
//      nothing" whenever the data isn't available — no different from
//      how the existing "Arrives platform" line already behaved.
//
// Everything else is unchanged from the previous stable round:
//   • The stops toggle lives in its own row between the departure and
//     arrival blocks on non-mobile widths, and inline (as a pill) in
//     the one-line mobile summary, with dynamic one-line/two-line
//     measurement for the mobile summary.
//   • Multi-line ("interchangeable line") corridor header handling.
//   • Grey connector-line alignment/thickness, calling-points list,
//     and the non-bus mobile trailing-arrival preview row.
// ─────────────────────────────────────────────
function JourneyLeg({
  leg,
  tip,
  specialNationalRailImage = null,
  interchangeableLineChoices = [],
  flatFarePillLabel = null,
  showBusImage,
  showTramImage,
  showBoatImage,
  isSuperloop,
  isBakerloop,
  isStreetdeck,
  isGeminiDd,
  isEnviro200Sd,
  isElectric200Mmc,
  isSingleDeck,
  isEnviro400City,
  isEnviro400Mmc,
  isNewRoutemaster,
  showTip = false,
  expandedView = false,
  liveRailSearchExpected = true,
}) {
  const [showStops, setShowStops] = useState(false)

  const stops = leg.path?.stopPoints || []
  const isWalking = leg.mode?.name === 'walking'
  const isCoach = isCoachLeg(leg)
  const isBus =
    (leg.mode?.name === 'bus' || isRailReplacementBusLeg(leg)) &&
    !isCoach
  const isTube = ['tube', 'underground'].includes(
    (leg.mode?.name || leg.mode?.id || '').toLowerCase()
  )
  const isRiverBus = leg.mode?.name === 'river-bus' ||
  (leg.routeOptions?.[0]?.lineIdentifier?.id || '').toLowerCase().startsWith('rb')

  function getJourneyPointDisplayName(point) {
    const originalName = point?.commonName || point?.name || ''

    return isBus
      ? cleanBusDisplayName(originalName)
      : cleanStationName(originalName)
  }

  const rawLineName = getDisplayedServiceName(leg)
  const lineName = rawLineName.replace(/^tramway\s*/i, '').trim() || 'Tram'
  const currentLine = canonicaliseJourneyLine(leg)

  // These choices are supplied for the current leg by App.jsx. This extra
  // check prevents corridor metadata from leaking onto unrelated Tube legs.
  const currentLegInterchangeableChoices =
    isTube &&
    interchangeableLineChoices.length > 1 &&
    interchangeableLineChoices.some(choice => choice.line === currentLine)
      ? interchangeableLineChoices
      : []

  const isMultiLineCorridor = currentLegInterchangeableChoices.length > 1
  const platformTipIsLoading = tip?.platformTipLoading === true
  const directionText = leg.routeOptions?.[0]?.directions?.[0] || ''
  const direction = isCoach
    ? cleanCoachTowardsText(directionText)
    : cleanTowardsText(directionText)
  const departureTime = formatTime(leg.departureTime)
  const arrivalTime = formatTime(leg.arrivalTime)
  const duration = leg.duration || 0
  const durationParts = formatJourneyDurationParts(duration)

  const durationLabel = durationParts.underOneHour
    ? `${durationParts.minutes} min${durationParts.minutes !== 1 ? 's' : ''}`
    : `${durationParts.hours} hr${durationParts.hours !== 1 ? 's' : ''}${
        durationParts.minutes > 0
          ? ` ${durationParts.minutes} min${durationParts.minutes !== 1 ? 's' : ''}`
          : ''
      }`

  const departureStation = getJourneyPointDisplayName(leg.departurePoint)
  const arrivalStation = getJourneyPointDisplayName(leg.arrivalPoint)

  const departureBusStopLetter = isBus
    ? getBusStopLetterForPoint(leg.departurePoint, stops)
    : null
  const arrivalBusStopLetter = isBus
    ? getBusStopLetterForPoint(leg.arrivalPoint, stops)
    : null
  const numberOfStops = stops.length
  const intermediateStops = stops.slice(0, -1)
  const isDirect = numberOfStops <= 1
  const departureHasMobileSignal = isRailLegWithMobileSignalAtStop(
  leg,
  leg.departurePoint
)

const arrivalHasMobileSignal = isRailLegWithMobileSignalAtStop(
  leg,
  leg.arrivalPoint
)

const firstCallingPoint = intermediateStops[0] || null

const hasMobileSignalFromDepartureToFirstCallingPoint =
  Boolean(firstCallingPoint) &&
  isRailLegWithMobileSignalBetweenStops(
    leg,
    leg.departurePoint,
    firstCallingPoint
  )

  const showsSpecialNationalRailImage = Boolean(
    expandedView &&
    showTip &&
    specialNationalRailImage
  )

  const showsMediaPanel = showTip && (
    tip ||
    platformTipIsLoading ||
    showBusImage ||
    showTramImage ||
    showBoatImage ||
    showsSpecialNationalRailImage
  )

  const liveService = leg.liveRail?.status === 'matched'
    ? leg.liveRail.service
    : null
  const showDetailedCallingPointLiveTimes = Boolean(showTip)
  const arrivalLivePoint = getLiveCallingPoint(liveService, leg.arrivalPoint)
  // For a one-stop rail leg, mobile otherwise has no expandable calling-point
  // row. Enable the mobile control only when it can reveal a real Darwin
  // arrival clock/status for the destination.
  const canRevealDirectMobileArrival =
    isDirect &&
    showDetailedCallingPointLiveTimes &&
    Boolean(arrivalLivePoint)
  const isReplacementBus = isRailReplacementBusLeg(leg)
  const isLutonDart = isLutonAirportDartLeg(leg)
  const isLiveRailEligible = isDarwinEligibleLeg(leg) && !isReplacementBus && !isLutonDart
  const showExpandedNationalRailWifi = expandedView && isNationalRailLeg(leg)
  const useFullWidthBusStopsOnMobile = isBus && !expandedView

  function StopsToggleControl({ variant }) {
    if (isDirect) {
    // Desktop remains a passive grey label. In the expanded mobile journey,
    // make it a blue disclosure only when Darwin supplies a destination
    // calling-point time/status to reveal.
    if (variant === 'mobile' && canRevealDirectMobileArrival) {
      return (
        <button
          type="button"
          onClick={() => setShowStops(value => !value)}
          className="flex items-center gap-1 whitespace-nowrap rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-blue-600 shadow-sm transition-colors hover:bg-blue-50 hover:text-blue-800"
          aria-expanded={showStops}
          aria-label={showStops ? 'Hide arrival live time' : 'Show arrival live time'}
        >
          1 stop
          <span className="text-[9px]">{showStops ? '▲' : '▼'}</span>
        </button>
      )
    }

    return (
      <span
        className={variant === 'mobile'
          ? 'whitespace-nowrap rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-gray-400 shadow-sm'
          : 'whitespace-nowrap rounded-full border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-400 shadow-sm'}
      >
        1 stop
      </span>
    )
  }

    return (
      <button
        onClick={() => setShowStops(!showStops)}
        className={variant === 'mobile'
          ? 'flex items-center gap-1 whitespace-nowrap rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-blue-600 shadow-sm hover:bg-blue-50 hover:text-blue-800 transition-colors'
          : 'flex items-center gap-1 whitespace-nowrap rounded-full border border-gray-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-600 shadow-sm hover:bg-blue-50 hover:text-blue-800 transition-colors'}
      >
        {numberOfStops} stops
        <span className={variant === 'mobile' ? 'text-[9px]' : 'text-xs'}>
          {showStops ? '▲' : '▼'}
        </span>
      </button>
    )
  }

  if (isWalking) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
        <span className="flex shrink-0 items-center justify-center text-2xl translate-y-0.5">
          <FontAwesomeIcon icon={faPersonWalking} className="block" />
        </span>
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

  const isDefaultBusImage =
  isBus && (
    isNonTfLBusLeg(leg) ||
    isDefaultBusImageLine(leg.routeOptions?.[0]?.lineIdentifier?.id || '')
  )

  const lineColour = getLineColour(
    leg.routeOptions?.[0]?.lineIdentifier?.id,
    leg.routeOptions?.[0]?.name || lineName,
    leg.mode?.name,
    isDefaultBusImage
  )

  const availableLineNames = currentLegInterchangeableChoices.map(choice => (
    <span
      key={choice.line}
      className="font-bold text-gray-800"
    >
      {choice.label}
    </span>
  ))

  const otherInterchangeableLines = currentLegInterchangeableChoices.filter(
    choice => choice.line !== currentLine
  )

  const transitHeader = isMultiLineCorridor ? (
    <>
      {/* Order deliberately matches the split colour bar above. */}
      <p className="font-bold leading-tight text-gray-800">
        {availableLineNames.map((name, index) => (
          <span key={currentLegInterchangeableChoices[index].line}>
            {index > 0 ? ' / ' : null}
            {name}
          </span>
        ))}
      </p>
      <p className="mt-0.5 text-sm leading-tight text-gray-500">
        <span className="font-semibold text-gray-700">
          This departure: {lineName}
        </span>
        {direction ? ` → towards ${cleanStationName(direction)}` : ''}
      </p>
    </>
  ) : (
    <p className="font-bold text-gray-800">
      {lineName}
      {direction ? (
        <span className={`ml-2 text-sm font-normal text-gray-500 ${isTube ? 'journey-tube-destination' : ''}`}>
          → towards {cleanStationName(direction)}
        </span>
      ) : null}
    </p>
  )

  return (
    <div className="journey-leg-card overflow-hidden rounded-lg border border-gray-200">
      {/* Matching corridor only: solid sections in metadata order. */}
      {isMultiLineCorridor ? (
        <div className="flex h-1.5 w-full">
          {currentLegInterchangeableChoices.map(choice => (
            <div
              key={choice.line}
              className="h-full flex-1"
              style={{ backgroundColor: choice.colour }}
            />
          ))}
        </div>
      ) : (
        <div
          style={{ backgroundColor: lineColour }}
          className="h-1.5 w-full"
        />
      )}

      <div className="journey-leg-header flex items-center justify-between gap-3 bg-white p-4">
  <div className="flex min-w-0 items-center gap-3">
          <span className="text-2xl">
{isCoach ? <Bus weight="bold" className="inline-block" />
    : isBus ? <Bus  weight="bold" className="inline-block" />
    : isRiverBus ? <BoatIcon  weight="bold" className="inline-block" />
    : isLutonDart ? <TrainRegionalIcon  weight="bold" className="inline-block" />
    : leg.mode?.name === 'national-rail' ? <TrainSimpleIcon  weight="bold" className="inline-block" />
    : leg.mode?.name === 'overground' ? <TrainSimpleIcon  weight="bold" className="inline-block" />
    : leg.mode?.name === 'dlr' ? <TrainRegionalIcon  weight="bold" className="inline-block" />
    : leg.mode?.name === 'tram' ? <TramIcon  weight="bold" className="inline-block" />
    : <SubwayIcon  weight="bold" className="inline-block" />}
</span>
          <div className="min-w-0">
            {transitHeader}

                                  <p className="text-sm text-gray-500">
              {departureTime && arrivalTime ? (
                <>
                  {departureTime} → {arrivalTime} · {durationLabel}
                </>
              ) : (
                <>
                  {durationLabel}
                </>
              )}

              {isReplacementBus ? (
                <span className="font-bold text-gray-500">
                  <span className="mx-2 font-normal text-gray-400">·</span>
                  Rail replacement bus
                </span>
              ) : null}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
  {showExpandedNationalRailWifi ? (
    <Wifi
      size={18}
      className="text-gray-500"
      aria-label="Wi-Fi available on this National Rail service"
    />
  ) : null}

  {flatFarePillLabel ? (
    <span
      className="whitespace-nowrap rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 shadow-sm"
      aria-label={`Verified flat fare ${flatFarePillLabel}`}
    >
      {flatFarePillLabel}
    </span>
  ) : null}
</div>

      </div>

             {!isReplacementBus && !isLutonDart && (
        <RailLiveStatus
          liveRail={leg.liveRail}
          reserveSpace={isLiveRailEligible}
          liveRailSearchExpected={liveRailSearchExpected}
          hideWhenSearchNotExpectedOnMobile={true}
        />
      )}

      <div className={`journey-leg-content border-t border-gray-100 ${isBus ? 'journey-bus-leg' : ''} ${isBus && showStops ? 'journey-bus-leg-open' : ''} ${showsMediaPanel ? 'flex flex-col sm:flex-row' : 'flex'}`}>
    <div
    className={`journey-leg-stations flex flex-col justify-center self-stretch bg-white ${
      useFullWidthBusStopsOnMobile
        ? '!w-full'
        : showsMediaPanel
        ? (showBusImage ? 'w-full sm:w-1/2' : 'w-full sm:w-[33%]')
        : 'w-full'
    }`}
  >
<div
  className={`journey-station-detail flex items-stretch gap-3 px-4 py-2 ${
    showStops && !isBus && departureHasMobileSignal
      ? 'bg-blue-100'
      : 'bg-gray-50'
  }`}
>
            <div className="flex w-3 shrink-0 flex-col items-center">
              <div className="h-3 w-3 shrink-0 rounded-full border-2 border-white bg-green-500 shadow" />
              <div className="w-[3px] flex-1 bg-gray-300" />
            </div>
            <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-800">{departureStation}</p>
                {leg.liveRail?.service?.platform ? (
                  <p className="text-xs text-gray-400">Departs platform {leg.liveRail.service.platform}</p>
                ) : null}
                {departureBusStopLetter ? <p className="text-xs text-gray-400">Bus stop {departureBusStopLetter}</p> : null}
                {showDetailedCallingPointLiveTimes && liveService ? (
                  <RailDepartureLiveTime service={liveService} detailed className="mt-1 hidden justify-start sm:flex" />
                ) : null}
              </div>
  <div className="flex shrink-0 items-center gap-2">
  {showStops && !isBus && departureHasMobileSignal ? (
    <Signal
      size={17}
      className="text-blue-700"
      aria-label="Mobile signal available"
    />
  ) : null}

  {showDetailedCallingPointLiveTimes && liveService ? (
    <RailDepartureLiveTime
      service={liveService}
      detailed
      className="sm:hidden"
    />
  ) : liveService ? (
    <RailDepartureLiveTime service={liveService} />
  ) : null}
</div>
            </div>
          </div>

         <div
  className={`hidden items-stretch gap-3 px-4 sm:flex ${
    showStops &&
    !isBus &&
    hasMobileSignalFromDepartureToFirstCallingPoint
      ? 'bg-blue-100'
      : 'bg-gray-50'
  }`}
>
            <div className="flex w-3 shrink-0 flex-col items-center">
              <div className="w-[3px] flex-1 bg-gray-300" />
            </div>
            <div className="flex flex-1 items-center justify-end py-1">
              <StopsToggleControl variant="default" />
            </div>
          </div>

          <div
  className={`flex min-w-0 gap-2 py-1.5 sm:hidden ${
    showStops &&
    !isBus &&
    hasMobileSignalFromDepartureToFirstCallingPoint
      ? 'bg-blue-100'
      : 'bg-gray-50'
  } ${
    isBus && showStops ? 'items-stretch px-4' : 'items-start px-3'
  }`}
>
            {isBus && showStops ? (
              <div className="flex min-w-0 flex-1 items-stretch self-stretch">
                <div className="flex w-3 shrink-0 flex-col items-center self-stretch">
                  <div className="w-[3px] flex-1 bg-gray-300" />
                </div>
              </div>
            ) : (
              <div className="min-w-0 flex-1 text-sm font-semibold text-gray-800 whitespace-normal break-words">
                <span>{departureStation}</span>
                <span className="mx-1 text-gray-400" aria-hidden="true">→</span>
                <span>{arrivalStation}</span>
              </div>
            )}

            <div className="shrink-0">
              <StopsToggleControl variant="mobile" />
            </div>
          </div>

       {!isDirect && showStops && intermediateStops.length > 0 && (
  <div className="bg-gray-50">
    {intermediateStops.map((stop, i) => {
      const hasMobileSignal = isRailLegWithMobileSignalAtStop(leg, stop)

      return (
        <div
          key={i}
          className={`flex items-center gap-3 px-4 py-1 ${
            !isBus && hasMobileSignal ? 'bg-blue-100' : 'bg-gray-50'
          }`}
        >
          <div className="flex w-3 shrink-0 flex-col items-center">
            <div className="h-1.5 w-[3px] bg-gray-300" />
            <div className="h-2 w-2 rounded-full border border-gray-400 bg-gray-300" />
            <div className="h-1.5 w-[3px] bg-gray-300" />
          </div>

          <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-gray-500">
                {isBus
                  ? cleanBusDisplayName(stop.name)
                  : cleanStationName(stop.name)}
              </p>

              {isBus && getBusStopLetter(stop) ? (
                <p className="text-xs text-gray-400">
                  Bus stop {getBusStopLetter(stop)}
                </p>
              ) : null}

              {showDetailedCallingPointLiveTimes ? (
                <RailCallingPointLiveTime
                  point={getLiveCallingPoint(liveService, stop)}
                  detailed
                  className="mt-1 hidden justify-start sm:flex"
                />
              ) : null}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {!isBus && hasMobileSignal ? (
                <Signal
                  size={17}
                  className="text-blue-700"
                  aria-label="Mobile signal available"
                />
              ) : null}

              {showDetailedCallingPointLiveTimes ? (
                <RailCallingPointLiveTime
                  point={getLiveCallingPoint(liveService, stop)}
                  detailed
                  className="sm:hidden"
                />
              ) : (
                <RailCallingPointLiveTime
                  point={getLiveCallingPoint(liveService, stop)}
                />
              )}
            </div>
          </div>
        </div>
      )
    })}

    {!isBus && (
      <div className="flex items-center gap-3 px-4 py-1.5 sm:hidden">
        <div className="flex w-3 shrink-0 flex-col items-center">
          <div className="h-2 w-[3px] bg-gray-300" />
          <div className="h-3 w-3 rounded-full border-2 border-white bg-red-500 shadow" />
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
          <p className="text-sm text-gray-500">{arrivalStation}</p>
          <RailCallingPointLiveTime
            point={arrivalLivePoint}
            detailed
            className="shrink-0"
          />
        </div>
      </div>
    )}
  </div>
)}
          {/* A direct (one-stop) expanded mobile rail journey has no intermediate
              calling-point rows. When the blue one-stop disclosure is opened, show
              the same red-dot destination preview and Darwin clock/status that a
              multi-stop list already receives. */}
          {canRevealDirectMobileArrival && showStops && !isBus && (
            <div className="bg-gray-50 sm:hidden">
              <div className="flex items-center gap-3 px-4 py-1.5">
                <div className="flex w-3 shrink-0 flex-col items-center">
                  <div className="h-2 w-[3px] bg-gray-300" />
                      <div className="h-3 w-3 rounded-full border-2 border-white bg-red-500 shadow" />
                </div>

                <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
                  <p className="min-w-0 text-sm text-gray-500">
                    {arrivalStation}
                  </p>
                  <RailCallingPointLiveTime
                    point={arrivalLivePoint}
                    detailed
                    className="shrink-0"
                  />
                </div>
              </div>
            </div>
          )}

          <div
  className={`journey-station-detail flex items-stretch gap-3 px-4 py-2 ${
    showStops && !isBus && arrivalHasMobileSignal
      ? 'bg-blue-100'
      : 'bg-gray-50'
  }`}
>
            <div className="flex w-3 shrink-0 flex-col items-center">
              <div className="w-[3px] flex-1 bg-gray-300" />
              <div className="h-3 w-3 shrink-0 rounded-full border-2 border-white bg-red-500 shadow" />
            </div>
            <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-800">{arrivalStation}</p>
                {leg.liveRail?.service?.arrival?.platform ? (
                  <p className="text-xs text-gray-400">Arrives platform {leg.liveRail.service.arrival.platform}</p>
                ) : tip?.arrivalPlatformDisplay ? (
                  <p className="text-xs text-gray-400">
                    Expected platform{tip.arrivalPlatformIsSingle ? '' : 's'} {tip.arrivalPlatformDisplay}
                  </p>
                ) : null}
                {arrivalBusStopLetter ? <p className="text-xs text-gray-400">Bus stop {arrivalBusStopLetter}</p> : null}
                {showDetailedCallingPointLiveTimes ? (
                  <RailCallingPointLiveTime point={arrivalLivePoint} detailed className="mt-1 hidden justify-start sm:flex" />
                ) : null}
              </div>
           <div className="flex shrink-0 items-center gap-2">
  {showStops && !isBus && arrivalHasMobileSignal ? (
    <Signal
      size={17}
      className="text-blue-700"
      aria-label="Mobile signal available"
    />
  ) : null}

  {showDetailedCallingPointLiveTimes ? (
    <RailCallingPointLiveTime
      point={arrivalLivePoint}
      detailed
      className="sm:hidden"
    />
  ) : (
    <RailCallingPointLiveTime point={arrivalLivePoint} />
  )}
</div>
            </div>
          </div>
        </div>

        {showsMediaPanel && (
          <div
  className={`journey-leg-media ${
    showBusImage ? 'journey-bus-image' : ''
  } ${
    showBusImage ? 'w-full sm:w-1/2' : 'w-full sm:w-[67%]'
  } shrink-0 border-t border-gray-100 bg-gray-50 px-3 py-3 ${
    showsSpecialNationalRailImage
      ? 'hidden sm:flex'
      : 'flex'
  } items-center justify-center sm:border-l sm:border-t-0`}
>
   {showsSpecialNationalRailImage ? (
  <div className="hidden w-full items-center justify-center sm:flex">
    <img
      src={specialNationalRailImage}
      alt={
        getSpecialNationalRailOperator(leg) === 'avanti'
          ? 'Avanti West Coast train'
          : 'LNER train'
      }
      className="w-full max-w-[320px] object-contain"
    />
  </div>
) : showBusImage ? (
  <img
    src={
      isNewRoutemaster
        ? newRoutemasterImg
        : isEnviro400Mmc
        ? enviro400MmcImg
        : isEnviro400City
        ? enviro400CityImg
        : isSingleDeck
        ? singleDeckImg
        : isElectric200Mmc
        ? electric200MmcImg
        : isEnviro200Sd
        ? enviro200SdImg
        : isGeminiDd
        ? geminiDdImg
        : isStreetdeck
        ? streetdeckImg
        : isBakerloop
        ? bakerloopImg
        : isSuperloop
        ? superloopImg
        : busImg
    }
    alt="Bus"
    className="w-full max-w-[180px] object-contain"
  />
) : showTramImage ? (
  <img
    src={tramImg}
    alt="Tram"
    className="w-full max-w-[320px] object-contain"
  />
) : showBoatImage ? (
  <img
    src={boatImg}
    alt="River bus"
    className="w-full max-w-[320px] object-contain"
  />
) : platformTipIsLoading ? (
  <div
    className="rounded-lg border border-gray-200 bg-gray-100 px-3 py-2 text-center text-xs font-medium text-gray-500"
    role="status"
    aria-live="polite"
  >
    Loading platform tips…
  </div>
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
function ExpandedJourney({
  journey,
  index,
  onClose,
  extractedFares = [],
  onRefreshArrivalPlatforms,
  arrivalPlatformLoading = false,
}) {
  const totalDuration = journey.duration
  const durationParts = formatJourneyDurationParts(totalDuration)
  const departureTime = formatTime(journey.startDateTime)
  const arrivalTime = formatTime(journey.arrivalDateTime)

  const transitLegCount = journey.legs.filter(
    leg => leg.mode?.name !== 'walking'
  ).length

  const isWalkingOnly = transitLegCount === 0
  const isDirect = transitLegCount <= 1
  const changes = Math.max(0, transitLegCount - 1)

  const fareInfo = getFareInfo(journey)
  const pinkReaderStation = findPinkReaderStation(journey, extractedFares)

  useEffect(() => {
    // Arrival boards are intentionally requested only once the full journey
    // has been opened; compact cards never make these extra Darwin requests.
    onRefreshArrivalPlatforms?.(false)
    // The expanded overlay mounts once per selected journey. Intentionally do
    // not include the callback in dependencies: it is recreated by App renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="fixed inset-0 bg-gray-100 z-50 overflow-y-auto">
      <div className="max-w-6xl mx-auto p-4 pb-8 lg:pb-4">

        {/* Header */}
        <div className="bg-blue-600 rounded-xl text-white px-4 py-4 flex items-center justify-between mb-4 shadow-lg">
          <div>
  <p className="font-bold text-xl">Option {index + 1}</p>

  {/* Mobile: stack time and change info onto separate lines */}
  <div className="mt-0.5 flex flex-col text-sm sm:hidden">
    {departureTime && arrivalTime ? (
      <p className="text-blue-100">
        {departureTime} → {arrivalTime}
      </p>
    ) : null}
    <span className="text-blue-100">
      {isDirect
        ? 'Direct'
        : `${changes} change${changes !== 1 ? 's' : ''}`}
    </span>
  </div>

  {/* Desktop: keep existing single-line layout */}
  <div className="mt-0.5 hidden items-center gap-2 sm:flex">
    {departureTime && arrivalTime ? (
      <p className="text-blue-100 text-sm">
        {departureTime} → {arrivalTime}
      </p>
    ) : null}
    <span className="text-blue-200 text-sm">·</span>
    <span className="text-blue-100 text-sm">
      {isDirect
        ? 'Direct'
        : `${changes} change${changes !== 1 ? 's' : ''}`}
    </span>
  </div>
</div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              {durationParts.underOneHour ? (
                <p className="text-3xl font-bold leading-none">
                  <span>{durationParts.minutes}</span>
                  <span className="ml-1 text-[0.95rem] font-medium text-white/92">
                    min{durationParts.minutes === 1 ? '' : 's'}
                  </span>
                </p>
              ) : (
                <p className="text-3xl font-bold leading-none">
                  <span>{durationParts.hours}</span>
                  <span className="ml-1 text-[0.95rem] font-medium text-white/92">
                    hr{durationParts.hours === 1 ? '' : 's'}
                  </span>

                  {durationParts.minutes > 0 && (
                    <>
                      <span className="ml-2">{durationParts.minutes}</span>
                      <span className="ml-1 text-[0.95rem] font-medium text-white/92">
                        min{durationParts.minutes === 1 ? '' : 's'}
                      </span>
                    </>
                  )}
                </p>
              )}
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

        {/* ── Two column layout on wide screens ── */}
        <div className="flex flex-col lg:flex-row gap-4">

          {/* LEFT — Journey details */}
          <div className="flex flex-col gap-3 lg:w-3/5 shrink-0">

            {/* Fare info */}
                       <div className="bg-white rounded-xl shadow-sm px-4 py-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm text-gray-600 font-medium uppercase tracking-wide">
                <ContactlessPaymentIcon size={32} className="shrink-0" aria-hidden="true" />
                CONTACTLESS
              </span>
              {fareInfo ? (
                <div className="flex items-center gap-2 flex-wrap justify-end">
                  {fareInfo.paymentMethod !== 'CONTACTLESS' &&
  fareInfo.lowZone &&
  fareInfo.highZone && (
    <span className="text-xs text-gray-400">
      Zone {fareInfo.lowZone}
      {fareInfo.highZone !== fareInfo.lowZone
        ? `–${fareInfo.highZone}`
        : ''}
    </span>
  )}
                  <span className="bg-blue-50 text-blue-700 text-base font-bold px-2.5 py-1 rounded-full border border-blue-100">
                    {fareInfo.cost}
                  </span>
                  {fareInfo.hasMismatch && fareInfo.crossedOutCost && (
                    <span
                      title="Alternative fare calculation"
                      className="bg-gray-100 text-gray-400 text-xs px-2 py-1 rounded-full line-through"
                    >
                      {fareInfo.crossedOutCost}
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-xs text-gray-400 italic">Fare not available</span>
              )}
            </div>

            {/* Pink reader reminder */}
            {pinkReaderStation && (
              <div className="flex items-start gap-2 bg-pink-50 rounded-xl px-4 py-3 border border-pink-100">
                <span className="text-sm shrink-0">🩷</span>
                <div>
                  <p className="text-sm font-bold text-pink-700">
                    Touch pink reader at {pinkReaderStation}
                  </p>
                  <p className="text-xs text-pink-500 mt-0.5">
                    This qualifies your journey for a cheaper fare
                  </p>
                </div>
              </div>
            )}

            {/* All legs with platform tips */}
            <div className="journey-group-legs flex flex-col gap-3">
              {journey.legs.map((leg, i) => {
                const nextLeg = journey.legs[i + 1] || null
                const nextTransitLeg =
                journey.legs
                  .slice(i + 1)
                  .find(candidate => candidate.mode?.name !== 'walking') || null
                const isBusLeg = leg.mode?.name === 'bus'
                const isTramLeg = leg.mode?.name === 'tram'
                const isRiverBusLeg = leg.mode?.name === 'river-bus' ||
                 (leg.routeOptions?.[0]?.lineIdentifier?.id || '').toLowerCase().startsWith('rb')
                const lineId = leg.routeOptions?.[0]?.lineIdentifier?.id || ''
                const specialNationalRailImage = getSpecialNationalRailImage(leg)
                const nonTfLBusLeg = isNonTfLBusLeg(leg)

                const busAppearance = isBusLeg && !nonTfLBusLeg
                  ? getBusAppearanceFlags(lineId)
                  : {
                    isSuperloop: false,
                    isBakerloop: false,
                    isStreetdeck: false,
                    isGeminiDd: false,
                    isEnviro200Sd: false,
                    isElectric200Mmc: false,
                    isSingleDeck: false,
                    isEnviro400City: false,
                    isEnviro400Mmc: false,
                    isNewRoutemaster: false,
                    isDefaultBusImage: false,
                  }

                const liveRailSearchExpected = isWithinLiveRailSearchHorizon(
                  journey,
                  Date.now()
                )

                const arrivalPlatformResolutionPending = arrivalPlatformLoading ||
                  journeyHasPendingArrivalPlatformResolution(journey)

                const isReplacementBusLeg = isRailReplacementBusLeg(leg)
                const isLutonDartLeg = isLutonAirportDartLeg(leg)
                const tip = leg.mode?.name !== 'walking' &&
                  !isBusLeg &&
                  !isRiverBusLeg &&
                  !isReplacementBusLeg &&
                  !isLutonDartLeg
                  ? findPlatformTip(leg, nextLeg, {
                    liveRailSearchExpected,
                    arrivalPlatformResolutionPending,
                    connectionLeg: nextTransitLeg,
                  })
                  : null
                
                  const flatFarePillLabel = getVerifiedFlatFarePillLabelForLeg(leg)

                return (
                  <JourneyLeg
                    key={i}
                    leg={leg}
                    tip={tip}
                    specialNationalRailImage={specialNationalRailImage}
                    interchangeableLineChoices={
                      journey.interchangeableLineChoicesByLeg?.[i] || []
                    }
                    flatFarePillLabel={flatFarePillLabel}
                    showBusImage={isBusLeg}
                    showTramImage={isTramLeg}
                    showBoatImage={isRiverBusLeg}
                    isSuperloop={busAppearance.isSuperloop}
                    isBakerloop={busAppearance.isBakerloop}
                    isStreetdeck={busAppearance.isStreetdeck}
                    isGeminiDd={busAppearance.isGeminiDd}
                    isEnviro200Sd={busAppearance.isEnviro200Sd}
                    isElectric200Mmc={busAppearance.isElectric200Mmc}
                    isSingleDeck={busAppearance.isSingleDeck}
                    isEnviro400City={busAppearance.isEnviro400City}
                    isEnviro400Mmc={busAppearance.isEnviro400Mmc}
                    isNewRoutemaster={busAppearance.isNewRoutemaster}
                    showTip={true}
                    expandedView={true}
                    liveRailSearchExpected={liveRailSearchExpected}
                  />
                )
              })}
            </div>

            {/* Bottom back button */}
            <button
              onClick={onClose}
              className="w-full mt-2 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl transition-colors"
            >
              ← Back to all options
            </button>

          </div>

          {/* RIGHT — Map */}
          {/* On narrow screens this appears below; on wide screens it fills remaining space */}
          <div className="lg:w-2/5 h-[400px] lg:h-auto lg:min-h-[600px] rounded-xl overflow-hidden shadow-sm shrink -0">
            <JourneyMap journey={journey} />
          </div>

        </div>
      </div>
    </div>
  )
}

function getUniqueLaterDepartures(journeys) {
  if (!Array.isArray(journeys) || journeys.length <= 1) return []

  const representative = journeys[0]
  const representativeDeparture = representative?.startDateTime || null
  const seenDepartures = new Set()

  return journeys.slice(1).filter(journey => {
    const departure = journey?.startDateTime || ''

    // Never show the representative journey again.
    if (!departure || departure === representativeDeparture) {
      return false
    }

    // Only show one entry for each exact departure time.
    // This removes duplicate 12:30 / 12:30 entries.
    if (seenDepartures.has(departure)) {
      return false
    }

    seenDepartures.add(departure)
    return true
  })
}

function getInterchangeableChoicesForDeparture(journey, fallbackChoices = []) {
  const choices = journey?.interchangeableLineChoices?.length > 1
    ? journey.interchangeableLineChoices
    : fallbackChoices

  if (!Array.isArray(choices) || choices.length <= 1) return null

  const currentLine = (journey.legs || [])
    .map(leg => canonicaliseJourneyLine(leg))
    .find(line => choices.some(choice => choice.line === line))

  return currentLine
    ? { choices, currentLine }
    : null
}

function getInterchangeableLineForJourney(journey, fallbackChoices = []) {
  const choices = journey?.interchangeableLineChoices?.length > 1
    ? journey.interchangeableLineChoices
    : fallbackChoices

  if (!Array.isArray(choices) || choices.length <= 1) {
    return {
      choices: [],
      currentLine: null,
      currentChoice: null,
    }
  }

  const currentLine = (journey?.legs || [])
    .map(leg => canonicaliseJourneyLine(leg))
    .find(line => choices.some(choice => choice.line === line))

  const currentChoice = choices.find(
    choice => choice.line === currentLine
  ) || null

  return {
    choices,
    currentLine,
    currentChoice,
  }
}

// ─────────────────────────────────────────────
// COMPONENT — Grouped journey card
// ─────────────────────────────────────────────
function JourneyGroup({ journeys, groupIndex, onSelect, isCheapest = false, isAlsoCheapest = false, extractedFares = []}) {
  const first = journeys[0]
  const totalDuration = first.duration
  const durationParts = formatJourneyDurationParts(totalDuration)
  const departureTime = formatTime(first.startDateTime)
  const arrivalTime = formatTime(first.arrivalDateTime)
  const transitLegs = first.legs.filter(l => l.mode?.name !== 'walking')
  const isDirect = transitLegs.length <= 1
  const changes = Math.max(0, transitLegs.length - 1)
  const fareInfo = getFareInfo(first)
  const pinkReaderStation = findPinkReaderStation(first, extractedFares)
  const representativeInterchangeableChoices =
  first.interchangeableLineChoices || []
  const laterDepartures = getUniqueLaterDepartures(journeys)
  const representativeChoices = first.interchangeableLineChoices || []

  return (
    <div className="bg-white rounded-xl shadow-md overflow-hidden">

      {/* Header — clickable */}
                <button
        onClick={() => onSelect(first, groupIndex)}
        className={`w-full text-white px-4 py-3 transition-colors cursor-pointer ${
          isAlsoCheapest
            ? 'bg-green-500 hover:bg-green-600 active:bg-green-700'
            : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800'
        }`}
      >
        <div className="flex flex-col gap-1.5 text-left">
          <div className="flex items-center justify-between gap-3">
            <p className="font-bold text-xl leading-tight">
              {isAlsoCheapest
                ? `Option ${groupIndex + 1}`
                : `Option ${groupIndex + 1}`}
            </p>

            <div className="shrink-0 text-right leading-none whitespace-nowrap">
            {durationParts.underOneHour ? (
              <p className="text-xl font-bold">
                <span>{durationParts.minutes}</span>
                <span className="ml-1 text-[0.95rem] font-medium text-white/92">
                  min{durationParts.minutes === 1 ? '' : 's'}
                </span>
              </p>
            ) : (
              <p className="text-xl font-bold">
                <span>{durationParts.hours}</span>
                <span className="ml-0.5 text-[0.95rem] font-medium text-white/92">
                  hr{durationParts.hours === 1 ? '' : 's'}
                </span>
                {durationParts.minutes > 0 && (
                  <>
                    <span className="ml-2">{durationParts.minutes}</span>
                    <span className="ml-0.5 text-[0.95rem] font-medium text-white/92">
                      min{durationParts.minutes === 1 ? '' : 's'}
                    </span>
                  </>
                )}
              </p>
            )}
          </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-white/92">
            {departureTime && arrivalTime && (
              <span>{departureTime} → {arrivalTime}</span>
            )}

            <span className="text-white/75">·</span>

            <span>
              {isDirect
                ? 'Direct'
                : `${changes} change${changes !== 1 ? 's' : ''}`}
            </span>

            {isAlsoCheapest && (
              <>
                <span className="text-white/92">·</span>
                <span className="font-semibold text-white/95">Best value</span>
              </>
            )}
          </div>
        </div>
      </button>


      {/* Fare section */}
            <div className="border-t border-gray-100 px-4 pt-3 pb-2 bg-gray-50 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm text-gray-600 font-medium uppercase tracking-wide">
          <ContactlessPaymentIcon size={32} className="shrink-0" aria-hidden="true" />
          CONTACTLESS
        </span>
        {fareInfo ? (
          <div className="flex items-center gap-2 flex-wrap justify-end">

            {/* Main fare */}
            <span className="bg-blue-50 text-blue-700 text-base font-bold px-2.5 py-1 rounded-full border border-blue-100">
              {fareInfo.cost}
            </span>
            {/* Crossed out fare if mismatch */}
            {fareInfo.hasMismatch && fareInfo.crossedOutCost && (
              <span
                title="Alternative fare calculation"
                className="bg-gray-100 text-gray-400 text-xs px-2 py-1 rounded-full line-through"
              >
                {fareInfo.crossedOutCost}
              </span>
            )}
          </div>
        ) : (
          <span className="text-xs text-gray-400 italic">
            Fare not available
          </span>
        )}
      </div>

      {/* Pink reader reminder */}
      {pinkReaderStation && (
        <div className="mx-4 mt-3 flex items-start gap-2 bg-pink-50 rounded-lg px-3 py-2 border border-pink-100">
          <span className="text-sm shrink-0">🩷</span>
          <p className="text-xs text-pink-700 font-medium">
            Touch pink reader at <span className="font-bold">{pinkReaderStation}</span> for cheaper fare
          </p>
        </div>
      )}

      {/* Journey legs */}
      <div className="journey-group-legs px-4 pb-4 pt-2 flex flex-col gap-3">
        {first.legs.map((leg, i) => {
  const nextLeg = first.legs[i + 1] || null
    const flatFarePillLabel = getVerifiedFlatFarePillLabelForLeg(leg)
  const nextTransitLeg =
    first.legs
      .slice(i + 1)
      .find(candidate => candidate.mode?.name !== 'walking') || null

  const isBusLeg = leg.mode?.name === 'bus'
  const isRiverBusLeg = leg.mode?.name === 'river-bus' ||
    (leg.routeOptions?.[0]?.lineIdentifier?.id || '').toLowerCase().startsWith('rb')
  const isReplacementBusLeg = isRailReplacementBusLeg(leg)
  const isLutonDartLeg = isLutonAirportDartLeg(leg)

  const liveRailSearchExpected = isWithinLiveRailSearchHorizon(
    first,
    Date.now()
  )
  const arrivalPlatformResolutionPending = journeyHasPendingArrivalPlatformResolution(first)

  const tip = leg.mode?.name !== 'walking' &&
    !isBusLeg &&
    !isRiverBusLeg &&
    !isReplacementBusLeg &&
    !isLutonDartLeg
    ? findPlatformTip(leg, nextLeg, {
        liveRailSearchExpected,
        arrivalPlatformResolutionPending,
        connectionLeg: nextTransitLeg,
      })
    : null

  return (
    <JourneyLeg
      key={i}
      leg={leg}
      tip={tip}
      interchangeableLineChoices={
        first.interchangeableLineChoicesByLeg?.[i] || []
      }
      flatFarePillLabel={flatFarePillLabel}
      expandedView={false}
      liveRailSearchExpected={liveRailSearchExpected}
    />
  )
})}
      </div>

      {/* Later departures on same route */}
      {laterDepartures.length > 0 && (
        <div className="border-t border-gray-100 px-4 py-3 bg-gray-50">
          <p className="text-xs text-gray-400 font-medium mb-2 uppercase tracking-wide">
            Later departures on this route
          </p>

          <div className="flex flex-wrap gap-2">
            {laterDepartures.map((j, i) => {
              const thisFare = getFareInfo(j)
              const isCheaper =
                fareInfo &&
                thisFare &&
                thisFare.rawCost < fareInfo.rawCost

              const interchangeable = getInterchangeableLineForJourney(
                j,
                representativeInterchangeableChoices
              )

              const isInterchangeable =
                interchangeable.choices.length > 1 &&
                interchangeable.currentChoice

              return (
                <button
                  key={`${j.startDateTime || 'departure'}-${i}`}
                  onClick={() => onSelect(j, groupIndex)}
                  className={`w-fit whitespace-nowrap text-sm font-medium px-3 py-1 rounded-full border transition-colors ${
                    isCheaper
                      ? 'bg-green-50 hover:bg-green-100 text-green-700 border-green-200'
                      : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-100'
                  }`}
                >
                  <span>{formatTime(j.startDateTime)}</span>

                  {isInterchangeable ? (
                    <span
                      className="ml-1.5 inline-block h-2.5 w-2.5 rounded-full border border-white align-[-1px] shadow-sm"
                      style={{
                        backgroundColor: interchangeable.currentChoice.colour,
                      }}
                      title={interchangeable.currentChoice.label}
                      aria-label={interchangeable.currentChoice.label}
                    />
                  ) : null}

                  {isCheaper && thisFare ? (
                    <span className="ml-1 text-xs">
                      · {thisFare.cost}
                    </span>
                  ) : null}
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
// COMPONENT — Cheapest fare info card
// shown when we found a cheaper fare but
// couldn't find a matching journey itinerary
// ─────────────────────────────────────────────
function CheapestFareCard({
  fares,
  fareEndpointLabel,
  onFindPinkFareRoute,
  pinkRouteResults = {},
  onOpenGeneratedJourney,
}) {
  if (!fares || fares.length === 0) return null

  const lowestCost = fares[0].offPeakCost || fares[0].cost
  const cheapestFares = fares.filter(f =>
    (f.offPeakCost || f.cost) === lowestCost
  )
  const secondaryFares = fares.filter(f =>
    (f.offPeakCost || f.cost) > lowestCost
  )

    function FareEntry({ fare, small = false }) {
      const fareKey = `${fare.routeDescription}|${fare.validatorInformation || ''}|${fare.ticketTime || ''}`
      const pinkRouteState = pinkRouteResults[fareKey] || null
    // ── Detect anytime fare — peak and off peak are identical ──
    const isAnytime = fare.offPeakCost && fare.peakCost &&
      fare.offPeakCost === fare.peakCost

    return (
      <div className="flex flex-col gap-1.5">

        {/* Heathrow terminal label */}
        {fare.heathrowLabel && (
          <div className="flex items-center gap-1.5 bg-indigo-50 rounded-lg px-2 py-1.5 border border-indigo-100">
            <span className="text-sm shrink-0">✈️</span>
            <p className={`font-semibold text-indigo-700 ${small ? 'text-xs' : 'text-sm'}`}>
              {fare.heathrowLabel}
            </p>
          </div>
        )}

        {/* Cost row */}
        <div className="flex items-center gap-2 flex-wrap">
          {isAnytime ? (
            // ── Anytime fare — show price once, no peak/off peak labels ──
            <span className={`font-bold text-gray-800 ${small ? 'text-sm' : 'text-base'}`}>
              {formatFare(fare.offPeakCost)}
            </span>
          ) : (
            // ── Separate peak and off peak prices ──
            <>
              {fare.offPeakCost && (
                <span className={`font-bold text-gray-800 ${small ? 'text-sm' : 'text-base'}`}>
                  {formatFare(fare.offPeakCost)}
                  <span className="ml-1 text-xs font-normal text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded-full">
                    Off Peak
                  </span>
                </span>
              )}
              {fare.peakCost && (
                <span className={`font-semibold text-gray-500 ${small ? 'text-xs' : 'text-sm'}`}>
                  · {formatFare(fare.peakCost)}
                  <span className="ml-1 text-xs font-normal text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded-full">
                    Peak
                  </span>
                </span>
              )}
            </>
          )}
        </div>

        {/* Route description */}
        {fare.routeDescription && (
          <div className="flex items-start gap-1.5">
            <span className={`shrink-0 ${small ? 'text-xs' : 'text-sm'}`}>🗺️</span>
            <p className={`text-gray-600 ${small ? 'text-xs' : 'text-sm'}`}>
              {fare.routeDescription}
            </p>
          </div>
        )}

        {/* Pink reader */}
        {fare.validatorInformation && (
          <div className="flex items-start gap-1.5 bg-pink-50 rounded-lg p-2 border border-pink-100">
            <span className={`shrink-0 ${small ? 'text-xs' : 'text-sm'}`}>🩷</span>
            <div>
              <p className={`font-semibold text-pink-700 ${small ? 'text-xs' : 'text-sm'}`}>
                Touch pink reader at:
              </p>
              <p className={`text-pink-600 ${small ? 'text-xs' : 'text-sm'}`}>
                {fare.validatorInformation}
              </p>
            </div>
          </div>
        )}

        {/* Time restriction */}
        {isAnytime ? (
          // ── Anytime — single clean message instead of two identical rows ──
          <div className="flex items-start gap-1.5 bg-gray-50 rounded-lg p-2 border border-gray-100">
            <span className={`shrink-0 ${small ? 'text-xs' : 'text-sm'}`}>🕐</span>
            <p className={`text-gray-600 ${small ? 'text-xs' : 'text-sm'}`}>
              Fare applies at all times
            </p>
          </div>
        ) : (
          <>
            {/* Peak time restriction */}
            {fare.peakTimeDescription && (
              <div className="flex items-start gap-1.5 bg-orange-50 rounded-lg p-2 border border-orange-100">
                <span className={`shrink-0 ${small ? 'text-xs' : 'text-sm'}`}>🕐</span>
                <p className={`text-orange-600 ${small ? 'text-xs' : 'text-sm'}`}>
                  Peak: {fare.peakTimeDescription}
                </p>
              </div>
            )}
            {/* Off peak time restriction */}
            {fare.ticketTimeDescription && (
              <div className="flex items-start gap-1.5 bg-gray-50 rounded-lg p-2 border border-gray-100">
                <span className={`shrink-0 ${small ? 'text-xs' : 'text-sm'}`}>🕐</span>
                <p className={`text-gray-600 ${small ? 'text-xs' : 'text-sm'}`}>
                  Off Peak: {fare.ticketTimeDescription}
                </p>
              </div>
            )}
          </>
        )}

                {onFindPinkFareRoute &&
                    !String(fare.routeDescription || '').toLowerCase().includes('default route') && (
          <div className="pt-1">
            {!pinkRouteState && (
              <button
                type="button"
                onClick={() => onFindPinkFareRoute(fare)}
                className={`rounded-lg bg-pink-500 px-3 py-2 font-semibold text-white hover:bg-pink-600 transition-colors ${
                  small ? 'text-xs' : 'text-sm'
                }`}
              >
                Find route for this fare
              </button>
            )}

            {pinkRouteState?.status === 'loading' && (
              <div className="rounded-lg bg-pink-50 px-3 py-2 text-sm text-pink-700 border border-pink-100">
                Finding route… ⏳
              </div>
            )}

            {pinkRouteState?.status === 'failed' && (
              <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 border border-red-100">
                {pinkRouteState.error || 'Could not find a valid itinerary for this fare.'}
              </div>
            )}

            {pinkRouteState?.status === 'success' && pinkRouteState.journey && (
              <div className="rounded-xl border border-green-200 bg-green-50 p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <p className="text-sm font-bold text-green-800">
                      Route found
                    </p>
                    <p className="text-xs text-green-700">
                      {formatTime(pinkRouteState.journey.startDateTime)} → {formatTime(pinkRouteState.journey.arrivalDateTime)} · {pinkRouteState.journey.duration} mins
                    </p>
                  </div>

                  {onOpenGeneratedJourney && (
                    <button
                      type="button"
                      onClick={() => onOpenGeneratedJourney(pinkRouteState.journey)}
                      className="rounded-lg bg-green-600 px-3 py-2 text-xs font-semibold text-white hover:bg-green-700 transition-colors"
                    >
                      Open route
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {pinkRouteState.journey.legs
                    ?.filter(leg => leg.mode?.name !== 'walking')
                    ?.map((leg, index) => (
                      <span
                        key={`${leg.departurePoint?.commonName || 'leg'}-${index}`}
                        className="rounded-full bg-white px-2 py-1 text-xs text-green-700 border border-green-200"
                      >
                        {getDisplayedServiceName(leg)}: {cleanStationName(
                          leg.departurePoint?.commonName || ''
                        )} → {cleanStationName(
                          leg.arrivalPoint?.commonName || ''
                        )}
                      </span>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}

      </div>
    )
  }

  return (
    <div className="bg-white rounded-xl shadow-md overflow-hidden">

            {/* Pink header */}
<div className="w-full bg-pink-400 text-white px-4 py-3">
  <div className="flex items-center justify-between gap-3">
    <p className="font-bold text-xl leading-tight">Other fares</p>
    <div className="shrink-0 text-right leading-none whitespace-nowrap">
      <p className="text-xl font-bold">
        <span className="text-[0.95rem] font-medium text-white/80">from </span>
        <span>{formatFare(lowestCost)}</span>
      </p>
    </div>
  </div>
  {fareEndpointLabel && (
    <p className="text-sm text-white/92 mt-1">
      🚉 {fareEndpointLabel}
    </p>
  )}
</div>

      <div className="p-4 flex flex-col gap-4">

        {/* Cheapest fares — full size */}
        {cheapestFares.map((fare, i) => (
          <div key={i}>
            <FareEntry fare={fare} small={false} />
            {i < cheapestFares.length - 1 && (
              <div className="border-t border-pink-100 mt-3" />
            )}
          </div>
        ))}

        {/* Secondary cheaper fares — smaller */}
        {secondaryFares.length > 0 && (
          <div className="border-t border-gray-100 pt-3 flex flex-col gap-3">
            <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
              Other options
            </p>
            {secondaryFares.map((fare, i) => (
              <div key={i}>
                <FareEntry fare={fare} small={true} />
                {i < secondaryFares.length - 1 && (
                  <div className="border-t border-gray-100 mt-2" />
                )}
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  )
}

// ─────────────────────────────────────────────
// HELPER — Known station name to NaPTAN mappings
// for stations where TfL doesn't return a NaPTAN
// ─────────────────────────────────────────────
const KNOWN_STATION_NAPTANS = {
  'london st pancras international': '910GSTPX',
  'st pancras international': '910GSTPX',
  'london blackfriars': '910GBLKFR',
  'city thameslink': '910GCTYTML',
  'london bridge': '910GLNDNBDC',
  'london cannon street': '910GCNNSTRT',
  'london charing cross': '910GCHX',
  'london fenchurch street': '910GFNCHSTS',
  'london liverpool street': '910GLIVST',
  'liverpool street': '940GZZLULVT',
  'london marylebone': '910GMARYLBN',
  'london paddington': '910GPADTON',
  'london victoria': '910GVICTRIA',
  'london waterloo': '910GWATRLMN',
  'london waterloo east': '910GWATRLOE',
  "london king's cross": '910GKNGX',
  'london kings cross': '910GKNGX',
  'london euston': '910GEUSTON',
}

// ─────────────────────────────────────────────
// HELPER — Detect special long-distance National Rail operators
// whose expanded desktop view uses a company image instead of
// platform-tip train diagrams.
//
// This is deliberately separate from LINE_STOCK_IMAGES so the
// Avanti/LNER carveout cannot affect existing train image selection,
// platform-tip resolution, or image preloading.
// ─────────────────────────────────────────────
function getSpecialNationalRailOperator(leg) {
  const values = [
    leg?.routeOptions?.[0]?.lineIdentifier?.id,
    leg?.routeOptions?.[0]?.name,
    leg?.operator?.name,
    leg?.operator?.id,
    leg?.serviceOperator?.name,
    leg?.serviceOperator?.id,
  ]
    .map(value => String(value || '').toLowerCase().trim())
    .filter(Boolean)

  const combined = values.join(' | ')

  if (
    combined.includes('avanti west coast') ||
    combined.includes('avanti')
  ) {
    return 'avanti'
  }

  if (
    combined.includes('london north eastern railway') ||
    combined.includes('lner')
  ) {
    return 'lner'
  }

  return null
}

function getSpecialNationalRailImage(leg) {
  const operator = getSpecialNationalRailOperator(leg)

  if (operator === 'avanti') return avantiImg
  if (operator === 'lner') return lnerImg

  return null
}

// ─────────────────────────────────────────────
// HELPER — Detect if a leg is Heathrow Express
// or Gatwick Express
// ─────────────────────────────────────────────
function isHeathrowExpressLeg(leg) {
  const lineId = (leg.routeOptions?.[0]?.lineIdentifier?.id || '').toLowerCase()
  const lineName = (leg.routeOptions?.[0]?.name || '').toLowerCase()
  return lineId === 'heathrow-express' || lineName.includes('heathrow express')
}

function isGatwickExpressLeg(leg) {
  const lineId = (leg.routeOptions?.[0]?.lineIdentifier?.id || '').toLowerCase()
  const lineName = (leg.routeOptions?.[0]?.name || '').toLowerCase()
  return lineId === 'gatwick-express' || lineName.includes('gatwick express')
}

// ─────────────────────────────────────────────
// HELPER — Get Heathrow Express PAYG fare
// Fixed fares regardless of origin/destination
// HEX is not part of TfL PAYG — it has its own
// fixed Oyster/contactless fares
// ─────────────────────────────────────────────
const HEATHROW_EXPRESS_FARES = {
  // Paddington ↔ Heathrow Terminals 2&3
  'paddington-terminals23-offpeak': 2600,  // £25.50
  'paddington-terminals23-peak':    2600,  // £25.50 (same — no peak pricing)
  // Paddington ↔ Heathrow Terminal 5
  'paddington-terminal5-offpeak':   2600,
  'paddington-terminal5-peak':      2600,
  // Paddington ↔ Heathrow Terminal 4
  // T4 requires change at T2/3 — same fare
  'paddington-terminal4-offpeak':   2600,
  'paddington-terminal4-peak':      2600,
}

const GATWICK_EXPRESS_FARES = {
  // Victoria ↔ Gatwick Airport
  'victoria-gatwick-offpeak': 2400,  
  'victoria-gatwick-peak':    2400, 
}

function getHeathrowExpressFare(leg, isPeak) {
  // HEX always runs Paddington ↔ Heathrow
  // Fare is fixed regardless of which terminal
  return isPeak
    ? HEATHROW_EXPRESS_FARES['paddington-terminals23-peak']
    : HEATHROW_EXPRESS_FARES['paddington-terminals23-offpeak']
}

function getGatwickExpressFare(leg, isPeak) {
  return isPeak
    ? GATWICK_EXPRESS_FARES['victoria-gatwick-peak']
    : GATWICK_EXPRESS_FARES['victoria-gatwick-offpeak']
}


// ─────────────────────────────────────────────
// HELPER — Stations within GEX PAYG zone
// Only Victoria and Gatwick Airport are the
// core endpoints — bundled stations north of
// Gatwick are handled via the fares API
// ─────────────────────────────────────────────
const OUTSIDE_GEX_PAYG_ZONE = [
  'brighton',
  'haywards heath',
  'burgess hill',
  'wivelsfield',
  'hassocks',
  'preston park',
]

function isOutOfZoneGatwickExpressLeg(leg) {
  const lineId = (leg.routeOptions?.[0]?.lineIdentifier?.id || '').toLowerCase()
  const lineName = (leg.routeOptions?.[0]?.name || '').toLowerCase()
  const isGEX = lineId === 'gatwick-express' || lineName.includes('gatwick express')
  if (!isGEX) return false

  const from = cleanStationName(leg.departurePoint?.commonName || '').toLowerCase()
  const to = cleanStationName(leg.arrivalPoint?.commonName || '').toLowerCase()

  return OUTSIDE_GEX_PAYG_ZONE.some(s =>
    from.includes(s) || to.includes(s)
  )
}

// ─────────────────────────────────────────────
// HELPER — Extract GEX fare from fares data
// Looks for the Gatwick Express specific row
// in the fares API response
// ─────────────────────────────────────────────
function getGatwickExpressFareFromData(faresData, isPeak) {
  for (const section of faresData) {
    for (const row of (section.rows || [])) {
      const desc = (row.routeDescription || '').toLowerCase()
      if (!desc.includes('gatwick express')) continue

      const tickets = row.ticketsAvailable || []
      const payg = tickets.filter(t => t.ticketType?.type === 'Pay as you go')

      const ticket = isPeak
        ? payg.find(t => t.ticketTime?.type?.trim() === 'Peak') ||
          payg.find(t => t.ticketTime?.type?.trim() === 'Anytime')
        : payg.find(t => t.ticketTime?.type?.trim() === 'Off Peak') ||
          payg.find(t => t.ticketTime?.type?.trim() === 'Anytime')

      if (ticket) {
        return Math.round(parseFloat(ticket.cost) * 100)
      }
    }
  }
  return null
}

// ─────────────────────────────────────────────
// HELPER — Detect Southeastern High Speed leg
// between Stratford International and St Pancras
// This is a fixed fare charged independently
// like Heathrow Express and Gatwick Express
// ─────────────────────────────────────────────
function isSoutheasternHighSpeedLeg(leg) {
  const mode = leg.mode?.name?.toLowerCase() || ''
  const lineId = (leg.routeOptions?.[0]?.lineIdentifier?.id || '').toLowerCase()
  const lineName = (leg.routeOptions?.[0]?.name || '').toLowerCase()

  const isSoutheastern = (
    mode === 'national-rail' &&
    (lineId.includes('southeastern') || lineName.includes('southeastern'))
  )

  if (!isSoutheastern) return false

  // Only the Stratford International ↔ St Pancras segment
  const from = cleanStationName(
    leg.departurePoint?.commonName || ''
  ).toLowerCase()
  const to = cleanStationName(
    leg.arrivalPoint?.commonName || ''
  ).toLowerCase()

  const isStratford = (s) =>
    s.includes('stratford international')

  const isStPancras = (s) =>
    s.includes('st pancras') || s.includes('pancras international')

  return (
    (isStratford(from) && isStPancras(to)) ||
    (isStPancras(from) && isStratford(to))
  )
}

// ─────────────────────────────────────────────
// Southeastern High Speed PAYG fares
// Stratford International ↔ St Pancras International
// Peak and Off Peak Oyster/contactless fares
// ─────────────────────────────────────────────
const SOUTHEASTERN_HS_FARES = {
  peak:    740,
  offPeak: 510,
}

function getSoutheasternHighSpeedFare(isPeak) {
  return isPeak
    ? SOUTHEASTERN_HS_FARES.peak
    : SOUTHEASTERN_HS_FARES.offPeak
}

function getHeathrowExpressFareFromStageRows(faresForStage = [], departureTime = null) {
  if (!Array.isArray(faresForStage) || faresForStage.length === 0) {
    return null
  }

  const heathrowRows = faresForStage.filter(fare => {
    const desc = String(fare.routeDescription || '').toLowerCase()
    return desc.includes('heathrow express')
  })

  if (heathrowRows.length === 0) {
    return null
  }

  const applicableRow = chooseApplicableFareRowForMatchedSet(
    heathrowRows,
    departureTime
  )

  return applicableRow?.cost ?? null
}

function resolveNaptanFromName(naptanId, stationName, mode = null) {
  const isValidTransitNaptan = naptanId &&
    !naptanId.startsWith('HUB') &&
    !naptanId.startsWith('490') &&
    !naptanId.startsWith('910GHTRBUS')

  if (isValidTransitNaptan) return naptanId
  if (!stationName) return null

  const normalizedName = stationName
    .toLowerCase()
    .replace(/ rail station$/i, '')
    .replace(/ underground station$/i, '')
    .replace(/ dlr station$/i, '')
    .replace(/ overground station$/i, '')
    .replace(/ elizabeth line station$/i, '')
    .replace(/ tram stop$/i, '')
    .replace(/ ferry terminal$/i, '')
    .replace(/ bus station$/i, '')
    .replace(/ station$/i, '')
    .trim()

  // ── Heathrow — resolve based on mode ──
  if (normalizedName.includes('heathrow')) {
    const isElizabethOrNR = [
      'elizabeth', 'elizabeth-line', 'national-rail'
    ].includes(mode)

    if (normalizedName.includes('terminal 5') || normalizedName.includes('terminals 5')) {
      return isElizabethOrNR ? '910GHTRWTM5' : '940GZZLUHR5'
    }
    if (normalizedName.includes('terminal 4')) {
      return isElizabethOrNR ? '910GHTRWTE4' : '940GZZLUHR4'
    }
    if (
      normalizedName.includes('terminal 2') ||
      normalizedName.includes('terminal 3') ||
      normalizedName.includes('terminals 2') ||
      normalizedName.includes('terminals 3')
    ) {
      return isElizabethOrNR ? '910GHTRWAPT' : '940GZZLUHRC'
    }
    return isElizabethOrNR ? '910GHTRWAPT' : '940GZZLUHRC'
  }

  // ── St Pancras ──
  if (
    normalizedName.includes('st pancras') ||
    normalizedName.includes("king's cross st")
  ) {
    if (mode === 'national-rail') return '910GSTPX'
    return null
  }

  if (mode === 'national-rail') {
    if (
      normalizedName.includes("king's cross") &&
      !normalizedName.includes('underground')
    ) {
      return '910GKNGX'
    }
  }


  const cleaned = cleanStationName(stationName).toLowerCase()
  return KNOWN_STATION_NAPTANS[cleaned] || null
}

function detectHeathrowTerminalFromValue(value, journeyStationName = '') {
  const rawValue = String(value || '').toLowerCase().trim()
  const stationName = cleanStationName(journeyStationName || '').toLowerCase().trim()

  const HEATHROW_BOTH_NAPTANS = [
    {
      label: 'Terminals 2 & 3',
      tube: '940GZZLUHRC',
      nr: '910GHTRWAPT',
      hubCodes: ['HUBHXC', 'HUBH13', 'HUBHX2', 'HUBHX3'],
      naptans: ['940GZZLUHRC', '910GHTRWAPT'],
      keywords: ['terminal 2', 'terminal 3', 'terminals 2', 'terminals 2 & 3'],
    },
    {
      label: 'Terminal 4',
      tube: '940GZZLUHR4',
      nr: '910GHTRWTE4',
      hubCodes: ['HUBHX4'],
      naptans: ['940GZZLUHR4', '910GHTRWTE4'],
      keywords: ['terminal 4', 'heathrow t4'],
    },
    {
      label: 'Terminal 5',
      tube: '940GZZLUHR5',
      nr: '910GHTRWTM5',
      hubCodes: ['HUBHX5'],
      naptans: ['940GZZLUHR5', '910GHTRWTM5'],
      keywords: ['terminal 5', 'heathrow t5'],
    },
  ]

  return HEATHROW_BOTH_NAPTANS.find(terminal =>
    terminal.hubCodes.some(code => code.toLowerCase() === rawValue) ||
    terminal.naptans.some(code => code.toLowerCase() === rawValue) ||
    terminal.keywords.some(keyword => rawValue.includes(keyword)) ||
    terminal.keywords.some(keyword => stationName.includes(keyword))
  ) || null
}

function getJourneyEndpointStationNames(journeys = []) {
  const names = {
    from: '',
    to: '',
  }

  for (const journey of journeys) {
    const nonWalkingLegs = (journey?.legs || []).filter(
      leg => leg.mode?.name !== 'walking'
    )

    if (!names.from) {
      const firstTransitLeg = nonWalkingLegs[0]
      names.from = cleanStationName(
        firstTransitLeg?.departurePoint?.commonName || ''
      ).toLowerCase()
    }

    if (!names.to) {
      const lastTransitLeg = nonWalkingLegs[nonWalkingLegs.length - 1]
      names.to = cleanStationName(
        lastTransitLeg?.arrivalPoint?.commonName || ''
      ).toLowerCase()
    }

    if (names.from && names.to) break
  }

  return names
}

function deduplicateHeathrowCardFares(fares = []) {
  const seen = new Set()

  return fares.filter(fare => {
    if (fare.ticketTime === 'Peak') return false

    const key = [
      fare.heathrowLabel || '',
      fare.routeDescription || '',
      fare.validatorInformation || '',
      fare.ticketTime || '',
      fare.offPeakCost || fare.cost || '',
      fare.peakCost || '',
    ].join('|')

    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// ─────────────────────────────────────────────
// HELPER — Resolve the correct from/to NaPTANs
// for a single journey's fare lookup
// Each journey may end at a different station
// (e.g. tube vs NR at St Pancras)
// ─────────────────────────────────────────────
function resolveJourneyFareNaptans(journey, fromInput, toInput) {
  const nonWalkingLegs = journey.legs.filter(l => l.mode?.name !== 'walking')
  if (nonWalkingLegs.length === 0) return { fromId: fromInput, toId: toInput }

  const throughFareLegs = nonWalkingLegs.filter(l =>
    isThroughFareMode(l) && !isLutonAirportDartLeg(l)
  )
  const firstTransitLeg = throughFareLegs[0] ?? nonWalkingLegs[0]
  const lastTransitLeg = throughFareLegs[throughFareLegs.length - 1] ?? nonWalkingLegs[nonWalkingLegs.length - 1]

  const isFromAddress = /^-?\d+\.?\d*,-?\d+\.?\d*$/.test(fromInput)
  const isToAddress = /^-?\d+\.?\d*,-?\d+\.?\d*$/.test(toInput)

  // ── FROM ──
  let fromId = isFromAddress
    ? firstTransitLeg?.departurePoint?.naptanId || fromInput
    : fromInput

  if (!isFromAddress) {
    const resolved = resolveNaptanFromName(
      firstTransitLeg?.departurePoint?.naptanId,
      firstTransitLeg?.departurePoint?.commonName,
      firstTransitLeg?.mode?.name
    )
    if (resolved && !resolved.startsWith('HUB')) {
      fromId = resolved
    }
  }

  // ── TO — use this journey's actual last leg arrival ──
  let toId = isToAddress
    ? lastTransitLeg?.arrivalPoint?.naptanId || toInput
    : toInput

  if (!isToAddress) {
    const resolved = resolveNaptanFromName(
      lastTransitLeg?.arrivalPoint?.naptanId,
      lastTransitLeg?.arrivalPoint?.commonName,
      lastTransitLeg?.mode?.name
    )
    if (resolved && !resolved.startsWith('HUB')) {
      toId = resolved
    }
  }

  console.log('Per-journey NaPTANs:', {
    fromId,
    toId,
    fromStation: firstTransitLeg?.departurePoint?.commonName,
    toStation: lastTransitLeg?.arrivalPoint?.commonName,
    toMode: lastTransitLeg?.mode?.name,
  })

  return { fromId, toId, fromMode: firstTransitLeg?.mode?.name, toMode: lastTransitLeg?.mode?.name }
}

// ─────────────────────────────────────────────
// HELPER — Check if journey is a free Heathrow
// intra-terminal transfer on the Piccadilly line
// Transfers between Hatton Cross and any terminal,
// or between terminals, are free at all times
// ─────────────────────────────────────────────
const HEATHROW_FREE_TRANSFER_STATIONS = [
  'heathrow terminal 5',
  'heathrow terminal 4',
  'heathrow terminals 2 & 3',
  'heathrow terminal 2',
  'heathrow terminal 3',
  'hatton cross',
]

function isHeathrowFreeTransfer(journey) {
  const nonWalkingLegs = journey.legs.filter(
    l => l.mode?.name !== 'walking'
  )

  // Must be a single leg journey
  if (nonWalkingLegs.length !== 1) return false

  const leg = nonWalkingLegs[0]

  // Must be Piccadilly line
  const lineId = (
    leg.routeOptions?.[0]?.lineIdentifier?.id || ''
  ).toLowerCase()
  if (lineId !== 'piccadilly') return false

  const from = cleanStationName(
    leg.departurePoint?.commonName || ''
  ).toLowerCase()
  const to = cleanStationName(
    leg.arrivalPoint?.commonName || ''
  ).toLowerCase()

  const fromIsHeathrow = HEATHROW_FREE_TRANSFER_STATIONS.some(s =>
    from.includes(s) || s.includes(from)
  )
  const toIsHeathrow = HEATHROW_FREE_TRANSFER_STATIONS.some(s =>
    to.includes(s) || s.includes(to)
  )

  console.log('Heathrow free transfer check:', { from, to, fromIsHeathrow, toIsHeathrow })

  return fromIsHeathrow && toIsHeathrow
}

// ── Also treat Elizabeth line inter-terminal as free ──
// e.g. HEX to T2/3 + Elizabeth line to T4
function isHeathrowInterTerminalLeg(leg) {
  const lineId = (leg.routeOptions?.[0]?.lineIdentifier?.id || '').toLowerCase()
  const mode = leg.mode?.name?.toLowerCase() || ''

  const isEligibleLine =
    lineId === 'piccadilly' ||
    lineId === 'elizabeth' ||
    mode === 'elizabeth-line'

  if (!isEligibleLine) return false

  const from = cleanStationName(
    leg.departurePoint?.commonName || ''
  ).toLowerCase()
  const to = cleanStationName(
    leg.arrivalPoint?.commonName || ''
  ).toLowerCase()

  const heathrowStations = [
    'heathrow terminal 5',
    'heathrow terminal 4',
    'heathrow terminals 2 & 3',
    'heathrow terminal 2',
    'heathrow terminal 3',
    'hatton cross',
  ]

  const fromIsHeathrow = heathrowStations.some(s =>
    from.includes(s) || s.includes(from)
  )
  const toIsHeathrow = heathrowStations.some(s =>
    to.includes(s) || s.includes(to)
  )

  return fromIsHeathrow && toIsHeathrow
}




function coordinateString(coords) {
  if (!Array.isArray(coords) || coords.length < 2) return null

  const lat = Number(coords[0])
  const lon = Number(coords[1])

  return Number.isFinite(lat) && Number.isFinite(lon)
    ? `${lat},${lon}`
    : null
}

function isCoordinateInput(value) {
  return /^-?\\d+\\.?\\d*,-?\\d+\\.?\\d*$/.test(String(value || '').trim())
}

async function resolveSearchEndpointCoordinate(value) {
  if (!value) return null

  if (isCoordinateInput(value)) {
    return String(value)
      .split(',')
      .map(Number)
  }

  return getStopPointCoordinates(value)
}

function getTransitPointKey(point) {
  const naptan = String(
    point?.naptanId || point?.id || ''
  ).trim()

  if (naptan && !naptan.startsWith('HUB')) {
    return naptan.toLowerCase()
  }

  return String(
    point?.commonName || point?.name || ''
  )
    .toLowerCase()
    .replace(/ underground station$/i, '')
    .replace(/ rail station$/i, '')
    .replace(/ dlr station$/i, '')
    .replace(/ overground station$/i, '')
    .replace(/ elizabeth line station$/i, '')
    .trim()
}

function getTransitSkeletonSignature(journey) {
  return (journey?.legs || [])
    .filter(leg => leg.mode?.name !== 'walking')
    .map(leg => {
      const route = String(
        leg.routeOptions?.[0]?.lineIdentifier?.id ||
        leg.routeOptions?.[0]?.name ||
        leg.mode?.name ||
        ''
      ).trim().toLowerCase()

      return [
        String(leg.mode?.name || leg.mode?.id || '').toLowerCase(),
        route,
        getTransitPointKey(leg.departurePoint),
        getTransitPointKey(leg.arrivalPoint),
        leg.departureTime || '',
        leg.arrivalTime || '',
      ].join('~')
    })
    .join('|')
}

function mergeCoordinateProbeJourneys(originalJourneys, probeJourneys) {
  const originalSignatures = new Set(
    originalJourneys.map(getTransitSkeletonSignature)
  )
  const seenProbeSignatures = new Set()
  const retained = []

  probeJourneys.forEach(journey => {
    const signature = getTransitSkeletonSignature(journey)

    if (originalSignatures.has(signature)) {
      console.info(
        '[CoordinateBusProbe] Suppressed transit-duplicate probe:',
        journey.coordinateBusWalkProbeWarning || signature
      )
      return
    }

    if (seenProbeSignatures.has(signature)) {
      console.info(
        '[CoordinateBusProbe] Suppressed duplicate probe result:',
        journey.coordinateBusWalkProbeWarning || signature
      )
      return
    }

    seenProbeSignatures.add(signature)
    retained.push(journey)
  })

  return [...originalJourneys, ...retained]
}

function getJourneyEdgeShortBusTargets(journey) {
  return getEdgeBusCoordinateProbeTargets(journey)
}

function getSuppressedJourneySummary(journey) {
  const targets = getJourneyEdgeShortBusTargets(journey)

  return {
    duration: journey?.duration ?? null,
    departureTime: journey?.startDateTime || null,
    arrivalTime: journey?.arrivalDateTime || null,
    route: (journey?.legs || [])
      .filter(leg => leg.mode?.name !== 'walking')
      .map(leg => ({
        mode: leg.mode?.name || leg.mode?.id || '',
        line:
          leg.routeOptions?.[0]?.lineIdentifier?.id ||
          leg.routeOptions?.[0]?.name ||
          '',
        from: leg.departurePoint?.commonName || leg.departurePoint?.name || '',
        to: leg.arrivalPoint?.commonName || leg.arrivalPoint?.name || '',
      })),
    shortBusTargets: targets.map(target => ({
      side: target.side,
      line: target.line,
      busFrom: target.busFrom,
      busTo: target.busTo,
      distance: Number.isFinite(target.distance)
        ? Math.round(target.distance)
        : null,
    })),
  }
}

function formatSuppressedJourneySummary(summary) {
  const time = [
    summary.departureTime ? formatTime(summary.departureTime) : null,
    summary.arrivalTime ? formatTime(summary.arrivalTime) : null,
  ].filter(Boolean).join(' → ')

  const route = summary.route
    .map(leg => `${leg.line || leg.mode}: ${cleanStationName(leg.from)} → ${cleanStationName(leg.to)}`)
    .join(' · ')

  const reason = summary.shortBusTargets
    .map(target =>
      `${target.side}-edge ${target.line || '(unknown line)'} ` +
      `${target.busFrom} → ${target.busTo}` +
      `${target.distance != null ? ` (${target.distance}m)` : ''}`
    )
    .join('; ')

  return [time, `${summary.duration ?? '?'} mins`, route, `Suppressed because: ${reason}`]
    .filter(Boolean)
    .join(' — ')
}


/// MAIN APP
function App() {
  const [journeys, setJourneys] = useState([])
  const [loading, setLoading] = useState(false)
  const [loadingProgress, setLoadingProgress] = useState(0)
  const [error, setError] = useState(null)
  const [selectedJourney, setSelectedJourney] = useState(null)
  const [cheapestGroupIndex, setCheapestGroupIndex] = useState(null)
  const [cheapestFareInfo, setCheapestFareInfo] = useState(null)
  const [extractedFares, setExtractedFares] = useState([])
  const [fareEndpointLabel, setFareEndpointLabel] = useState(null)
  const [liveDepData, setLiveDepData] = useState(null)
  const [platformTipsSelection, setPlatformTipsSelection] = useState({
  station: null,
  line: null,
  direction: null,
  tips: [],
  })
  const [activeTab, setActiveTab] = useState('journey')
  const [journeyMapState, setJourneyMapState] = useState(null)
  const [lastSearchContext, setLastSearchContext] = useState(null)
  const [pinkRouteResults, setPinkRouteResults] = useState({})
  const [arrivalPlatformLoading, setArrivalPlatformLoading] = useState(false)
  
  const resultsSectionRef = useRef(null)
  const resultsSummaryRef = useRef(null)
  const hasAutoScrolledResultsRef = useRef(false)
  const hasAutoScrolledSummaryRef = useRef(false)

  useEffect(() => {
    if (selectedJourney) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }

    return () => {
      document.body.style.overflow = ''
    }
  }, [selectedJourney])

  useEffect(() => {
  if (!loading) {
    setLoadingProgress(0)
    return undefined
  }

  const FIRST_PHASE_MS = 4_000
  const SECOND_PHASE_MS = 4_000
  const FIRST_PHASE_MAX = 80
  const FINAL_PROGRESS = 100
  const startedAt = performance.now()
  let frameId = null

  function updateProgress(now) {
    const elapsed = now - startedAt
    let progress

    if (elapsed <= FIRST_PHASE_MS) {
      // Cubic easing with a small, non-zero slope at 80%.
      // This prevents a visible pause at the phase boundary.
      const fraction = elapsed / FIRST_PHASE_MS
      const easedFraction =
        2.25 * fraction -
        1.75 * fraction ** 2 +
        0.5 * fraction ** 3

      progress = FIRST_PHASE_MAX * easedFraction
    } else {
      // Continue from the same slope at 80%, then gradually slow toward 100%.
      // The asymptotic curve avoids another abrupt stop if the request is slow.
      const secondPhaseElapsed = elapsed - FIRST_PHASE_MS
      const seconds = secondPhaseElapsed / 1_000
      const initialSlope = 10 // percentage points per second at 80%
      const decayRate = 0.5
      const remainingAfterEightSeconds =
        (initialSlope / decayRate) * Math.exp(-decayRate * SECOND_PHASE_MS / 1_000)

      progress = FINAL_PROGRESS -
        remainingAfterEightSeconds * Math.exp(
          -decayRate * Math.max(seconds - SECOND_PHASE_MS / 1_000, 0)
        )

      // Before the eight-second reference point, use the exact continuation
      // from 80% so the curve remains continuous across the boundary.
      if (secondPhaseElapsed < SECOND_PHASE_MS) {
        progress = FINAL_PROGRESS -
          (FINAL_PROGRESS - FIRST_PHASE_MAX) *
            Math.exp(-decayRate * seconds)
      }
    }

    setLoadingProgress(Math.min(Math.round(progress), FINAL_PROGRESS))
    frameId = requestAnimationFrame(updateProgress)
  }

  frameId = requestAnimationFrame(updateProgress)

  return () => {
    if (frameId != null) {
      cancelAnimationFrame(frameId)
    }
  }
}, [loading])


  function jumpToJourneyLoadingOnMobile() {
  if (typeof window === 'undefined') return
  if (window.innerWidth >= 1024) return

  const section = resultsSectionRef.current
  if (!section) return

  if (hasAutoScrolledResultsRef.current) return
  hasAutoScrolledResultsRef.current = true

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      setTimeout(() => {
        section.scrollIntoView({
          behavior: 'auto',
          block: 'start',
        })
      }, 0)
    })
  })
}
    function jumpToJourneyResultsSummaryOnMobile() {
    if (typeof window === 'undefined') return
    if (window.innerWidth >= 1024) return

    const summary = resultsSummaryRef.current
    if (!summary) return

    if (hasAutoScrolledSummaryRef.current) return
    hasAutoScrolledSummaryRef.current = true

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        summary.scrollIntoView({
          behavior: 'auto',
          block: 'start',
        })
      })
    })
  }

  function getJourneyModes(journeys) {
    const journey = journeys[0]
    if (!journey) return { fromMode: null, toMode: null }
    const nonWalkingLegs = journey.legs.filter(l => l.mode?.name !== 'walking')
    if (nonWalkingLegs.length === 0) return { fromMode: null, toMode: null }
    const fromMode = nonWalkingLegs[0]?.mode?.name || null
    const toMode = nonWalkingLegs[nonWalkingLegs.length - 1]?.mode?.name || null
    console.log('Journey modes — from:', fromMode, 'to:', toMode)
    return { fromMode, toMode }
  }

  function journeySignature(journey) {
    return journey.legs
      .map(leg =>
        `${leg.mode?.name}-${leg.departurePoint?.commonName}-${leg.arrivalPoint?.commonName}`
      )
      .join('|')
  }

   async function addCoordinateProbeJourneys(journeys, from, to, timeOptions) {
  if (!Array.isArray(journeys) || journeys.length === 0) {
    return {
      journeys: Array.isArray(journeys) ? journeys : [],
      suppressedJourneys: [],
      probeCount: 0,
    }
  }

  const originalJourneys = journeys
  const probes = originalJourneys.flatMap(journey =>
    getEdgeBusCoordinateProbeTargets(journey).map(target => ({
      journey,
      side: target.side,
      line: target.line,
      busFrom: target.busFrom,
      busTo: target.busTo,
      distance: target.distance,
    }))
  )

  if (probes.length === 0) {
    console.info('[CoordinateBusProbe] No eligible edge one-stop bus found')
    return {
      journeys: originalJourneys,
      suppressedJourneys: [],
      probeCount: 0,
    }
  }

  const uniqueSides = [...new Set(probes.map(probe => probe.side))]
  const probeJourneys = []

  for (const side of uniqueSides) {
    const endpointValue = side === 'last' ? to : from
    const endpointCoords = await resolveSearchEndpointCoordinate(endpointValue)
    const endpointCoordinate = coordinateString(endpointCoords)

    if (!endpointCoordinate) {
      console.warn(
        `[CoordinateBusProbe] Could not resolve ${side} search endpoint to coordinates`,
        endpointValue
      )
      continue
    }

    const probeFrom = side === 'first' ? endpointCoordinate : from
    const probeTo = side === 'last' ? endpointCoordinate : to

    console.info('[CoordinateBusProbe] Running coordinate search:', {
      side,
      from: probeFrom,
      to: probeTo,
    })

    try {
      const result = await planJourney(probeFrom, probeTo, timeOptions)
      const returned = Array.isArray(result?.journeys)
        ? result.journeys
        : []
      const source = probes.find(probe => probe.side === side)

      returned.forEach(journey => {
        const coordinateProbeJourney = {
          ...journey,
          coordinateBusWalkProbe: true,
          coordinateBusWalkProbeSide: side,
          coordinateBusWalkProbeWarning:
            `Debug: Experimental coordinate search used for ${side}-edge ` +
            `one-stop bus ${source?.line || '(unknown line)'} ` +
            `near ${source?.busTo || source?.busFrom || 'the station'}.`,
          coordinateBusWalkProbeDebug: {
            side,
            probeFrom,
            probeTo,
            originalBusLine: source?.line || null,
            originalBusFrom: source?.busFrom || null,
            originalBusTo: source?.busTo || null,
            originalBusDistanceMetres: Number.isFinite(source?.distance)
              ? Math.round(source.distance)
              : null,
          },
        }

        console.warn(
          '[CoordinateBusProbe] Candidate coordinate itinerary returned:',
          coordinateProbeJourney.coordinateBusWalkProbeWarning
        )

        probeJourneys.push(coordinateProbeJourney)
      })
    } catch (error) {
      console.warn('[CoordinateBusProbe] Coordinate search failed:', error)
    }
  }

  // Only suppress originals when at least one coordinate-search itinerary
  // was actually returned. This leaves the normal results untouched if the
  // experimental search fails.
  if (probeJourneys.length === 0) {
    console.info('[CoordinateBusProbe] No coordinate itinerary returned; originals retained')
    return {
      journeys: originalJourneys,
      suppressedJourneys: [],
      probeCount: 0,
    }
  }

  const suppressedJourneys = originalJourneys.filter(journey =>
    getJourneyEdgeShortBusTargets(journey).length > 0
  )

  const retainedOriginals = originalJourneys.filter(journey =>
    !getJourneyEdgeShortBusTargets(journey).length
  )

  const originalSignatures = new Set(
    retainedOriginals.map(getTransitSkeletonSignature)
  )
  const seenProbeSignatures = new Set()

  const retainedProbes = probeJourneys.filter(journey => {
    const signature = getTransitSkeletonSignature(journey)

    if (originalSignatures.has(signature)) {
      console.info(
        '[CoordinateBusProbe] Suppressed transit-duplicate probe:',
        journey.coordinateBusWalkProbeWarning || signature
      )
      return false
    }

    if (seenProbeSignatures.has(signature)) {
      console.info(
        '[CoordinateBusProbe] Suppressed duplicate probe result:',
        journey.coordinateBusWalkProbeWarning || signature
      )
      return false
    }

    seenProbeSignatures.add(signature)
    return true
  })

  const suppressedSummaries = suppressedJourneys.map(getSuppressedJourneySummary)

  const annotatedProbes = retainedProbes.map(journey => ({
    ...journey,
    coordinateBusWalkProbeSuppressedJourneys: suppressedSummaries,
    coordinateBusWalkProbeSuppressedCount: suppressedSummaries.length,
  }))

  const merged = [...retainedOriginals, ...annotatedProbes]

  console.info(
    `[CoordinateBusProbe] ${originalJourneys.length} original journey(s); ` +
    `${suppressedJourneys.length} short-edge journey(s) hidden; ` +
    `${annotatedProbes.length} coordinate itinerary(ies) retained`
  )

  return {
    journeys: merged,
    suppressedJourneys,
    probeCount: annotatedProbes.length,
  }
}


  async function enrichJourneyGroupsWithArrivalPlatformsInBackground(groups, { forceRefresh = false } = {}) {
    if (!Array.isArray(groups) || groups.length === 0) return groups

    const enrichedGroups = await Promise.all(
      groups.map(async group => {
        if (!Array.isArray(group) || group.length === 0) return group

        const enrichedJourneys = await Promise.all(
          group.map(journey =>
            enrichJourneyWithArrivalPlatforms(journey, { forceRefresh })
              .then(result => result.journey)
              .catch(error => {
                console.warn('Arrival-platform enrichment failed for grouped journey:', error)
                return journey
              })
          )
        )

        return enrichedJourneys
      })
    )

    return enrichedGroups
  }

  useEffect(() => {
  if (!loading) return
  if (activeTab !== 'journey') return

  jumpToJourneyLoadingOnMobile()
}, [loading, activeTab])

  useEffect(() => {
    if (loading) return
    if (error) return
    if (activeTab !== 'journey') return
    if (journeys.length === 0) return

    jumpToJourneyResultsSummaryOnMobile()
  }, [loading, error, journeys, activeTab])
    

  async function handleSearch(from, to, timeOptions) {
    setLoading(true)
    setError(null)
    setJourneys([])
    setCheapestFareInfo(null)
    setSelectedJourney(null)
    setCheapestGroupIndex(null)
    setExtractedFares([])
    setFareEndpointLabel(null)
    setLiveDepData(null)
    setPlatformTipsSelection({ station: null, line: null, direction: null, tips: [] })
    setPinkRouteResults({})
    setLastSearchContext({ from, to, timeOptions })
    hasAutoScrolledResultsRef.current = false
    hasAutoScrolledSummaryRef.current = false

    try {
      // Step 1 — get main journeys
      const data = await planJourney(from, to, timeOptions)

      if (data.ambiguous) {
        setError('Location was ambiguous — please select from the dropdown!')
        return
      }

      if (!data.journeys || data.journeys.length === 0) {
        setError('No journeys found. Please try again!')
        return
      }

      // Step 2 — if near a peak/off-peak boundary, also fetch a second search
      // snapped exactly to that boundary (09:30 or 19:00)
      let allJourneys = [...data.journeys]

      const boundarySnapTimeOptions = getPeakBoundarySnapTimeOptions(timeOptions)
      if (boundarySnapTimeOptions) {
        const laterData = await planJourney(from, to, boundarySnapTimeOptions)
        if (laterData.journeys?.length > 0) {
          allJourneys = deduplicateJourneys([
            ...allJourneys,
            ...laterData.journeys,
          ])
        }
      }

      // Step 3 — add coordinate probe journeys for edge one-stop buses
      const originalJourneyCount = allJourneys.length

      const coordinateProbeResult = await addCoordinateProbeJourneys(
        allJourneys,
        from,
        to,
        timeOptions
      )

      allJourneys = coordinateProbeResult.journeys

      const coordinateProbeJourneys = allJourneys.filter(
        journey => journey.coordinateBusWalkProbe
      )

      console.info(
        `[CoordinateBusProbe] ${originalJourneyCount} original journey(s); ` +
        `${coordinateProbeResult.suppressedJourneys.length} short-edge journey(s) hidden; ` +
        `${coordinateProbeJourneys.length} coordinate itinerary(ies) retained`
      )

      // existing step 3(now step 3b) — find fastest duration
      const fastestDuration = Math.min(...allJourneys.map(j => j.duration))

      // Step 4 — get all fares from fares API
      let faresFromId = from
      let faresToId = to
      let fromMode = null
      let allExtractedFares = []
      let heathrowCardFares = []

      try {
        const modes = getJourneyModes(allJourneys)
        fromMode = modes.fromMode
        const toMode = modes.toMode

        const firstJourney = allJourneys[0]
        const nonWalkingLegs = firstJourney?.legs.filter(
          l => l.mode?.name !== 'walking'
        ) || []
        const firstTransitLeg = nonWalkingLegs[0]
        const lastTransitLeg = nonWalkingLegs[nonWalkingLegs.length - 1]

        const isFromAddress = /^-?\d+\.?\d*,-?\d+\.?\d*$/.test(from)
        const isToAddress = /^-?\d+\.?\d*,-?\d+\.?\d*$/.test(to)

        if (isFromAddress) {
          faresFromId = firstTransitLeg?.departurePoint?.naptanId || from
        } else {
          const resolved = resolveNaptanFromName(
            firstTransitLeg?.departurePoint?.naptanId,
            firstTransitLeg?.departurePoint?.commonName,
            firstTransitLeg?.mode?.name
          )
          if (resolved && !resolved.startsWith('HUB')) {
            faresFromId = resolved
            console.log('Using resolved departure NaPTAN:', faresFromId,
              'for', firstTransitLeg?.departurePoint?.commonName)
          }
        }

        if (isToAddress) {
          faresToId = lastTransitLeg?.arrivalPoint?.naptanId || to
        } else {
          const resolved = resolveNaptanFromName(
            lastTransitLeg?.arrivalPoint?.naptanId,
            lastTransitLeg?.arrivalPoint?.commonName,
            lastTransitLeg?.mode?.name
          )
          if (resolved && !resolved.startsWith('HUB')) {
            faresToId = resolved
            console.log('Using resolved arrival NaPTAN:', faresToId,
              'for', lastTransitLeg?.arrivalPoint?.commonName)
          }
        }

        console.log('Fares lookup IDs:', { faresFromId, faresToId })

        const faresData = await getFaresBetweenStops(
          faresFromId,
          faresToId,
          fromMode,
          toMode
        )
        allExtractedFares = extractAllFares(faresData)
        setExtractedFares(allExtractedFares)
        console.log('All extracted fares:', allExtractedFares)

        // ── Compute fare endpoint label ──
        // Show which transit stations the fare is between
        // whenever the search involves an address, bus stop or coordinate
        // so the pink card context is unambiguous
        const fareFromLabel = cleanStationName(
          firstTransitLeg?.departurePoint?.commonName || ''
        )
        const fareToLabel = cleanStationName(
          lastTransitLeg?.arrivalPoint?.commonName || ''
        )

        const firstLegMode = firstTransitLeg?.mode?.name || ''
        const lastLegMode = lastTransitLeg?.mode?.name || ''
        const firstLegIsFlatFare = firstLegMode === 'bus' || firstLegMode === 'tram'
        const lastLegIsFlatFare = lastLegMode === 'bus' || lastLegMode === 'tram'

        if ( fareFromLabel && fareToLabel) {
          setFareEndpointLabel(`${fareFromLabel} → ${fareToLabel}`)
        }

      } catch (err) {
        console.log('Fares API unavailable:', err)
      }

            // ── Heathrow dual-fare carveout ──
      {
        const endpointNames = getJourneyEndpointStationNames(allJourneys)

        const fromHeathrowTerminal = detectHeathrowTerminalFromValue(
          from,
          endpointNames.from
        )
        const toHeathrowTerminal = detectHeathrowTerminalFromValue(
          to,
          endpointNames.to
        )

        const heathrowSide = fromHeathrowTerminal
          ? 'from'
          : toHeathrowTerminal
          ? 'to'
          : null

        const heathrowTerminal = fromHeathrowTerminal || toHeathrowTerminal || null

        console.log('Heathrow dual fare detection:', {
          from,
          to,
          endpointNames,
          fromHeathrowTerminal,
          toHeathrowTerminal,
          heathrowSide,
          heathrowTerminal,
        })

        if (heathrowTerminal) {
          const looksValidNaptan = (id) =>
            id && (id.startsWith('940G') || id.startsWith('910G'))

          let otherSideNaptan = null
          let otherSideMode = null

          for (const journey of allJourneys) {
            const nonWalkingLegs = (journey?.legs || []).filter(
              leg => leg.mode?.name !== 'walking'
            )
            if (nonWalkingLegs.length === 0) continue

            const referenceLeg = heathrowSide === 'from'
              ? [...nonWalkingLegs].reverse().find(leg => isThroughFareMode(leg)) || nonWalkingLegs[nonWalkingLegs.length - 1]
              : nonWalkingLegs.find(leg => isThroughFareMode(leg)) || nonWalkingLegs[0]

            if (!referenceLeg) continue

            const referencePoint = heathrowSide === 'from'
              ? referenceLeg.arrivalPoint
              : referenceLeg.departurePoint

            const referenceMode = heathrowSide === 'from'
              ? referenceLeg.mode?.name
              : referenceLeg.mode?.name

            const resolved = resolveNaptanFromName(
              referencePoint?.naptanId,
              referencePoint?.commonName,
              referenceMode
            )

            if (looksValidNaptan(resolved)) {
              otherSideNaptan = resolved
              otherSideMode = referenceMode || null
              break
            }
          }

          console.log('Heathrow dual fare opposite endpoint:', {
            heathrowSide,
            otherSideNaptan,
            otherSideMode,
          })

          if (looksValidNaptan(otherSideNaptan)) {
            const [tubeFaresData, nrFaresData] = await Promise.all(
              heathrowSide === 'from'
                ? [
                    getFaresBetweenStops(heathrowTerminal.tube, otherSideNaptan, 'tube', otherSideMode)
                      .catch(() => []),
                    getFaresBetweenStops(heathrowTerminal.nr, otherSideNaptan, 'national-rail', otherSideMode)
                      .catch(() => []),
                  ]
                : [
                    getFaresBetweenStops(otherSideNaptan, heathrowTerminal.tube, otherSideMode, 'tube')
                      .catch(() => []),
                    getFaresBetweenStops(otherSideNaptan, heathrowTerminal.nr, otherSideMode, 'national-rail')
                      .catch(() => []),
                  ]
            )

            const tubeFares = extractAllFares(tubeFaresData).map(fare => ({
              ...fare,
              heathrowLabel: `Heathrow ${heathrowTerminal.label} — Piccadilly line (Underground)`,
            }))

            const nrFares = extractAllFares(nrFaresData).map(fare => ({
              ...fare,
              heathrowLabel: `Heathrow ${heathrowTerminal.label} — Elizabeth line / Heathrow Express (National Rail)`,
            }))

            heathrowCardFares = deduplicateHeathrowCardFares([
              ...tubeFares,
              ...nrFares,
            ])

            console.log('Heathrow card fares set — total:', heathrowCardFares.length)
            console.log('Heathrow tube fares:', tubeFares)
            console.log('Heathrow NR fares:', nrFares)
          } else {
            console.log('Invalid opposite-end NaPTAN — skipping Heathrow dual fare fetch')
          }
        }
      }

      // Step 5 — calculate fares and group journeys
      const fastestJourneys = allJourneys.filter(j =>
        j.duration <= fastestDuration + 15
      )
      console.log('allJourneys count:', allJourneys.length)
      console.log('fastestDuration:', fastestDuration)
      console.log('fastestJourneys count:', fastestJourneys.length)
      console.log('fastestJourneys durations:', fastestJourneys.map(j => j.duration))

      const journeysWithFares = await Promise.all(
        fastestJourneys.map(async journey => {

          const hasUnknownNonTfLBus = journey.legs.some(leg =>
            isNonTfLBusLeg(leg) && !getVerifiedNonTfLContactlessBusFare(leg)
          )

          const hasReplacementBusLeg = journey.legs.some(isRailReplacementBusLeg)

          const hasUnpricedDefaultBusImageLeg = journey.legs.some(leg => {
            if (leg.mode?.name !== 'bus') return false

            const lineId = leg.routeOptions?.[0]?.lineIdentifier?.id || ''
            return !getVerifiedNonTfLContactlessBusFare(leg) &&
              isDefaultBusImageLine(lineId)
          })

          // Preserve the existing safety suppression for an unknown external bus and
          // any separately configured unknown/default-image bus. A verified configured
          // external bus must continue to calculation instead.
          if (hasUnknownNonTfLBus || hasUnpricedDefaultBusImageLeg || hasReplacementBusLeg) {
            return {
              ...journey,
              fare: {
                ...journey.fare,
                totalCost: null,
                crossedOutFare: null,
                tflFare: null,
                faresMatch: false,
                fares: journey.fare?.fares || [],
                calculated: false,
                validatorStation: null,
                suppressedAsUnknown: true,
                paymentMethod: null,
              }
            }
          }

          const { fromId, toId, fromMode: journeyFromMode, toMode: journeyToMode } =
            resolveJourneyFareNaptans(journey, from, to)

          let journeyExtractedFares = allExtractedFares

          if (toId !== faresToId || fromId !== faresFromId) {
            try {
              console.log('Re-fetching fares for journey-specific NaPTANs:', { fromId, toId })
              const journeyFaresData = await getFaresBetweenStops(
                fromId,
                toId,
                journeyFromMode,
                journeyToMode
              )
              journeyExtractedFares = extractAllFares(journeyFaresData)
              console.log('Journey-specific fares:', journeyExtractedFares)
            } catch (err) {
              console.log('Journey-specific fares fetch failed, falling back to global:', err)
              journeyExtractedFares = allExtractedFares
            }
          }
          
          const calculatedFare = await calculateJourneyFare(
            journey,
            journeyExtractedFares
          )
          const tflFare = journey.fare?.totalCost || null

          const hasVerifiedNonTfLContactlessBus = journey.legs.some(leg =>
            Boolean(getVerifiedNonTfLContactlessBusFare(leg))
          )

          if (calculatedFare !== null && calculatedFare !== undefined) {
            const faresMatch = tflFare && tflFare === calculatedFare
            const faresMismatch = tflFare && tflFare !== calculatedFare
            const isWoolwichDLR = isWoolwichDLRJourney(journey)

            const flatFareLegs = journey.legs
              .filter(l => isFlatFareMode(l))
              .sort((a, b) =>
                new Date(a.departureTime) - new Date(b.departureTime)
              )

            const isMissedHopperCase = (() => {
              if (flatFareLegs.length < 2) return false
              if (!tflFare || !calculatedFare) return false
              if (calculatedFare - tflFare !== 175) return false
              const firstBusTime = new Date(flatFareLegs[0].departureTime).getTime()
              const HOPPER_WINDOW_MS = 60 * 60 * 1000
              return flatFareLegs.slice(1).some(leg =>
                new Date(leg.departureTime).getTime() - firstBusTime >= HOPPER_WINDOW_MS
              )
            })()

            const calculatedFareWins =
            isWoolwichDLR ||
            isMissedHopperCase ||
            hasVerifiedNonTfLContactlessBus

            const displayFare = faresMismatch && !calculatedFareWins
              ? tflFare
              : calculatedFare

            const crossedOutFare = (() => {
              if (!faresMismatch) return null
              if (isMissedHopperCase) return null
              if (isWoolwichDLR) return tflFare
              return calculatedFare
            })()

            const validatorStation = (() => {
              if (!calculatedFareWins) return null

              const nonWalkingLegs = journey.legs.filter(l => l.mode?.name !== 'walking')
              const interchangeStations = []
              nonWalkingLegs.forEach((leg, idx) => {
                if (idx > 0) {
                  interchangeStations.push(
                    cleanStationName(leg.departurePoint?.commonName || '').toLowerCase()
                  )
                }
                if (idx < nonWalkingLegs.length - 1) {
                  interchangeStations.push(
                    cleanStationName(leg.arrivalPoint?.commonName || '').toLowerCase()
                  )
                }
              })

              console.log('Validator station check — interchanges:', interchangeStations)

              const validatorFares = journeyExtractedFares.filter(f =>
                f.cost === calculatedFare && f.validatorInformation
              )

              for (const fare of validatorFares) {
                const validators = fare.validatorInformation
                  .toLowerCase()
                  .split(/\s+or\s+|\s+and\s+|\/|,\s*/)
                  .map(v => v.trim())
                  .filter(Boolean)

                const matchedValidator = validators.find(validator =>
                  interchangeStations.some(station =>
                    station.includes(validator) || validator.includes(station)
                  )
                )

                if (matchedValidator) {
                  const originalValidators = fare.validatorInformation
                    .split(/\s+or\s+|\s+and\s+|\/|,\s*/i)
                    .map(v => v.trim())
                  const idx = validators.indexOf(matchedValidator)
                  return originalValidators[idx] || matchedValidator
                }
              }

              return null
            })()

            console.log('isMissedHopperCase:', isMissedHopperCase)
            console.log('calculatedFareWins:', calculatedFareWins)
            console.log('displayFare:', displayFare)
            console.log('crossedOutFare:', crossedOutFare)
            console.log('validatorStation:', validatorStation)

            return {
              ...journey,
              fare: {
                ...journey.fare,
                totalCost: displayFare,
                crossedOutFare,
                tflFare,
                faresMatch,
                fares: journey.fare?.fares || [],
                calculated: true,
                paymentMethod: hasVerifiedNonTfLContactlessBus
                  ? 'CONTACTLESS'
                  : journey.fare?.paymentMethod || null,
                validatorStation,
              }
            }
          }

          return journey
        })
      )

      const grouped = groupJourneys(journeysWithFares)
      const groupedWithInterchangeableLines = mergeInterchangeableLineGroups(grouped)

      setJourneys(groupedWithInterchangeableLines)

            void enrichJourneyGroupsWithLiveRail(groupedWithInterchangeableLines)
        .then(result => {
          setJourneys(result.groups)

          setSelectedJourney(current => {
  if (!current) return current

  const enrichedGroup = result?.groups?.[current.index]
  const enrichedJourney = enrichedGroup?.[0]
  if (!enrichedJourney) return current

  return {
    ...current,
    journey: {
      ...enrichedJourney,
      _selectedJourneyKey:
        current.journey?._selectedJourneyKey ||
        enrichedJourney?._selectedJourneyKey,
      legs: (enrichedJourney.legs || []).map((leg, index) => {
        const currentLeg = current.journey?.legs?.[index]
        return currentLeg?.liveRail?.status
          ? { ...leg, liveRail: currentLeg.liveRail }
          : leg
      }),
    },
  }
})

                    return enrichJourneyGroupsWithArrivalPlatformsInBackground(result.groups)
        })
        .then(arrivalEnrichedGroups => {
          if (!arrivalEnrichedGroups) return

          setJourneys(arrivalEnrichedGroups)

          setSelectedJourney(current => {
            if (!current) return current
            const enrichedGroup = arrivalEnrichedGroups[current.index]
            const enrichedJourney = enrichedGroup?.[0]
            if (!enrichedJourney) return current
            return { ...current, journey: enrichedJourney }
          })

          // All National Rail / Darwin live-rail and arrival-platform
          // checks have now fully settled. Warm the image cache for this
          // search's train/bus diagrams now, so ExpandedJourney renders
          // them instantly instead of triggering a fresh network fetch
          // the moment the user opens a journey.
          preloadJourneyImagesInBackground(arrivalEnrichedGroups)
        })
        .catch(error => {
          console.warn('Live rail or arrival-platform enrichment failed:', error)

          // Enrichment failed — still warm the image cache using the
          // pre-enrichment groups. Image selection never actually depends
          // on live rail data, so this remains a safe, useful fallback.
          preloadJourneyImagesInBackground(groupedWithInterchangeableLines)
        })

      // ── Collapse map when results arrive ──
      setJourneyMapState(prev => prev ? { ...prev, showMap: false } : prev)

      // Step 6 — get reference cost from default fare
      const defaultFare = allExtractedFares.find(f =>
        f.routeDescription?.toLowerCase().includes('default') &&
        f.ticketTime === 'Off Peak'
      )

      const maxJourneyFare = journeysWithFares
        .filter(j => j.fare?.totalCost)
        .reduce((max, j) =>
          j.fare.totalCost > max ? j.fare.totalCost : max,
          0
        ) || null

      const journeyFare = allJourneys
        .find(j => j.fare?.totalCost)
        ?.fare?.totalCost || null

      const referenceCost = (defaultFare?.cost && maxJourneyFare && defaultFare.cost < maxJourneyFare)
        ? maxJourneyFare
        : defaultFare?.cost || maxJourneyFare || journeyFare || null

      console.log('defaultFare:', defaultFare)
      console.log('maxJourneyFare:', maxJourneyFare)
      console.log('referenceCost:', referenceCost)

      if (!referenceCost) {
        console.log('No fare reference available')
        return
      }

      // Step 7 — find cheaper fares
      const actualJourneyCost = journeysWithFares
        .filter(j => j.fare?.totalCost)
        .reduce((min, j) =>
          j.fare.totalCost < min ? j.fare.totalCost : min,
          Infinity
        )

      const comparisonCost = actualJourneyCost === Infinity
        ? referenceCost
        : Math.max(referenceCost, actualJourneyCost)

      console.log('actualJourneyCost:', actualJourneyCost)
      console.log('comparisonCost:', comparisonCost)

      const cheaperFaresRaw = allExtractedFares.filter(f =>
        f.cost < comparisonCost
      )

      // ── Deduplicate by routeDescription ──
      const seenDescriptions = new Set()
      const cheaperFares = cheaperFaresRaw
        .filter(f => f.ticketTime === 'Off Peak' || f.ticketTime === 'Anytime')
        .filter(f => {
          if (seenDescriptions.has(f.routeDescription)) return false
          seenDescriptions.add(f.routeDescription)
          return true
        })

      // Step 8 — find cheapest displayed fare across all grouped journeys
      const groupedFares = groupedWithInterchangeableLines.map(group => {
        const first = group[0]
        const fareInfo = getFareInfo(first)
        return {
          group,
          displayedCost: fareInfo?.rawCost ?? null,
        }
      })

      const minDisplayedFare = groupedFares
        .filter(g => g.displayedCost !== null)
        .reduce((min, g) =>
          g.displayedCost < min ? g.displayedCost : min,
          Infinity
        )

      console.log('Min displayed fare:', minDisplayedFare)
      console.log('referenceCost:', referenceCost)
      console.log('groupedFares details:', groupedFares.map(g => ({
        displayedCost: g.displayedCost,
        totalCost: g.group[0].fare?.totalCost,
        crossedOut: g.group[0].fare?.crossedOutFare,
        tflFare: g.group[0].fare?.tflFare,
      })))

      if (
        minDisplayedFare !== Infinity &&
        referenceCost &&
        minDisplayedFare < referenceCost
      ) {
        const cheapestGroups = groupedFares.filter(
          g => g.displayedCost === minDisplayedFare
        )

        const fastestCheapestGroup = cheapestGroups.reduce((fastest, current) => {
          const fastestDur = fastest.group[0].duration
          const currentDur = current.group[0].duration
          return currentDur < fastestDur ? current : fastest
        }, cheapestGroups[0])

        if (fastestCheapestGroup) {
          const groupIdx = groupedWithInterchangeableLines.indexOf(fastestCheapestGroup.group)
          setCheapestGroupIndex(groupIdx)
          console.log(
            'Cheapest group found:',
            minDisplayedFare,
            '- index:', groupIdx,
            '- duration:', fastestCheapestGroup.group[0].duration, 'mins'
          )
        }
      } else {
        console.log('No group cheaper than reference — no green card')
        setCheapestGroupIndex(null)
      }

      // Step 9 — set cheaper fares card
      if (heathrowCardFares.length > 0) {
        setCheapestFareInfo(
          heathrowCardFares.sort((a, b) =>
            (a.offPeakCost || a.cost) - (b.offPeakCost || b.cost)
          )
        )
      } else if (cheaperFares.length > 0) {
        setCheapestFareInfo(cheaperFares)
      }

    } catch (err) {
      setError('Could not find journeys. Please try again!')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

    function logPinkReaderDarwinDebug(label, journey) {
    const legs = Array.isArray(journey?.legs) ? journey.legs : []

    console.group(`pink reader darwin debug — ${label}`)

    console.log('journey summary', {
      startDateTime: journey?.startDateTime || null,
      arrivalDateTime: journey?.arrivalDateTime || null,
      duration: journey?.duration ?? null,
      legCount: legs.length,
      liveRailRelaxedBoarding: journey?._liveRailRelaxedBoarding || false,
    })

    console.log(
      'legs',
      legs.map((leg, i) => {
        const lineId = leg?.routeOptions?.[0]?.lineIdentifier?.id || null
        const lineName = leg?.routeOptions?.[0]?.name || null
        const modeName = leg?.mode?.name || null
        const modeId = leg?.mode?.id || null
        const departureName = leg?.departurePoint?.commonName || null
        const arrivalName = leg?.arrivalPoint?.commonName || null

        return {
          index: i,
          darwinEligible: isDarwinEligibleLeg(leg),
          nationalRailLike: isNationalRailLikeLeg(leg),
          modeName,
          modeId,
          lineId,
          lineName,
          departureName,
          arrivalName,
          departureTime: leg?.departureTime || null,
          arrivalTime: leg?.arrivalTime || null,
          routeOptionCount: Array.isArray(leg?.routeOptions) ? leg.routeOptions.length : 0,
          hasPathStopPoints: Array.isArray(leg?.path?.stopPoints) && leg.path.stopPoints.length > 0,
          stopPointCount: Array.isArray(leg?.path?.stopPoints) ? leg.path.stopPoints.length : 0,
          liveRailStatus: leg?.liveRail?.status || null,
          liveRail: leg?.liveRail || null,
        }
      })
    )

    console.groupEnd()
  }



  function isSameSelectedJourney(a, b) {
    if (!a || !b) return false

    const aKey = getSelectedJourneyKey(a)
    const bKey = getSelectedJourneyKey(b)

    if (aKey && bKey) {
      return aKey === bKey
    }

    return (
      journeySignature(a) === journeySignature(b) &&
      a.startDateTime === b.startDateTime &&
      a.arrivalDateTime === b.arrivalDateTime
    )
  }

  async function openGeneratedJourney(journey, index = 0) {
    const selectedJourneyKey = [
      'generated',
      Date.now(),
      Math.random().toString(36).slice(2),
    ].join('|')

    const seededJourney = {
      ...seedJourneyLiveRailLoading(journey),
      _selectedJourneyKey: selectedJourneyKey,
    }

        logPinkReaderDarwinDebug('before enrichment (seeded journey)', seededJourney)

    // Open immediately so the expanded view shows a real loading state
    // only for Darwin-eligible legs while enrichment runs.
    setSelectedJourney({ journey: seededJourney, index })
    setJourneyMapState(prev =>
      prev ? { ...prev, showMap: false } : prev
    )

    try {
      const result = await enrichJourneyGroupsWithLiveRail([[seededJourney]])

          console.group('pink reader darwin debug — raw enrichment result')
    console.log('result', result)
    console.log('groups', result?.groups || null)
    console.log('first enriched journey', result?.groups?.[0]?.[0] || null)
    console.groupEnd()


      const enrichedJourney = result?.groups?.[0]?.[0]

          logPinkReaderDarwinDebug('after enrichment (raw enriched journey)', enrichedJourney)



      if (!enrichedJourney) {
        console.warn(
          'Generated journey live rail enrichment returned no journey — ' +
          'falling back to terminal statuses'
        )

                logPinkReaderDarwinDebug(
          'no enriched journey returned — using current seeded journey fallback',
          seededJourney
        )

        setSelectedJourney(current => {
          if (!current || !isSameSelectedJourney(current.journey, seededJourney)) {
            return current
          }
          return {
              ...current,
              journey: ensureJourneyLiveRailTerminalStatuses({
                ...current.journey,
                _selectedJourneyKey: selectedJourneyKey,
              }),
            }
        })
        return
      }

      const finalJourney = ensureJourneyLiveRailTerminalStatuses({
        ...enrichedJourney,
        _selectedJourneyKey: selectedJourneyKey,
      })

          logPinkReaderDarwinDebug('after terminal status enforcement', finalJourney)



      setSelectedJourney(current => {
        if (!current || !isSameSelectedJourney(current.journey, seededJourney)) {
          return current
        }
        return { ...current, journey: finalJourney }
      })
    } catch (error) {
      console.error('Generated journey live rail enrichment failed:', error)
            console.group('pink reader darwin debug — enrichment threw error')
      console.error(error)
      logPinkReaderDarwinDebug('catch fallback journey state', seededJourney)
      console.groupEnd()

      setSelectedJourney(current => {
        if (!current || !isSameSelectedJourney(current.journey, seededJourney)) {
          return current
        }
        return {
            ...current,
            journey: ensureJourneyLiveRailTerminalStatuses({
              ...current.journey,
              _selectedJourneyKey: selectedJourneyKey,
            }),
          }
      })
    }
  }

  async function refreshExpandedArrivalPlatforms(forceRefresh = false) {
  if (!selectedJourney?.journey || arrivalPlatformLoading) return

  setArrivalPlatformLoading(true)
  try {
    const baseJourney = selectedJourney.journey
    const result = await enrichJourneyWithArrivalPlatforms(
      baseJourney,
      { forceRefresh }
    )

    setSelectedJourney(current => {
      if (!current) return current
      if (!isSameSelectedJourney(current.journey, baseJourney)) return current

      const arrivalJourney = result?.journey || current.journey

      return {
        ...current,
        journey: {
          ...arrivalJourney,
          _selectedJourneyKey:
            current.journey?._selectedJourneyKey ||
            arrivalJourney?._selectedJourneyKey,
                    legs: (arrivalJourney.legs || []).map((arrivalLeg, index) => {
            const currentLeg = current.journey?.legs?.[index]

            if (isLutonAirportDartLeg(currentLeg || arrivalLeg)) {
              return currentLeg || arrivalLeg
            }

            // Preserve any terminal/generated liveRail state already shown
            // in the overlay. Arrival-platform refresh must not revert a leg
            // back to loading or missing liveRail.
            if (currentLeg?.liveRail?.status) {
              return {
                ...arrivalLeg,
                liveRail: currentLeg.liveRail,
              }
            }

            return arrivalLeg
          }),
        },
      }
    })
  } catch (error) {
    console.warn('Arrival-platform enrichment failed:', error)
  } finally {
    setArrivalPlatformLoading(false)
  }
}

  async function handleFindPinkFareRoute(fare) {
    if (!lastSearchContext?.from || !lastSearchContext?.to) return

    const fareKey = `${fare.routeDescription}|${fare.validatorInformation || ''}|${fare.ticketTime || ''}`

    setPinkRouteResults(prev => ({
      ...prev,
      [fareKey]: {
        status: 'loading',
        journey: null,
        error: null,
      }
    }))

    try {
      const result = await findPinkFareRoute({
        fare,
        from: lastSearchContext.from,
        to: lastSearchContext.to,
        timeOptions: lastSearchContext.timeOptions,
        planJourney,
        planJourneyWithPreference,
        searchStations,
        resolveNationalRailUndergroundStops,
        debug: true,
      })

      console.log('Pink fare route debug:', result.debug)

      if (result?.success && result.journey) {
  const matchedRouteDescription = fare.routeDescription || ''
  const journeyDepartureTime = result.journey.startDateTime

  const applicableFare = chooseApplicablePinkFareRow(
    extractedFares,
    matchedRouteDescription,
    journeyDepartureTime
  ) || fare

  const pricedJourney = applyMatchedPinkFareToJourney(
    result.journey,
    applicableFare
  )

  console.log('Pink fare applicable row chosen:', {
    fare,
    matchedRouteDescription,
    journeyDepartureTime,
    applicableFare,
  })

  setPinkRouteResults(prev => ({
    ...prev,
    [fareKey]: {
      status: 'success',
      journey: pricedJourney,
      error: null,
    }
  }))
} else {
        setPinkRouteResults(prev => ({
          ...prev,
          [fareKey]: {
            status: 'failed',
            journey: null,
            error: result?.reason || 'Could not find a valid itinerary for this fare.',
          }
        }))
      }
    } catch (err) {
      setPinkRouteResults(prev => ({
        ...prev,
        [fareKey]: {
          status: 'failed',
          journey: null,
          error: err instanceof Error ? err.message : 'Could not find a valid itinerary for this fare.',
        }
      }))
    }
  }

    return (
    <div className="min-h-screen bg-gray-100">

      {/* ── Expanded journey overlay — sits above everything ── */}
      {selectedJourney && (
        <ExpandedJourney
          journey={selectedJourney.journey}
          index={selectedJourney.index}
          onClose={() => setSelectedJourney(null)}
          extractedFares={extractedFares}
          onRefreshArrivalPlatforms={refreshExpandedArrivalPlatforms}
          arrivalPlatformLoading={arrivalPlatformLoading}
        />
      )}

      {/* ── Desktop top tabs — only visible on lg+ ── */}
      <div className="hidden lg:block bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-stretch gap-1 h-14">

            {/* App title */}
            <span className="text-lg font-bold text-blue-700 mr-6 flex items-center">
              <TrainFront size={21} strokeWidth={2.25} className="mr-2" aria-hidden="true" />
              London Journey Planner
            </span>

            {/* Tab buttons */}
            {[
              { id: 'journey',    label: 'Journey Planner', Icon: MapPinned },
              { id: 'departures', label: 'Live Departures', Icon: Clock3 },
              { id: 'tips',       label: 'Platform Tips', Icon: Lightbulb },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-5 text-base font-semibold border-b-2 transition-colors self-stretch flex items-end pb-3 ${
                  activeTab === tab.id
                    ? 'border-blue-600 text-blue-700 bg-blue-50'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                }`}
              >
                <tab.Icon size={18} className="mr-2" aria-hidden="true" />
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Main content area ── */}
      {/* pb-20 on mobile to clear the bottom tab bar ── */}
      <div className="max-w-7xl mx-auto p-4 md:p-6 pb-24 lg:pb-6">

        {/* ── Mobile page title — only on small screens ── */}
        <div className="lg:hidden mb-4">
          <h1 className="text-2xl font-bold text-blue-700 flex items-center gap-2">
            {activeTab === 'journey'    && <><MapPinned size={25} aria-hidden="true" />Journey Planner</>}
            {activeTab === 'departures' && <><Clock3 size={25} aria-hidden="true" />Live Departures</>}
            {activeTab === 'tips'       && <><Lightbulb size={25} aria-hidden="true" />Platform Tips</>}
          </h1>
        </div>

        {/* ── Journey Planner tab ── */}
        {activeTab === 'journey' && (
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-2 lg:gap-6">

          {/* LEFT — Search */}
          <div className="flex flex-col gap-6">
            <JourneySearch
              onSearch={handleSearch}
              isExpanded={!!selectedJourney}
              onMapStateChange={setJourneyMapState}
            />
          </div>

          {/* RIGHT — Map (when open) or Results */}
          <div className="flex flex-col gap-6">
           
            {/* ── Desktop map — shown in right panel when map is toggled ── */}
            {journeyMapState?.showMap !== undefined && journeyMapState?.showMap !== null && (
              <div className="bg-white rounded-xl shadow-md overflow-hidden">

                {/* ── Header — always visible, acts as toggle when collapsed ── */}
                <div
                  onClick={() =>
                    setJourneyMapState(prev => prev ? { ...prev, showMap: !prev.showMap } : prev)
                  }
                  className="w-full px-4 py-3 border-b border-gray-100 flex items-center justify-between hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="hidden lg:inline text-sm font-semibold text-gray-700">
                      🗺️ Map selector - Click on the map to set locations
                    </span>
                    <span className="lg:hidden text-sm font-semibold text-gray-700">
                      🗺️ View map
                    </span>
                    {/* ── Show set locations as pills when collapsed ── */}
                    {!journeyMapState.showMap && (
                      <div className="flex items-center gap-2">
                        {journeyMapState.fromCoords && (
                          <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">
                            ● From set
                          </span>
                        )}
                        {journeyMapState.toCoords && (
                          <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-medium">
                            ● To set
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    {/* ── From/To buttons — only shown when expanded ── */}
                    {journeyMapState.showMap && (
                      <div className="flex gap-2" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => journeyMapState.onSetMode('from')}
                          className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-colors ${
                            journeyMapState.selectingMode === 'from'
                              ? 'bg-green-500 text-white'
                              : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                          }`}
                        >
                          📍 Set From
                        </button>
                        <button
                          type="button"
                          onClick={() => journeyMapState.onSetMode('to')}
                          className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-colors ${
                            journeyMapState.selectingMode === 'to'
                              ? 'bg-red-500 text-white'
                              : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                          }`}
                        >
                          📍 Set To
                        </button>
                      </div>
                    )}

                    {/* ── Chevron ── */}
                    <span className={`text-gray-400 text-sm transition-transform duration-200 ${
                      journeyMapState.showMap ? 'rotate-180' : ''
                    }`}>
                      ▼
                    </span>
                  </div>
                </div>

                {/* ── Map — only rendered when expanded ── */}
                {journeyMapState.showMap && (
                  <MapSelector
                    fromCoords={journeyMapState.fromCoords}
                    toCoords={journeyMapState.toCoords}
                    onMapClick={journeyMapState.onMapClick}
                    onMarkerDrag={journeyMapState.onMarkerDrag}
                    onSetMode={journeyMapState.onSetMode}
                    selectingMode={journeyMapState.selectingMode}
                    hideControls
                  />
                )}

              </div>
            )}

            <div ref={resultsSectionRef} className="scroll-mt-2">

          {loading && (
  <div className="rounded-xl bg-gray-100 lg:bg-transparent">
    <div className="flex min-h-[72vh] flex-col gap-4 rounded-xl bg-gray-100 p-3 sm:min-h-[75vh] sm:p-4 lg:min-h-0 lg:bg-transparent lg:p-0">
      <div className="rounded-xl border border-blue-100 bg-white px-4 py-5 shadow-sm">
        <div className="flex flex-col gap-3">
          <p className="text-lg font-semibold text-gray-700">
            Finding journeys...
          </p>

          <div
  className="h-2 w-full overflow-hidden rounded-full bg-blue-50"
  role="progressbar"
  aria-label="Finding journeys"
  aria-valuemin={0}
  aria-valuemax={100}
  aria-valuenow={loadingProgress}
>
  <div
    className="h-full rounded-full bg-blue-500 transition-[width] duration-150 ease-out"
    style={{ width: `${loadingProgress}%` }}
  />
</div>

          <div className="space-y-2 text-sm text-gray-500">
            <p className="font-medium text-gray-600">Looking for the best route...</p>
            <p>Searching for platform tips...</p>
            <p>Looking for train services...</p>
            <p>Checking cheaper fares...</p>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col rounded-xl border border-dashed border-gray-200 bg-gray-50/80 px-4 py-5 lg:hidden">
        <div className="mb-4 flex items-center gap-2 text-sm font-medium text-gray-500">
          <span className="text-base">🚌</span>
          <span>Preparing your results…</span>
        </div>

        <div className="space-y-3">
          <div className="h-3 w-3/4 animate-pulse rounded-full bg-gray-200" />
          <div className="h-3 w-5/6 animate-pulse rounded-full bg-gray-200" />
          <div className="h-3 w-2/3 animate-pulse rounded-full bg-gray-200" />
        </div>

        <div className="mt-6 flex-1 rounded-2xl bg-gradient-to-b from-gray-100 via-gray-100 to-gray-200" />
      </div>
    </div>
  </div>
)}

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                <p className="text-red-600 font-medium text-center">{error}</p>
              </div>
            )}

            {journeys.length > 0 && (
              <div className="flex flex-col gap-4">
                <p ref={resultsSummaryRef} className="text-gray-500 text-sm text-center scroll-mt-2">
                  {journeys.length} journey option{journeys.length !== 1 ? 's' : ''} found
                  {cheapestGroupIndex !== null ? ' · ✅ cheapest highlighted' : ''}
                  {cheapestFareInfo ? ' · ' : ''}
                  {cheapestFareInfo && <CoinsIcon size={16} weight="fill" className="inline align-text-bottom text-pink-500" />}
                  {cheapestFareInfo ? ' cheaper fares available' : ''}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {journeys.map((group, i) => (
    <JourneyGroup
      journeys={group}
      groupIndex={i}
      isCheapest={false}
      isAlsoCheapest={cheapestGroupIndex !== null && i === cheapestGroupIndex}
      extractedFares={extractedFares}
      onSelect={(journey, index) => {
        const freshJourney = (journeys[index] || []).find(candidate =>
          candidate.startDateTime === journey.startDateTime &&
          candidate.arrivalDateTime === journey.arrivalDateTime &&
          journeySignature(candidate) === journeySignature(journey)
        ) || journey

        setSelectedJourney({ journey: freshJourney, index })
        setJourneyMapState(prev => prev ? { ...prev, showMap: false } : prev)
      }}
    />
))}
                  {cheapestFareInfo && cheapestFareInfo.length > 0 && (
                    <CheapestFareCard
                      fares={cheapestFareInfo}
                      fareEndpointLabel={fareEndpointLabel}
                      onFindPinkFareRoute={handleFindPinkFareRoute}
                      pinkRouteResults={pinkRouteResults}
                      onOpenGeneratedJourney={(journey) => {
                        void openGeneratedJourney(journey, 0)
                      }}
                    />
                  )}
                </div>
              </div>
            )}

            {!loading && !error && journeys.length === 0 && !journeyMapState?.showMap && (
              <div className="bg-white rounded-xl shadow-md p-8 text-center text-gray-400">
                <MapPinned size={40} className="mx-auto mb-4 text-gray-400" aria-hidden="true" />
                <p className="text-lg font-medium">Your journey options will appear here</p>
                <p className="text-sm mt-2">Search for a journey to get started!</p>
              </div>
            )}
          </div>
          </div>
        </div>
      )}

        {/* ── Live Departures tab ── */}
        {activeTab === 'departures' && (
          <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">

            {/* LEFT — Search */}
            <div className="flex flex-col gap-6">
              <LiveDepartureSearch
                onDeparturesChange={(data) => setLiveDepData(data)}
              />
            </div>

            {/* RIGHT — Board */}
            <div className="flex flex-col gap-6">
              {liveDepData ? (
                liveDepData.empty ? (
                  <div className="bg-white rounded-xl shadow-md p-8 text-center text-gray-400">
                    <Clock3 size={40} className="mx-auto mb-4 text-gray-400" aria-hidden="true" />
                    <p className="text-lg font-medium">No departures found</p>
                    <p className="text-sm mt-2">for {liveDepData.stationName}</p>
                  </div>
                ) : (
                  <>
                    {liveDepData.hasDarwin ? (
                      <DarwinDepartureBoard data={liveDepData.darwinBoard} />
                    ) : null}

                    {liveDepData.hasTfl ? (
                      <LiveDepartureBoard
                        data={{
                          stationName: liveDepData.stationName,
                          stationId: liveDepData.stationId,
                          departures: liveDepData.tflDepartures,
                          empty: !liveDepData.tflDepartures?.length,
                        }}
                      />
                    ) : null}
                  </>
                )
              ) : (
                <div className="bg-white rounded-xl shadow-md p-8 text-center text-gray-400">
                  <Clock3 size={40} className="mx-auto mb-4 text-gray-400" aria-hidden="true" />
                  <p className="text-lg font-medium">Live departures will appear here</p>
                  <p className="text-sm mt-2">Search for a station to get started!</p>
                </div>
              )}
            </div>

          </div>
        )}

        {/* ── Platform Tips tab ── */}
        {activeTab === 'tips' && (
          <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">

            {/* LEFT — Search */}
            <div className="flex flex-col gap-6">
              <PlatformTipsSearch
                onSelection={(station) => {
                  setPlatformTipsSelection({ station, line: null, direction: null, tips: [] })
                }}
              />
            </div>

            {/* RIGHT — Results */}
            <div className="flex flex-col gap-6">
              {platformTipsSelection.station ? (
                <PlatformTipsResults
                  selectedStation={platformTipsSelection.station}
                />
              ) : (
                <div className="bg-white rounded-xl shadow-md p-8 text-center text-gray-400">
                <Lightbulb size={40} className="mx-auto mb-4 text-gray-400" aria-hidden="true" />
                  <p className="text-lg font-medium">Platform tips will appear here</p>
                  <p className="text-sm mt-2">Search for a station to get started!</p>
                </div>
              )}
            </div>

          </div>
        )}

      </div>

      {/* ── Mobile bottom tab bar — only visible below lg ── */}
      <div
        className={`${
          selectedJourney ? 'hidden' : 'fixed bottom-0 left-0 right-0'
        } lg:hidden bg-white border-t border-gray-200 shadow-lg z-[1000]`}
      >
        <div className="grid grid-cols-3 h-16">
          {[
            { id: 'journey',    Icon: MapPinned, label: 'Journey' },
            { id: 'departures', Icon: Clock3, label: 'Departures' },
            { id: 'tips',       Icon: Lightbulb, label: 'Platform Tips' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 transition-colors ${
                activeTab === tab.id
                  ? 'text-blue-600'
                  : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              <tab.Icon size={21} strokeWidth={2} aria-hidden="true" />
              <span className={`text-xs font-medium ${
                activeTab === tab.id ? 'text-blue-600' : 'text-gray-400'
              }`}>
                {tab.label}
              </span>
              {/* Active indicator dot */}
              {activeTab === tab.id && (
                <div className="w-1 h-1 rounded-full bg-blue-600 mt-0.5" />
              )}
            </button>
          ))}
        </div>
      </div>

      <Analytics />
    </div>
  )
}

export default App