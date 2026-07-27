export function cleanStationName(name) {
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