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

const OSI_PAIRS = [
  ['aldgate', 'aldgate east'],
  ['aldgate', 'tower gateway'],
  ['aldgate', 'fenchurch street'],
  ['archway', 'upper holloway'],
  ['baker street', 'marylebone'],
  ['balham', 'balham'],
  ['bank', 'cannon street'],
  ['bank', 'london cannon street'],
  ['bank', 'monument'],
  ['bank', 'liverpool street'],
  ['bank', 'london liverpool street'],
  ['bank', 'fenchurch street'],
  ['bank', 'london fenchurch street'],
  ['bayswater', 'queensway'],
  ['blackfriars', 'blackfriars'],
  ['bond street', 'oxford circus'],
  ['bounds green', 'bowes park'],
  ['bow road', 'bow church'],
  ['camden town', 'camden road'],
  ['cannon street', 'london cannon street'],
  ['embankment', 'charing cross'],
  ['embankment', 'waterloo east'],
  ['embankment', 'waterloo'],
  ['clapham north', 'clapham high street'],
  ['east putney', 'putney'],
  ['edgware road', 'edgware road'],
  ['edgware road', 'marylebone'],
  ['elephant & castle', 'elephant & castle'],
  ['woolwich arsenal', 'woolwich'],
  ['euston', 'euston square'],
  ['euston', 'euston'],
  ['euston square', 'warren street'],
  ['euston square', 'euston'],
  ['finchley road', 'finchley road & frognal'],
  ['finsbury park', 'finsbury park'],
  ['hammersmith', 'hammersmith'],
  ['hanger lane', 'park royal'],
  ['wood lane', 'white city'],
  ["king's cross st. pancras", 'st pancras international'],
  ["king's cross st. pancras", 'london st pancras international'],
  ["king's cross st. pancras", "king's cross"],
  ['st pancras international', 'london st pancras international'],
  ['ickenham', 'west ruislip'],
  ['kentish town', 'kentish town west'],
  ['kenton', 'northwick park'],
  ['kilburn', 'brondesbury'],
  ['lancaster gate', 'paddington'],
  ['leytonstone', 'leytonstone high road'],
  ['liverpool street', 'liverpool street'],
  ['london bridge', 'london bridge'],
  ['marylebone', 'marylebone'],
  ['monument', 'london fenchurch street'],
  ['moorgate', 'london liverpool street'],
  ['paddington', 'paddington'],
  ['seven sisters', 'south tottenham'],
  ["shepherd's bush", "shepherd's bush"],
  ['sudbury hill', 'sudbury hill harrow'],
  ['victoria', 'victoria'],
  ['tottenham hale', 'tottenham hale'],
  ['tower hill', 'tower gateway'],
  ['tower hill', 'london fenchurch street'],
  ['charing cross', 'charing cross'],
  ['walthamstow central', 'walthamstow central'],
  ['walthamstow central', 'walthamstow queens road'],
  ['waterloo', 'waterloo'],
  ['waterloo', 'waterloo east'],
  ['west hampstead', 'west hampstead'],
  ['west hampstead', 'west hampstead thameslink'],
  ['woodford', 'loughborough junction'],
  ['vauxhall', 'vauxhall'],
  ['brixton', 'brixton'],
  ['southwark', 'blackfriars'],
  ['southwark', 'waterloo east'],
  ['battersea power station', 'battersea park'],
  ['battersea power station', 'queenstown road'],
  ['canary wharf', 'canary wharf'],
  ['canary wharf', 'heron quays'],
  ['poplar', 'canary wharf'],
  ['shadwell', 'shadwell'],
  ['limehouse', 'limehouse'],
  ['tower gateway', 'fenchurch street'],
  ['west india quay', 'canary wharf'],
  ['custom house', 'custom house'],
  ['lewisham', 'lewisham'],
  ['dalston kingsland', 'dalston junction'],
  ['catford bridge', 'catford'],
  ['clock house', 'kent house'],
  ['bromley south', 'bromley north'],
  ['penge east', 'penge west'],
  ['new cross', 'new cross gate'],
  ['hackney downs', 'hackney central'],
  ['forest gate', 'wanstead park'],
  ['manor park', 'woodgrange park'],
  ['harringay', 'harringay green lanes'],
  ['southend central', 'southend victoria'],
  ['upper warlingham', 'whyteleafe'],
  ['windsor & eton central', 'windsor & eton riverside']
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

function isOsiPair(left, right) {
  const a = normaliseStation(left);
  const b = normaliseStation(right);
  if (!a || !b) return false;

  return OSI_PAIRS.some(([s1, s2]) => {
    const n1 = normaliseStation(s1);
    const n2 = normaliseStation(s2);
    return (
      (stationMatches(a, n1) && stationMatches(b, n2)) ||
      (stationMatches(a, n2) && stationMatches(b, n1))
    );
  });
}

function hasInvalidInternalWalking(journey) {
  const legs = Array.isArray(journey?.legs) ? journey.legs : [];
  if (!legs.length) return false;

  for (let i = 0; i < legs.length; i++) {
    const leg = legs[i];
    if (String(leg?.mode?.name || '').toLowerCase() !== 'walking') continue;

    const isEndpointWalk = i === 0 || i === legs.length - 1;
    if (isEndpointWalk) continue;

    const fromName = normaliseStation(leg?.departurePoint?.commonName);
    const toName = normaliseStation(leg?.arrivalPoint?.commonName);

    if (!isOsiPair(fromName, toName)) {
      return true;
    }
  }

  return false;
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

function splitTopLevelRouteParts(text) {
  const source = String(text || '')
  const parts = []
  let current = ''
  let parenthesisDepth = 0

  const pushCurrent = () => {
    const value = current.trim()
    if (value) parts.push(value)
    current = ''
  }

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index]

    if (character === '(') {
      parenthesisDepth += 1
      current += character
      continue
    }

    if (character === ')') {
      parenthesisDepth = Math.max(0, parenthesisDepth - 1)
      current += character
      continue
    }

    if (parenthesisDepth === 0 && character === ',') {
      pushCurrent()
      continue
    }

    if (
      parenthesisDepth === 0 &&
      /^\s+and\s+/i.test(source.slice(index))
    ) {
      pushCurrent()
      index += source.slice(index).match(/^\s+and\s+/i)[0].length - 1
      continue
    }

    current += character
  }

  pushCurrent()
  return parts
}

function hasTopLevelRouteSeparator(text) {
  const source = String(text || '')
  let parenthesisDepth = 0

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index]

    if (character === '(') {
      parenthesisDepth += 1
      continue
    }

    if (character === ')') {
      parenthesisDepth = Math.max(0, parenthesisDepth - 1)
      continue
    }

    if (parenthesisDepth === 0 && character === ',') return true

    if (
      parenthesisDepth === 0 &&
      /^\s+and\s+/i.test(source.slice(index))
    ) {
      return true
    }
  }

  return false
}

function parseSinglePattern(viaText) {
  const parts = splitTopLevelRouteParts(viaText)

  if (!parts.length) return null

  const groups = parts
    .map(part => {
      // Inline alternatives belong to one waypoint group:
      // West Brompton (or Kensington Olympia)
      // Highbury & Islington (or Hackney Central/Hackney Downs)
      const match = part.match(/^(.+?)\s*\(\s*or\s+(.+?)\s*\)$/i)

      if (match) {
        return [
          ...splitAlternatives(match[1]),
          ...splitAlternatives(match[2]),
        ]
      }

      return splitAlternatives(part)
    })
    .filter(group => group.length > 0)

  return groups.length > 0
    ? { groups, meta: null }
    : null
}

function parseParentheticalRouteAlternatives(viaText) {
  const text = String(viaText || '').trim()

  // Only treat a final parenthetical as a separate complete route when the
  // text inside it contains its own top-level waypoint separators. This
  // preserves complete alternatives such as:
  //   Main station and Stratford (or Seven Sisters, Highbury & Islington and Stratford)
  // while leaving inline alternatives such as:
  //   West Brompton (or Kensington Olympia)
  // inside the same waypoint group.
  const match = text.match(/^(.+?)\s*\(\s*or\s+(.+?)\s*\)$/i)

  if (!match || !hasTopLevelRouteSeparator(match[2])) {
    const parsed = parseSinglePattern(text)
    return parsed ? [parsed] : []
  }

  return [match[1], match[2]]
    .map(routeText => parseSinglePattern(routeText.trim()))
    .filter(Boolean)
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
  if (lowered.includes('whitechapel')) {
    patterns.push({ groups: [['Whitechapel']], meta: { type: 'whitechapel-branch' } });
  }
  if (lowered.includes('shadwell')) {
    patterns.push({ groups: [['Shadwell']], meta: { type: 'shadwell-branch' } });
  }

  return patterns;
}

function makeClaphamJunctionShepherdsBushPatterns(text) {
  const lowered = text.toLowerCase();
  if (!lowered.includes('clapham junction') || !lowered.includes("shepherd's bush") || !lowered.includes('west brompton') || !lowered.includes("earl's court")) {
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

function makeCanadaWaterWhitechapelShadwellPriorityPatterns(text) {
  const lowered = text.toLowerCase().replace(/[()]/g, '').replace(/\s+/g, ' ').trim();
  const accepted = new Set([
    'canada water, shadwell or whitechapel',
    'canada water or shadwell or whitechapel',
    'canada water, whitechapel or shadwell',
    'canada water or whitechapel or shadwell',
    'whitechapel or canada water or shadwell',
    'whitechapel, canada water or shadwell',
    'shadwell or canada water or whitechapel',
    'shadwell, canada water or whitechapel',
  ]);

  if (!accepted.has(lowered)) return null;

  return [
    { groups: [['Canada Water']], meta: { type: 'canada-water-priority-branch', hardAnchor: true } },
    { groups: [['Whitechapel']], meta: { type: 'whitechapel-priority-branch', hardAnchor: true } },
    { groups: [['Shadwell']], meta: { type: 'shadwell-priority-branch', hardAnchor: true } },
  ];
}

function decoratePatternsWithWillesdenJunctionCheckOnly(patterns) {
  return (patterns || []).map((pattern) => {
    const groups = Array.isArray(pattern?.groups) ? pattern.groups : [];
    const containsWillesdenJunction = groups.some((group) =>
      (Array.isArray(group) ? group : []).some((candidate) =>
        normaliseStation(candidate) === 'willesden junction'
      )
    );

    if (!containsWillesdenJunction) {
      return pattern;
    }

    return {
      ...pattern,
      meta: {
        ...(pattern?.meta || {}),
        checkOnlyStationsFirst: ['Willesden Junction'],
        fallbackAnchorStations: ['Willesden Junction'],
      },
    };
  });
}

function parsePinkRouteDescription(routeDescription) {
  const text = String(routeDescription || '').trim();
  const lowered = text.toLowerCase();

  if (!lowered.includes('avoiding zone 1 via') && !lowered.includes('avoiding zones 1 and 2 via')) {
    return { valid: false, patterns: [] };
  }

  const viaIndex = lowered.indexOf('via ');
  const viaText = text.slice(viaIndex + 4).trim();

  const specialNewCrossPatterns = makeNewCrossSpecialPatterns(viaText);
  if (specialNewCrossPatterns?.length) {
    return { valid: true, patterns: decoratePatternsWithWillesdenJunctionCheckOnly(specialNewCrossPatterns) };
  }

  const claphamShepherdsBushPatterns = makeClaphamJunctionShepherdsBushPatterns(viaText);
  if (claphamShepherdsBushPatterns?.length) {
    return { valid: true, patterns: decoratePatternsWithWillesdenJunctionCheckOnly(claphamShepherdsBushPatterns) };
  }

  const canadaWhitechapelShadwellPatterns = makeCanadaWaterWhitechapelShadwellPriorityPatterns(viaText);
  if (canadaWhitechapelShadwellPatterns?.length) {
    return { valid: true, patterns: decoratePatternsWithWillesdenJunctionCheckOnly(canadaWhitechapelShadwellPatterns) };
  }

  if (viaText.includes(' or via ')) {
    const routeOptions = viaText
      .split(/\s+or\s+via\s+/i)
      .map(part => part.trim())

    const patterns = routeOptions
      .flatMap(parseParentheticalRouteAlternatives)

    return {
      valid: patterns.length > 0,
      patterns: decoratePatternsWithWillesdenJunctionCheckOnly(patterns),
    }
  }

  const patterns = parseParentheticalRouteAlternatives(viaText)

  return {
    valid: patterns.length > 0,
    patterns: decoratePatternsWithWillesdenJunctionCheckOnly(patterns),
  }}

function parseViaZone1ChangingDescription(routeDescription) {
  const text = String(routeDescription || '').trim();
  const lowered = text.toLowerCase();

  if (!lowered.startsWith('via zone 1 changing')) {
    return { valid: false, patterns: [] };
  }

  const afterAt = text.replace(/^.*?at\s+/i, '').trim();
  if (!afterAt) return { valid: false, patterns: [] };

  if (
    afterAt.toLowerCase().includes('battersea power station/battersea park') ||
    afterAt.toLowerCase().includes('battersea park/battersea power station')
  ) {
    const hasElephant = afterAt.toLowerCase().includes('elephant & castle');
    const patterns = [
      {
        groups: [['Battersea Power Station'], ['Battersea Park']],
        meta: {
          type: 'zone1-change-corridor',
          modeChangePair: ['Battersea Power Station', 'Battersea Park'],
        },
      },
    ];

    if (hasElephant) {
      patterns.push({
        groups: [['Elephant & Castle']],
        meta: {
          type: 'zone1-change-single',
          modeChangeAt: 'Elephant & Castle',
        },
      });
    }

    return {
      valid: true,
      patterns: decoratePatternsWithWillesdenJunctionCheckOnly(patterns),
    };
  }

  const patterns = [];

  if (afterAt.includes(' and ')) {
    const groups = afterAt
      .split(/\s+and\s+/i)
      .map((part) => splitAlternatives(part.replace(/[()]/g, '').trim()))
      .filter((group) => group.length > 0);

    if (groups.length > 0) {
      const flattenedSingles = groups.every((group) => group.length === 1);
      patterns.push({
        groups,
        meta: flattenedSingles
          ? { type: 'zone1-change-sequence', modeChangeAtSequence: groups.map((group) => group[0]) }
          : { type: 'zone1-change-sequence' },
      });
    }
  } else {
    const stations = splitAlternatives(afterAt.replace(/[()]/g, '').trim());
    if (stations.length > 0) {
      patterns.push({
        groups: [stations],
        meta: stations.length === 1
          ? { type: 'zone1-change-single', modeChangeAt: stations[0] }
          : { type: 'zone1-change-sequence' },
      });
    }
  }

  return {
    valid: patterns.length > 0,
    patterns: decoratePatternsWithWillesdenJunctionCheckOnly(patterns),
  };
}

function parseNrLuChangeLocations(afterAt, singleType = 'nr-lu-change-single') {
  const alternatives = String(afterAt || '')
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(/\s+or\s+/i)
    .map(value => value.trim())
    .filter(Boolean)

  return alternatives.flatMap(alternative => {
    // A slash is an ordered out-of-station/interchange corridor, such as
    // Battersea Park/Battersea Power Station. It is one permitted pattern,
    // not two separate single-station alternatives.
    const corridor = alternative
      .split(/\s*\/\s*/)
      .map(value => value.trim())
      .filter(Boolean)

    if (corridor.length > 1) {
      return [{
        groups: corridor.map(station => [station]),
        meta: {
          type: `${singleType}-corridor`,
          modeChangePair: corridor,
        },
      }]
    }

    return [{
      groups: [[alternative]],
      meta: {
        type: singleType,
        modeChangeAt: alternative,
      },
    }]
  })
}

function parseNrLuChangeRouteDescription(routeDescription) {
  const text = String(routeDescription || '').trim()
  const lowered = text.toLowerCase()

  const isPlainChange =
    lowered.includes('changing between national rail and london underground at') ||
    lowered.includes('changing between london underground and national rail at')

  const isZone1Change =
    lowered.includes('travelling on national rail and london underground in zone 1 changing at') ||
    lowered.includes('travelling on london underground and national rail in zone 1 changing at')

  if (!isPlainChange && !isZone1Change) {
    return { valid: false, patterns: [] }
  }

  /*
   * Do not use this broken pattern:
   *
   *   text.replace(/^.*?changing at\s+/i, '').trim() ||
   *     text.replace(/^.*?at\s+/i, '').trim()
   *
   * When the first replacement does not match, it returns the unchanged,
   * truthy source text. JavaScript therefore never evaluates the fallback.
   * That is exactly why the debug currently has an anchor named the complete
   * sentence "Changing between National Rail and London Underground at
   * Vauxhall".
   *
   * Instead, extract the wording after the actual standalone `at` marker.
   */
  const atMatch = text.match(/\bat\s+(.+)$/i)
  const afterAt = atMatch?.[1]?.trim() || ''

  if (!afterAt) {
    return { valid: false, patterns: [] }
  }

  const patterns = parseNrLuChangeLocations(
    afterAt,
    isZone1Change ? 'nr-lu-zone1-change' : 'nr-lu-change-single'
  )

  return {
    valid: patterns.length > 0,
    patterns,
  }
}

function parseRouteDescription(routeDescription) {
  const description = String(routeDescription || '')

  // This intentionally catches `Avoiding Zone 1`, `Avoiding Zone 2`, and
  // `Avoiding Zones 1 and 2`. The app currently has a Zone 1 station list,
  // so that is the practical validation made for all avoidance fare wording.
  const requireAvoidZone1 = /\bavoiding\s+zones?\b/i.test(description)

  const attachAvoidanceRule = parsed => ({
    ...parsed,
    patterns: (parsed.patterns || []).map(pattern => ({
      ...pattern,
      meta: {
        ...(pattern.meta || {}),
        requireAvoidZone1,
      },
    })),
  })

  const viaZone1ChangingParsed = parseViaZone1ChangingDescription(description)
  if (viaZone1ChangingParsed.valid) {
    return attachAvoidanceRule(viaZone1ChangingParsed)
  }

  const nrLuParsed = parseNrLuChangeRouteDescription(description)
  if (nrLuParsed.valid) {
    return attachAvoidanceRule(nrLuParsed)
  }

  return attachAvoidanceRule(parsePinkRouteDescription(description))
}

function reverseGroups(groups) {
  return [...groups].reverse();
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

function chooseAnchorPlansForPattern(pattern) {
  const meta = pattern?.meta || {};
  const groups = pattern?.groups || [];

  if (meta.checkOnlyStationsFirst?.length) {
    const checkOnlySet = new Set(meta.checkOnlyStationsFirst.map((s) => normaliseStation(s)));

    const withoutCheckOnly = groups
      .map((group) => group.filter((candidate) => !checkOnlySet.has(normaliseStation(candidate))))
      .filter((group) => group.length > 0);

    const withFallbackAnchors = groups;

    const plans = [];

    for (const plan of chooseAnchorPlans(withoutCheckOnly)) {
      plans.push({ plan, strategy: 'without-check-only' });
    }

    for (const plan of chooseAnchorPlans(withFallbackAnchors)) {
      plans.push({ plan, strategy: 'with-check-only-fallback' });
    }

    const seen = new Set();
    return plans.filter(({ plan, strategy }) => {
      const key = `${strategy}|${plan.join('|')}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  return chooseAnchorPlans(groups).map((plan) => ({ plan, strategy: 'default' }));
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

function hasNrLuModeChangeAt(stationName, journey) {
  const stationLower = normaliseStation(stationName);
  const nonWalkingLegs = (journey?.legs || []).filter((leg) => leg?.mode?.name !== 'walking');

  const arrivingLegs = nonWalkingLegs.filter((leg) =>
    normaliseStation(leg?.arrivalPoint?.commonName).includes(stationLower)
  );

  const departingLegs = nonWalkingLegs.filter((leg) =>
    normaliseStation(leg?.departurePoint?.commonName).includes(stationLower)
  );

  if (!arrivingLegs.length || !departingLegs.length) return false;

  const allModes = [...arrivingLegs, ...departingLegs].map((leg) =>
    String(leg?.mode?.name || '').toLowerCase()
  );

  const hasNationalRail = allModes.some((mode) => NATIONAL_RAIL_MODES.includes(mode));
  const hasTubeLike = allModes.some((mode) => TUBE_LIKE_MODES.includes(mode));
  const allNationalRail = allModes.every((mode) => NATIONAL_RAIL_MODES.includes(mode));

  if (allNationalRail) return false;
  return hasNationalRail && hasTubeLike;
}

function hasAnyModeChangeAt(stationName, journey) {
  const stationLower = normaliseStation(stationName);
  const nonWalkingLegs = (journey?.legs || []).filter((leg) => leg?.mode?.name !== 'walking');

  const arrivingLegs = nonWalkingLegs.filter((leg) =>
    normaliseStation(leg?.arrivalPoint?.commonName).includes(stationLower)
  );

  const departingLegs = nonWalkingLegs.filter((leg) =>
    normaliseStation(leg?.departurePoint?.commonName).includes(stationLower)
  );

  if (!arrivingLegs.length || !departingLegs.length) return false;

  const allModes = [...arrivingLegs, ...departingLegs]
    .map((leg) => String(leg?.mode?.name || '').toLowerCase())
    .filter(Boolean);

  return new Set(allModes).size >= 2;
}

function hasModeChangeAtSequence(sequence, journey) {
  if (!Array.isArray(sequence) || sequence.length === 0) return true;
  return sequence.every((station) => hasNrLuModeChangeAt(station, journey) || hasAnyModeChangeAt(station, journey));
}

function hasNrLuModeChangeAcrossPair(pair, journey) {
  const [left, right] = pair;
  if (!left || !right) return false;

  const nonWalkingLegs = (journey?.legs || []).filter((leg) => leg?.mode?.name !== 'walking');
  const orderedStops = buildOrderedStops(journey);

  const leftSeen = orderedStops.some((stop) => stationMatches(stop, left));
  const rightSeen = orderedStops.some((stop) => stationMatches(stop, right));
  if (!leftSeen || !rightSeen) return false;

  const leftModes = new Set();
  const rightModes = new Set();

  for (const leg of nonWalkingLegs) {
    const dep = normaliseStation(leg?.departurePoint?.commonName);
    const arr = normaliseStation(leg?.arrivalPoint?.commonName);
    const mode = String(leg?.mode?.name || '').toLowerCase();

    if (stationMatches(dep, left) || stationMatches(arr, left)) leftModes.add(mode);
    if (stationMatches(dep, right) || stationMatches(arr, right)) rightModes.add(mode);
  }

  const leftHasNr = [...leftModes].some((mode) => NATIONAL_RAIL_MODES.includes(mode));
  const leftHasTube = [...leftModes].some((mode) => TUBE_LIKE_MODES.includes(mode));
  const rightHasNr = [...rightModes].some((mode) => NATIONAL_RAIL_MODES.includes(mode));
  const rightHasTube = [...rightModes].some((mode) => TUBE_LIKE_MODES.includes(mode));

  return (leftHasNr && rightHasTube) || (rightHasNr && leftHasTube) ||
    (leftHasTube && rightHasNr) || (rightHasTube && leftHasNr);
}

function previousStopConstraintSatisfied(journey, constraint) {
  if (!constraint?.station || !constraint?.previous) return true;

  const orderedStops = buildOrderedStops(journey);
  const target = normaliseStation(constraint.station);
  const forbiddenPrevious = normaliseStation(constraint.previous);

  for (let i = 1; i < orderedStops.length; i++) {
    if (stationMatches(orderedStops[i], target) && stationMatches(orderedStops[i - 1], forbiddenPrevious)) {
      return false;
    }
  }

  return true;
}

function journeyLikelyValidForPattern(journey, pattern) {
  if (!journey) return false;
  if (journeyUsesBus(journey)) return false;
  if (hasInvalidInternalWalking(journey)) return false;
  if (!routeGroupsSatisfied(journey, pattern.groups)) return false;

  const meta = pattern?.meta || {};
  if (meta.requireAvoidZone1 && journeyPassesZone1(journey)) {
    return false
  }

  if (meta.forbidPreviousStop && !previousStopConstraintSatisfied(journey, meta.forbidPreviousStop)) {
    return false;
  }

  if (meta.modeChangeAt && !hasNrLuModeChangeAt(meta.modeChangeAt, journey)) {
    return false;
  }

  if (meta.modeChangeAtSequence && !hasModeChangeAtSequence(meta.modeChangeAtSequence, journey)) {
    return false;
  }

  if (meta.modeChangePair && !hasNrLuModeChangeAcrossPair(meta.modeChangePair, journey)) {
    return false;
  }

  if (meta.checkOnlyStationsFirst?.length) {
    const orderedStops = buildOrderedStops(journey);
    const allPresent = meta.checkOnlyStationsFirst.every((station) =>
      orderedStops.some((stop) => stationMatches(stop, station))
    );
    if (!allPresent) return false;
  }

  return true;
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
    .filter((journey) => !hasInvalidInternalWalking(journey))
    .map((journey) => ({
      journey,
      usesBus: journeyUsesBus(journey),
      passesZone1: journeyPassesZone1(journey),
      hasInvalidInternalWalking: hasInvalidInternalWalking(journey),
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
      hasInvalidInternalWalking: item.hasInvalidInternalWalking,
      orderedStops: item.orderedStops,
    })),
  });

  const nonZone1 = validCandidates.filter((item) => !item.passesZone1);
  const selected = (nonZone1.length ? nonZone1 : validCandidates)
    .sort((a, b) => a.journey.duration - b.journey.duration)[0];

  return selected?.journey || null;
}

async function tryNrLuSingleAnchorOsiRoute({
  variant,
  resolvedAnchors,
  from,
  to,
  timeOptions,
  planJourneyWithPreference,
  planJourney,
  resolveNationalRailUndergroundStops,
  fare,
  attempt,
}) {
  const meta = variant?.meta || {}
  const anchor = resolvedAnchors?.[0]

  if (
    meta.type !== 'nr-lu-change-single' ||
    resolvedAnchors.length !== 1 ||
    !anchor?.chosen?.id ||
    typeof resolveNationalRailUndergroundStops !== 'function'
  ) {
    return null
  }

  const interchangeStops = await resolveNationalRailUndergroundStops(anchor.chosen.id)
  attempt.nrLuInterchangeStops = interchangeStops

  if (!interchangeStops.nationalRailId || !interchangeStops.tubeId) {
    attempt.failure = 'Could not resolve separate National Rail and Underground stops for the interchange anchor.'
    return null
  }

  const parts = []

  const incoming = await getBestSegmentJourney({
    planJourneyWithPreference,
    planJourney,
    from,
    to: interchangeStops.nationalRailId,
    toName: `${anchor.anchorName} National Rail`,
    timeOptions,
    debugAttempt: attempt,
  })

  if (!incoming) {
    attempt.failure = `No valid National Rail segment found to ${anchor.anchorName}.`
    return null
  }
  parts.push(incoming)

  const osiWalk = await getBestSegmentJourney({
    planJourneyWithPreference,
    planJourney,
    from: interchangeStops.nationalRailId,
    to: interchangeStops.tubeId,
    toName: `${anchor.anchorName} Underground`,
    timeOptions: makeTimeOptionsAfter(incoming.arrivalDateTime),
    debugAttempt: attempt,
  })

  if (!osiWalk) {
    attempt.failure = `No valid National Rail to Underground interchange segment found at ${anchor.anchorName}.`
    return null
  }
  parts.push(osiWalk)

  const onward = await getBestSegmentJourney({
    planJourneyWithPreference,
    planJourney,
    from: interchangeStops.tubeId,
    to,
    toName: 'destination',
    timeOptions: makeTimeOptionsAfter(osiWalk.arrivalDateTime),
    debugAttempt: attempt,
  })

  if (!onward) {
    attempt.failure = 'No valid final segment found to destination.'
    return null
  }
  parts.push(onward)

  const stitched = stitchJourneys(parts, fare)
  attempt.stitchedStops = buildOrderedStops(stitched)
  attempt.validation = {
    usesBus: journeyUsesBus(stitched),
    passesZone1: journeyPassesZone1(stitched),
    hasInvalidInternalWalking: hasInvalidInternalWalking(stitched),
    groupsSatisfied: routeGroupsSatisfied(stitched, variant.groups),
    metaType: meta.type || null,
    startDateTime: stitched?.startDateTime || null,
    arrivalDateTime: stitched?.arrivalDateTime || null,
    duration: stitched?.duration || null,
  }

  if (!journeyLikelyValidForPattern(stitched, {
    groups: variant.groups,
    meta,
  })) {
    attempt.failure = 'Stitched journey failed validation.'
    return null
  }

  return stitched
}

export async function findPinkFareRoute({
  fare,
  from,
  to,
  timeOptions,
  planJourney,
  planJourneyWithPreference,
  searchStations,
  resolveNationalRailUndergroundStops,
  debug = false,
}) {
  const parsed = parseRouteDescription(fare?.routeDescription || '');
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
    if (pattern?.meta?.type?.includes('priority-branch') || pattern?.meta?.type?.includes('new-cross') || pattern?.meta?.type?.includes('nr-lu') || pattern?.meta?.type?.includes('zone1-change')) {
      return [{ patternIndex, groups: pattern.groups, meta: pattern.meta || null, reversed: false }];
    }

    return [
      { patternIndex, groups: pattern.groups, meta: pattern.meta || null, reversed: false },
      { patternIndex, groups: reverseGroups(pattern.groups), meta: pattern.meta || null, reversed: true },
    ];
  });

  for (const variant of patternVariants) {
    const anchorPlans = chooseAnchorPlansForPattern({ groups: variant.groups, meta: variant.meta });

    for (const { plan: anchorPlan, strategy } of anchorPlans) {
      const attempt = {
        patternIndex: variant.patternIndex,
        reversed: variant.reversed,
        anchorStrategy: strategy,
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

      const nrLuOsiStitched = await tryNrLuSingleAnchorOsiRoute({
        variant,
        resolvedAnchors,
        from,
        to,
        timeOptions,
        planJourneyWithPreference,
        planJourney,
        resolveNationalRailUndergroundStops,
        fare,
        attempt,
      })

      if (nrLuOsiStitched) {
        return {
          success: true,
          journey: nrLuOsiStitched,
          patternUsed: {
            groups: variant.groups,
            meta: variant.meta || null,
            reversed: variant.reversed,
          },
          debug: debug ? debugInfo : undefined,
        }
      }

      // If this was an NR/LU single-anchor attempt and the explicit OSI routing
      // failed, continue into the existing generic route attempt. That preserves
      // support for stations where TfL can route directly from the shared hub.
      const parts = [];
      let currentFrom = from;
      let currentTime = timeOptions;
      let failedSegment = false;

      for (const anchor of resolvedAnchors) {
        const part = await getBestSegmentJourney({
          planJourneyWithPreference,
          planJourney,
          from: currentFrom,
          to: anchor.chosen.id,
          toName: anchor.chosen.name || anchor.anchorName,
          timeOptions: currentTime,
          debugAttempt: attempt,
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
        hasInvalidInternalWalking: hasInvalidInternalWalking(stitched),
        groupsSatisfied: routeGroupsSatisfied(stitched, variant.groups),
        metaType: variant.meta?.type || null,
        startDateTime: stitched?.startDateTime || null,
        arrivalDateTime: stitched?.arrivalDateTime || null,
        duration: stitched?.duration || null,
      };

      if (!journeyLikelyValidForPattern(stitched, { groups: variant.groups, meta: variant.meta })) {
        attempt.failure = 'Stitched journey failed validation.';
        continue;
      }

      return {
        success: true,
        journey: stitched,
        patternUsed: { groups: variant.groups, meta: variant.meta || null, reversed: variant.reversed },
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
