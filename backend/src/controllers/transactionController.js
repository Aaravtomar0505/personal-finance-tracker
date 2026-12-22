const { validationResult } = require('express-validator');
const { query } = require('../config/db');
const { cacheDeleteByPrefix } = require('../config/redis');
const { sanitizeText, isValidDateString } = require('../utils/sanitize');

// Whitelist sort columns to prevent SQL injection via ORDER BY
const SORT_COLUMNS = {
  date: 't.transaction_date',
  amount: 't.amount',
  title: 't.title',
  created_at: 't.created_at',
};

function toDateStr(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.slice(0, 10);
  const d = new Date(val);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatTransaction(row) {
  return {
    id: row.id,
    user_id: row.user_id,
    user_name: row.user_name || undefined,
    category_id: row.category_id,
    category_name: row.category_name || 'Other',
    category_color: row.category_color || '#64748b',
    category_icon: row.category_icon || '📦',
    title: row.title,
    amount: Number(row.amount),
    type: row.type,
    transaction_date: toDateStr(row.transaction_date),
    notes: row.notes || '',
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function invalidateAnalyticsCache(userId) {
  await cacheDeleteByPrefix(`analytics:user:${userId}:`);
  await cacheDeleteByPrefix('analytics:user:all:');
}

async function getTransactions(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const offset = (page - 1) * limit;

    const search = sanitizeText(req.query.search || '');
    const type = req.query.type === 'income' || req.query.type === 'expense' ? req.query.type : '';
    const categoryId = req.query.categoryId ? parseInt(req.query.categoryId, 10) : null;
    const startDate = isValidDateString(req.query.startDate) ? req.query.startDate : '';
    const endDate = isValidDateString(req.query.endDate) ? req.query.endDate : '';
    const sortBy = SORT_COLUMNS[req.query.sortBy] || SORT_COLUMNS.date;
    const sortOrder = String(req.query.sortOrder || 'desc').toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    const scopeAll = req.user.role === 'admin' && req.query.scope === 'all';

    const conditions = [];
    const params = [];

    if (!scopeAll) {
      params.push(req.user.id);
      conditions.push(`t.user_id = $${params.length}`);
    } else if (req.query.userId) {
      params.push(parseInt(req.query.userId, 10));
      conditions.push(`t.user_id = $${params.length}`);
    }

    if (type) {
      params.push(type);
      conditions.push(`t.type = $${params.length}`);
    }

    if (categoryId) {
      params.push(categoryId);
      conditions.push(`t.category_id = $${params.length}`);
    }

    if (startDate) {
      params.push(startDate);
      conditions.push(`t.transaction_date >= $${params.length}`);
    }

    if (endDate) {
      params.push(endDate);
      conditions.push(`t.transaction_date <= $${params.length}`);
    }

    if (search) {
      params.push(`%${search.toLowerCase()}%`);
      conditions.push(
        `(LOWER(t.title) LIKE $${params.length} OR LOWER(COALESCE(t.notes, '')) LIKE $${params.length})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Total count for pagination
    const countSql = `SELECT COUNT(*) AS total FROM transactions t ${whereClause}`;
    const countResult = await query(countSql, params);
    const total = Number(countResult.rows[0].total);

    // Data page
    const dataParams = [...params, limit, offset];
    const dataSql = `
      SELECT
        t.id, t.user_id, t.category_id, t.title, t.amount, t.type,
        t.transaction_date, t.notes, t.created_at, t.updated_at,
        c.name AS category_name, c.color AS category_color, c.icon AS category_icon,
        u.name AS user_name
      FROM transactions t
      LEFT JOIN categories c ON t.category_id = c.id
      LEFT JOIN users u ON t.user_id = u.id
      ${whereClause}
      ORDER BY ${sortBy} ${sortOrder}, t.id DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;
    const dataResult = await query(dataSql, dataParams);

    return res.json({
      transactions: dataResult.rows.map(formatTransaction),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getTransactionById(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) {
      return res.status(400).json({ error: 'Invalid transaction ID.' });
    }

    const result = await query(
      `SELECT
        t.id, t.user_id, t.category_id, t.title, t.amount, t.type,
        t.transaction_date, t.notes, t.created_at, t.updated_at,
        c.name AS category_name, c.color AS category_color, c.icon AS category_icon,
        u.name AS user_name
      FROM transactions t
      LEFT JOIN categories c ON t.category_id = c.id
      LEFT JOIN users u ON t.user_id = u.id
      WHERE t.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    const tx = result.rows[0];
    if (req.user.role !== 'admin' && tx.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden: cannot access another user transaction.' });
    }

    return res.json({ transaction: formatTransaction(tx) });
  } catch (err) {
    return next(err);
  }
}

async function createTransaction(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg, details: errors.array() });
    }

    const title = sanitizeText(req.body.title);
    const amount = Number(req.body.amount);
    const type = req.body.type;
    const categoryId = parseInt(req.body.category_id, 10);
    const transactionDate = isValidDateString(req.body.transaction_date)
      ? req.body.transaction_date
      : toDateStr(new Date());
    const notes = sanitizeText(req.body.notes || '');

    const catCheck = await query('SELECT id FROM categories WHERE id = $1', [categoryId]);
    if (catCheck.rows.length === 0) {
      return res.status(400).json({ error: 'Selected category does not exist.' });
    }

    const inserted = await query(
      `INSERT INTO transactions
         (user_id, category_id, title, amount, type, transaction_date, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [req.user.id, categoryId, title, amount, type, transactionDate, notes]
    );

    const newId = inserted.rows[0].id;
    const fullRow = await query(
      `SELECT
        t.id, t.user_id, t.category_id, t.title, t.amount, t.type,
        t.transaction_date, t.notes, t.created_at, t.updated_at,
        c.name AS category_name, c.color AS category_color, c.icon AS category_icon,
        u.name AS user_name
      FROM transactions t
      LEFT JOIN categories c ON t.category_id = c.id
      LEFT JOIN users u ON t.user_id = u.id
      WHERE t.id = $1`,
      [newId]
    );

    await invalidateAnalyticsCache(req.user.id);

    return res.status(201).json({
      message: 'Transaction added successfully',
      transaction: formatTransaction(fullRow.rows[0]),
    });
  } catch (err) {
    return next(err);
  }
}

async function updateTransaction(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg, details: errors.array() });
    }

    const id = parseInt(req.params.id, 10);
    if (!id) {
      return res.status(400).json({ error: 'Invalid transaction ID.' });
    }

    const existing = await query('SELECT id, user_id FROM transactions WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    const ownerId = existing.rows[0].user_id;
    if (req.user.role !== 'admin' && ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden: you can only edit your own transactions.' });
    }

    const title = sanitizeText(req.body.title);
    const amount = Number(req.body.amount);
    const type = req.body.type;
    const categoryId = parseInt(req.body.category_id, 10);
    const transactionDate = req.body.transaction_date;
    const notes = sanitizeText(req.body.notes || '');

    const catCheck = await query('SELECT id FROM categories WHERE id = $1', [categoryId]);
    if (catCheck.rows.length === 0) {
      return res.status(400).json({ error: 'Selected category does not exist.' });
    }

    await query(
      `UPDATE transactions
       SET title = $1, amount = $2, type = $3, category_id = $4,
           transaction_date = $5, notes = $6, updated_at = CURRENT_TIMESTAMP
       WHERE id = $7`,
      [title, amount, type, categoryId, transactionDate, notes, id]
    );

    const updated = await query(
      `SELECT
        t.id, t.user_id, t.category_id, t.title, t.amount, t.type,
        t.transaction_date, t.notes, t.created_at, t.updated_at,
        c.name AS category_name, c.color AS category_color, c.icon AS category_icon,
        u.name AS user_name
      FROM transactions t
      LEFT JOIN categories c ON t.category_id = c.id
      LEFT JOIN users u ON t.user_id = u.id
      WHERE t.id = $1`,
      [id]
    );

    await invalidateAnalyticsCache(ownerId);

    return res.json({
      message: 'Transaction updated successfully',
      transaction: formatTransaction(updated.rows[0]),
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteTransaction(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) {
      return res.status(400).json({ error: 'Invalid transaction ID.' });
    }

    const existing = await query('SELECT id, user_id FROM transactions WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }

    const ownerId = existing.rows[0].user_id;
    if (req.user.role !== 'admin' && ownerId !== req.user.id) {
      return res
        .status(403)
        .json({ error: 'Forbidden: you can only delete your own transactions.' });
    }

    await query('DELETE FROM transactions WHERE id = $1', [id]);
    await invalidateAnalyticsCache(ownerId);

    return res.json({ message: 'Transaction deleted successfully', id });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getTransactions,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction,
};
