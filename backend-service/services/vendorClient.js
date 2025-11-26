// services/vendorClient.js
const axios = require('axios');

const VENDOR_TIMEOUT_MS = Number(process.env.VENDOR_TIMEOUT_MS) || 4000;

function aqiCategory(aqi){
  if(aqi <= 50) return "Good";
  if(aqi <= 100) return "Moderate";
  if(aqi <= 200) return "Unhealthy for Sensitive";
  if(aqi <= 300) return "Unhealthy";
  return "Very Unhealthy";
}

function mockVendor(city){
  const base = 60 + Math.floor(Math.random()*30) - 10;
  return {
    status: "ok",
    data: {
      aqi: base,
      dominentpol: "pm2.5",
      city: { name: `${city}, IN` },
      iaqi: { pm25: { v: base }, pm10: { v: Math.max(10, base-20) } }
    }
  };
}

async function fetchLive(city){
  const token = process.env.AQI_TOKEN || '';
  if (!token) throw new Error('AQI_TOKEN not set');
  const url = `https://api.waqi.info/feed/${encodeURIComponent(city)}/?token=${token}`;
  const resp = await axios.get(url, { timeout: VENDOR_TIMEOUT_MS });
  return resp.data;
}

function parseVendor(city, vendorResp, mockMode=false){
  const data = vendorResp.data || {};
  const aqi = Number(data.aqi || 0);
  const dom = data.dominentpol || data.dominantPollutant || 'n/a';
  const history = Array.from({length:8}, (_,i) => Math.max(0, aqi + (Math.floor(Math.random()*7)-3)));
  return {
    city,
    country: (data.city && data.city.name && data.city.name.split(',').slice(-1)[0].trim()) || 'IN',
    aqi,
    category: aqiCategory(aqi),
    dominantPollutant: dom,
    fetchedAt: new Date().toISOString(),
    cached: false,
    confidence: mockMode ? 0.6 : 0.9,
    history,
    vendorRaw: vendorResp
  };
}

module.exports = { mockVendor, fetchLive, parseVendor };
