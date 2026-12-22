import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';

const formatCurrency = (val) => `$${Number(val || 0).toLocaleString()}`;

export default function ChartsSection({ period, categoryBreakdown, monthlyTrend, yearlyTrend }) {
  const trendData = period === 'yearly' ? yearlyTrend : monthlyTrend;
  const trendLabel = period === 'yearly' ? 'Yearly' : 'Monthly';

  return (
    <div className="charts-grid">
      {/* 1. Pie Chart: Category Distribution */}
      <div className="card">
        <h3 className="chart-title">Expense Breakdown by Category</h3>
        <p className="chart-sub">
          {period === 'yearly' ? 'All years combined' : 'Selected year'} expense distribution
        </p>

        {categoryBreakdown.length === 0 ? (
          <div className="spinner-wrap" style={{ minHeight: 260 }}>
            No expense data for this period.
          </div>
        ) : (
          <div style={{ width: '100%', height: 290 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={categoryBreakdown}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                  innerRadius={48}
                  paddingAngle={2}
                >
                  {categoryBreakdown.map((entry) => (
                    <Cell key={entry.name} fill={entry.color || '#6366f1'} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* 2. Bar Chart: Income vs Expense */}
      <div className="card">
        <h3 className="chart-title">Income vs Expenses ({trendLabel})</h3>
        <p className="chart-sub">Side-by-side comparison of cash inflow and outflow</p>

        {trendData.length === 0 ? (
          <div className="spinner-wrap" style={{ minHeight: 260 }}>
            No trend data available yet.
          </div>
        ) : (
          <div style={{ width: '100%', height: 290 }}>
            <ResponsiveContainer>
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="label" />
                <YAxis tickFormatter={(v) => `$${v}`} width={60} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Legend />
                <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Expense" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* 3. Line Chart: Monthly / Yearly Net & Cashflow Trends */}
      <div className="card chart-card-wide">
        <h3 className="chart-title">{trendLabel} Spending &amp; Net Savings Trend</h3>
        <p className="chart-sub">
          Tracks income, expenses, and net savings balance over time
        </p>

        {trendData.length === 0 ? (
          <div className="spinner-wrap" style={{ minHeight: 260 }}>
            No trend data available yet.
          </div>
        ) : (
          <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer>
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="label" />
                <YAxis tickFormatter={(v) => `$${v}`} width={64} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="income"
                  name="Income"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="expense"
                  name="Expense"
                  stroke="#ef4444"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="net"
                  name="Net Savings"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
