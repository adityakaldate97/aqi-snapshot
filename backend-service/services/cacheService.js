// services/cacheService.js
const LRU = require('lru-cache');

const CACHE_TTL_MS = Number(process.env.CACHE_TTL_MS) || 1000 * 60 * 10; // 10 min
const CACHE_MAX = Number(process.env.CACHE_MAX) || 500;

const cache = new LRU({ max: CACHE_MAX, ttl: CACHE_TTL_MS });

function get(key){ return cache.get(key); }
function set(key, value){ cache.set(key, value); }
function del(key){ cache.delete(key); }
function stats(){ return { keys: cache.size, max: CACHE_MAX, ttlMs: CACHE_TTL_MS }; }

module.exports = { get, set, del, stats };
