import { getDarwinBoard } from './darwin'
import { normaliseDarwinBoard } from '../utils/normaliseDarwinBoard'
import {
  getLegCrs,
  isDarwinEligibleLeg,
  matchDarwinDepartureToLeg,
} from '../utils/railServiceMatcher'

const BOARD_CACHE_TTL_MS = 30_000
const DEFAULT_NUM_ROWS = 20
const RETRY_NUM_ROWS = 60
const MAX_TIME_OFFSET_MINUTES = 119
const boardCache = new Map()

function getIsoMilliseconds(value) {
  const milliseconds = new Date(value || '').getTime()
  return Number.isNaN(milliseconds) ? null : milliseconds
}

function getBoardRequest(leg, earliestBoardingTime, now = Date.now(), numRows = DEFAULT_NUM_ROWS) {
  const scheduledDeparture = getIsoMilliseconds(leg?.departureTime)
  const earliestBoarding = getIsoMilliseconds(earliestBoardingTime)

  // TfL can already show a Darwin-delayed train at its expected time. Start
  // twenty minutes before that displayed time so the board can still include
  // the train's earlier STD; matching remains much stricter than this search
  // window.
  const candidateStart = scheduledDeparture == null
    ? now
    : scheduledDeparture - 20 * 60_000
  const windowStart = Math.max(now, candidateStart, earliestBoarding ?? -Infinity)
  const requestedOffset = Math.max(0, Math.floor((windowStart - now) / 60_000))
  const timeOffset = Math.min(requestedOffset, MAX_TIME_OFFSET_MINUTES)

  return {
    numRows,
    timeOffset,
    // Deliberately omit timeWindow. The provider's normal board horizon remains
    // available after the targeted offset, while numRows limits payload size.
    timeWindow: null,
    requestedOffset,
    offsetCapped: requestedOffset > MAX_TIME_OFFSET_MINUTES,
    filterCrs: null,
    filterType: null,
  }
}

function getBoardCacheKey(crs, request) {
  return [
    crs,
    request.numRows,
    request.timeOffset,
    request.timeWindow ?? 'default',
    request.filterCrs || 'none',
    request.filterType || 'none',
  ].join('|')
}

async function getNormalisedBoard(crs, request, { forceRefresh = false } = {}) {
  const now = Date.now()
  const cacheKey = getBoardCacheKey(crs, request)
  const cached = boardCache.get(cacheKey)

  if (!forceRefresh && cached && now - cached.createdAt < BOARD_CACHE_TTL_MS) {
    return cached.promise
  }

  const promise = getDarwinBoard(crs, {
    numRows: request.numRows,
    timeOffset: request.timeOffset,
    ...(request.timeWindow == null ? {} : { timeWindow: request.timeWindow }),
    ...(request.filterCrs && request.filterType
      ? { filterCrs: request.filterCrs, filterType: request.filterType }
      : {}),
  })
    .then(normaliseDarwinBoard)
    .catch(error => ({
      source: 'darwin',
      crs,
      departures: [],
      empty: true,
      error: error instanceof Error ? error.message : String(error),
    }))

  boardCache.set(cacheKey, { createdAt: now, promise })
  return promise
}

function getLondonDateKey(milliseconds) {
  const date = new Date(milliseconds)
  if (Number.isNaN(date.getTime())) return null

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)

  const part = type => parts.find(item => item.type === type)?.value
  const year = part('year')
  const month = part('month')
  const day = part('day')
  return year && month && day ? `${year}-${month}-${day}` : null
}

export function isWithinLiveRailSearchHorizon(journey, now) {
  const journeyStart = getIsoMilliseconds(
    journey?.startDateTime || journey?.legs?.[0]?.departureTime
  )
  if (journeyStart == null) return false

  // Live enrichment is deliberately only for a same-day journey beginning
  // within roughly four hours of the search. This suppresses all Darwin calls
  // for future-date planning and far-future same-day results.
  return getLondonDateKey(journeyStart) === getLondonDateKey(now) &&
    journeyStart <= now + 4 * 60 * 60_000
}

function getEligibleLegContexts(journeys, now) {
  return journeys.flatMap((journey, journeyIndex) => {
    if (!isWithinLiveRailSearchHorizon(journey, now)) return []

    return (journey?.legs || []).flatMap((leg, legIndex) => {
      if (!isDarwinEligibleLeg(leg)) return []

      const { originCrs, destinationCrs } = getLegCrs(leg)
      const previousLeg = journey?.legs?.[legIndex - 1] || null
      const earliestBoardingTime = previousLeg?.arrivalTime || null
      const boardRequest = originCrs && destinationCrs
        ? getBoardRequest(leg, earliestBoardingTime, now)
        : null
      const boardKey = boardRequest
        ? getBoardCacheKey(originCrs, boardRequest)
        : null

      // Preserve missing CRS contexts rather than dropping them. This lets the
      // development debug panel identify mapping gaps in naptanToCrs.js.
      return [{
        journeyIndex,
        legIndex,
        leg,
        originCrs,
        destinationCrs,
        earliestBoardingTime,
        boardRequest,
        boardKey,
        selectedBoardKey: boardKey,
        selectedBoardRequest: boardRequest,
      }]
    })
  })
}

function getContextMatch(context, boards, options) {
  if (!context.originCrs || !context.destinationCrs) {
    return matchDarwinDepartureToLeg(context.leg, [], {
      ...options,
      earliestBoardingTime: context.earliestBoardingTime,
    })
  }

  const selectedRequest = context.selectedBoardRequest || context.boardRequest
  const board = boards.get(context.selectedBoardKey || context.boardKey)
  if (board?.error) {
    return {
      status: 'unavailable',
      confidence: 0,
      service: null,
      originCrs: context.originCrs,
      destinationCrs: context.destinationCrs,
      error: board.error,
      candidates: [],
      reasons: ['Darwin board request failed'],
    }
  }

  return matchDarwinDepartureToLeg(context.leg, board?.departures || [], {
    ...options,
    earliestBoardingTime: context.earliestBoardingTime,
    filterCrs: selectedRequest?.filterCrs || null,
  })
}

function shouldRetryWithMoreRows(context, boards, options) {
  if (!context.boardKey || !context.boardRequest) return false

  const board = boards.get(context.boardKey)
  if (board?.error || (board?.departures?.length || 0) < context.boardRequest.numRows) {
    // A short board is not demonstrably truncated, so more rows are unlikely
    // to uncover an omitted target service.
    return false
  }

  const match = getContextMatch(context, boards, options)
  return match.status !== 'matched'
}

async function addFallbackBoards(contexts, boards, options) {
  const retryContexts = contexts.filter(context =>
    shouldRetryWithMoreRows(context, boards, options)
  )

  if (retryContexts.length === 0) return contexts

  const fallbackContexts = retryContexts.map(context => {
    const boardRequest = {
      ...context.boardRequest,
      numRows: RETRY_NUM_ROWS,
    }
    const boardKey = getBoardCacheKey(context.originCrs, boardRequest)
    return { ...context, fallbackBoardRequest: boardRequest, fallbackBoardKey: boardKey }
  })

  const uniqueFallbackRequests = [
    ...new Map(fallbackContexts.map(context => [context.fallbackBoardKey, context])).values(),
  ]
  const entries = await Promise.all(
    uniqueFallbackRequests.map(async context => [
      context.fallbackBoardKey,
      await getNormalisedBoard(context.originCrs, context.fallbackBoardRequest, options),
    ])
  )
  entries.forEach(([key, board]) => boards.set(key, board))

  const fallbackByContext = new Map(
    fallbackContexts.map(context => [
      `${context.journeyIndex}|${context.legIndex}`,
      context,
    ])
  )

  return contexts.map(context => {
    const fallback = fallbackByContext.get(`${context.journeyIndex}|${context.legIndex}`)
    if (!fallback) return context

    // Always use the larger board after a retry: it contains the original
    // search range plus additional services and gives candidates better context.
    return {
      ...context,
      fallbackBoardRequest: fallback.fallbackBoardRequest,
      fallbackBoardKey: fallback.fallbackBoardKey,
      selectedBoardKey: fallback.fallbackBoardKey,
      selectedBoardRequest: fallback.fallbackBoardRequest,
    }
  })
}

/**
 * At very busy stations the broad board can omit a service even after a
 * larger-row retry. A destination-filtered board is then a candidate-finding
 * fallback only: railServiceMatcher still proves the train serves the TfL
 * alighting stop and has a credible timetable identity.
 */
async function addDestinationFilteredBoards(contexts, boards, options) {
  const filterContexts = contexts
    .filter(context =>
      context.destinationCrs &&
      context.boardRequest &&
      getContextMatch(context, boards, options).status !== 'matched'
    )
    .map(context => {
      const boardRequest = {
        ...context.boardRequest,
        numRows: DEFAULT_NUM_ROWS,
        filterCrs: context.destinationCrs,
        filterType: 'to',
      }
      const boardKey = getBoardCacheKey(context.originCrs, boardRequest)
      return {
        ...context,
        destinationFilterBoardRequest: boardRequest,
        destinationFilterBoardKey: boardKey,
      }
    })

  if (filterContexts.length === 0) return contexts

  const uniqueRequests = [
    ...new Map(filterContexts.map(context => [
      context.destinationFilterBoardKey,
      context,
    ])).values(),
  ]
  const entries = await Promise.all(
    uniqueRequests.map(async context => [
      context.destinationFilterBoardKey,
      await getNormalisedBoard(
        context.originCrs,
        context.destinationFilterBoardRequest,
        options
      ),
    ])
  )
  entries.forEach(([key, board]) => boards.set(key, board))

  const filtersByContext = new Map(
    filterContexts.map(context => [
      `${context.journeyIndex}|${context.legIndex}`,
      context,
    ])
  )

  return contexts.map(context => {
    const filtered = filtersByContext.get(`${context.journeyIndex}|${context.legIndex}`)
    if (!filtered) return context

    const candidateContext = {
      ...context,
      selectedBoardKey: filtered.destinationFilterBoardKey,
      selectedBoardRequest: filtered.destinationFilterBoardRequest,
    }
    const filteredMatch = getContextMatch(candidateContext, boards, options)

    // Only replace the previous board if this filtered lookup produced a
    // confident match. Otherwise preserve the broad-board diagnostic data.
    return {
      ...context,
      destinationFilterBoardRequest: filtered.destinationFilterBoardRequest,
      destinationFilterBoardKey: filtered.destinationFilterBoardKey,
      ...(filteredMatch.status === 'matched'
        ? {
            selectedBoardKey: filtered.destinationFilterBoardKey,
            selectedBoardRequest: filtered.destinationFilterBoardRequest,
            matchedUsingDestinationFilter: true,
          }
        : {}),
    }
  })
}

function createUnavailableLiveRail(reason) {
  return {
    status: 'not-found',
    confidence: 0,
    service: null,
    candidates: [],
    reasons: [reason],
    matchedAt: null,
  }
}

function attachLiveRail(journey, journeyIndex, contexts, boards, options) {
  return {
    ...journey,
    legs: (journey.legs || []).map((leg, legIndex) => {
      const context = contexts.find(item =>
        item.journeyIndex === journeyIndex && item.legIndex === legIndex
      )

      // Darwin-eligible legs that have no context were not searched,
      // usually because the journey is outside the live-update horizon.
      // Mark them as not found rather than leaving liveRail undefined,
      // which would make the UI display "Loading live updates..." forever.
      if (!context) {
        return isDarwinEligibleLeg(leg)
          ? {
              ...leg,
              liveRail: createUnavailableLiveRail(
                'Live Darwin updates were not available for this journey'
              ),
            }
          : leg
      }

      const board = context.selectedBoardKey
        ? boards.get(context.selectedBoardKey)
        : null
      const match = getContextMatch(context, boards, options)
      const usedRequest = context.selectedBoardRequest || context.boardRequest

      return {
        ...leg,
        liveRail: {
          ...match,
          boardGeneratedAt: board?.generatedAt || null,
          boardRequest: usedRequest,
          primaryBoardRequest: context.boardRequest,
          retriedWithMoreRows: Boolean(context.fallbackBoardRequest),
          destinationFilterBoardRequest: context.destinationFilterBoardRequest || null,
          matchedUsingDestinationFilter: Boolean(context.matchedUsingDestinationFilter),
          earliestBoardingTime: context.earliestBoardingTime,
          matchedAt: match.status === 'matched' ? new Date().toISOString() : null,
        },
      }
    }),
  }
}

/**
 * Enriches individual TfL journeys without blocking or changing the base
 * itinerary. Darwin failure is deliberately non-fatal.
 */
export async function enrichJourneysWithLiveRail(journeys, options = {}) {
  const safeJourneys = Array.isArray(journeys) ? journeys : []
  const initialContexts = getEligibleLegContexts(safeJourneys, Date.now())

  if (initialContexts.length === 0) {
    // No Darwin requests are needed, usually because all journeys are
    // outside the live-update search horizon. Still attach an explicit
    // not-found state to eligible legs so the UI does not show loading
    // indefinitely.
    const journeys = safeJourneys.map((journey, journeyIndex) =>
      attachLiveRail(journey, journeyIndex, [], new Map(), options)
    )

    return { journeys }
  }

  const primaryRequests = [
    ...new Map(
      initialContexts
        .filter(context => context.boardKey)
        .map(context => [context.boardKey, context])
    ).values(),
  ]
  const boardEntries = await Promise.all(
    primaryRequests.map(async context => [
      context.boardKey,
      await getNormalisedBoard(context.originCrs, context.boardRequest, options),
    ])
  )
  const boards = new Map(boardEntries)
  const rowRetriedContexts = await addFallbackBoards(initialContexts, boards, options)
  const contexts = await addDestinationFilteredBoards(rowRetriedContexts, boards, options)

  const enrichedJourneys = safeJourneys.map((journey, journeyIndex) =>
    attachLiveRail(journey, journeyIndex, contexts, boards, options)
  )

  return { journeys: enrichedJourneys }
}

/** Enriches the grouped journey shape used by App.jsx without changing group order. */
export async function enrichJourneyGroupsWithLiveRail(groups, options = {}) {
  const safeGroups = Array.isArray(groups) ? groups : []
  const flattened = safeGroups.flat()
  const result = await enrichJourneysWithLiveRail(flattened, options)

  let offset = 0
  const groupsWithLiveRail = safeGroups.map(group => {
    const size = group.length
    const enrichedGroup = result.journeys.slice(offset, offset + size)
    offset += size
    return enrichedGroup
  })

  return { ...result, groups: groupsWithLiveRail }
}
