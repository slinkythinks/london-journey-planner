function appendOptionalInteger(params, name, value) {
  if (value == null || value === '') return

  const parsed = Number.parseInt(value, 10)
  if (Number.isInteger(parsed)) {
    params.set(name, String(parsed))
  }
}

function appendBoardOptions(params, options = {}) {
  appendOptionalInteger(params, 'numRows', options.numRows)
  appendOptionalInteger(params, 'timeOffset', options.timeOffset)
  appendOptionalInteger(params, 'timeWindow', options.timeWindow)

  if (/^[A-Z]{3}$/i.test(String(options.filterCrs || '').trim())) {
    params.set('filterCrs', String(options.filterCrs).trim().toUpperCase())
  }

  if (['to', 'from'].includes(String(options.filterType || '').toLowerCase())) {
    params.set('filterType', String(options.filterType).toLowerCase())
  }
}

async function readDarwinJsonResponse(response) {
  const text = await response.text()

  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }

  if (!response.ok) {
    const message = json?.details?.message || json?.error || `Darwin request failed with status ${response.status}`
    throw new Error(message)
  }

  if (!json) {
    throw new Error('Darwin response was not valid JSON.')
  }

  return json
}

async function getDarwinStationBoard(crs, options = {}) {
  const safeCrs = String(crs || '').trim().toUpperCase()

  if (!/^[A-Z]{3}$/.test(safeCrs)) {
    throw new Error('Invalid CRS. Expected a 3-letter CRS code.')
  }

  const params = new URLSearchParams({ crs: safeCrs })
  appendBoardOptions(params, options)

  if (options.boardType === 'arrivals') {
    params.set('boardType', 'arrivals')
  }

  const response = await fetch(`/api/darwin-departures?${params.toString()}`)
  return readDarwinJsonResponse(response)
}

export function getDarwinBoard(crs, options = {}) {
  return getDarwinStationBoard(crs, options)
}

// Arrival platforms are only requested when an expanded journey is opened.
// The origin departure board remains the source of normal background updates.
export function getDarwinArrivalBoard(crs, options = {}) {
  return getDarwinStationBoard(crs, {
    ...options,
    boardType: 'arrivals',
  })
}