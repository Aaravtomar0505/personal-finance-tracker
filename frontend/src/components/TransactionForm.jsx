import { memo, useState, useEffect, useCallback, useMemo } from 'react';

function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const TransactionForm = memo(function TransactionForm({
  categories,
  initialData,
  disabled,
  submitting,
  onSubmit,
  onCancelEdit,
}) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('expense');
  const [categoryId, setCategoryId] = useState('');
  const [transactionDate, setTransactionDate] = useState(todayIso());
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Memoized list of categories filtered by selected type (income/expense)
  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  // Populate form when editing an existing transaction
  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title || '');
      setAmount(String(initialData.amount || ''));
      setType(initialData.type || 'expense');
      setCategoryId(String(initialData.category_id || ''));
      setTransactionDate(initialData.transaction_date || todayIso());
      setNotes(initialData.notes || '');
      setFormError('');
    } else {
      setTitle('');
      setAmount('');
      setType('expense');
      setTransactionDate(todayIso());
      setNotes('');
      setFormError('');
    }
  }, [initialData]);

  // Keep category selection aligned with active transaction type
  useEffect(() => {
    if (filteredCategories.length === 0) return;
    const matchesCurrent = filteredCategories.some((c) => String(c.id) === String(categoryId));
    if (!matchesCurrent) {
      setCategoryId(String(filteredCategories[0].id));
    }
  }, [filteredCategories, categoryId]);

  const handleTypeChange = useCallback((e) => {
    setType(e.target.value);
  }, []);

  const handleReset = useCallback(() => {
    setTitle('');
    setAmount('');
    setType('expense');
    setTransactionDate(todayIso());
    setNotes('');
    setFormError('');
    if (onCancelEdit) onCancelEdit();
  }, [onCancelEdit]);

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      if (disabled) return;

      const numericAmount = Number(amount);
      if (!title.trim()) {
        setFormError('Please enter a title.');
        return;
      }
      if (!numericAmount || numericAmount <= 0) {
        setFormError('Amount must be greater than 0.');
        return;
      }
      if (!categoryId) {
        setFormError('Please pick a category.');
        return;
      }

      setFormError('');
      const ok = await onSubmit({
        title: title.trim(),
        amount: numericAmount,
        type,
        category_id: Number(categoryId),
        transaction_date: transactionDate,
        notes: notes.trim(),
      });

      if (ok && !initialData) {
        setTitle('');
        setAmount('');
        setNotes('');
        setTransactionDate(todayIso());
      }
    },
    [disabled, title, amount, type, categoryId, transactionDate, notes, onSubmit, initialData]
  );

  return (
    <form onSubmit={handleSubmit} className="card" style={{ marginBottom: '1.25rem' }}>
      <div className="page-header" style={{ marginBottom: '0.85rem' }}>
        <div>
          <h2 style={{ fontSize: '1.1rem' }}>
            {initialData ? 'Edit Transaction' : 'Add Transaction'}
          </h2>
          <p className="page-subtitle">
            {disabled
              ? 'Read-only mode: adding and editing transactions is disabled for your role.'
              : 'Record a new income or expense entry.'}
          </p>
        </div>
        {initialData && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleReset}>
            Cancel Edit
          </button>
        )}
      </div>

      {formError && <div className="alert alert-error">{formError}</div>}

      <div className="form-grid">
        <div className="form-group">
          <label htmlFor="tx-title">Title</label>
          <input
            id="tx-title"
            type="text"
            placeholder="e.g. Grocery Run"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={disabled || submitting}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="tx-amount">Amount ($)</label>
          <input
            id="tx-amount"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={disabled || submitting}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="tx-type">Type</label>
          <select
            id="tx-type"
            value={type}
            onChange={handleTypeChange}
            disabled={disabled || submitting}
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="tx-category">Category</label>
          <select
            id="tx-category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={disabled || submitting}
          >
            {filteredCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.icon} {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="tx-date">Date</label>
          <input
            id="tx-date"
            type="date"
            value={transactionDate}
            onChange={(e) => setTransactionDate(e.target.value)}
            disabled={disabled || submitting}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="tx-notes">Notes (optional)</label>
          <input
            id="tx-notes"
            type="text"
            placeholder="Short description..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={disabled || submitting}
          />
        </div>
      </div>

      <div className="controls-row" style={{ marginTop: '0.95rem', justifyContent: 'flex-end' }}>
        <button type="submit" className="btn btn-primary" disabled={disabled || submitting}>
          {submitting
            ? 'Saving...'
            : initialData
            ? 'Update Transaction'
            : '+ Add Transaction'}
        </button>
      </div>
    </form>
  );
});

export default TransactionForm;
