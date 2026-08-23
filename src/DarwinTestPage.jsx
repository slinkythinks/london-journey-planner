import { useMemo, useState } from 'react';

const SAMPLE_CRS = ['EUS', 'WAT', 'VIC', 'CLJ', 'LBG', 'SUO'];

function getDestinationText(service) {
  const destinations = Array.isArray(service?.destination) ? service.destination : [];
  if (!destinations.length) return 'Unknown destination';

  return destinations
    .map((d) => {
      const name = d?.locationName || 'Unknown';
      const via = d?.via ? ` ${d.via}` : '';
      return `${name}${via}`;
    })
    .join(' / ');
}

function getCallingPoints(service) {
  return (service?.subsequentCallingPoints || []).flatMap(
    (group) => group?.callingPoint || []
  );
}

export default function DarwinTestPage() {
  const [crs, setCrs] = useState('EUS');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [debugInfo, setDebugInfo] = useState(null);
  const [payload, setPayload] = useState(null);

  const services = useMemo(() => payload?.data?.trainServices || [], [payload]);

  async function runSearch(nextCrs) {
    const safeCrs = String(nextCrs || crs).trim().toUpperCase();
    if (!safeCrs) return;

    setLoading(true);
    setError('');
    setDebugInfo(null);

    try {
      const res = await fetch(`/api/darwin-test?crs=${encodeURIComponent(safeCrs)}`);
      const contentType = res.headers.get('content-type') || '';
      const text = await res.text();

      let json = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        json = null;
      }

      if (!res.ok) {
        const message = json?.details?.message || json?.error || `Request failed with status ${res.status}`;
        setDebugInfo({
          status: res.status,
          statusText: res.statusText,
          contentType,
          rawText: text,
        });
        throw new Error(message);
      }

      if (!json) {
        setDebugInfo({
          status: res.status,
          statusText: res.statusText,
          contentType,
          rawText: text,
        });
        throw new Error('Response was not valid JSON.');
      }

      setPayload(json);
      setDebugInfo({
        status: res.status,
        statusText: res.statusText,
        contentType,
        rawText: text,
      });
    } catch (err) {
      setPayload(null);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="mx-auto max-w-6xl p-6 md:p-10">
        <h1 className="text-3xl font-bold tracking-tight">Darwin direct API test</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600">
          This is a completely standalone test page. It calls your own serverless function,
          which then calls the National Rail Data Marketplace endpoint with your private API key.
        </p>

        <div className="mt-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 md:p-5">
          <div className="flex flex-col gap-3 md:flex-row">
            <input
              value={crs}
              onChange={(e) => setCrs(e.target.value.toUpperCase())}
              placeholder="Enter CRS e.g. EUS"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500"
              maxLength={3}
            />
            <button
              onClick={() => runSearch(crs)}
              disabled={loading}
              className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Loading…' : 'Fetch departures'}
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {SAMPLE_CRS.map((code) => (
              <button
                key={code}
                onClick={() => {
                  setCrs(code);
                  runSearch(code);
                }}
                className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200"
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <div className="font-semibold">Request failed</div>
            <div className="mt-1">{error}</div>
          </div>
        ) : null}

        {debugInfo ? (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-800 shadow-sm">
            <div className="font-semibold">Debug response details</div>
            <div className="mt-3 grid gap-2 md:grid-cols-3">
              <div>
                <div className="text-xs uppercase tracking-wide text-slate-500">Status</div>
                <div className="font-medium">{debugInfo.status} {debugInfo.statusText}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wide text-slate-500">Content-Type</div>
                <div className="font-medium break-all">{debugInfo.contentType || '—'}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wide text-slate-500">Endpoint</div>
                <div className="font-medium">/api/darwin-test</div>
              </div>
            </div>
            <div className="mt-4">
              <div className="text-xs uppercase tracking-wide text-slate-500">Raw response preview</div>
              <pre className="mt-2 max-h-80 overflow-auto rounded-xl bg-slate-950 p-3 text-xs text-slate-100 whitespace-pre-wrap">
                {debugInfo.rawText || '—'}
              </pre>
            </div>
          </div>
        ) : null}

        {payload ? (
          <>
            <div className="mt-6 grid gap-4 md:grid-cols-4">
              <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Station</div>
                <div className="mt-2 text-lg font-semibold">{payload?.data?.locationName || '—'}</div>
              </div>
              <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                <div className="text-xs font-medium uppercase tracking-wide text-slate-500">CRS</div>
                <div className="mt-2 text-lg font-semibold">{payload?.data?.crs || '—'}</div>
              </div>
              <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Generated</div>
                <div className="mt-2 text-sm font-medium">{payload?.data?.generatedAt || '—'}</div>
              </div>
              <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Services</div>
                <div className="mt-2 text-lg font-semibold">{services.length}</div>
              </div>
            </div>

            {Array.isArray(payload?.data?.nrccMessages) && payload.data.nrccMessages.length > 0 ? (
              <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <div className="font-semibold">National Rail disruption message</div>
                <div
                  className="mt-2 [&_a]:underline"
                  dangerouslySetInnerHTML={{ __html: payload.data.nrccMessages[0]?.Value || '' }}
                />
              </div>
            ) : null}

            <div className="mt-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 md:p-5">
              <h2 className="text-lg font-semibold">Parsed departures preview</h2>
              <div className="mt-4 space-y-3">
                {services.map((service) => {
                  const callingPoints = getCallingPoints(service);
                  return (
                    <div
                      key={service.serviceID}
                      className="rounded-2xl border border-slate-200 p-4"
                    >
                      <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                        <div>
                          <div className="text-base font-semibold">
                            {getDestinationText(service)}
                          </div>
                          <div className="mt-1 text-sm text-slate-600">
                            {service.operator || 'Unknown operator'}
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-3 text-sm md:min-w-[240px]">
                          <div>
                            <div className="text-xs uppercase tracking-wide text-slate-500">STD</div>
                            <div className="font-semibold">{service.std || '—'}</div>
                          </div>
                          <div>
                            <div className="text-xs uppercase tracking-wide text-slate-500">ETD</div>
                            <div className="font-semibold">{service.etd || '—'}</div>
                          </div>
                          <div>
                            <div className="text-xs uppercase tracking-wide text-slate-500">Platform</div>
                            <div className="font-semibold">{service.platform || '—'}</div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2 text-xs">
                        {service.isCancelled ? (
                          <span className="rounded-full bg-red-100 px-2.5 py-1 font-medium text-red-700">
                            Cancelled
                          </span>
                        ) : null}
                        {service.futureCancellation ? (
                          <span className="rounded-full bg-amber-100 px-2.5 py-1 font-medium text-amber-800">
                            Future cancellation
                          </span>
                        ) : null}
                        {service.futureDelay ? (
                          <span className="rounded-full bg-amber-100 px-2.5 py-1 font-medium text-amber-800">
                            Future delay
                          </span>
                        ) : null}
                        {service.operatorCode ? (
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                            {service.operatorCode}
                          </span>
                        ) : null}
                        {service.length ? (
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                            {service.length} cars
                          </span>
                        ) : null}
                      </div>

                      {service.cancelReason ? (
                        <div className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">
                          {service.cancelReason}
                        </div>
                      ) : null}

                      {callingPoints.length ? (
                        <div className="mt-4">
                          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
                            Calling points
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {callingPoints.map((point, index) => (
                              <span
                                key={`${service.serviceID}-${point.crs || point.locationName || index}`}
                                className="rounded-full bg-slate-100 px-3 py-1.5 text-xs text-slate-700"
                              >
                                {point.locationName || 'Unknown'}
                                {point.et ? ` (${point.et})` : point.st ? ` (${point.st})` : ''}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 rounded-2xl bg-slate-950 p-4 text-sm text-slate-100 shadow-sm">
              <div className="font-semibold">Raw JSON</div>
              <pre className="mt-3 overflow-auto text-xs whitespace-pre-wrap">
                {JSON.stringify(payload, null, 2)}
              </pre>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
