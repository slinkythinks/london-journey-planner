function getDestinationText(service) {
  const destinations = Array.isArray(service?.destination) ? service.destination : []
  if (!destinations.length) return 'Unknown destination'

  return destinations
    .map(destination => destination?.locationName || 'Unknown')
    .join(' / ')
}

function getOriginText(service) {
  const origins = Array.isArray(service?.origin) ? service.origin : []
  if (!origins.length) return 'Unknown origin'

  return origins
    .map(origin => origin?.locationName || 'Unknown')
    .join(' / ')
}

function getViaText(service) {
  const destinations = Array.isArray(service?.destination) ? service.destination : []
  const viaParts = destinations
    .map(destination => typeof destination?.via === 'string' ? destination.via.trim() : '')
    .filter(Boolean)

  return viaParts.length ? viaParts.join(' / ') : null
}

function normaliseLocation(location) {
  return {
    name: location?.locationName || 'Unknown',
    crs: location?.crs || null,
    via: typeof location?.via === 'string' ? location.via.trim() : null,
  }
}

function normaliseCallingPoint(point) {
  const reportedExpectedTime = point?.et || null
  const reportedActualTime = point?.at || null

  return {
    name: point?.locationName || 'Unknown',
    crs: point?.crs || null,
    st: point?.st || '—',
    et: reportedExpectedTime || reportedActualTime || point?.st || '—',
    at: reportedActualTime,
    reportedExpectedTime,
    reportedActualTime,
    isCancelled: Boolean(point?.isCancelled),
    cancelReason: point?.cancelReason || null,
    affectedByDiversion: Boolean(point?.affectedByDiversion),
    rerouteDelay: Number(point?.rerouteDelay || 0),
  }
}

function normaliseCallingPointGroups(service) {
  const groups = Array.isArray(service?.subsequentCallingPoints)
    ? service.subsequentCallingPoints
    : []

  return groups.map(group => {
    const points = Array.isArray(group?.callingPoint) ? group.callingPoint : []
    return points.map(normaliseCallingPoint)
  })
}

function getStatus(service) {
  if (service?.isCancelled) return 'Cancelled'
  return service?.etd || service?.std || '—'
}

function normaliseCallingPoints(service) {
  return normaliseCallingPointGroups(service).flat()
}

function normaliseDestinationBranches(service) {
  const destinations = Array.isArray(service?.destination) ? service.destination : []
  const callingPointGroups = normaliseCallingPointGroups(service)

  return destinations.map((destination, index) => ({
    destination: destination?.locationName || 'Unknown destination',
    via: typeof destination?.via === 'string' ? destination.via.trim() : null,
    callingPoints: callingPointGroups[index] || [],
  }))
}

function getCallingPointKey(point) {
  return String(point?.crs || point?.name || '').trim().toLowerCase()
}

function normaliseSplitCallingPoints(destinationBranches) {
  if (destinationBranches.length < 2) {
    return {
      sharedCallingPoints: [],
      splitStation: null,
    }
  }

  const firstBranchPoints = Array.isArray(
    destinationBranches[0]?.callingPoints
  )
    ? destinationBranches[0].callingPoints
    : []

  if (firstBranchPoints.length === 0) {
    return {
      sharedCallingPoints: [],
      splitStation: null,
    }
  }

  const branchStartIndices = destinationBranches
    .slice(1)
    .map(branch => {
      const branchPoints = Array.isArray(branch?.callingPoints)
        ? branch.callingPoints
        : []

      const firstBranchPoint = branchPoints[0]
      const firstBranchKey = getCallingPointKey(firstBranchPoint)

      if (!firstBranchKey) return -1

      return firstBranchPoints.findIndex(point =>
        getCallingPointKey(point) === firstBranchKey
      )
    })
    .filter(index => index >= 0)

  if (branchStartIndices.length === 0) {
    return {
      sharedCallingPoints: [],
      splitStation: null,
    }
  }

  const splitIndex = Math.min(...branchStartIndices)
  const sharedCallingPoints = firstBranchPoints.slice(0, splitIndex + 1)

  return {
    sharedCallingPoints,
    splitStation: sharedCallingPoints.at(-1) || null,
  }
}

function normaliseFormation(service) {
  const coaches = Array.isArray(service?.formation?.coaches)
    ? service.formation.coaches
    : []

  if (!coaches.length) {
    return {
      coachCount: service?.length || 0,
      coaches: [],
      hasLoadingData: false,
    }
  }

  const normalisedCoaches = coaches.map(coach => ({
    number: coach?.number || null,
    coachClass: coach?.coachClass || null,
    loading: coach?.loadingSpecified ? coach?.loading ?? null : null,
    loadingSpecified: Boolean(coach?.loadingSpecified),
  }))

  return {
    coachCount: normalisedCoaches.length,
    coaches: normalisedCoaches,
    hasLoadingData: normalisedCoaches.some(coach =>
      coach.loadingSpecified && coach.loading !== null
    ),
  }
}

export function normaliseDarwinBoard(payload) {
  const board = payload?.data || {}
  const trainServices = Array.isArray(board?.trainServices)
    ? board.trainServices.filter(service =>
      String(service?.operatorCode || '').toUpperCase() !== 'LT'
    )
    : []

  const departures = trainServices.map(service => {
    const destinationBranches = normaliseDestinationBranches(service)
    const splitCallingPoints = normaliseSplitCallingPoints(destinationBranches)
    const formation = normaliseFormation(service)

    return {
      id: service?.serviceID || `${service?.std || 'unknown'}-${service?.operatorCode || 'op'}`,
      source: 'darwin',
      mode: 'rail',
      destination: getDestinationText(service),
      via: getViaText(service),
      std: service?.std || '—',
      etd: service?.etd || '—',
      status: getStatus(service),
      platform: service?.platform || null,
      operator: service?.operator || 'Unknown operator',
      operatorCode: service?.operatorCode || null,
      isCancelled: Boolean(service?.isCancelled),
      cancelReason: service?.cancelReason || null,
      futureDelay: Boolean(service?.futureDelay),
      futureCancellation: Boolean(service?.futureCancellation),
      serviceId: service?.serviceID || null,
      rsid: service?.rsid || null,
      serviceType: service?.serviceType || null,
      length: service?.length || 0,
      carriageCount: formation.coachCount > 0 ? formation.coachCount : (service?.length || 0),
      detachFront: Boolean(service?.detachFront),
      isReverseFormation: Boolean(service?.isReverseFormation),
      filterLocationCancelled: Boolean(service?.filterLocationCancelled),
      callingPoints: normaliseCallingPoints(service),
      destinationBranches,
      ...splitCallingPoints,
      formation,
      destinationDetails: Array.isArray(service?.destination)
        ? service.destination.map(normaliseLocation)
        : [],
      originDetails: Array.isArray(service?.origin)
        ? service.origin.map(normaliseLocation)
        : [],
      currentOrigins: Array.isArray(service?.currentOrigins)
        ? service.currentOrigins.map(normaliseLocation)
        : [],
      raw: service,
    }
  })

  return {
    source: 'darwin',
    stationName: board?.locationName || payload?.requestedCrs || 'Unknown station',
    crs: board?.crs || payload?.requestedCrs || null,
    generatedAt: board?.generatedAt || null,
    nrccMessages: Array.isArray(board?.nrccMessages) ? board.nrccMessages : [],
    departures,
    empty: departures.length === 0,
  }
}

// Arrival-board services use STA/ETA/ATA at the board location. Keep this
// separate from departure normalization so callers cannot confuse platforms.
export function normaliseDarwinArrivalBoard(payload) {
  const board = payload?.data || {}
  const trainServices = Array.isArray(board?.trainServices)
    ? board.trainServices.filter(service =>
      String(service?.operatorCode || '').toUpperCase() !== 'LT'
    )
    : []

  const arrivals = trainServices.map(service => ({
    id: service?.serviceID || `${service?.sta || 'unknown'}-${service?.operatorCode || 'op'}`,
    serviceId: service?.serviceID || null,
    rsid: service?.rsid || null,
    sta: service?.sta || service?.std || '—',
    eta: service?.eta || service?.etd || null,
    ata: service?.ata || null,
    platform: service?.platform || null,
    operator: service?.operator || 'Unknown operator',
    operatorCode: service?.operatorCode || null,
    isCancelled: Boolean(service?.isCancelled),
    cancelReason: service?.cancelReason || null,
    origin: getOriginText(service),
    originDetails: Array.isArray(service?.origin)
      ? service.origin.map(normaliseLocation)
      : [],
    destination: getDestinationText(service),
    destinationDetails: Array.isArray(service?.destination)
      ? service.destination.map(normaliseLocation)
      : [],
    raw: service,
  }))

  return {
    source: 'darwin-arrivals',
    stationName: board?.locationName || payload?.requestedCrs || 'Unknown station',
    crs: board?.crs || payload?.requestedCrs || null,
    generatedAt: board?.generatedAt || null,
    arrivals,
    empty: arrivals.length === 0,
  }
}
