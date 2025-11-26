// backend-service/server.js
// CommonJS version that uses axios + lru-cache and works with your package.json

const express = require('express');
const axios = require('axios');
const LRU = require('lru-cache');

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 8080;

// Cache config
const CACHE_MAX = process.env.CACHE_MAX ? Number(process.env.CACHE_MAX) : 200;
const CACHE_TTL_MS = process.env.CACHE_TTL_MS ? Number(process.env.CACHE_TTL_MS) : 5 * 60 * 1000; // 5min

const cache = new LRU({ max: CACHE_MAX, ttl: CACHE_TTL_MS });

// WAQI vendor base
const WAQI_BASE = 'https://api.waqi.info/feed';

// helper: normalize WAQI vendor JSON to frontend-friendly format
function normalizeWaqiResponse(city, vendorJson) {
  const data = vendorJson && vendorJson.data ? vendorJson.data : {};
  const aqi = typeof data.aqi === 'number' ? data.aqi : (Number(data.aqi) || null);

  const confidence = aqi === null ? 0 : 0.8;
  let history = [];
  try {
    if (data && data.iaqi) {
      history = Object.keys(data.iaqi).slice(0, 6).map(k => `${k}:${data.iaqi[k].v}`);
    }
  } catch (e) { /* ignore */ }

  return {
    city: (data && data.city && data.city.name) || city,
    aqi,
    category: aqi === null ? null : (aqi <= 50 ? 'Good' : aqi <= 100 ? 'Moderate' : aqi <= 200 ? 'Unhealthy for Sensitive' : aqi <= 300 ? 'Unhealthy' : 'Very Unhealthy'),
    dominantPollutant: data ? data.dominentpol || null : null,
    confidence,
    history,
    vendorRaw: vendorJson || {}
  };
}

function mockResponse(city) {
  const aqi = Math.round(30 + Math.random() * 180);
  return {
    city,
    aqi,
    category: aqi <= 50 ? 'Good' : aqi <= 100 ? 'Moderate' : 'Unhealthy',
    dominantPollutant: aqi % 2 === 0 ? 'pm25' : 'o3',
    confidence: 0.9,
    history: [aqi - 10, aqi - 7, aqi - 3].map(String),
    vendorRaw: { mocked: true, ts: new Date().toISOString() }
  };
}

app.get('/api/aqi', async (req, res) => {
  try {
    const cityRaw = req.query.city;
    const mock = req.query.mock === 'true' || req.query.mock === true;

    if (!cityRaw) return res.status(400).json({ error: 'city query param required' });
    const city = String(cityRaw).trim();
    if (!city) return res.status(400).json({ error: 'city cannot be empty' });

    if (mock) {
      const data = mockResponse(city);
      return res.json({ ...data, cached: false });
    }

    const key = city.toLowerCase();
    const cached = cache.get(key);
    if (cached) return res.json({ ...cached, cached: true });

    const token = process.env.AQI_TOKEN;
    if (!token) {
      // frontend expects this exact message to show actionable UI
      return res.status(502).json({ error: 'Vendor error: AQI_TOKEN not set' });
    }

    const vendorUrl = `${WAQI_BASE}/${encodeURIComponent(city)}/?token=${encodeURIComponent(token)}`;

    const vendorResp = await axios.get(vendorUrl, { timeout: 10000 });
    if (!vendorResp || !vendorResp.data) {
      return res.status(502).json({ error: 'Vendor error: invalid response' });
    }
    const vendorJson = vendorResp.data;

    if (vendorJson.status && vendorJson.status !== 'ok') {
      return res.status(502).json({ error: `Vendor error: ${vendorJson.status}`, vendor: vendorJson });
    }

    const normalized = normalizeWaqiResponse(city, vendorJson);
    cache.set(key, normalized);
    return res.json({ ...normalized, cached: false });

  } catch (err) {
    console.error('Unexpected error /api/aqi:', err && err.message ? err.message : err);
    // if axios error with response, forward vendor message
    if (err.response && err.response.data) {
      return res.status(502).json({ error: `Vendor error: ${err.response.status}`, vendor: err.response.data });
    }
    return res.status(500).json({ error: 'internal server error' });
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', cacheSize: cache.size, cacheMax: CACHE_MAX });
});

app.get('/', (req, res) => {
  res.send('<h3>AQI backend</h3><p>Use GET /api/aqi?city=NAME&mock=true|false</p>');
});

app.listen(PORT, () => {
  console.log(`Backend listening on ${PORT}`);
});
