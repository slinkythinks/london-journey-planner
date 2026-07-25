export const NAPTAN_TO_CRS = {
  '910GWATRLMN': 'WAT',
  '910GVICTRIA': 'VIC',
  // etc — one entry per station already in KNOWN_STATION_NAPTANS
}

export function naptanToCrs(naptan) {
  return NAPTAN_TO_CRS[naptan] ?? null
}