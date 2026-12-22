import { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import apiClient from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';

// Component-level lazy loading for charts bundle
const ChartsSection = lazy(() => import('../components/ChartsSection'));

function formatMoney(value) {
  return `$${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function DashboardPage() {
  const { isAdmin, isReadOnly } = useAuth();

  const [period, setPeriod] = useState('monthly');
  const [year, setYear] = useState(new Date().getFullYear());
  const [scope, setScope] = useState('mine');
  const [analytics, setAnalytics] = useState(null);
  const [cacheMetrics, setCacheMetrics] = useState(null);
  const [lastHeaderCache, setLastHeaderCache] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { period, year };
      if (isAdmin && scope === 'all') {
        params.scope = 'all';
      }

      const [analyticsRes, metricsRes] = await Promise.all([
        apiClient.get('/analytics', { params }),
        apiClient.get('/analytics/metrics'),
      ]);

      setAnalytics(analyticsRes.data);
      setCacheMetrics(metricsRes.data.metrics);
      setLastHeaderCache({
        status: analyticsRes.headers['x-cache'] || (analyticsRes.data.cache?.hit ? 'HIT' : 'MISS'),
        mode: analyticsRes.headers['x-cache-mode'] || analyticsRes.data.cache?.mode || 'memory',
        responseMs:
          analyticsRes.headers['x-response-time-ms'] ||
          analyticsRes.data.cache?.responseTimeMs ||
          0,
      });
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load dashboard analytics.');
    } finally {
      setLoading(false);
    }
  }, [period, year, isAdmin, scope]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // useMemo to compute derived KPIs like averages & top spending category
  const derivedStats = useMemo(() => {
    if (!analytics) {
      return {
        avgTransaction: 0,
        avgMonthlyExpense: 0,
        topCategory: null,
      };
    }

    const count = analytics.summary.transactionCount || 0;
    const totalFlow = analytics.summary.totalIncome + analytics.summary.totalExpense;
    const activeMonths = (analytics.monthlyTrend || []).filter(
      (m) => m.income > 0 || m.expense > 0
    ).length;

    return {
      avgTransaction: count > 0 ? totalFlow / count : 0,
      avgMonthlyExpense: activeMonths > 0 ? analytics.summary.totalExpense / activeMonths : 0,
      topCategory: analytics.categoryBreakdown?.[0] || null,
    };
  }, [analytics]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Financial Dashboard</h1>
          <p className="page-subtitle">
            Overview of your income, spending trends, and category breakdown.
          </p>
        </div>

        <div className="controls-row">
          <select
            aria-label="Period"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            style={{ width: 'auto' }}
          >
            <option value="monthly">Monthly Overview</option>
            <option value="yearly">Yearly Overview</option>
          </select>

          {period === 'monthly' && (
            <select
              aria-label="Year"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              style={{ width: 'auto' }}
            >
              {(analytics?.availableYears || [new Date().getFullYear()]).map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          )}

          {isAdmin && (
            <select
              aria-label="Data Scope"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              style={{ width: 'auto' }}
            >
              <option value="mine">My Data</option>
              <option value="all">All Users (Admin)</option>
            </select>
          )}

          <button type="button" className="btn btn-secondary btn-sm" onClick={fetchDashboardData}>
            Refresh (Test Cache)
          </button>
        </div>
      </div>

      {isReadOnly && (
        <div className="alert alert-warning">
          You are logged in with a <strong>read-only</strong> account. You can view all dashboards
          and transactions, but creating, editing, and deleting are disabled.
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      {loading && !analytics ? (
        <LoadingSpinner label="Loading analytics..." />
      ) : (
        analytics && (
          <>
            {/* Summary KPI Cards */}
            <div className="stats-grid">
              <div className="card stat-card">
                <span className="stat-label">Total Income</span>
                <span className="stat-value text-success">
                  {formatMoney(analytics.summary.totalIncome)}
                </span>
                <span className="stat-meta">
                  {analytics.summary.transactionCount} total records in view
                </span>
              </div>

              <div className="card stat-card">
                <span className="stat-label">Total Expenses</span>
                <span className="stat-value text-danger">
                  {formatMoney(analytics.summary.totalExpense)}
                </span>
                <span className="stat-meta">
                  Avg/active month: {formatMoney(derivedStats.avgMonthlyExpense)}
                </span>
              </div>

              <div className="card stat-card">
                <span className="stat-label">Net Balance</span>
                <span
                  className={`stat-value ${
                    analytics.summary.balance >= 0 ? 'text-primary' : 'text-danger'
                  }`}
                >
                  {formatMoney(analytics.summary.balance)}
                </span>
                <span className="stat-meta">Savings rate: {analytics.summary.savingsRate}%</span>
              </div>

              <div className="card stat-card">
                <span className="stat-label">Top Expense Category</span>
                <span className="stat-value" style={{ fontSize: '1.35rem' }}>
                  {derivedStats.topCategory
                    ? `${derivedStats.topCategory.icon} ${derivedStats.topCategory.name}`
                    : '—'}
                </span>
                <span className="stat-meta">
                  {derivedStats.topCategory
                    ? `${formatMoney(derivedStats.topCategory.value)} spent · Avg tx: ${formatMoney(
                        derivedStats.avgTransaction
                      )}`
                    : 'No expenses recorded'}
                </span>
              </div>
            </div>

            {/* Interactive Charts (Lazy Loaded) */}
            <Suspense fallback={<LoadingSpinner label="Loading charts..." />}>
              <ChartsSection
                period={period}
                categoryBreakdown={analytics.categoryBreakdown}
                monthlyTrend={analytics.monthlyTrend}
                yearlyTrend={analytics.yearlyTrend}
              />
            </Suspense>

            {/* Live Caching Performance Metrics Card */}
            {cacheMetrics && (
              <div className="card">
                <div className="controls-row" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <h3 className="chart-title">Cache Performance Metrics</h3>
                    <p className="chart-sub" style={{ marginBottom: 0 }}>
                      Analytics cached for 15 min · Categories cached for 1 hr · Auto-invalidated on
                      transaction changes
                    </p>
                  </div>
                  {lastHeaderCache && (
                    <span
                      className={`badge ${
                        lastHeaderCache.status === 'HIT' ? 'badge-income' : 'badge-read-only'
                      }`}
                    >
                      Last Request: {lastHeaderCache.status} ({lastHeaderCache.responseMs} ms)
                    </span>
                  )}
                </div>

                <div className="metrics-grid">
                  <div className="metric-box">
                    <div className="metric-label">Cache Backend</div>
                    <div className="metric-val" style={{ textTransform: 'uppercase' }}>
                      {cacheMetrics.mode}
                    </div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">Hit Rate</div>
                    <div className="metric-val text-success">{cacheMetrics.hitRatePercent}%</div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">Hits / Misses</div>
                    <div className="metric-val">
                      {cacheMetrics.hits} / {cacheMetrics.misses}
                    </div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">Avg Hit Time</div>
                    <div className="metric-val text-success">{cacheMetrics.avgHitResponseMs} ms</div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">Avg Miss Time</div>
                    <div className="metric-val text-danger">{cacheMetrics.avgMissResponseMs} ms</div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">Invalidations</div>
                    <div className="metric-val">{cacheMetrics.invalidations}</div>
                  </div>
                </div>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}
