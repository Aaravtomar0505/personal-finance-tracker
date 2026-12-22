const { query } = require('../config/db');
const {
  cacheGet,
  cacheSet,
  getCacheMode,
  recordCacheHit,
  recordCacheMiss,
  getCacheStats,
} = require('../config/redis');

const ANALYTICS_TTL_SECONDS = 900; // 15 minutes

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function toDateObj(val) {
  if (val instanceof Date) return val;
  // Parse YYYY-MM-DD safely without UTC shift
  const parts = String(val).slice(0, 10).split('-').map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2] || 1);
}

/**
 * Computes analytics payload from parameterized SQL rows.
 * Doing final grouping in JS keeps SQL 100% compatible with both PostgreSQL and pg-mem.
 */
function buildAnalyticsPayload(rows, period, selectedYear) {
  let totalIncome = 0;
  let totalExpense = 0;
  const categoryTotalsMap = new Map();
  const monthlyMap = new Map();
  const yearlyMap = new Map();

  for (let m = 0; m < 12; m += 1) {
    monthlyMap.set(m, {
      label: MONTH_LABELS[m],
      month: m + 1,
      income: 0,
      expense: 0,
      net: 0,
    });
  }

  rows.forEach((row) => {
    const amount = Number(row.amount);
    const d = toDateObj(row.transaction_date);
    const year = d.getFullYear();
    const monthIdx = d.getMonth();

    // Yearly aggregation across all years returned
    if (!yearlyMap.has(year)) {
      yearlyMap.set(year, { label: String(year), year, income: 0, expense: 0, net: 0 });
    }
    const yEntry = yearlyMap.get(year);
    if (row.type === 'income') {
      yEntry.income += amount;
    } else {
      yEntry.expense += amount;
    }
    yEntry.net = yEntry.income - yEntry.expense;

    // Filter rows for summary / monthly / category breakdown based on chosen period
    const inScope = period === 'yearly' ? true : year === selectedYear;
    if (!inScope) return;

    if (row.type === 'income') {
      totalIncome += amount;
    } else {
      totalExpense += amount;
      const catName = row.category_name || 'Other';
      const existing = categoryTotalsMap.get(catName) || {
        name: catName,
        value: 0,
        color: row.category_color || '#64748b',
        icon: row.category_icon || '📦',
        count: 0,
      };
      existing.value += amount;
      existing.count += 1;
      categoryTotalsMap.set(catName, existing);
    }

    if (year === selectedYear) {
      const mEntry = monthlyMap.get(monthIdx);
      if (row.type === 'income') {
        mEntry.income += amount;
      } else {
        mEntry.expense += amount;
      }
      mEntry.net = mEntry.income - mEntry.expense;
    }
  });

  const round2 = (n) => Number(n.toFixed(2));

  const monthlyTrend = Array.from(monthlyMap.values()).map((m) => ({
    ...m,
    income: round2(m.income),
    expense: round2(m.expense),
    net: round2(m.net),
  }));

  const yearlyTrend = Array.from(yearlyMap.values())
    .sort((a, b) => a.year - b.year)
    .map((y) => ({
      ...y,
      income: round2(y.income),
      expense: round2(y.expense),
      net: round2(y.net),
    }));

  const categoryBreakdown = Array.from(categoryTotalsMap.values())
    .map((c) => ({ ...c, value: round2(c.value) }))
    .sort((a, b) => b.value - a.value);

  const balance = round2(totalIncome - totalExpense);
  const savingsRate = totalIncome > 0 ? Number(((balance / totalIncome) * 100).toFixed(1)) : 0;

  return {
    period,
    year: selectedYear,
    summary: {
      totalIncome: round2(totalIncome),
      totalExpense: round2(totalExpense),
      balance,
      savingsRate,
      transactionCount:
        period === 'yearly'
          ? rows.length
          : rows.filter((r) => toDateObj(r.transaction_date).getFullYear() === selectedYear).length,
    },
    categoryBreakdown,
    monthlyTrend,
    yearlyTrend,
    availableYears: Array.from(new Set([new Date().getFullYear(), ...yearlyMap.keys()])).sort(
      (a, b) => b - a
    ),
  };
}

async function getAnalytics(req, res, next) {
  const start = performance.now();
  try {
    const period = req.query.period === 'yearly' ? 'yearly' : 'monthly';
    const selectedYear = parseInt(req.query.year, 10) || new Date().getFullYear();
    const scopeAll = req.user.role === 'admin' && req.query.scope === 'all';
    const cacheScope = scopeAll ? 'all' : req.user.id;
    const cacheKey = `analytics:user:${cacheScope}:period:${period}:year:${selectedYear}`;

    const cached = await cacheGet(cacheKey);
    if (cached) {
      const elapsed = performance.now() - start;
      recordCacheHit(elapsed, cacheKey);
      res.set('X-Cache', 'HIT');
      res.set('X-Cache-Mode', getCacheMode());
      res.set('X-Response-Time-Ms', elapsed.toFixed(2));
      return res.json({
        ...cached,
        cache: {
          hit: true,
          mode: getCacheMode(),
          key: cacheKey,
          ttlSeconds: ANALYTICS_TTL_SECONDS,
          responseTimeMs: Number(elapsed.toFixed(2)),
        },
      });
    }

    const params = [];
    let whereClause = '';
    if (!scopeAll) {
      params.push(req.user.id);
      whereClause = `WHERE t.user_id = $1`;
    }

    const result = await query(
      `SELECT
         t.id, t.amount, t.type, t.transaction_date,
         c.name AS category_name, c.color AS category_color, c.icon AS category_icon
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       ${whereClause}
       ORDER BY t.transaction_date ASC`,
      params
    );

    const payload = buildAnalyticsPayload(result.rows, period, selectedYear);
    await cacheSet(cacheKey, payload, ANALYTICS_TTL_SECONDS);

    const elapsed = performance.now() - start;
    recordCacheMiss(elapsed, cacheKey);

    res.set('X-Cache', 'MISS');
    res.set('X-Cache-Mode', getCacheMode());
    res.set('X-Response-Time-Ms', elapsed.toFixed(2));
    return res.json({
      ...payload,
      cache: {
        hit: false,
        mode: getCacheMode(),
        key: cacheKey,
        ttlSeconds: ANALYTICS_TTL_SECONDS,
        responseTimeMs: Number(elapsed.toFixed(2)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getPerformanceMetrics(req, res) {
  return res.json({ metrics: getCacheStats() });
}

module.exports = {
  getAnalytics,
  getPerformanceMetrics,
};
