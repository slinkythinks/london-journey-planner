import fs from 'node:fs';
import path from 'node:path';

function readLocalDarwinKey() {
  try {
    const localEnvPath = path.join(process.cwd(), '.vercel', '.env.development.local');

    if (!fs.existsSync(localEnvPath)) {
      return null;
    }

    const envText = fs.readFileSync(localEnvPath, 'utf8');
    const match = envText.match(/^DARWIN_API_KEY=(.*)$/m);

    if (!match) {
      return null;
    }

    return match[1]?.trim() || null;
  } catch {
    return null;
  }
}

function getDarwinApiKey() {
  return process.env.DARWIN_API_KEY || readLocalDarwinKey();
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rawCrs = String(req.query.crs || 'EUS').trim().toUpperCase();
  const crs = rawCrs.replace(/[^A-Z]/g, '');

  if (!/^[A-Z]{3}$/.test(crs)) {
    return res.status(400).json({ error: 'Invalid CRS. Expected a 3-letter CRS code.' });
  }

  const apiKey = getDarwinApiKey();

  if (!apiKey) {
    return res.status(500).json({ error: 'Missing DARWIN_API_KEY environment variable.' });
  }

  const endpoint = `https://api1.raildata.org.uk/1010-live-departure-board-dep1_2/LDBWS/api/20220120/GetDepBoardWithDetails/${crs}`;

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'x-apikey': apiKey,
        Accept: 'application/json',
      },
    });

    const text = await response.text();
    let data;

    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text };
    }

    if (!response.ok) {
      return res.status(response.status).json({
        error: 'Darwin request failed',
        status: response.status,
        details: data,
      });
    }

    return res.status(200).json({
      requestedCrs: crs,
      endpoint,
      data,
    });
  } catch (error) {
    return res.status(500).json({
      error: 'Unexpected server error while calling Darwin.',
      details: error instanceof Error ? error.message : String(error),
    });
  }
}
