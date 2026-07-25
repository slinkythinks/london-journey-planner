const HUXLEY_BASE = 'https://huxley2.azurewebsites.net'
const TOKEN = import.meta.env.VITE_DARWIN_TOKEN

export async function getDarwinDepartures(crs, numRows = 10) {
  const res = await fetch(
    `${HUXLEY_BASE}/departures/${crs}/${numRows}?expand=true&accessToken=${TOKEN}`
  )
  if (!res.ok) throw new Error(`Darwin departures error: ${res.status}`)
  return res.json()
}

export async function getDarwinService(serviceIdUrlSafe) {
  const res = await fetch(
    `${HUXLEY_BASE}/service/${serviceIdUrlSafe}?accessToken=${TOKEN}`
  )
  if (!res.ok) throw new Error(`Darwin service error: ${res.status}`)
  return res.json()
}