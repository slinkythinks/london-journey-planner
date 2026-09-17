import { cleanStationName } from './departureUtils'
import { getCrsForNaptan, getCrsForStationName } from '../data/naptanToCrs'

function normaliseName(value) {
  return cleanStationName(value || '')
    .replace(/[’']/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

export function getClockMinutes(value) {
  const match = String(value || '').trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return null

  const hours = Number(match[1])
  const minutes = Number(match[2])
  return hours <= 23 && minutes <= 59 ? hours * 60 + minutes : null
}

export function getDelayMinutes(scheduled, expected) {
  const scheduledMinutes = getClockMinutes(scheduled)
  const expectedMinutes = getClockMinutes(expected)
  if (scheduledMinutes == null || expectedMinutes == null) return null

  let delay = expectedMinutes - scheduledMinutes
  if (delay < -720) delay += 1440
  if (delay > 720) delay -= 1440
  return delay
}

export function getExpectedCallingTime(point) {
  // `at` is preferred once a train has called. `reportedExpectedTime`
  // preserves Darwin's original ET, including the literal value "On time".
  return point?.at || point?.reportedActualTime ||
    (getClockMinutes(point?.reportedExpectedTime) != null
      ? point.reportedExpectedTime
      : null) ||
    (getClockMinutes(point?.et) != null ? point.et : null) ||
    point?.st || null
}

export function getLiveCallingPoint(service, stop) {
  if (!service || !stop) return null

  const stopCrs = String(
    stop?.crs || getCrsForNaptan(stop?.naptanId) || ''
  ).trim().toUpperCase()
  const stopName = normaliseName(stop?.name || stop?.commonName)
  const points = Array.isArray(service.callingPoints) ? service.callingPoints : []

  const currentMatch = points.find(point =>
    (Boolean(stopCrs) && String(point?.crs || '').toUpperCase() === stopCrs) ||
    (Boolean(stopName) && normaliseName(point?.name) === stopName)
  )
  if (currentMatch) return currentMatch

  const fallbackCrs = [stop?.id, stop?.stationNaptan]
    .map(getCrsForNaptan)
    .find(Boolean) || getCrsForStationName(stop?.name || stop?.commonName)

  if (!fallbackCrs) return null

  return points.find(point =>
    String(point?.crs || '').trim().toUpperCase() === fallbackCrs
  ) || null
}

export function getCallingPointState(point) {
  if (point?.isCancelled) {
    return { label: 'Cancelled', className: 'bg-red-100 text-red-700', tone: 'cancelled' }
  }

  const expected = getExpectedCallingTime(point)
  const delay = getDelayMinutes(point?.st, expected)
  if (delay != null && delay > 0) {
    return {
      label: `${delay} min late`,
      className: delay > 5 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700',
      tone: delay > 5 ? 'severe-delay' : 'delay',
      delay,
    }
  }

  return { label: 'On time', className: 'bg-green-100 text-green-700', tone: 'on-time', delay: 0 }
}

export function RailCallingPointLiveTime({ point, detailed = false, className = '' }) {
  if (!point) return null

  const expected = getExpectedCallingTime(point)
  if (!expected) return null

  if (!detailed) {
    return (
      <span className={`shrink-0 text-xs font-semibold text-gray-600 tabular-nums ${className}`}>
        {expected}
      </span>
    )
  }

  const state = getCallingPointState(point)
  return (
    <div className={`flex shrink-0 items-center gap-1.5 text-right ${className}`}>
      <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap ${state.className}`}>
        {state.label}
      </span>
      <span className="text-xs font-bold text-gray-700 tabular-nums">{expected}</span>
      
    </div>
  )
}

export function RailDepartureLiveTime({ service, detailed = false, className = '' }) {
  if (!service) return null

  const expected = getClockMinutes(service.etd) != null ? service.etd : service.std
  if (!expected) return null

  const cancelled = Boolean(service.isCancelled) || String(service.etd || '').toLowerCase() === 'cancelled'
  const delay = getDelayMinutes(service.std, expected)
  const point = {
    st: service.std,
    et: expected,
    isCancelled: cancelled,
  }

  return <RailCallingPointLiveTime point={point} detailed={detailed} className={className} />
}
