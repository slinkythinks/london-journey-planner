export function formatTime(isoString) {
  if (!isoString) return '—'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
}

export function decodePolyline(encoded) {
  if (typeof encoded !== 'string' || encoded.length === 0) return []

  const points = []
  let index = 0
  let lat = 0
  let lng = 0

  while (index < encoded.length) {
    let shift = 0
    let result = 0

    do {
      const byte = encoded.charCodeAt(index++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (shift < 32 && index < encoded.length && encoded.charCodeAt(index - 1) >= 0x20)

    const deltaLat = ((result & 1) ? ~(result >> 1) : (result >> 1))
    lat += deltaLat

    shift = 0
    result = 0

    do {
      const byte = encoded.charCodeAt(index++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (shift < 32 && index < encoded.length && encoded.charCodeAt(index - 1) >= 0x20)

    const deltaLng = ((result & 1) ? ~(result >> 1) : (result >> 1))
    lng += deltaLng

    points.push([lat / 1e5, lng / 1e5])
  }

  return points
}

export function getLegPathDetails(leg) {
  const path = leg?.path
  const stopPoints = Array.isArray(path?.stopPoints)
    ? path.stopPoints
        .map((stop) => {
          const lat = stop?.lat ?? stop?.latitude
          const lon = stop?.lon ?? stop?.lng ?? stop?.longitude
          const name = stop?.name || stop?.stationName || stop?.commonName
          if (!name || typeof lat !== 'number' || typeof lon !== 'number') return null
          return { name, lat, lon }
        })
        .filter(Boolean)
    : []

  const linePoints = []
  const lineStrings = Array.isArray(path?.lineStrings) ? path.lineStrings : []
  for (const line of lineStrings) {
    if (typeof line === 'string' && line.length > 0) {
      linePoints.push(...decodePolyline(line))
    }
  }

  const fallbackLine = path?.lineString
  if (typeof fallbackLine === 'string' && fallbackLine.length > 0) {
    linePoints.push(...decodePolyline(fallbackLine))
  }

  return { stops: stopPoints, linePoints }
}

export function getLineColor(lineName = '') {
  const normalized = lineName.toLowerCase()

  if (normalized.includes('bakerloo')) return '#B36305'
  if (normalized.includes('central')) return '#DC241F'
  if (normalized.includes('circle')) return '#FFD329'
  if (normalized.includes('district')) return '#007D32'
  if (normalized.includes('hammersmith')) return '#F4A9BE'
  if (normalized.includes('jubilee')) return '#868F98'
  if (normalized.includes('metropolitan')) return '#9B0056'
  if (normalized.includes('northern')) return '#000000'
  if (normalized.includes('piccadilly')) return '#0019A8'
  if (normalized.includes('victoria')) return '#00A0E2'
  if (normalized.includes('waterloo')) return '#76D7C4'
  if (normalized.includes('elizabeth')) return '#6950A1'
  if (normalized.includes('overground')) return '#EE7C0E'
  if (normalized.includes('dlr')) return '#00A4A7'

  return '#4B5563'
}
