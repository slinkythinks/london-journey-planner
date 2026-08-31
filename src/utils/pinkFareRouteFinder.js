function cleanStationName(name) {
  if (!name) return '';

  return String(name)
    .replace(/ Underground Station$/i, '')
    .replace(/ Rail Station$/i, '')
    .replace(/ DLR Station$/i, '')
    .replace(/ Overground Station$/i, '')
    .replace(/ Elizabeth Line Station$/i, '')
    .replace(/ Tram Stop$/i, '')
    .replace(/ Ferry Terminal$/i, '')
    .replace(/ Bus Station$/i, '')
    .replace(/ Station$/i, '')
    .trim();
}

const ZONE1_STATIONS = [
  'aldgate', 'aldgate east', 'angel', 'baker street', 'bank',
  'barbican', 'blackfriars', 'bond street', 'cannon street',
  'chancery lane', 'charing cross', 'city thameslink',
  'embankment', 'euston', 'euston square',
  'farringdon', 'fenchurch street', 'gloucester road',
  'goodge street', 'great portland street', 'green park',
  'high street kensington', 'holborn', 'hyde park corner',
  "king's cross", 'kings cross', 'knightsbridge',
  'lambeth north', 'lancaster gate', 'leicester square',
  'liverpool street', 'london bridge', 'mansion house',
  'marble arch', 'marylebone', 'monument', 'moorgate',
  'old street', 'oxford circus', 'paddington', 'pimlico',
  'queensway', "regent's park", 'russell square',
  "st james's park", "st paul's", 'southwark',
  'temple', 'tottenham court road', 'tower gateway',
  'tower hill', 'vauxhall', 'victoria', 'warren street',
  'waterloo', 'westminster'
];

function normaliseStation(value) {
  return cleanStationName(value || '').toLowerCase().trim();
}

function journeyUsesBus(journey) {
  return (journey?.legs || []).some((leg) => String(leg?.mode?.name || '').toLowerCase() === 'bus');
}

function buildOrderedStops(journey) {
  const legs = Array.isArray(journey?.legs) ? journey.legs : [];
  const ordered = [];

  for (const leg of legs) {
    if (leg?.mode?.name === 'walking') continue;

    const departure = normaliseStation(leg?.departurePoint?.commonName);
    const arrival = normaliseStation(leg?.arrivalPoint?.commonName);
    const pathStops = Array.isArray(leg?.path?.stopPoints)
      ? leg.path.stopPoints.map((point) => normaliseStation(point?.name)).filter(Boolean)
      : [];

    if (departure) ordered.push(departure);
    for (const stop of pathStops) ordered.push(stop);
    if (arrival) ordered.push(arrival);
  }

  return ordered.filter((item, index, arr) => index === 0 || item !== arr[index - 1]);
}

function journeyPassesZone1(journey) {
  const orderedStops = buildOrderedStops(journey);
  return orderedStops.some((stop) =>
    ZONE1_STATIONS.some((zone) => stop.includes(zone) || zone.includes(stop))
  );
}

function stationMatches(stopName, candidate) {
  const a = normaliseStation(stopName);
  const b = normaliseStation(candidate);
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

function routeGroupsSatisfied(journey, groups) {
  const orderedStops = buildOrderedStops(journey);
  let cursor = -1;

  for (const group of groups) {
    let matchedIndex = -1;

    for (const candidate of group) {
      const idx = orderedStops.findIndex((stop, stopIndex) =>
        stopIndex > cursor && stationMatches(stop, candidate)
      );
      if (idx >= 0) {
        matchedIndex = idx;
        break;
      }
    }

    if (matchedIndex === -1) return false;
    cursor = matchedIndex;
  }

  return true;
}

function splitAlternatives(text) {
  return String(text || '')
    .split(/\s+or\s+|\/|,\s*/i)
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseSinglePattern(viaText) {
  const parts = viaText
    .split(/,\s*|\s+and\s+/i)
    .map((part) => part.trim())
    .filter(Boolean);

  if (!parts.length) return null;

  const groups = parts.map((part) => {
    const match = part.match(/^(.+?)\s*\((?:or\s+)?(.+)\)$/i);
    if (match) {
      const left = splitAlternatives(match[1]);
      const right = splitAlternatives(match[2]);
      return [...left, ...right];
    }
    return splitAlternatives(part);
  });

  return { groups };
}

function parseRouteDescription(routeDescription) {
  const text = String(routeDescription || '').trim();
  const lowered = text.toLowerCase();

  if (!lowered.includes('avoiding zone 1 via')) {
    return { valid: false, patterns: [] };
  }

  const viaIndex = lowered.indexOf('via ');
  const viaText = text.slice(viaIndex + 4).trim();

  if (viaText.includes(' or via ')) {
    const routeOptions = viaText.split(/\s+or\s+via\s+/i).map((part) => part.trim());
    return {
      valid: true,
      patterns: routeOptions.map(parseSinglePattern).filter(Boolean),
    };
  }

  const parsed = parseSinglePattern(viaText);
  return {
    valid: true,
    patterns: parsed ? [parsed] : [],
  };
}

async function resolveAnchorId(searchStations, anchorName) {
  const results = await searchStations(anchorName);
  const transitOnly = (Array.isArray(results) ? results : []).filter(
    (station) =>
      !station.isAddress &&
      station.modes?.some((mode) =>
        ['tube', 'elizabeth-line', 'overground', 'dlr', 'national-rail', 'tram'].includes(mode)
      )
  );

  if (!transitOnly.length) return null;

  const exact = transitOnly.find(
    (station) => normaliseStation(station.name) === normaliseStation(anchorName)
  );

  return (exact || transitOnly[0])?.id || null;
}

function makeTimeOptionsAfter(isoString) {
  if (!isoString) return { timeIs: 'Departing', date: null, time: null };
  const date = new Date(isoString);
  date.setMinutes(date.getMinutes() + 2);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');

  return {
    timeIs: 'Departing',
    date: `${yyyy}${mm}${dd}`,
    time: `${hh}${mins}`,
  };
}

function stitchJourneys(parts, fare) {
  const journeys = parts.filter(Boolean);
  if (!journeys.length) return null;

  const first = journeys[0];
  const last = journeys[journeys.length - 1];
  const legs = journeys.flatMap((journey) => journey.legs || []);
  const duration = Math.round((new Date(last.arrivalDateTime) - new Date(first.startDateTime)) / 60000);
  const fareCost = fare?.offPeakCost || fare?.cost || null;

  return {
    ...first,
    startDateTime: first.startDateTime,
    arrivalDateTime: last.arrivalDateTime,
    duration,
    legs,
    fare: {
      totalCost: fareCost,
      crossedOutFare: null,
      tflFare: null,
      faresMatch: null,
      fares: [],
      calculated: true,
      validatorStation: null,
    },
    _pinkFareGenerated: true,
    _pinkFareDescription: fare?.routeDescription || null,
  };
}

async function getBestJourneyBetween(planJourney, from, to, timeOptions) {
  const result = await planJourney(from, to, timeOptions);
  if (!result?.journeys?.length) return null;

  const valid = result.journeys.filter((journey) => !journeyUsesBus(journey));
  if (!valid.length) return null;

  return [...valid].sort((a, b) => a.duration - b.duration)[0] || null;
}

function chooseAnchorNames(groups) {
  if (!groups.length) return [];
  if (groups.length === 1) return [groups[0][0]];
  if (groups.length === 2) return [groups[0][0], groups[1][0]];
  return groups.map((group) => group[0]).filter(Boolean);
}

function journeyLikelyValidForPattern(journey, pattern) {
  if (!journey) return false;
  if (journeyUsesBus(journey)) return false;
  if (journeyPassesZone1(journey)) return false;
  return routeGroupsSatisfied(journey, pattern.groups);
}

function makeDebugBase(fare, parsed) {
  return {
    fare: {
      routeDescription: fare?.routeDescription || null,
      validatorInformation: fare?.validatorInformation || null,
      ticketTime: fare?.ticketTime || null,
      cost: fare?.cost ?? fare?.offPeakCost ?? null,
    },
    parsed,
    attempts: [],
  };
}

function addAttempt(debug, attempt) {
  debug.attempts.push(attempt);
}

export async function findPinkFareRoute({
  fare,
  from,
  to,
  timeOptions,
  planJourney,
  searchStations,
  debug = false,
}) {
  const parsed = parseRouteDescription(fare?.routeDescription || '');
  const debugInfo = makeDebugBase(fare, parsed);

  try {
    if (!parsed.valid || !parsed.patterns.length) {
      const result = { success: false, reason: 'Could not interpret route description.' };
      if (debug) result.debug = debugInfo;
      return result;
    }

    for (let patternIndex = 0; patternIndex < parsed.patterns.length; patternIndex += 1) {
      const pattern = parsed.patterns[patternIndex];
      const anchorNames = chooseAnchorNames(pattern.groups);
      const attempt = {
        patternIndex,
        groups: pattern.groups,
        chosenAnchorNames: anchorNames,
        resolvedAnchors: [],
        segmentSearches: [],
        stitchedStops: [],
        validation: null,
        failure: null,
      };

      if (!anchorNames.length) {
        attempt.failure = 'No anchors selected for pattern.';
        addAttempt(debugInfo, attempt);
        continue;
      }

      const resolvedAnchors = [];
      let anchorResolutionFailed = false;

      for (const anchorName of anchorNames) {
        const results = await searchStations(anchorName);
        const transitOnly = (Array.isArray(results) ? results : []).filter(
          (station) =>
            !station.isAddress &&
            station.modes?.some((mode) =>
              ['tube', 'elizabeth-line', 'overground', 'dlr', 'national-rail', 'tram'].includes(mode)
            )
        );

        const exact = transitOnly.find(
          (station) => normaliseStation(station.name) === normaliseStation(anchorName)
        );

        const resolved = exact || transitOnly[0] || null;

        attempt.resolvedAnchors.push({
          anchorName,
          candidateCount: transitOnly.length,
          chosen: resolved
            ? {
                id: resolved.id,
                name: resolved.name,
                modes: resolved.modes || [],
              }
            : null,
        });

        if (!resolved?.id) {
          anchorResolutionFailed = true;
          attempt.failure = `Could not resolve anchor: ${anchorName}`;
          break;
        }

        resolvedAnchors.push({ name: anchorName, id: resolved.id, displayName: resolved.name });
      }

      if (anchorResolutionFailed) {
        addAttempt(debugInfo, attempt);
        continue;
      }

      const parts = [];
      let currentFrom = from;
      let currentTime = timeOptions;
      let segmentFailed = false;

      for (const anchor of resolvedAnchors) {
        const part = await getBestJourneyBetween(planJourney, currentFrom, anchor.id, currentTime);
        attempt.segmentSearches.push({
          from: currentFrom,
          to: anchor.id,
          toName: anchor.displayName || anchor.name,
          requestedTime: currentTime,
          found: !!part,
          duration: part?.duration ?? null,
          startDateTime: part?.startDateTime ?? null,
          arrivalDateTime: part?.arrivalDateTime ?? null,
          busFree: part ? !journeyUsesBus(part) : null,
          stops: part ? buildOrderedStops(part) : [],
        });

        if (!part) {
          segmentFailed = true;
          attempt.failure = `No segment found from ${currentFrom} to ${anchor.displayName || anchor.name}`;
          break;
        }

        parts.push(part);
        currentFrom = anchor.id;
        currentTime = makeTimeOptionsAfter(part.arrivalDateTime);
      }

      if (segmentFailed) {
        addAttempt(debugInfo, attempt);
        continue;
      }

      const finalPart = await getBestJourneyBetween(planJourney, currentFrom, to, currentTime);
      attempt.segmentSearches.push({
        from: currentFrom,
        to,
        toName: 'destination',
        requestedTime: currentTime,
        found: !!finalPart,
        duration: finalPart?.duration ?? null,
        startDateTime: finalPart?.startDateTime ?? null,
        arrivalDateTime: finalPart?.arrivalDateTime ?? null,
        busFree: finalPart ? !journeyUsesBus(finalPart) : null,
        stops: finalPart ? buildOrderedStops(finalPart) : [],
      });

      if (!finalPart) {
        attempt.failure = 'No final segment found to destination.';
        addAttempt(debugInfo, attempt);
        continue;
      }

      parts.push(finalPart);

      const stitched = stitchJourneys(parts, fare);
      const stitchedStops = buildOrderedStops(stitched);
      const usesBus = journeyUsesBus(stitched);
      const passesZone1 = journeyPassesZone1(stitched);
      const groupsSatisfied = routeGroupsSatisfied(stitched, pattern.groups);

      attempt.stitchedStops = stitchedStops;
      attempt.validation = {
        usesBus,
        passesZone1,
        groupsSatisfied,
        duration: stitched?.duration ?? null,
        startDateTime: stitched?.startDateTime ?? null,
        arrivalDateTime: stitched?.arrivalDateTime ?? null,
      };

      if (journeyLikelyValidForPattern(stitched, pattern)) {
        const result = {
          success: true,
          journey: stitched,
          patternUsed: pattern,
          anchors: resolvedAnchors,
        };
        if (debug) {
          addAttempt(debugInfo, attempt);
          result.debug = debugInfo;
        }
        return result;
      }

      attempt.failure = 'Stitched journey failed validation.';
      addAttempt(debugInfo, attempt);
    }

    const result = { success: false, reason: 'Could not find a valid itinerary for this fare.' };
    if (debug) result.debug = debugInfo;
    return result;
  } catch (error) {
    const result = {
      success: false,
      reason: error instanceof Error ? error.message : 'Could not find a valid itinerary for this fare.',
    };
    if (debug) {
      debugInfo.unhandledError = error instanceof Error ? error.message : String(error);
      result.debug = debugInfo;
    }
    return result;
  }
}
