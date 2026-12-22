function formatMoney(value) {
  return `$${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function TransactionModal({ transaction, canEdit, onClose, onEdit, onDelete }) {
  if (!transaction) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 style={{ fontSize: '1.2rem' }}>Transaction Details</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="detail-list">
          <div className="detail-item">
            <span className="text-muted">Title</span>
            <strong>{transaction.title}</strong>
          </div>
          <div className="detail-item">
            <span className="text-muted">Amount</span>
            <strong className={transaction.type === 'income' ? 'text-success' : 'text-danger'}>
              {transaction.type === 'income' ? '+' : '-'}
              {formatMoney(transaction.amount)}
            </strong>
          </div>
          <div className="detail-item">
            <span className="text-muted">Type</span>
            <span className={`badge badge-${transaction.type}`}>{transaction.type}</span>
          </div>
          <div className="detail-item">
            <span className="text-muted">Category</span>
            <span>
              {transaction.category_icon} {transaction.category_name}
            </span>
          </div>
          <div className="detail-item">
            <span className="text-muted">Date</span>
            <span>{transaction.transaction_date}</span>
          </div>
          {transaction.user_name && (
            <div className="detail-item">
              <span className="text-muted">Owner</span>
              <span>{transaction.user_name}</span>
            </div>
          )}
          <div className="detail-item">
            <span className="text-muted">Notes</span>
            <span>{transaction.notes || '—'}</span>
          </div>
        </div>

        <div className="controls-row" style={{ justifyContent: 'flex-end' }}>
          {canEdit && (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  onClose();
                  onEdit(transaction);
                }}
              >
                Edit
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  onClose();
                  onDelete(transaction.id);
                }}
              >
                Delete
              </button>
            </>
          )}
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
