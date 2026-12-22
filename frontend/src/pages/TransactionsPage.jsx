import { useState, useEffect, useCallback, useMemo } from 'react';
import apiClient from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import TransactionForm from '../components/TransactionForm';
import TransactionModal from '../components/TransactionModal';
import VirtualTransactionList from '../components/VirtualTransactionList';
import LoadingSpinner from '../components/LoadingSpinner';

function formatMoney(value) {
  return `$${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function TransactionsPage() {
  const { isAdmin, canEdit, isReadOnly } = useAuth();

  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Filters & view mode
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [scope, setScope] = useState('mine');
  const [viewMode, setViewMode] = useState('table'); // 'table' (paginated) or 'virtual' (virtual scroll)
  const [page, setPage] = useState(1);

  // Editing / viewing modal state
  const [editingTx, setEditingTx] = useState(null);
  const [viewingTx, setViewingTx] = useState(null);

  // Fetch categories once (served from 1-hour Redis cache on backend)
  useEffect(() => {
    let active = true;
    apiClient
      .get('/categories')
      .then((res) => {
        if (active) setCategories(res.data.categories || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: viewMode === 'virtual' ? 1 : page,
        limit: viewMode === 'virtual' ? 200 : 15,
        sortBy,
        sortOrder,
      };
      if (search.trim()) params.search = search.trim();
      if (typeFilter) params.type = typeFilter;
      if (categoryFilter) params.categoryId = categoryFilter;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (isAdmin && scope === 'all') params.scope = 'all';

      const res = await apiClient.get('/transactions', { params });
      setTransactions(res.data.transactions || []);
      setPagination(res.data.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.error || 'Could not load transactions.',
      });
    } finally {
      setLoading(false);
    }
  }, [viewMode, page, sortBy, sortOrder, search, typeFilter, categoryFilter, startDate, endDate, isAdmin, scope]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  // useMemo: compute totals for currently loaded transaction list
  const listSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    transactions.forEach((tx) => {
      if (tx.type === 'income') income += Number(tx.amount);
      else expense += Number(tx.amount);
    });
    return {
      income,
      expense,
      net: income - expense,
    };
  }, [transactions]);

  const handleSaveTransaction = useCallback(
    async (payload) => {
      if (!canEdit) return false;
      setSubmitting(true);
      setFeedback(null);
      try {
        if (editingTx) {
          await apiClient.put(`/transactions/${editingTx.id}`, payload);
          setFeedback({ type: 'success', text: 'Transaction updated (analytics cache invalidated).' });
          setEditingTx(null);
        } else {
          await apiClient.post('/transactions', payload);
          setFeedback({ type: 'success', text: 'Transaction added (analytics cache invalidated).' });
        }
        await fetchTransactions();
        return true;
      } catch (err) {
        setFeedback({
          type: 'error',
          text: err.response?.data?.error || 'Failed to save transaction.',
        });
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [canEdit, editingTx, fetchTransactions]
  );

  const handleDeleteTransaction = useCallback(
    async (id) => {
      if (!canEdit) return;
      const confirmed = window.confirm('Are you sure you want to delete this transaction?');
      if (!confirmed) return;

      try {
        await apiClient.delete(`/transactions/${id}`);
        if (editingTx?.id === id) setEditingTx(null);
        setFeedback({ type: 'success', text: 'Transaction deleted (analytics cache invalidated).' });
        await fetchTransactions();
      } catch (err) {
        setFeedback({
          type: 'error',
          text: err.response?.data?.error || 'Failed to delete transaction.',
        });
      }
    },
    [canEdit, editingTx, fetchTransactions]
  );

  const handleEditSelect = useCallback((tx) => {
    setEditingTx(tx);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditingTx(null);
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearch('');
    setTypeFilter('');
    setCategoryFilter('');
    setStartDate('');
    setEndDate('');
    setSortBy('date');
    setSortOrder('desc');
    setPage(1);
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Transactions</h1>
          <p className="page-subtitle">
            Search, filter, paginate, or switch to virtual scrolling for large lists.
          </p>
        </div>

        <div className="controls-row">
          {isAdmin && (
            <select
              aria-label="Scope"
              value={scope}
              onChange={(e) => {
                setScope(e.target.value);
                setPage(1);
              }}
              style={{ width: 'auto' }}
            >
              <option value="mine">My Transactions</option>
              <option value="all">All Users (Admin)</option>
            </select>
          )}

          <button
            type="button"
            className={`btn btn-sm ${viewMode === 'table' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              setViewMode('table');
              setPage(1);
            }}
          >
            Paginated Table
          </button>
          <button
            type="button"
            className={`btn btn-sm ${viewMode === 'virtual' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setViewMode('virtual')}
          >
            Virtual Scroll
          </button>
        </div>
      </div>

      {isReadOnly && (
        <div className="alert alert-warning">
          <strong>Read-only role:</strong> You can inspect and filter transactions, but form inputs
          and edit/delete actions are disabled.
        </div>
      )}

      {feedback && (
        <div className={`alert alert-${feedback.type === 'error' ? 'error' : 'success'}`}>
          {feedback.text}
        </div>
      )}

      {/* Add / Edit Form (conditionally disabled for read-only users) */}
      <TransactionForm
        categories={categories}
        initialData={editingTx}
        disabled={isReadOnly}
        submitting={submitting}
        onSubmit={handleSaveTransaction}
        onCancelEdit={handleCancelEdit}
      />

      {/* Search & Filter Bar */}
      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="filter-search">Search</label>
            <input
              id="filter-search"
              type="text"
              placeholder="Title or notes..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="form-group">
            <label htmlFor="filter-type">Type</label>
            <select
              id="filter-type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="filter-category">Category</label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.icon} {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="filter-start">From Date</label>
            <input
              id="filter-start"
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="form-group">
            <label htmlFor="filter-end">To Date</label>
            <input
              id="filter-end"
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="form-group">
            <label htmlFor="filter-sort">Sort By</label>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <select
                id="filter-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="date">Date</option>
                <option value="amount">Amount</option>
                <option value="title">Title</option>
              </select>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
                title="Toggle sort direction"
              >
                {sortOrder === 'asc' ? '↑' : '↓'}
              </button>
            </div>
          </div>
        </div>

        <div
          className="controls-row"
          style={{ marginTop: '0.85rem', justifyContent: 'space-between' }}
        >
          <div className="controls-row" style={{ fontSize: '0.86rem' }}>
            <span className="text-muted">Loaded View Summary:</span>
            <strong className="text-success">+{formatMoney(listSummary.income)}</strong>
            <strong className="text-danger">-{formatMoney(listSummary.expense)}</strong>
            <strong className="text-primary">Net: {formatMoney(listSummary.net)}</strong>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetFilters}>
            Reset Filters
          </button>
        </div>
      </div>

      {/* Transaction List */}
      <div className="card">
        {loading ? (
          <LoadingSpinner label="Loading transactions..." />
        ) : viewMode === 'virtual' ? (
          <VirtualTransactionList
            items={transactions}
            canEdit={canEdit}
            onView={setViewingTx}
            onEdit={handleEditSelect}
            onDelete={handleDeleteTransaction}
          />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Title</th>
                    <th>Category</th>
                    {isAdmin && scope === 'all' && <th>User</th>}
                    <th>Type</th>
                    <th>Amount</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={isAdmin && scope === 'all' ? 7 : 6}
                        style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem' }}
                      >
                        No transactions found.
                      </td>
                    </tr>
                  ) : (
                    transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td>{tx.transaction_date}</td>
                        <td>
                          <strong>{tx.title}</strong>
                          {tx.notes && (
                            <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                              {tx.notes}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className="cat-chip">
                            <span>{tx.category_icon}</span>
                            <span>{tx.category_name}</span>
                          </span>
                        </td>
                        {isAdmin && scope === 'all' && <td>{tx.user_name}</td>}
                        <td>
                          <span className={`badge badge-${tx.type}`}>{tx.type}</span>
                        </td>
                        <td
                          style={{
                            fontWeight: 700,
                            color: tx.type === 'income' ? 'var(--success)' : 'var(--danger)',
                          }}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatMoney(tx.amount)}
                        </td>
                        <td>
                          <div className="controls-row" style={{ gap: '0.35rem', flexWrap: 'nowrap' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setViewingTx(tx)}
                            >
                              View
                            </button>
                            {canEdit && (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => handleEditSelect(tx)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleDeleteTransaction(tx.id)}
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <span className="page-subtitle">
                Showing page <strong>{pagination.page}</strong> of{' '}
                <strong>{pagination.totalPages}</strong> ({pagination.total} total transactions)
              </span>
              <div className="controls-row">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <TransactionModal
        transaction={viewingTx}
        canEdit={canEdit}
        onClose={() => setViewingTx(null)}
        onEdit={handleEditSelect}
        onDelete={handleDeleteTransaction}
      />
    </div>
  );
}
