export const NATIONAL_RAIL_OPERATOR_KEYS = new Set([
  'national-rail',
  'national rail',
  'southern',
  'thameslink',
  'southeastern',
  'great northern',
  'greater anglia',
  'great western railway',
  'south western railway',
  'southwestern railway',
  'chiltern railways',
  'c2c',
  'heathrow express',
  'gatwick express',
  'west midlands trains',
  'london northwestern railway',
  'london north western railway',
  'lnr & wmr',
  'east midlands railway',
  'avanti west coast',
  'crosscountry',
  'cross country',
  'scotrail',
  'grand central',
  'transpennine express',
  'lumo',
  'transport for wales',
  'lner',
  'london northeastern railway',
  'northern rail',
])

export function normaliseNationalRailValue(value) {
  return String(value || '')
    .replace(/[’']/g, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

export function isNationalRailLikeValue(value) {
  const cleaned = normaliseNationalRailValue(value)
  if (!cleaned) return false

  return (
    NATIONAL_RAIL_OPERATOR_KEYS.has(cleaned) ||
    cleaned.includes('rail')
  )
}

export function isNationalRailLikeTipLine(line) {
  return isNationalRailLikeValue(line)
}

export function isNationalRailLikeTip(tip) {
  const lines = Array.isArray(tip?.line) ? tip.line : [tip?.line]
  return lines.some(isNationalRailLikeTipLine)
}

export function isNationalRailLikeLeg(leg) {
  const mode = normaliseNationalRailValue(leg?.mode?.name || leg?.mode?.id)
  const lineId = normaliseNationalRailValue(
    leg?.routeOptions?.[0]?.lineIdentifier?.id
  )
  const lineName = normaliseNationalRailValue(
    leg?.routeOptions?.[0]?.name
  )

  return [mode, lineId, lineName].some(isNationalRailLikeValue)
}