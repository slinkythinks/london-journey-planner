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

const NATIONAL_RAIL_MODES = [
  'national-rail', 'thameslink', 'southeastern', 'west midlands trains',
  'southern', 'c2c', 'great northern', 'south western railway',
  'chiltern railways', 'great western railway', 'overground',
  'elizabeth-line', 'elizabeth'
];

const TUBE_LIKE_MODES = [
  'tube', 'dlr', 'overground', 'elizabeth-line', 'elizabeth',
  'windrush', 'lioness', 'mildmay', 'weaver', 'suffragette',
  'liberty', 'northern', 'piccadilly', 'district', 'circle',
  'victoria', 'bakerloo', 'jubilee', 'metropolitan',
  'hammersmith-city', 'waterloo-city', 'waterloo & city', 'central'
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

function makeNewCrossSpecialPatterns(text) {
  const lowered = text.toLowerCase();
  if (!lowered.includes('new cross gate/new cross')) return null;

  const patterns = [
    {
      groups: [['New Cross Gate'], ['New Cross']],
      meta: {
        type: 'new-cross-gate-new-cross-walk',
        forbidPreviousStop: { station: 'New Cross Gate', previous: 'Surrey Quays' },
      },
    },
  ];

  if (lowered.includes('canada water')) {
    patterns.push({ groups: [['Canada Water']], meta: { type: 'canada-water-branch' } });
  }
  if (lowered.includes('shadwell')) {
    patterns.push({ groups: [['Shadwell']], meta: { type: 'shadwell-branch' } });
  }
  if (lowered.includes('whitechapel')) {
    patterns.push({ groups: [['Whitechapel']], meta: { type: 'whitechapel-branch' } });
  }

  return patterns;
}

function makeClaphamJunctionShepherdsBushPatterns(text) {
  const lowered = text.toLowerCase();
  if (!lowered.includes("clapham junction") || !lowered.includes("shepherd's bush") || !lowered.includes("west brompton") || !lowered.includes("earl's court")) {
    return null;
  }

  return [
    {
      groups: [['Clapham Junction'], ["Shepherd's Bush"]],
      meta: { type: 'clapham-junction-shepherds-bush-branch' },
    },
    {
      groups: [['Clapham Junction'], ['West Brompton'], ["Earl's Court"]],
      meta: { type: 'clapham-junction-west-brompton-earls-court-branch' },
    },
  ];
}

function parsePinkRouteDescription(routeDescription) {
  const text = String(routeDescription || '').trim();
  const lowered = text.toLowerCase();

  if (!lowered.includes('avoiding zone 1 via')) {
    return { valid: false, patterns: [] };
  }

  const viaIndex = lowered.indexOf('via ');
  const viaText = text.slice(viaIndex + 4).trim();

  const specialNewCrossPatterns = makeNewCrossSpecialPatterns(viaText);
  if (specialNewCrossPatterns?.length) {
    return { valid: true, patterns: specialNewCrossPatterns };
  }

  const claphamShepherdsBushPatterns = makeClaphamJunctionShepherdsBushPatterns(viaText);
  if (claphamShepherdsBushPatterns?.length) {
    return { valid: true, patterns: claphamShepherdsBushPatterns };
  }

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

function parseNrLuChangeRouteDescription(routeDescription) {
  const text = String(routeDescription || '').trim();
  const lowered = text.toLowerCase();

  const isPlainChange =
    lowered.includes('changing between national rail and london underground at') ||
    lowered.includes('changing between london underground and national rail at');

  const isZone1Change =
    lowered.includes('travelling on national rail and london underground in zone 1 changing at') ||
    lowered.includes('travelling on london underground and national rail in zone 1 changing at');

  if (!isPlainChange && !isZone1Change) {
    return { valid: false, patterns: [] };
  }

  if (isZone1Change) {
    const anchorText = text.replace(/^.*?changing at\s+/i, '').trim();
    const stations = anchorText
      .replace(/[()]/g, '')
      .split(/,\s*|\s+or\s+/i)
      .map((s) => s.trim())
      .filter(Boolean);

    return {
      valid: true,
      patterns: stations.map((station) => ({
        groups: [[station]],
        meta: { type: 'nr-lu-zone1-change', modeChangeAt: station },
      })),
    };
  }

  const afterAt = text.replace(/^.*?at\s+/i, '').trim();
  const afterAtLower = afterAt.toLowerCase();

  if (
    afterAtLower.includes('london bridge or victoria') ||
    afterAtLower.includes('victoria or london bridge')
  ) {
    const stations = [
      'London Bridge',
      'Victoria',
      'Blackfriars',
      'Cannon Street',
      'Charing Cross',
      'Waterloo',
      'Waterloo East',
    ];

    return {
      valid: true,
      patterns: stations.map((station) => ({
        groups: [[station]],
        meta: { type: 'nr-lu-change-single', modeChangeAt: station },
      })),
    };
  }

  if (
    afterAtLower.includes('battersea park/battersea power station') ||
    afterAtLower.includes('battersea power station/battersea park')
  ) {
    return {
      valid: true,
      patterns: [
        {
          groups: [['Battersea Park'], ['Battersea Power Station']],
          meta: {
            type: 'nr-lu-change-corridor',
            modeChangePair: ['Battersea Park', 'Battersea Power Station'],
          },
        },
        {
          groups: [['Elephant & Castle']],
          meta: {
            type: 'nr-lu-change-single',
            modeChangeAt: 'Elephant & Castle',
          },
        },
      ],
    };
  }

  if (afterAtLower.includes('elephant & castle')) {
    return {
      valid: true,
      patterns: [{
        groups: [['Elephant & Castle']],
        meta: { type: 'nr-lu-change-single', modeChangeAt: 'Elephant & Castle' },
      }],
    };
  }

  if (afterAtLower.includes('balham')) {
    return {
      valid: true,
      patterns: [{
        groups: [['Balham']],
        meta: { type: 'nr-lu-change-single', modeChangeAt: 'Balham' },
      }],
    };
  }

  const stations = afterAt
    .replace(/[()]/g, '')
    .split(/,\s*|\s+or\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    valid: true,
    patterns: stations.map((station) => ({
      groups: [[station]],
      meta: { type: 'nr-lu-change-single', modeChangeAt: station },
    })),
  };
}

function parseFareRouteDescription(routeDescription) {
  const pink = parsePinkRouteDescription(routeDescription);
  if (pink.valid) return pink;

  const nrLu = parseNrLuChangeRouteDescription(routeDescription);
  if (nrLu.valid) return nrLu;

  return { valid: false, patterns: [] };
}

function reverseGroups(groups) {
  return [...groups].reverse();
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

  const exact = transitOnly.find(
    (station) => normaliseStation(station.name) === normaliseStation(anchorName)
  );

  return {
    anchorName,
    candidateCount: transitOnly.length,
    chosen: exact || transitOnly[0] || null,
  };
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

function journeyLikelyValidForPattern(journey, pattern) {
  if (!journey) return false;
  if (journeyUsesBus(journey)) return false;
  if (pattern?.meta?.type !== 'nr-lu-zone1-change' && pattern?.meta?.type !== 'nr-lu-change-single' && pattern?.meta?.type !== 'nr-lu-change-corridor') {
    if (journeyPassesZone1(journey)) return false;
  }
  if (!routeGroupsSatisfied(journey, pattern.groups)) return false;

  if (pattern?.meta?.type === 'new-cross-gate-new-cross-walk') {
    return validateNewCrossWalkPattern(journey, pattern.meta);
  }

  if (pattern?.meta?.type === 'nr-lu-zone1-change' || pattern?.meta?.type === 'nr-lu-change-single') {
    return hasModalChangeAt(pattern.meta.modeChangeAt, journey?.legs || []);
  }

  if (pattern?.meta?.type === 'nr-lu-change-corridor') {
    return hasModalChangeAcrossPair(pattern.meta.modeChangePair, journey?.legs || []);
  }

  return true;
}

function chooseAnchorPlans(groups) {
  if (!groups.length) return [];

  const firstLast = groups.length === 1
    ? [groups[0][0]]
    : [groups[0][0], groups[groups.length - 1][0]];

  const allAnchors = groups.map((group) => group[0]).filter(Boolean);

  const middleIndex = Math.floor(groups.length / 2);
  const firstMiddleLast = groups.length >= 3
    ? [groups[0][0], groups[middleIndex][0], groups[groups.length - 1][0]].filter(Boolean)
    : firstLast;

  const seen = new Set();
  return [firstLast, allAnchors, firstMiddleLast].filter((plan) => {
    const key = plan.join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function getJourneyCandidates(planJourneyWithPreference, planJourney, from, to, timeOptions) {
  const least = await planJourneyWithPreference(from, to, timeOptions, 'leastinterchange');
  const fastest = await planJourneyWithPreference(from, to, timeOptions, null);
  const fallbackMerged = await planJourney(from, to, timeOptions);

  return [
    ...(least?.journeys || []),
    ...(fastest?.journeys || []),
    ...(fallbackMerged?.journeys || []),
  ].filter(Boolean);
}

async function getBestSegmentJourney({
  planJourneyWithPreference,
  planJourney,
  from,
  to,
  timeOptions,
  debugAttempt,
  toName,
  allowZone1 = false,
}) {
  const candidates = await getJourneyCandidates(
    planJourneyWithPreference,
    planJourney,
    from,
    to,
    timeOptions
  );

  const validCandidates = candidates
    .filter((journey) => !journeyUsesBus(journey))
    .map((journey) => ({
      journey,
      usesBus: journeyUsesBus(journey),
      passesZone1: journeyPassesZone1(journey),
      orderedStops: buildOrderedStops(journey),
    }));

  debugAttempt.segmentSearches.push({
    from,
    to,
    toName,
    requestedTime: timeOptions,
    candidateCount: validCandidates.length,
    candidates: validCandidates.map((item) => ({
      duration: item.journey.duration,
      startDateTime: item.journey.startDateTime,
      arrivalDateTime: item.journey.arrivalDateTime,
      passesZone1: item.passesZone1,
      usesBus: item.usesBus,
      orderedStops: item.orderedStops,
    })),
  });

  const filtered = allowZone1
    ? validCandidates
    : validCandidates.filter((item) => !item.passesZone1);

  const selected = (filtered.length ? filtered : validCandidates)
    .sort((a, b) => a.journey.duration - b.journey.duration)[0];

  return selected?.journey || null;
}

function getModalBucket(modeName) {
  const lowered = String(modeName || '').toLowerCase();
  if (NATIONAL_RAIL_MODES.includes(lowered)) return 'rail';
  if (TUBE_LIKE_MODES.includes(lowered)) return 'tube';
  return 'other';
}

function hasModalChangeAt(stationName, legs) {
  const stationLower = normaliseStation(stationName);
  const nonWalkingLegs = (Array.isArray(legs) ? legs : []).filter((leg) => leg?.mode?.name !== 'walking');

  for (let i = 0; i < nonWalkingLegs.length - 1; i++) {
    const current = nonWalkingLegs[i];
    const next = nonWalkingLegs[i + 1];

    const currentArrival = normaliseStation(current?.arrivalPoint?.commonName);
    const nextDeparture = normaliseStation(next?.departurePoint?.commonName);

    const sameStation = stationMatches(currentArrival, stationLower) || stationMatches(nextDeparture, stationLower);
    if (!sameStation) continue;

    const currentBucket = getModalBucket(current?.mode?.name);
    const nextBucket = getModalBucket(next?.mode?.name);

    if ((currentBucket === 'rail' && nextBucket === 'tube') || (currentBucket === 'tube' && nextBucket === 'rail')) {
      return true;
    }
  }

  return false;
}

function hasModalChangeAcrossPair(pair, legs) {
  const [left, right] = Array.isArray(pair) ? pair : [];
  if (!left || !right) return false;

  const nonWalkingLegs = (Array.isArray(legs) ? legs : []).filter((leg) => leg?.mode?.name !== 'walking');

  for (let i = 0; i < nonWalkingLegs.length - 1; i++) {
    const current = nonWalkingLegs[i];
    const next = nonWalkingLegs[i + 1];

    const currentArrival = normaliseStation(current?.arrivalPoint?.commonName);
    const nextDeparture = normaliseStation(next?.departurePoint?.commonName);

    const pairMatched =
      (stationMatches(currentArrival, left) && stationMatches(nextDeparture, right)) ||
      (stationMatches(currentArrival, right) && stationMatches(nextDeparture, left));

    if (!pairMatched) continue;

    const currentBucket = getModalBucket(current?.mode?.name);
    const nextBucket = getModalBucket(next?.mode?.name);

    if ((currentBucket === 'rail' && nextBucket === 'tube') || (currentBucket === 'tube' && nextBucket === 'rail')) {
      return true;
    }
  }

  return false;
}

function validateNewCrossWalkPattern(journey, meta) {
  const orderedStops = buildOrderedStops(journey);
  const gateIndex = orderedStops.findIndex((stop) => stationMatches(stop, 'New Cross Gate'));
  const newCrossIndex = orderedStops.findIndex((stop, idx) => idx > gateIndex && stationMatches(stop, 'New Cross'));

  if (gateIndex === -1 || newCrossIndex === -1) return false;

  if (meta?.forbidPreviousStop) {
    const previousStop = orderedStops[gateIndex - 1] || '';
    if (stationMatches(previousStop, meta.forbidPreviousStop.previous)) {
      return false;
    }
  }

  return true;
}

export async function findPinkFareRoute({
  fare,
  from,
  to,
  timeOptions,
  planJourney,
  planJourneyWithPreference,
  searchStations,
  debug = false,
}) {
  const parsed = parseFareRouteDescription(fare?.routeDescription || '');
  const debugInfo = {
    fare: {
      cost: fare?.cost ?? fare?.offPeakCost ?? null,
      routeDescription: fare?.routeDescription || null,
      validatorInformation: fare?.validatorInformation || null,
      ticketTime: fare?.ticketTime || null,
    },
    parsed,
    attempts: [],
  };

  if (!parsed.valid || !parsed.patterns.length) {
    return {
      success: false,
      reason: 'Could not interpret route description.',
      debug: debug ? debugInfo : undefined,
    };
  }

  const patternVariants = parsed.patterns.flatMap((pattern, patternIndex) => {
    const shouldReverse = !(pattern?.meta?.type === 'nr-lu-zone1-change' || pattern?.meta?.type === 'nr-lu-change-single' || pattern?.meta?.type === 'nr-lu-change-corridor');
    return shouldReverse
      ? [
          { patternIndex, groups: pattern.groups, reversed: false, meta: pattern.meta || null },
          { patternIndex, groups: reverseGroups(pattern.groups), reversed: true, meta: pattern.meta || null },
        ]
      : [
          { patternIndex, groups: pattern.groups, reversed: false, meta: pattern.meta || null },
        ];
  });

  for (const variant of patternVariants) {
    const anchorPlans = chooseAnchorPlans(variant.groups);

    for (const anchorPlan of anchorPlans) {
      const attempt = {
        patternIndex: variant.patternIndex,
        reversed: variant.reversed,
        groups: variant.groups,
        chosenAnchorNames: anchorPlan,
        resolvedAnchors: [],
        segmentSearches: [],
        stitchedStops: [],
        validation: null,
        failure: null,
      };

      debugInfo.attempts.push(attempt);

      const resolvedAnchors = [];
      let failedResolution = false;

      for (const anchorName of anchorPlan) {
        const resolved = await resolveAnchorId(searchStations, anchorName);
        attempt.resolvedAnchors.push(resolved);
        if (!resolved?.chosen?.id) {
          failedResolution = true;
          attempt.failure = `Could not resolve anchor: ${anchorName}`;
          break;
        }
        resolvedAnchors.push(resolved);
      }

      if (failedResolution) continue;

      const parts = [];
      let currentFrom = from;
      let currentTime = timeOptions;
      let failedSegment = false;
      const allowZone1 = variant.meta?.type === 'nr-lu-zone1-change' || variant.meta?.type === 'nr-lu-change-single' || variant.meta?.type === 'nr-lu-change-corridor';

      for (const anchor of resolvedAnchors) {
        const part = await getBestSegmentJourney({
          planJourneyWithPreference,
          planJourney,
          from: currentFrom,
          to: anchor.chosen.id,
          toName: anchor.chosen.name || anchor.anchorName,
          timeOptions: currentTime,
          debugAttempt: attempt,
          allowZone1,
        });

        if (!part) {
          attempt.failure = `No valid segment found to ${anchor.anchorName}`;
          failedSegment = true;
          break;
        }

        parts.push(part);
        currentFrom = anchor.chosen.id;
        currentTime = makeTimeOptionsAfter(part.arrivalDateTime);
      }

      if (failedSegment) continue;

      const finalPart = await getBestSegmentJourney({
        planJourneyWithPreference,
        planJourney,
        from: currentFrom,
        to,
        toName: 'destination',
        timeOptions: currentTime,
        debugAttempt: attempt,
        allowZone1,
      });

      if (!finalPart) {
        attempt.failure = 'No valid final segment found to destination.';
        continue;
      }

      parts.push(finalPart);

      const stitched = stitchJourneys(parts, fare);
      attempt.stitchedStops = buildOrderedStops(stitched);

      attempt.validation = {
        usesBus: journeyUsesBus(stitched),
        passesZone1: journeyPassesZone1(stitched),
        groupsSatisfied: routeGroupsSatisfied(stitched, variant.groups),
        startDateTime: stitched?.startDateTime || null,
        arrivalDateTime: stitched?.arrivalDateTime || null,
        duration: stitched?.duration || null,
        metaType: variant.meta?.type || null,
      };

      if (!journeyLikelyValidForPattern(stitched, { groups: variant.groups, meta: variant.meta })) {
        attempt.failure = 'Stitched journey failed validation.';
        continue;
      }

      return {
        success: true,
        journey: stitched,
        patternUsed: { groups: variant.groups, reversed: variant.reversed, meta: variant.meta || null },
        debug: debug ? debugInfo : undefined,
      };
    }
  }

  return {
    success: false,
    reason: 'Could not find a valid itinerary for this fare.',
    debug: debug ? debugInfo : undefined,
  };
}
