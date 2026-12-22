import { useState, useEffect, useCallback } from 'react';
import apiClient from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';

function formatMoney(value) {
  return `$${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/users');
      setUsers(res.data.users || []);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.error || 'Failed to load users.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleRoleChange = async (userId, newRole) => {
    setFeedback(null);
    try {
      await apiClient.put(`/users/${userId}/role`, { role: newRole });
      setFeedback({ type: 'success', text: `Updated user #${userId} role to '${newRole}'.` });
      await fetchUsers();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.error || 'Could not update role.',
      });
    }
  };

  const handleDeleteUser = async (userId) => {
    const confirmed = window.confirm('Delete this user and all of their transactions?');
    if (!confirmed) return;

    setFeedback(null);
    try {
      await apiClient.delete(`/users/${userId}`);
      setFeedback({ type: 'success', text: `Deleted user #${userId}.` });
      await fetchUsers();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.error || 'Could not delete user.',
      });
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>User Management (Admin)</h1>
          <p className="page-subtitle">
            Manage registered users and assign Role-Based Access Control (RBAC) roles.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={fetchUsers}>
          Refresh Users
        </button>
      </div>

      {feedback && (
        <div className={`alert alert-${feedback.type === 'error' ? 'error' : 'success'}`}>
          {feedback.text}
        </div>
      )}

      <div className="card">
        {loading ? (
          <LoadingSpinner label="Loading users..." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Transactions</th>
                  <th>Total Income</th>
                  <th>Total Expense</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.name}</strong> {isSelf && <span className="text-muted">(you)</span>}
                      </td>
                      <td>{u.email}</td>
                      <td>
                        <select
                          aria-label={`Role for ${u.name}`}
                          value={u.role}
                          disabled={isSelf}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          style={{ width: 'auto' }}
                        >
                          <option value="admin">admin</option>
                          <option value="user">user</option>
                          <option value="read-only">read-only</option>
                        </select>
                      </td>
                      <td>{u.transactionCount}</td>
                      <td className="text-success">{formatMoney(u.totalIncome)}</td>
                      <td className="text-danger">{formatMoney(u.totalExpense)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={isSelf}
                          onClick={() => handleDeleteUser(u.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
