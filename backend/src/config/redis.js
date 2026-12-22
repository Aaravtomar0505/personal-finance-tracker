const { createClient } = require('redis');

let redisClient = null;
let cacheMode = 'memory';

// Fallback in-memory TTL store when Redis server is not running locally
const memoryStore = new Map();

// Simple cache metrics to demonstrate caching effectiveness on the dashboard
const stats = {
  hits: 0,
  misses: 0,
  sets: 0,
  invalidations: 0,
  totalHitTimeMs: 0,
  totalMissTimeMs: 0,
  lastEvent: null,
};

async function connectRedis() {
  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

  const client = createClient({
    url: redisUrl,
    socket: {
      connectTimeout: 2000,
      reconnectStrategy: false,
    },
  });

  client.on('error', () => {
    // Handled during initial connect fallback below
  });

  try {
    await client.connect();
    redisClient = client;
    cacheMode = 'redis';
    console.log('[Cache] Connected to Redis');
  } catch (err) {
    cacheMode = 'memory';
    console.warn(
      `[Cache] Redis unavailable (${err.message}). Using in-memory TTL cache fallback.`
    );
  }
}

function getCacheMode() {
  return cacheMode;
}

async function cacheGet(key) {
  if (cacheMode === 'redis' && redisClient) {
    const raw = await redisClient.get(key);
    return raw ? JSON.parse(raw) : null;
  }

  const entry = memoryStore.get(key);
  if (!entry) return null;

  if (Date.now() > entry.expiresAt) {
    memoryStore.delete(key);
    return null;
  }
  return entry.value;
}

async function cacheSet(key, value, ttlSeconds) {
  stats.sets += 1;
  if (cacheMode === 'redis' && redisClient) {
    await redisClient.setEx(key, ttlSeconds, JSON.stringify(value));
    return;
  }

  memoryStore.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

async function cacheDeleteByPrefix(prefix) {
  let deleted = 0;

  if (cacheMode === 'redis' && redisClient) {
    const keys = await redisClient.keys(`${prefix}*`);
    if (keys.length > 0) {
      await redisClient.del(keys);
      deleted = keys.length;
    }
  } else {
    for (const key of memoryStore.keys()) {
      if (key.startsWith(prefix)) {
        memoryStore.delete(key);
        deleted += 1;
      }
    }
  }

  if (deleted > 0) {
    stats.invalidations += deleted;
  }
  return deleted;
}

function recordCacheHit(durationMs, key) {
  stats.hits += 1;
  stats.totalHitTimeMs += durationMs;
  stats.lastEvent = {
    type: 'HIT',
    key,
    durationMs: Number(durationMs.toFixed(2)),
    at: new Date().toISOString(),
  };
}

function recordCacheMiss(durationMs, key) {
  stats.misses += 1;
  stats.totalMissTimeMs += durationMs;
  stats.lastEvent = {
    type: 'MISS',
    key,
    durationMs: Number(durationMs.toFixed(2)),
    at: new Date().toISOString(),
  };
}

function getCacheStats() {
  const totalRequests = stats.hits + stats.misses;
  const hitRate = totalRequests > 0 ? Number(((stats.hits / totalRequests) * 100).toFixed(1)) : 0;
  const avgHitMs = stats.hits > 0 ? Number((stats.totalHitTimeMs / stats.hits).toFixed(2)) : 0;
  const avgMissMs =
    stats.misses > 0 ? Number((stats.totalMissTimeMs / stats.misses).toFixed(2)) : 0;

  return {
    mode: cacheMode,
    hits: stats.hits,
    misses: stats.misses,
    sets: stats.sets,
    invalidations: stats.invalidations,
    totalRequests,
    hitRatePercent: hitRate,
    avgHitResponseMs: avgHitMs,
    avgMissResponseMs: avgMissMs,
    lastEvent: stats.lastEvent,
    ttlPolicy: {
      analyticsSeconds: 900, // 15 minutes
      categoriesSeconds: 3600, // 1 hour
    },
  };
}

module.exports = {
  connectRedis,
  getCacheMode,
  cacheGet,
  cacheSet,
  cacheDeleteByPrefix,
  recordCacheHit,
  recordCacheMiss,
  getCacheStats,
};
