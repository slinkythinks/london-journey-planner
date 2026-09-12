import { cleanStationName } from '../components/departureUtils'
import {
  NAPTAN_TO_CRS as AUTHORITATIVE_NAPTAN_TO_CRS,
  NAME_TO_CRS as AUTHORITATIVE_NAME_TO_CRS,
} from './stationLookups'

// Re-export the authoritative datasets for the rare callers that need direct
// access. Application code should normally use the resolver functions below.
export {
  AUTHORITATIVE_NAPTAN_TO_CRS as NAPTAN_TO_CRS,
  AUTHORITATIVE_NAME_TO_CRS as NAME_TO_CRS,
}

// These are only fallbacks for labels commonly returned by TfL that may not
// exactly match a canonical National Rail station name. stationLookups.js is
// always checked first, so it wins if there is ever a disagreement.
const TFL_NAME_FALLBACKS = {
  'london blackfriars': 'BFR',
  'city thameslink': 'CTK',
  'london cannon street': 'CST',
  'london charing cross': 'CHX',
  'london euston': 'EUS',
  'london liverpool street': 'LST',
  'london marylebone': 'MYB',
  'london paddington': 'PAD',
  'london victoria': 'VIC',
  'london waterloo': 'WAT',
  'london waterloo east': 'WAE',
  'london bridge': 'LBG',
  'london kings cross': 'KGX',
  "london king's cross": 'KGX',
  'st pancras international': 'STP',
  'london st pancras international': 'STP',
  'stratford (london)': 'SRA',
  'canary wharf (elizabeth line)': 'CWX',
  'woolwich (elizabeth line)': 'WWC',
  'heathrow terminals 2 & 3': 'HXX',
  'heathrow terminal 4': 'HAF',
  'heathrow terminal 5': 'HWV',
}

function isThreeLetterCrs(value) {
  return /^[A-Z]{3}$/.test(String(value || '').trim().toUpperCase())
}

function normaliseName(value) {
  return cleanStationName(value || '')
    .replace(/[’']/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function getNameVariants(name) {
  const cleaned = normaliseName(name)
  if (!cleaned) return []

  const variants = new Set([cleaned])
  variants.add(cleaned.replace(/&/g, 'and').replace(/\s+/g, ' ').trim())
  variants.add(cleaned.replace(/\band\b/g, '&').replace(/\s+/g, ' ').trim())
  variants.add(cleaned.replace(/\(london\)/g, '').replace(/\s+/g, ' ').trim())
  variants.add(cleaned.replace(/\(elizabeth line\)/g, '').replace(/\s+/g, ' ').trim())

  if (cleaned.startsWith('london ')) {
    variants.add(cleaned.slice('london '.length).trim())
  }

  return [...variants].filter(Boolean)
}

export function getCrsForNaptan(naptanId) {
  const key = String(naptanId || '').trim().toUpperCase()
  if (isThreeLetterCrs(key)) return key

  // stationLookups.js is the authoritative source.
  return AUTHORITATIVE_NAPTAN_TO_CRS[key] || null
}

export function getCrsForStationName(name) {
  const variants = getNameVariants(name)

  for (const variant of variants) {
    const crs = AUTHORITATIVE_NAME_TO_CRS[variant]
    if (isThreeLetterCrs(crs)) return crs
  }

  for (const variant of variants) {
    const crs = TFL_NAME_FALLBACKS[variant]
    if (isThreeLetterCrs(crs)) return crs
  }

  return null
}

export function resolveCrs({ stopIds = [], stationName = '', query = '' } = {}) {
  const uniqueIds = [...new Set(
    (Array.isArray(stopIds) ? stopIds : [])
      .map(id => String(id || '').trim())
      .filter(Boolean)
  )]

  for (const stopId of uniqueIds) {
    const crs = getCrsForNaptan(stopId)
    if (crs) {
      return { crs, matchedBy: 'naptan', matchedValue: stopId }
    }
  }

  const fallbackNames = [stationName, query]
    .map(value => String(value || '').trim())
    .filter(Boolean)

  for (const name of fallbackNames) {
    const crs = getCrsForStationName(name)
    if (crs) {
      return { crs, matchedBy: 'stationName', matchedValue: name }
    }
  }

  return { crs: null, matchedBy: null, matchedValue: null }
}
