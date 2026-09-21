function getClockMinutes(value) {
  const match = String(value || '').trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return null

  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

function getExpectedDelayMinutes(std, etd) {
  const scheduled = getClockMinutes(std)
  const expected = getClockMinutes(etd)
  if (scheduled == null || expected == null) return null

  let difference = expected - scheduled
  if (difference < -720) difference += 1440
  if (difference > 720) difference -= 1440
  return difference
}

function getScheduledPrefix(service) {
  return service?.std ? `Scheduled ${service.std}` : null
}

function getLiveState(liveRail) {
  const service = liveRail?.service || {}
  const status = String(service.status || service.etd || '').trim().toLowerCase()
  const cancelled = Boolean(service.isCancelled) || status === 'cancelled'
  const scheduledPrefix = getScheduledPrefix(service)

  if (cancelled) {
    return {
      tone: 'red',
      label: 'Cancelled',
      detail: scheduledPrefix
        ? `${scheduledPrefix} · This matched service is cancelled.`
        : service.cancelReason || 'This matched service is cancelled.',
    }
  }

  if (service.futureCancellation) {
    return {
      tone: 'red',
      label: 'Disruption reported',
      detail: scheduledPrefix
        ? `${scheduledPrefix} · A cancellation is reported later on this service.`
        : 'A cancellation is reported later on this service.',
    }
  }

  const delayMinutes = getExpectedDelayMinutes(service.std, service.etd)
  const hasReportedDelay = status === 'delayed' || service.futureDelay || (delayMinutes != null && delayMinutes > 0)

  if (hasReportedDelay) {
    const isSevere = delayMinutes != null && delayMinutes > 5
    const expectedText = service.etd && getClockMinutes(service.etd) != null
      ? `Expected ${service.etd}`
      : 'Delay reported'

    return {
      tone: isSevere ? 'red' : 'amber',
      label: isSevere ? 'Disrupted' : 'Delayed',
      detail: [
        scheduledPrefix,
        expectedText,
        delayMinutes != null && delayMinutes > 0 ? `${delayMinutes} min late` : null,
      ].filter(Boolean).join(' · '),
    }
  }

  return {
    tone: 'green',
    label: 'On time',
    detail: scheduledPrefix || (service.etd && getClockMinutes(service.etd) != null
      ? `Expected ${service.etd}`
      : null),
  }
}

const TONE_CLASSES = {
  green: {
    panel: 'border-green-200 bg-green-50 text-green-900',
    badge: 'bg-green-600 text-white',
    detail: 'text-green-700',
    chip: 'border-green-200 bg-white text-green-800',
  },
  amber: {
    panel: 'border-amber-200 bg-amber-50 text-amber-950',
    badge: 'bg-amber-500 text-white',
    detail: 'text-amber-800',
    chip: 'border-amber-200 bg-white text-amber-900',
  },
  red: {
    panel: 'border-red-200 bg-red-50 text-red-950',
    badge: 'bg-red-600 text-white',
    detail: 'text-red-800',
    chip: 'border-red-200 bg-white text-red-900',
  },
}

function getFormationLabel(service) {
  const count = Number(service?.formation?.coachCount || service?.carriageCount || service?.length || 0)
  return count > 0 ? `${count} carriage${count === 1 ? '' : 's'}` : null
}

// Kept as a no-op temporarily so an existing App.jsx import remains safe.
// The compact header marker has intentionally been removed.
export function RailLiveMatchTick() {
  return null
}

export default function RailLiveStatus({
  liveRail,
  reserveSpace = false,
  liveRailSearchExpected = true,
  hideWhenSearchNotExpectedOnMobile = false,
}) {
  const status = String(liveRail?.status || '').trim().toLowerCase()
  const isLoading = !liveRail || status === 'loading'
  const isMatched = status === 'matched'
  const shouldHideBecauseSearchWasNotExpectedOnMobile =
    hideWhenSearchNotExpectedOnMobile &&
    !liveRailSearchExpected &&
    !isMatched //&&
    //typeof window !== 'undefined' &&
    window.innerWidth < 640
  if (shouldHideBecauseSearchWasNotExpectedOnMobile) {
    return null
  }

  if (!isMatched) {
    if (!reserveSpace) return null

    if (isLoading) {
      return (
        <div
          className="flex min-h-12 items-center border-y border-gray-200 bg-gray-100 px-4 py-2.5 text-sm font-medium text-gray-500"
          role="status"
          aria-live="polite"
        >
          Loading live updates...
        </div>
      )
    }

    return (
      <div
        className="mx-3 my-2 rounded-md border border-gray-200 bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-500"
        role="status"
        aria-live="polite"
      >
        No live update found. Please double-check the itinerary details.
      </div>
    )
  }

  const service = liveRail.service || {}
  const state = getLiveState(liveRail)
  const classes = TONE_CLASSES[state.tone]
  const platform = service.platform ? `Platform ${service.platform}` : 'Platform pending'
  const formation = getFormationLabel(service)

  return (
    <section
      aria-live="polite"
      className={`border-y px-4 py-2.5 ${classes.panel}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold tracking-wide motion-safe:animate-pulse motion-reduce:animate-none ${classes.badge}`}>
            LIVE
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold leading-tight">{state.label}</p>
            <p className={`text-xs font-medium ${classes.detail}`}>{state.detail}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          <span className={`rounded-full border px-2 py-1 ${classes.chip}`}>{platform}</span>
          {formation ? (
            <span className={`rounded-full border px-2 py-1 ${classes.chip}`}>{formation}</span>
          ) : null}
        </div>
      </div>
    </section>
  )
}
