const { query } = require('../config/db');
const { cacheDeleteByPrefix } = require('../config/redis');

const VALID_ROLES = ['admin', 'user', 'read-only'];

async function getAllUsers(req, res, next) {
  try {
    const usersRes = await query(
      'SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC'
    );
    const txRes = await query('SELECT user_id, type, amount FROM transactions');

    // Compute per-user summary stats cleanly
    const statsMap = new Map();
    txRes.rows.forEach((row) => {
      const entry = statsMap.get(row.user_id) || {
        transactionCount: 0,
        totalIncome: 0,
        totalExpense: 0,
      };
      entry.transactionCount += 1;
      if (row.type === 'income') entry.totalIncome += Number(row.amount);
      else entry.totalExpense += Number(row.amount);
      statsMap.set(row.user_id, entry);
    });

    const users = usersRes.rows.map((u) => {
      const s = statsMap.get(u.id) || { transactionCount: 0, totalIncome: 0, totalExpense: 0 };
      return {
        ...u,
        transactionCount: s.transactionCount,
        totalIncome: Number(s.totalIncome.toFixed(2)),
        totalExpense: Number(s.totalExpense.toFixed(2)),
      };
    });

    return res.json({ users });
  } catch (err) {
    return next(err);
  }
}

async function updateUserRole(req, res, next) {
  try {
    const targetId = parseInt(req.params.id, 10);
    const newRole = String(req.body.role || '');

    if (!targetId) {
      return res.status(400).json({ error: 'Invalid user ID.' });
    }
    if (!VALID_ROLES.includes(newRole)) {
      return res.status(400).json({ error: `Role must be one of: ${VALID_ROLES.join(', ')}` });
    }
    if (targetId === req.user.id && newRole !== 'admin') {
      return res.status(400).json({ error: 'Admins cannot demote their own account.' });
    }

    const updated = await query(
      'UPDATE users SET role = $1 WHERE id = $2 RETURNING id, name, email, role, created_at',
      [newRole, targetId]
    );

    if (updated.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    return res.json({
      message: 'User role updated successfully',
      user: updated.rows[0],
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteUser(req, res, next) {
  try {
    const targetId = parseInt(req.params.id, 10);
    if (!targetId) {
      return res.status(400).json({ error: 'Invalid user ID.' });
    }
    if (targetId === req.user.id) {
      return res.status(400).json({ error: 'Admins cannot delete their own account.' });
    }

    const existing = await query('SELECT id FROM users WHERE id = $1', [targetId]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    await query('DELETE FROM users WHERE id = $1', [targetId]);
    await cacheDeleteByPrefix(`analytics:user:${targetId}:`);
    await cacheDeleteByPrefix('analytics:user:all:');

    return res.json({ message: 'User deleted successfully', id: targetId });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getAllUsers,
  updateUserRole,
  deleteUser,
};
