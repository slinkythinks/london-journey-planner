import { useMemo, useState } from 'react';

function safeStringify(value) {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return 'Could not stringify value';
  }
}

function copyText(text) {
  if (!navigator?.clipboard) return Promise.reject(new Error('Clipboard unavailable'));
  return navigator.clipboard.writeText(text);
}

export default function JourneyApiDebugPanel({
  journeys = [],
  extractedFares = [],
  fareEndpointLabel = null,
  visible = false,
}) {
  const [selectedJourneyIndex, setSelectedJourneyIndex] = useState(0);
  const [copied, setCopied] = useState('');

  const flattenedJourneys = useMemo(
    () => (Array.isArray(journeys) ? journeys.flat().filter(Boolean) : []),
    [journeys]
  );

  const selectedJourney = flattenedJourneys[selectedJourneyIndex] || null;

  const selectedJourneySummary = useMemo(() => {
    if (!selectedJourney) return null;

    return {
      startDateTime: selectedJourney.startDateTime,
      arrivalDateTime: selectedJourney.arrivalDateTime,
      duration: selectedJourney.duration,
      fare: selectedJourney.fare || null,
      legs: Array.isArray(selectedJourney.legs)
        ? selectedJourney.legs.map((leg, index) => ({
            index,
            mode: leg?.mode?.name || null,
            lineName: leg?.routeOptions?.[0]?.name || null,
            lineId: leg?.routeOptions?.[0]?.lineIdentifier?.id || null,
            departureTime: leg?.departureTime || null,
            arrivalTime: leg?.arrivalTime || null,
            departurePoint: leg?.departurePoint?.commonName || null,
            departureNaptanId: leg?.departurePoint?.naptanId || null,
            arrivalPoint: leg?.arrivalPoint?.commonName || null,
            arrivalNaptanId: leg?.arrivalPoint?.naptanId || null,
            pathStopNames: Array.isArray(leg?.path?.stopPoints)
              ? leg.path.stopPoints.map((stop) => stop?.name || null).filter(Boolean)
              : [],
          }))
        : [],
    };
  }, [selectedJourney]);

  const selectedJourneyJson = useMemo(
    () => safeStringify(selectedJourney),
    [selectedJourney]
  );

  const selectedSummaryJson = useMemo(
    () => safeStringify(selectedJourneySummary),
    [selectedJourneySummary]
  );

  const faresJson = useMemo(
    () => safeStringify(extractedFares),
    [extractedFares]
  );

  async function handleCopy(label, text) {
    try {
      await copyText(text);
      setCopied(label);
      window.setTimeout(() => setCopied(''), 1800);
    } catch {
      setCopied('Copy failed');
      window.setTimeout(() => setCopied(''), 1800);
    }
  }

  if (!visible) return null;

  return (
    <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-slate-800">Journey API debug</h3>
          <p className="text-sm text-slate-500">
            Inspect the raw TfL journey objects and extracted fares for pink-reader routing work.
          </p>
        </div>
        <div className="text-xs text-slate-400">{copied ? `${copied} copied` : 'Debug only'}</div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">Journey groups</div>
          <div className="mt-1 text-lg font-semibold text-slate-800">{Array.isArray(journeys) ? journeys.length : 0}</div>
        </div>
        <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">Flattened journeys</div>
          <div className="mt-1 text-lg font-semibold text-slate-800">{flattenedJourneys.length}</div>
        </div>
        <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">Extracted fares</div>
          <div className="mt-1 text-lg font-semibold text-slate-800">{Array.isArray(extractedFares) ? extractedFares.length : 0}</div>
        </div>
      </div>

      {fareEndpointLabel ? (
        <div className="mt-4 rounded-xl bg-blue-50 px-3 py-2 text-sm text-blue-800 ring-1 ring-blue-100">
          <span className="font-medium">Fare endpoint context:</span> {fareEndpointLabel}
        </div>
      ) : null}

      <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-end">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Selected journey</span>
          <select
            value={selectedJourneyIndex}
            onChange={(e) => setSelectedJourneyIndex(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
          >
            {flattenedJourneys.map((journey, index) => (
              <option key={`${journey?.startDateTime || 'journey'}-${index}`} value={index}>
                Journey {index + 1} — {journey?.startDateTime || 'unknown'} — {journey?.duration ?? '—'} min
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleCopy('Journey summary', selectedSummaryJson)}
            className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-medium text-white hover:bg-slate-900"
          >
            Copy summary JSON
          </button>
          <button
            type="button"
            onClick={() => handleCopy('Raw journey', selectedJourneyJson)}
            className="rounded-lg bg-slate-700 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800"
            disabled={!selectedJourney}
          >
            Copy raw journey JSON
          </button>
          <button
            type="button"
            onClick={() => handleCopy('Extracted fares', faresJson)}
            className="rounded-lg bg-slate-600 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Copy fares JSON
          </button>
        </div>
      </div>

      {selectedJourneySummary ? (
        <div className="mt-5 grid gap-4 xl:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-800">Parsed journey summary</h4>
            </div>
            <pre className="max-h-[32rem] overflow-auto rounded-xl bg-slate-950 p-3 text-xs text-slate-100 whitespace-pre-wrap">
              {selectedSummaryJson}
            </pre>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-800">Raw selected journey</h4>
            </div>
            <pre className="max-h-[32rem] overflow-auto rounded-xl bg-slate-950 p-3 text-xs text-slate-100 whitespace-pre-wrap">
              {selectedJourneyJson}
            </pre>
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-500 ring-1 ring-slate-200">
          No journeys available to inspect.
        </div>
      )}

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-sm font-semibold text-slate-800">Extracted fares JSON</h4>
        </div>
        <pre className="max-h-[20rem] overflow-auto rounded-xl bg-slate-950 p-3 text-xs text-slate-100 whitespace-pre-wrap">
          {faresJson}
        </pre>
      </div>
    </div>
  );
}
