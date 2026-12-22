import { memo, useState, useCallback, useMemo } from 'react';

const ROW_HEIGHT = 64;
const CONTAINER_HEIGHT = 440;
const OVERSCAN = 4;

function formatMoney(value) {
  return `$${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Lightweight custom virtual scrolling list.
 * Only renders rows visible inside the scroll viewport (+ overscan buffer)
 * so large transaction lists stay smooth at 60fps.
 */
const VirtualTransactionList = memo(function VirtualTransactionList({
  items,
  canEdit,
  onView,
  onEdit,
  onDelete,
}) {
  const [scrollTop, setScrollTop] = useState(0);

  const handleScroll = useCallback((e) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  const { totalHeight, visibleItems, startIndex } = useMemo(() => {
    const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
    const visibleCount = Math.ceil(CONTAINER_HEIGHT / ROW_HEIGHT) + OVERSCAN * 2;
    const end = Math.min(items.length, start + visibleCount);

    return {
      totalHeight: items.length * ROW_HEIGHT,
      startIndex: start,
      visibleItems: items.slice(start, end),
    };
  }, [items, scrollTop]);

  if (items.length === 0) {
    return (
      <div className="alert alert-warning" style={{ marginBottom: 0 }}>
        No transactions match your current filters.
      </div>
    );
  }

  return (
    <div>
      <p className="page-subtitle" style={{ marginBottom: '0.5rem' }}>
        Virtual Scroll active: rendering <strong>{visibleItems.length}</strong> DOM rows out of{' '}
        <strong>{items.length}</strong> loaded transactions.
      </p>

      <div
        className="virtual-scroll-container"
        style={{ height: CONTAINER_HEIGHT }}
        onScroll={handleScroll}
      >
        <div style={{ height: totalHeight, position: 'relative' }}>
          {visibleItems.map((tx, idx) => {
            const actualIndex = startIndex + idx;
            return (
              <div
                key={tx.id}
                className="virtual-row"
                style={{ top: actualIndex * ROW_HEIGHT }}
              >
                <div style={{ minWidth: 0 }}>
                  <div className="virtual-row-title">{tx.title}</div>
                  <div className="virtual-row-sub">
                    {tx.category_icon} {tx.category_name} · {tx.transaction_date}
                  </div>
                </div>

                <div className="hide-sm">
                  <span className={`badge badge-${tx.type}`}>{tx.type}</span>
                </div>

                <div className="hide-sm text-muted" style={{ fontSize: '0.84rem' }}>
                  {tx.user_name || tx.transaction_date}
                </div>

                <div
                  style={{
                    fontWeight: 700,
                    color: tx.type === 'income' ? 'var(--success)' : 'var(--danger)',
                  }}
                >
                  {tx.type === 'income' ? '+' : '-'}
                  {formatMoney(tx.amount)}
                </div>

                <div className="controls-row" style={{ gap: '0.35rem', flexWrap: 'nowrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onView(tx)}
                  >
                    View
                  </button>
                  {canEdit && (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => onEdit(tx)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => onDelete(tx.id)}
                      >
                        Del
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});

export default VirtualTransactionList;
