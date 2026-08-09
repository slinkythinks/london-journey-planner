export function cleanStationName(name) {
  if (!name) return ''

  let cleaned = name
    .replace(/ Underground Station$/i, '')
    .replace(/ Rail Station$/i, '')
    .replace(/ DLR Station$/i, '')
    .replace(/ Overground Station$/i, '')
    .replace(/ Elizabeth Line Station$/i, '')
    .replace(/ Tram Stop$/i, '')
    .replace(/ Ferry Terminal$/i, '')
    // ── Note: Bus Station intentionally NOT removed here ──
    // "Victoria Bus Station" should display as "Victoria Bus Station"

  const nonTransportWords = [
    'police', 'fire', 'petrol', 'power', 'pumping', 'signal',
    'tv', 'radio', 'space', 'weather', 'coast', 'lifeboat',
    'ambulance', 'army', 'naval', 'air', 'military', 'research',
    'service', 'filling', 'charging', 'base', 'work', 'works', 'bus', 'coach'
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

export function formatTime(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

export function cleanPlatformName(platformName) {
  if (!platformName) return 'Unknown'
  return platformName
    .replace(/^platform\s*/i, '')
    .replace(/\s+platform$/i, '')
    .trim()
}