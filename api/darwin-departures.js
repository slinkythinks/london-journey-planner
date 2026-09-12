import fs from 'node:fs'
import path from 'node:path'

const MAX_ROWS = 100
const MAX_TIME_OFFSET = 119
const MAX_TIME_WINDOW = 720

function readLocalDarwinKey() {
  try {
    const localEnvPath = path.join(process.cwd(), '.vercel', '.env.development.local')
    if (!fs.existsSync(localEnvPath)) return null

    const envText = fs.readFileSync(localEnvPath, 'utf8')
    const match = envText.match(/^DARWIN_API_KEY=(.*)$/m)
    return match?.[1]?.trim() || null
  } catch {
    return null
  }
}

function getDarwinApiKey() {
  return process.env.DARWIN_API_KEY || readLocalDarwinKey()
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

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const crs = getOptionalCrs(req.query.crs)
  if (!crs) {
    return res.status(400).json({ error: 'Invalid CRS. Expected a 3-letter CRS code.' })
  }

  const apiKey = getDarwinApiKey()
  if (!apiKey) {
    return res.status(500).json({ error: 'Missing DARWIN_API_KEY environment variable.' })
  }

  const numRows = getBoundedInteger(req.query.numRows, 20, 1, MAX_ROWS)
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

  const endpoint = `https://api1.raildata.org.uk/1010-live-departure-board-dep1_2/LDBWS/api/20220120/GetDepBoardWithDetails/${crs}?${params.toString()}`

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'x-apikey': apiKey,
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
      return res.status(response.status).json({
        error: 'Darwin request failed',
        status: response.status,
        details: data,
      })
    }

    res.setHeader('Cache-Control', 'private, max-age=0, must-revalidate')
    return res.status(200).json({
      requestedCrs: crs,
      request: { numRows, timeOffset, timeWindow, filterCrs, filterType },
      data,
    })
  } catch (error) {
    return res.status(500).json({
      error: 'Unexpected server error while calling Darwin.',
      details: error instanceof Error ? error.message : String(error),
    })
  }
}
