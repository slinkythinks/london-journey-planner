import fs from 'node:fs'
import path from 'node:path'

const MAX_DEPARTURE_ROWS = 100
// The supplied LDBWS documentation says GetArrBoardWithDetails accepts an
// exclusive upper limit of 10. Request no more than 9 detailed arrivals.
const MAX_ARRIVAL_DETAIL_ROWS = 9
const MAX_TIME_OFFSET = 119
const MAX_TIME_WINDOW = 120

function readLocalEnvironmentVariable(name) {
  try {
    const localEnvPath = path.join(process.cwd(), '.vercel', '.env.development.local')
    if (!fs.existsSync(localEnvPath)) return null

    const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const match = fs.readFileSync(localEnvPath, 'utf8')
      .match(new RegExp(`^${escapedName}=(.*)$`, 'm'))

    return match?.[1]?.trim() || null
  } catch {
    return null
  }
}

function getEnvironmentVariable(name) {
  return process.env[name] || readLocalEnvironmentVariable(name)
}

function getBoundedInteger(value, fallback, minimum, maximum) {
  const parsed = Number.parseInt(String(value ?? ''), 10)
  if (!Number.isInteger(parsed)) return fallback
  return Math.min(maximum, Math.max(minimum, parsed))
}

function getOptionalCrs(value) {
  const crs = String(value || '').trim().toUpperCase()
  return /^[A-Z]{3}$/.test(crs) ? crs : null
}

function getBoardConfiguration(boardType) {
  if (boardType === 'arrivals') {
    // Copy this base URL from the subscribed "Live Arrival and Departure
    // Boards" product in Rail Data Marketplace. It must end immediately
    // before /GetArrBoardWithDetails/{CRS}.
    const apiBase = getEnvironmentVariable('DARWIN_ARRIVAL_API_BASE')
    const apiKey = getEnvironmentVariable('DARWIN_ARRIVAL_API_KEY')

    if (!apiBase || !apiKey) {
      return {
        error: 'Missing DARWIN_ARRIVAL_API_BASE or DARWIN_ARRIVAL_API_KEY environment variable.',
      }
    }

    return {
      apiBase: apiBase.replace(/\/+$/, ''),
      apiKey,
      operation: 'GetArrBoardWithDetails',
      maxRows: MAX_ARRIVAL_DETAIL_ROWS,
    }
  }

  const apiKey = getEnvironmentVariable('DARWIN_API_KEY')
  if (!apiKey) {
    return { error: 'Missing DARWIN_API_KEY environment variable.' }
  }

  return {
    apiBase: 'https://api1.raildata.org.uk/1010-live-departure-board-dep1_2/LDBWS/api/20220120',
    apiKey,
    operation: 'GetDepBoardWithDetails',
    maxRows: MAX_DEPARTURE_ROWS,
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  
  const crs = getOptionalCrs(req.query.crs)
  if (!crs) {
    return res.status(400).json({ error: 'Invalid CRS. Expected a 3-letter CRS code.' })
  }
  
  const boardType = String(req.query.boardType || 'departures').toLowerCase()
  if (!['departures', 'arrivals'].includes(boardType)) {
    return res.status(400).json({ error: 'Invalid boardType. Expected departures or arrivals.' })
  }

  const configuration = getBoardConfiguration(boardType)
  if (configuration.error) {
    return res.status(500).json({ error: configuration.error })
  }

  const numRows = getBoundedInteger(req.query.numRows, 20, 1, configuration.maxRows)
  const timeOffset = getBoundedInteger(req.query.timeOffset, 0, 0, MAX_TIME_OFFSET)
  const timeWindow = getBoundedInteger(req.query.timeWindow, null, 1, MAX_TIME_WINDOW)
  const filterCrs = getOptionalCrs(req.query.filterCrs)
  const filterType = ['to', 'from'].includes(String(req.query.filterType || '').toLowerCase())
    ? String(req.query.filterType).toLowerCase()
    : null

  const params = new URLSearchParams({
    numRows: String(numRows),
    timeOffset: String(timeOffset),
  })

  if (timeWindow != null) params.set('timeWindow', String(timeWindow))
  if (filterCrs && filterType) {
    params.set('filterCrs', filterCrs)
    params.set('filterType', filterType)
  }

  const endpoint = `${configuration.apiBase}/${configuration.operation}/${crs}?${params.toString()}`

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'x-apikey': configuration.apiKey,
        Accept: 'application/json',
      },
    })

    const text = await response.text()
    let data
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = { raw: text }
    }

    if (!response.ok) {
      console.error('Darwin board request failed', {
        boardType,
        operation: configuration.operation,
        crs,
        status: response.status,
        details: data,
      })

      return res.status(response.status).json({
        error: 'Darwin request failed',
        status: response.status,
        details: data,
      })
    }

    // Live boards should never be cached for long by a CDN or browser.
    res.setHeader('Cache-Control', 'private, max-age=0, must-revalidate')
    return res.status(200).json({
      requestedCrs: crs,
      request: { boardType, numRows, timeOffset, timeWindow, filterCrs, filterType },
      data,
    })
  } catch (error) {
    return res.status(500).json({
      error: 'Unexpected server error while calling Darwin.',
      details: error instanceof Error ? error.message : String(error),
    })
  }
}
