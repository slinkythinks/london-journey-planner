function getDestinationText(service) {
  const destinations = Array.isArray(service?.destination) ? service.destination : [];
  if (!destinations.length) return 'Unknown destination';

  return destinations
    .map((d) => d?.locationName || 'Unknown')
    .join(' / ');
}

function getViaText(service) {
  const destinations = Array.isArray(service?.destination) ? service.destination : [];
  const viaParts = destinations
    .map((d) => (typeof d?.via === 'string' ? d.via.trim() : ''))
    .filter(Boolean);

  if (!viaParts.length) return null;

  return viaParts.join(' / ');
}

function getStatus(service) {
  if (service?.isCancelled) return 'Cancelled';
  return service?.etd || service?.std || '—';
}

function normaliseCallingPoints(service) {
  const groups = Array.isArray(service?.subsequentCallingPoints)
    ? service.subsequentCallingPoints
    : [];

  return groups.flatMap((group) => {
    const callingPoints = Array.isArray(group?.callingPoint) ? group.callingPoint : [];
    return callingPoints.map((point) => ({
      name: point?.locationName || 'Unknown',
      crs: point?.crs || null,
      st: point?.st || '—',
      et: point?.et || point?.at || point?.st || '—',
      at: point?.at || null,
      isCancelled: Boolean(point?.isCancelled),
      cancelReason: point?.cancelReason || null,
      affectedByDiversion: Boolean(point?.affectedByDiversion),
      rerouteDelay: Number(point?.rerouteDelay || 0),
    }));
  });
}

function normaliseFormation(service) {
  const coaches = Array.isArray(service?.formation?.coaches)
    ? service.formation.coaches
    : [];

  if (!coaches.length) {
    return {
      coachCount: service?.length || 0,
      coaches: [],
      hasLoadingData: false,
    };
  }

  const normalisedCoaches = coaches.map((coach) => ({
    number: coach?.number || null,
    coachClass: coach?.coachClass || null,
    loading: coach?.loadingSpecified ? coach?.loading ?? null : null,
    loadingSpecified: Boolean(coach?.loadingSpecified),
  }));

  return {
    coachCount: normalisedCoaches.length,
    coaches: normalisedCoaches,
    hasLoadingData: normalisedCoaches.some((coach) => coach.loadingSpecified && coach.loading !== null),
  };
}

export function normaliseDarwinBoard(payload) {
  const board = payload?.data || {};
  const trainServices = Array.isArray(board?.trainServices)
  ? board.trainServices.filter(
      (service) => String(service?.operatorCode || '').toUpperCase() !== 'LT'
    )
  : [];

  const departures = trainServices.map((service) => ({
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
    detachFront: Boolean(service?.detachFront),
    isReverseFormation: Boolean(service?.isReverseFormation),
    filterLocationCancelled: Boolean(service?.filterLocationCancelled),
    callingPoints: normaliseCallingPoints(service),
    formation: normaliseFormation(service),
    destinationDetails: Array.isArray(service?.destination) ? service.destination : [],
    originDetails: Array.isArray(service?.origin) ? service.origin : [],
    currentOrigins: Array.isArray(service?.currentOrigins) ? service.currentOrigins : [],
    raw: service,
  }));

  return {
    source: 'darwin',
    stationName: board?.locationName || payload?.requestedCrs || 'Unknown station',
    crs: board?.crs || payload?.requestedCrs || null,
    generatedAt: board?.generatedAt || null,
    nrccMessages: Array.isArray(board?.nrccMessages) ? board.nrccMessages : [],
    departures,
    empty: departures.length === 0,
  };
}
