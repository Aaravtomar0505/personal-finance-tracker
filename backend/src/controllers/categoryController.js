const { query } = require('../config/db');
const {
  cacheGet,
  cacheSet,
  getCacheMode,
  recordCacheHit,
  recordCacheMiss,
} = require('../config/redis');

const CATEGORIES_CACHE_KEY = 'categories:all';
const CATEGORIES_TTL_SECONDS = 3600; // 1 hour

async function getCategories(req, res, next) {
  const start = performance.now();
  try {
    const cached = await cacheGet(CATEGORIES_CACHE_KEY);
    if (cached) {
      const elapsed = performance.now() - start;
      recordCacheHit(elapsed, CATEGORIES_CACHE_KEY);
      res.set('X-Cache', 'HIT');
      res.set('X-Cache-Mode', getCacheMode());
      res.set('X-Response-Time-Ms', elapsed.toFixed(2));
      return res.json({
        categories: cached,
        cache: { hit: true, mode: getCacheMode(), ttlSeconds: CATEGORIES_TTL_SECONDS },
      });
    }

    const result = await query(
      'SELECT id, name, type, color, icon FROM categories ORDER BY type ASC, name ASC'
    );

    await cacheSet(CATEGORIES_CACHE_KEY, result.rows, CATEGORIES_TTL_SECONDS);
    const elapsed = performance.now() - start;
    recordCacheMiss(elapsed, CATEGORIES_CACHE_KEY);

    res.set('X-Cache', 'MISS');
    res.set('X-Cache-Mode', getCacheMode());
    res.set('X-Response-Time-Ms', elapsed.toFixed(2));
    return res.json({
      categories: result.rows,
      cache: { hit: false, mode: getCacheMode(), ttlSeconds: CATEGORIES_TTL_SECONDS },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getCategories,
};
