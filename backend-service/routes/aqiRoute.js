// routes/aqiRoute.js
const express = require('express');
const router = express.Router();
const vendorClient = require('../services/vendorClient');
const cacheService = require('../services/cacheService');

// GET /api/aqi?city={name}&mock={true|false}
router.get('/', async (req, res) => {
  try {
    const cityRaw = (req.query.city || '').trim();
    if (!cityRaw) return res.status(400).json({ error: 'city query param required' });

    const mockMode = String(req.query.mock || 'true').toLowerCase() === 'true';
    const key = cityRaw.toLowerCase();

    // cache lookup
    const cached = cacheService.get(key);
    if (cached) {
      const copy = { ...cached, cached: true };
      return res.json(copy);
    }

    // fetch vendor data
    let vendorResponse;
    if (mockMode) {
      vendorResponse = vendorClient.mockVendor(cityRaw);
    } else {
      try {
        vendorResponse = await vendorClient.fetchLive(cityRaw);
      } catch (err) {
        const msg = err?.message || 'vendor error';
        return res.status(502).json({ error: 'Vendor error: ' + msg });
      }
    }

    if (vendorResponse && vendorResponse.status === 'error') {
      return res.status(404).json({ error: 'City not found in vendor' });
    }

    const parsed = vendorClient.parseVendor(cityRaw, vendorResponse, mockMode);
    cacheService.set(key, parsed);
    return res.json(parsed);

  } catch (err) {
    console.error('aqiRoute error', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
