import { useState, useEffect } from 'react';
import { cleanStationName } from './departureUtils';
import { LINE_COLOURS } from '../data/lineColours';
import { RailCallingPointLiveTime } from './RailCallingPointLiveTime'
import {
  getCallingPointState,
  getExpectedCallingTime,
} from './RailCallingPointLiveTime'

function StatusPill({ departure }) {
  const status = departure?.status || departure?.etd || '—';
  const lowered = String(status).toLowerCase();

  let className = 'bg-green-100 text-green-700';
  if (lowered === 'cancelled') className = 'bg-red-100 text-red-700';
  else if (lowered === 'delayed') className = 'bg-amber-100 text-amber-700';
  else if (lowered !== 'on time' && lowered !== departure?.std?.toLowerCase()) className = 'bg-orange-100 text-orange-700';

  return (
    <span className={`rounded-full px-2 py-1 text-xs font-bold ${className}`}>
      {status}
    </span>
  );
}

function getLoadingLabel(value) {
  if (value == null) return 'Unknown';
  if (value <= 20) return 'Low';
  if (value <= 50) return 'Moderate';
  if (value <= 80) return 'Busy';
  return 'Very busy';
}

function LoadingPill({ value }) {
  if (value == null) {
    return (
      <span className="rounded-full bg-gray-100 px-2 py-1 text-xs font-medium text-gray-600">
        Unknown
      </span>
    );
  }

  let className = 'bg-green-100 text-green-700';
  if (value > 80) className = 'bg-red-100 text-red-700';
  else if (value > 50) className = 'bg-orange-100 text-orange-700';
  else if (value > 20) className = 'bg-amber-100 text-amber-700';

  return (
    <span className={`rounded-full px-2 py-1 text-xs font-medium ${className}`}>
      {getLoadingLabel(value)}
      {typeof value === 'number' ? ` (${value})` : ''}
    </span>
  );
}

function LinePill({ lineId, label, colour, onClick, active = true }) {
  const key = String(lineId || '').toLowerCase()
  const resolvedColour = colour || LINE_COLOURS[key] || '#4e4e4e'

  const className = `rounded-lg px-3 py-1.5 text-sm font-bold ${
    onClick
      ? `cursor-pointer transition-opacity hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-700 ${
          active ? 'opacity-100' : 'opacity-45'
        }`
      : ''
  }`
  const style = {
    backgroundColor: resolvedColour,
    color: '#ffffff',
  }

  if (onClick) {
    return (
      <button
        type="button"
        className={className}
        style={style}
        aria-pressed={active}
        onClick={onClick}
      >
        {label}
      </button>
    )
  }

  return (
    <span
      className={className}
      style={style}
    >
      {label}
    </span>
  )
}

function MobileAlternatingTimeStatus({ departure }) {
  const [showScheduled, setShowScheduled] = useState(true)

  const scheduledTime = departure?.std || '—'
  const status = departure?.status || departure?.etd || '—'
  const lowered = String(status).toLowerCase()

  let pillClassName = 'bg-green-100 text-green-700'
  if (lowered === 'cancelled') pillClassName = 'bg-red-100 text-red-700'
  else if (lowered === 'delayed') pillClassName = 'bg-amber-100 text-amber-700'
  else if (lowered !== 'on time' && lowered !== String(departure?.std || '').toLowerCase()) {
    pillClassName = 'bg-orange-100 text-orange-700'
  }

  useEffect(() => {
    const interval = window.setInterval(() => {
      setShowScheduled(current => !current)
    }, 3600)

    return () => {
      window.clearInterval(interval)
    }
  }, [])

  return (
    <div
      className="relative h-7 w-[96px] shrink-0 sm:hidden"
      aria-live="polite"
    >
      <div
        className={`absolute inset-0 flex items-center justify-end transition-opacity duration-1000 ease-in-out ${
          showScheduled ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <span className="text-sm font-bold text-gray-800 transition-opacity duration-1000 ease-in-out">
          {scheduledTime}
        </span>
      </div>

      <div
        className={`absolute inset-0 flex items-center justify-end transition-opacity duration-1000 ease-in-out ${
          showScheduled ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <span className={`rounded-full px-2 py-1 text-xs font-bold transition-opacity duration-1000 ease-in-out ${pillClassName}`}>
          {status}
        </span>
      </div>
    </div>
  )
}

function getDarwinLineMeta(departure) {
  const operatorCode = String(departure?.operatorCode || '').toUpperCase();
  const operator = String(departure?.operator || '').toLowerCase();

  if (operatorCode === 'XR' || operator.includes('elizabeth')) {
    return { type: 'elizabeth', lineId: 'elizabeth', label: 'Elizabeth' };
  }

  if (operatorCode === 'LO' || operator.includes('overground')) {
    return { type: 'overground', lineId: 'overground', label: 'London Overground' };
  }

  return { type: 'national-rail', lineId: 'national-rail', label: 'National Rail' };
}

const DARWIN_OPERATOR_META = {
  // Darwin/National Rail operator codes mapped to keys in LINE_COLOURS.
  gwr: { label: 'Great Western Railway', lineId: 'great western railway' },
  gw: { label: 'Great Western Railway', lineId: 'great western railway' },
  swr: { label: 'South Western Railway', lineId: 'south western railway' },
  sn: { label: 'Southern', lineId: 'southern' },
  southern: { label: 'Southern', lineId: 'southern' },
  tl: { label: 'Thameslink', lineId: 'thameslink' },
  thameslink: { label: 'Thameslink', lineId: 'thameslink' },
  se: { label: 'Southeastern', lineId: 'southeastern' },
  southeastern: { label: 'Southeastern', lineId: 'southeastern' },
  gn: { label: 'Great Northern', lineId: 'great northern' },
  greatnorthern: { label: 'Great Northern', lineId: 'great northern' },
  'great northern': { label: 'Great Northern', lineId: 'great northern' },
  ga: { label: 'Greater Anglia', lineId: 'greater anglia' },
  greateranglia: { label: 'Greater Anglia', lineId: 'greater anglia' },
  'greater anglia': { label: 'Greater Anglia', lineId: 'greater anglia' },
  gx: { label: 'Gatwick Express', lineId: 'gatwick express' },
  'gatwick express': { label: 'Gatwick Express', lineId: 'gatwick express' },
  lner: { label: 'LNER', lineId: 'london north eastern railway' },
  'london north eastern railway': {
    label: 'LNER',
    lineId: 'london north eastern railway',
  },
  xc: { label: 'CrossCountry', lineId: 'crosscountry' },
  crosscountry: { label: 'CrossCountry', lineId: 'crosscountry' },
  'cross country': { label: 'CrossCountry', lineId: 'crosscountry' },
  aw: { label: 'Avanti West Coast', lineId: 'avanti west coast' },
  avanti: { label: 'Avanti West Coast', lineId: 'avanti west coast' },
  'avanti west coast': { label: 'Avanti West Coast', lineId: 'avanti west coast' },
  em: { label: 'East Midlands Railway', lineId: 'east midlands railway' },
  'east midlands railway': {
    label: 'East Midlands Railway',
    lineId: 'east midlands railway',
  },
  ch: { label: 'Chiltern Railways', lineId: 'chiltern railways' },
  chiltern: { label: 'Chiltern Railways', lineId: 'chiltern railways' },
  'chiltern railways': {
    label: 'Chiltern Railways',
    lineId: 'chiltern railways',
  },
  c2c: { label: 'c2c', lineId: 'c2c' },
  gc: { label: 'Grand Central', lineId: 'c2c' },
  ht: { label: 'Hull Trains', lineId: 'crosscountry' },
  sc: { label: 'ScotRail', lineId: 'scotrail' },
  scotrail: { label: 'ScotRail', lineId: 'scotrail' },
  tp: { label: 'TransPennine Express', lineId: 'transpennine express' },
  'transpennine express': {
    label: 'TransPennine Express',
    lineId: 'transpennine express',
  },
  lumo: { label: 'Lumo', lineId: 'lumo' },
  lm: { label: 'LNR & WMR', lineId: 'lnr & wmr' },
}

function normaliseDarwinOperatorKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function getDarwinOperatorMeta(departure) {
  const operatorCode = normaliseDarwinOperatorKey(departure?.operatorCode)
  const operatorName = normaliseDarwinOperatorKey(departure?.operator)
  const aliases = [operatorCode, operatorName].filter(Boolean)

  const exactMatch = aliases
    .map(alias => DARWIN_OPERATOR_META[alias])
    .find(Boolean)

  if (exactMatch) {
    return {
      ...exactMatch,
      colour: LINE_COLOURS[exactMatch.lineId] || '#4e4e4e',
    }
  }

  const nameMatch = Object.entries(DARWIN_OPERATOR_META).find(([key]) =>
    key.length > 3 &&
    operatorName.length > 3 &&
    (operatorName.includes(key) || key.includes(operatorName))
  )?.[1]

  if (nameMatch) {
    return {
      ...nameMatch,
      colour: LINE_COLOURS[nameMatch.lineId] || '#4e4e4e',
    }
  }

  // Keep an upcoming operator visible even when it is not in the reviewed map.
  return {
    label: String(
      departure?.operator || departure?.operatorCode || 'National Rail'
    ),
    lineId: 'national-rail',
    colour: '#4e4e4e',
  }
}

function getDisplayedDarwinOperatorPills(departures) {
  const seen = new Set()

  return departures
    .map(departure => {
      const meta = getDarwinOperatorMeta(departure)
      const key = `${meta.label.toLowerCase()}|${meta.colour}`

      if (seen.has(key)) return null
      seen.add(key)

      return {
        key,
        label: meta.label,
        lineId: meta.lineId,
        colour: meta.colour,
      }
    })
    .filter(Boolean)
}

function getDarwinOperatorFilterKey(departure) {
  const meta = getDarwinOperatorMeta(departure)
  return `${meta.label.toLowerCase()}|${meta.colour}`
}

function getBranchPortionLabel(index, branchCount, coachCount) {
  const safeCoachCount = Number(coachCount)

  if (branchCount === 2 && safeCoachCount === 8) {
    return index === 0
      ? 'Front 4 carriages continue to'
      : 'Rear 4 carriages continue to'
  }

  if (branchCount === 2 && safeCoachCount === 10) {
    return index === 0
      ? 'Front 5 carriages continue to'
      : 'Rear 5 carriages continue to'
  }

  if (branchCount === 2) {
    return index === 0
      ? 'Front portion continues to'
      : 'Rear portion continues to'
  }

  if (branchCount === 3) {
    if (index === 0) return 'Front portion continues to'
    if (index === 1) return 'Middle portion continues to'
    return 'Rear portion continues to'
  }

  return `Portion ${index + 1} continues to`
}

function CallingPointsPanel({ departure }) {
  const callingPoints = Array.isArray(departure?.callingPoints) ? departure.callingPoints : [];
  const destinationBranches = Array.isArray(departure?.destinationBranches)
    ? departure.destinationBranches
    : [];
  const branches = destinationBranches.length > 1
    ? destinationBranches
    : [{ destination: departure?.destination, via: departure?.via, callingPoints }];
  const sharedCallingPoints = Array.isArray(departure?.sharedCallingPoints)
    ? departure.sharedCallingPoints
    : [];
  const splitStation = departure?.splitStation;
  const formation = departure?.formation || { coachCount: 0, coaches: [], hasLoadingData: false };
  const coaches = Array.isArray(formation?.coaches) ? formation.coaches : [];

  const resolvedCoachCount =
    formation?.coachCount > 0
      ? formation.coachCount
      : departure?.length > 0
      ? departure.length
      : 0

  const coachesWithKnownLoading = coaches.filter(coach => {
    const loading = coach?.loading
    return loading != null && String(loading).toLowerCase() !== 'unknown'
  })

  function CallingPointsTable({ points }) {
    const branchCancellationStats = {
      allCancelledOrReasoned: points.length > 0 && points.every((point) => point?.isCancelled || point?.cancelReason),
    };

    return points.length === 0 ? (
      <div className="mt-2 rounded-xl bg-white px-3 py-3 text-sm text-gray-500 ring-1 ring-gray-200">
        No calling points available for this branch.
      </div>
    ) : (
      <div className="mt-2 overflow-hidden rounded-xl bg-white ring-1 ring-gray-200">
        <div className="hidden grid-cols-[1.6fr_0.7fr_1fr] gap-3 bg-gray-100 px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-gray-500 sm:grid">
          <span>Calling points</span>
          <span>ST</span>
          <span>Live</span>
        </div>
        <div className="divide-y divide-gray-100">
          {points.map((point, index) => {
  const showPointReason =
    !branchCancellationStats.allCancelledOrReasoned && point?.cancelReason
  const pointState = getCallingPointState(point)
  const isOnTime = pointState.tone === 'on-time'

  // A live HH:MM where Darwin supplies one; ST is the safe on-time/cancelled fallback.
  const liveTime = getExpectedCallingTime(point) || point?.st || '—'

  return (
    <div
      key={`${point.crs || point.name}-${index}`}
      className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 px-3 py-1.5 text-sm items-start sm:grid-cols-[1.6fr_0.7fr_1fr] sm:gap-3 sm:py-2 sm:items-center"
    >
      <div className="min-w-0">
        <div className="font-medium text-gray-800 whitespace-normal break-words">
          {cleanStationName(point.name || 'Unknown')}

          {/* Mobile: show ST by the name only when this call is disrupted. */}
          {!isOnTime && point?.st ? (
            <span className="ml-1 text-xs font-medium text-gray-500 sm:hidden">
              · ST {point.st}
            </span>
          ) : null}
        </div>

        {showPointReason ? (
          <div className="mt-0.5 text-xs text-red-600 whitespace-pre-line break-words">
            {point.cancelReason}
          </div>
        ) : null}
      </div>

      {/* Desktop scheduled-time column. */}
      <div className="hidden font-medium text-gray-700 sm:block">
        {point?.st || '—'}
      </div>

      {/* Always show both the bold HH:MM and its status pill, on all screen sizes. */}
      <div className="flex items-center justify-self-end gap-2 whitespace-nowrap sm:justify-self-auto">
        {/* Exactly the same font classes as the scheduled-time value above. */}
        <span className="font-medium text-gray-700">
          {liveTime}
        </span>
        <span className={`rounded-full px-2 py-1 text-xs font-bold ${pointState.className}`}>
          {pointState.label}
        </span>
      </div>
    </div>
  )
})}
        </div>
      </div>
    );
  }

  return (
    <div className="border-t border-gray-100 bg-gray-50 px-3 py-3 sm:px-4 sm:py-4">
      <div className="flex flex-col gap-3 sm:gap-4">
        {(
          departure?.futureDelay ||
          departure?.futureCancellation ||
          departure?.isReverseFormation ||
          departure?.detachFront ||
          departure?.cancelReason
        ) ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2 text-xs text-gray-600">
              {departure?.futureDelay ? (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-700">
                  Future delay indicated
                </span>
              ) : null}
              {departure?.futureCancellation ? (
                <span className="rounded-full bg-red-100 px-2.5 py-1 text-red-700">
                  Future cancellation indicated
                </span>
              ) : null}
              {departure?.isReverseFormation ? (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                  Reverse formation
                </span>
              ) : null}
              {departure?.detachFront ? (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                  Front portion detaches
                </span>
              ) : null}
            </div>

            {departure?.cancelReason ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-800">
                <div className="font-semibold">Cancellation reason</div>
                <div className="mt-1 whitespace-pre-line break-words">{departure.cancelReason}</div>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-[1.4fr_0.9fr]">
          <div>
              {branches.length > 1 && sharedCallingPoints.length > 0 ? (
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide text-gray-500">Shared calling points</div>
                  <CallingPointsTable points={sharedCallingPoints} />
                  {splitStation ? (
                    <div className="my-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
                      The train divides at {cleanStationName(splitStation.name || 'an intermediate station')}.
                    </div>
                  ) : null}
                </div>
              ) : null}
            {branches.map((branch, index) => (
              <div key={`${branch.destination || 'branch'}-${index}`} className={index > 0 ? 'mt-4 border-t border-gray-200 pt-4' : ''}>
                <div className="flex flex-wrap items-center gap-2">
                  {branches.length > 1 ? (
                    <span className="text-sm font-semibold text-gray-800">
                      {getBranchPortionLabel(index, branches.length, resolvedCoachCount)}{' '}
                      {cleanStationName(branch.destination || 'Unknown destination')}
                    </span>
                  ) : (
                    <div className="text-xs font-bold uppercase tracking-wide text-gray-500 sm:hidden">
                      Calling points
                    </div>
                  )}
                </div>
                <CallingPointsTable
                  points={sharedCallingPoints.length > 0
                    ? (branch.callingPoints || []).filter((point) => !sharedCallingPoints.some((sharedPoint) =>
                      (sharedPoint.crs || sharedPoint.name) === (point.crs || point.name)
                    ))
                    : (branch.callingPoints || [])}
                />
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-gray-500">Formation</div>
            <div className="mt-2 rounded-xl bg-white px-3 py-3 ring-1 ring-gray-200">
              <div className="text-sm text-gray-700">
                {formation?.coachCount > 0
                  ? `${formation.coachCount} carriage${formation.coachCount !== 1 ? 's' : ''}`
                  : departure?.length > 0
                  ? `${departure.length} carriage${departure.length !== 1 ? 's' : ''}`
                  : 'Carriage information unavailable'}
              </div>
            </div>
          </div>

          {coachesWithKnownLoading.length > 0 ? (
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-gray-500">Coach loading</div>
              <div className="mt-2 flex flex-col gap-2">
                {coachesWithKnownLoading.map((coach, index) => (
                  <div key={`${coach.number || 'coach'}-${index}`} className="flex items-center justify-between rounded-xl bg-white px-3 py-2 ring-1 ring-gray-200">
                    <div>
                      <div className="text-sm font-medium text-gray-800">
                        Coach {coach?.number || index + 1}
                      </div>
                      <div className="text-xs text-gray-500">
                        {coach?.coachClass || 'Standard'}
                      </div>
                    </div>
                    <LoadingPill value={coach?.loading} />
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function TflLikeDarwinSection({ titleLineId, titleLabel, departures }) {
  const byPlatform = departures.reduce((acc, departure) => {
    const platform = departure?.platform || 'Unknown';
    if (!acc[platform]) acc[platform] = [];
    acc[platform].push(departure);
    return acc;
  }, {});

  const sortedPlatforms = Object.keys(byPlatform).sort((a, b) => {
    if (a === 'Unknown') return 1;
    if (b === 'Unknown') return -1;
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  });

  return (
    <div className="bg-white rounded-xl shadow-md overflow-hidden">
      <div className="bg-gray-200 border-b border-gray-300 px-4 py-3">
        <div className="flex flex-wrap gap-2">
          <LinePill lineId={titleLineId} label={titleLabel} />
        </div>
      </div>

      <div className={`grid grid-cols-1 gap-0 divide-y divide-gray-100 sm:divide-y-0 sm:divide-x ${
        sortedPlatforms.length === 1 ? 'sm:grid-cols-1'
        : sortedPlatforms.length === 2 ? 'sm:grid-cols-2'
        : 'sm:grid-cols-3'
      }`}>
        {sortedPlatforms.map((platform) => {
          const platformDepartures = byPlatform[platform]
            .slice()
            .sort((a, b) => String(a?.std || '').localeCompare(String(b?.std || '')));

          return (
            <div key={platform} className="p-3">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 pb-1.5 border-b border-gray-100">
                {platform === 'Unknown' ? 'Platform unknown' : `Platform ${platform}`}
              </p>
              <div className="flex flex-col gap-1.5">
                {platformDepartures.slice(0, 8).map((departure) => (
                  <div key={departure.id} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-gray-800 text-sm whitespace-normal break-words">
                        {cleanStationName(departure.destination || 'Unknown destination')}
                      </div>
                      {departure.via ? (
                        <div className="text-xs text-gray-500 whitespace-normal break-words">{departure.via}</div>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold text-gray-800">{departure.std || '—'}</span>
                      <StatusPill departure={departure} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DepartureRow({ departure, expanded, onToggle }) {
  const destinationBranches = Array.isArray(departure?.destinationBranches)
    ? departure.destinationBranches
    : [];
  const isSplitService = destinationBranches.length > 1;

  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 px-3 py-2 text-left sm:grid-cols-[minmax(0,1.2fr)_0.7fr_0.8fr_0.8fr_1fr_0.7fr_auto] sm:gap-3 sm:px-4 sm:py-3">
             <div className="min-w-0">
          {isSplitService ? (
            <>
              <div className="flex flex-col gap-0">
                <div className="font-semibold text-gray-800 whitespace-normal break-words">
                  {destinationBranches
                    .map((branch) => cleanStationName(branch.destination || 'Unknown destination'))
                    .join(' & ')}
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-baseline gap-x-1">
              <span className="font-semibold text-gray-800 whitespace-normal break-words">
              {cleanStationName(departure.destination || 'Unknown destination')}
              </span>
              {!isSplitService && departure.via ? (
                <span className="text-xs text-gray-500 whitespace-normal break-words">{departure.via}</span>
              ) : null}
            </div>
          )}
        </div>

        <div className="hidden text-sm font-bold text-gray-800 sm:block">
          {departure.std || '—'}
        </div>

        <MobileAlternatingTimeStatus departure={departure} />

        <div className="hidden sm:block">
          <StatusPill departure={departure} />
        </div>

        <div className="hidden text-sm font-medium text-gray-700 sm:block">
          {departure.platform || '—'}
        </div>

        <div className="hidden text-sm text-gray-600 whitespace-normal break-words sm:block">
          {departure.operator || '—'}
        </div>

        <div className="hidden text-sm font-medium text-gray-700 sm:block">
          {departure.carriageCount > 0 ? departure.carriageCount : '—'}
        </div>

        <div className="col-span-2 mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-gray-500 sm:hidden">
          

          <span>{departure.platform ? `Platform ${departure.platform}` : 'Platform —'}</span>
          <span aria-hidden="true" className="text-gray-400">·</span>
          <span className="min-w-0 whitespace-normal break-words">{departure.operator || 'Operator —'}</span>
          <span aria-hidden="true" className="text-gray-400">·</span>
          <span>{departure.carriageCount > 0 ? `${departure.carriageCount} carriage${departure.carriageCount !== 1 ? 's' : ''}` : 'Carriages —'}</span>
          <button
            type="button"
            onClick={onToggle}
            className="ml-auto flex h-7 w-7 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700"
            aria-expanded={expanded}
            aria-label={expanded ? 'Hide service details' : 'Show service details'}
            title={expanded ? 'Hide service details' : 'Show service details'}
          >
            <span className={`text-sm transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}>
              ▼
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onToggle}
          className="hidden h-8 w-8 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 sm:flex"
          aria-expanded={expanded}
          aria-label={expanded ? 'Hide service details' : 'Show service details'}
          title={expanded ? 'Hide service details' : 'Show service details'}
        >
          <span className={`text-sm transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}>
            ▼
          </span>
        </button>
      </div>

      {expanded ? <CallingPointsPanel departure={departure} /> : null}
    </div>
  );
}

function DarwinDepartureBoard({ data }) {
  const [expandedIds, setExpandedIds] = useState([]);
  const [selectedOperatorKeys, setSelectedOperatorKeys] = useState(null);

  useEffect(() => {
    setSelectedOperatorKeys(null);
  }, [data?.crs, data?.stationName]);

  if (!data) return null;

  const departures = Array.isArray(data?.departures) ? data.departures : [];

  function toggleExpanded(id) {
    setExpandedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  }

  if (data?.empty || departures.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-md p-8 text-center text-gray-400">
        <p className="text-3xl mb-3">🚉</p>
        <p className="text-lg font-medium">No Darwin rail departures found</p>
        <p className="text-sm mt-1">for {data?.stationName}</p>
      </div>
    );
  }

  const elizabethDepartures = departures.filter((departure) => getDarwinLineMeta(departure).type === 'elizabeth');
  const overgroundDepartures = departures.filter((departure) => getDarwinLineMeta(departure).type === 'overground');
  const nationalRailDepartures = departures.filter((departure) => getDarwinLineMeta(departure).type === 'national-rail');
  const operatorPills = getDisplayedDarwinOperatorPills(nationalRailDepartures);
  const visibleNationalRailDepartures = selectedOperatorKeys
    ? nationalRailDepartures.filter(departure =>
        selectedOperatorKeys.includes(getDarwinOperatorFilterKey(departure))
      )
    : nationalRailDepartures;

  function toggleOperator(key) {
    setSelectedOperatorKeys(current => {
      if (current === null) return [key];

      if (current.includes(key)) {
        if (current.length === 1) return null;
        return current.filter(operatorKey => operatorKey !== key);
      }

      const next = [...current, key];
      return next.length === operatorPills.length ? null : next;
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-gray-500 text-sm text-center">
        🚉 Live rail departures from <span className="font-semibold">{data?.stationName}</span>
        {data?.crs ? <span className="ml-1">({data.crs})</span> : null}
      </p>

      {Array.isArray(data?.nrccMessages) && data.nrccMessages.length > 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="font-semibold">National Rail disruption message</div>
          <div
            className="mt-1 [&_a]:underline"
            dangerouslySetInnerHTML={{ __html: data.nrccMessages[0]?.Value || '' }}
          />
        </div>
      ) : null}

      {elizabethDepartures.length > 0 ? (
        <TflLikeDarwinSection
          titleLineId="elizabeth"
          titleLabel="Elizabeth"
          departures={elizabethDepartures}
        />
      ) : null}

      {overgroundDepartures.length > 0 ? (
        <TflLikeDarwinSection
          titleLineId="overground"
          titleLabel="London Overground"
          departures={overgroundDepartures}
        />
      ) : null}

    {nationalRailDepartures.length > 0 ? (
  <div className="bg-white rounded-xl shadow-md overflow-hidden">
    <div className="bg-gray-200 border-b border-gray-300 px-4 py-3">
      <div className="flex flex-wrap gap-2">
      {operatorPills.map(pill => (
          <LinePill
            key={pill.key}
            lineId={pill.lineId}
            label={pill.label}
            colour={pill.colour}
          active={selectedOperatorKeys === null || selectedOperatorKeys.includes(pill.key)}
          onClick={() => toggleOperator(pill.key)}
          />
        ))}
      </div>
    </div>

    <div className="hidden grid-cols-[minmax(0,1.2fr)_0.7fr_0.8fr_0.8fr_1fr_0.7fr_auto] gap-3 bg-gray-200 px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-gray-500 sm:grid">
      <span>Destination</span>
      <span>STD</span>
      <span>Status</span>
      <span>Platform</span>
      <span>Operator</span>
      <span>Carriages</span>
      <span></span>
    </div>

    <div className="divide-y divide-gray-100">
      {visibleNationalRailDepartures.map(departure => (
        <DepartureRow
          key={departure.id}
          departure={departure}
          expanded={expandedIds.includes(departure.id)}
          onToggle={() => toggleExpanded(departure.id)}
        />
      ))}
    </div>
  </div>
) : null}
    </div>
  );
}

export default DarwinDepartureBoard;
