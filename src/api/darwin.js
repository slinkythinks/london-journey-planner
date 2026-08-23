export async function getDarwinBoard(crs) {
  const safeCrs = String(crs || '').trim().toUpperCase();

  if (!/^[A-Z]{3}$/.test(safeCrs)) {
    throw new Error('Invalid CRS. Expected a 3-letter CRS code.');
  }

  const response = await fetch(`/api/darwin-departures?crs=${encodeURIComponent(safeCrs)}`);
  const text = await response.text();

  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!response.ok) {
    const message = json?.details?.message || json?.error || `Darwin request failed with status ${response.status}`;
    throw new Error(message);
  }

  if (!json) {
    throw new Error('Darwin response was not valid JSON.');
  }

  return json;
}
