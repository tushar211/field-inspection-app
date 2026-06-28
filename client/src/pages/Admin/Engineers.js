import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { UserPlus, Edit2, Trash2, AlertCircle, CheckCircle, X } from 'lucide-react';

const Engineers = () => {
  const [engineers, setEngineers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  
  // Form states
  const [name, setName] = useState('');
  const [engineerId, setEngineerId] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isActive, setIsActive] = useState(true);

  const fetchEngineers = async () => {
    try {
      const res = await api.get('/admin/engineers');
      if (res.success) {
        setEngineers(res.data);
      }
    } catch (err) {
      setError(err.message || 'Failed to retrieve engineers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEngineers();
  }, []);

  const resetForm = () => {
    setName('');
    setEngineerId('');
    setMobile('');
    setEmail('');
    setPassword('');
    setIsActive(true);
    setError('');
  };

  const handleOpenCreateModal = () => {
    resetForm();
    setEditMode(false);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (engineer) => {
    resetForm();
    setEditMode(true);
    setSelectedId(engineer.id);
    setName(engineer.name);
    setEngineerId(engineer.engineer_id);
    setMobile(engineer.mobile || '');
    setEmail(engineer.email || '');
    setIsActive(engineer.is_active);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const payload = {
      name,
      engineer_id: engineerId,
      mobile,
      email: email || null,
      is_active: isActive
    };

    if (password) {
      payload.password = password;
    }

    try {
      if (editMode) {
        const res = await api.put(`/admin/engineers/${selectedId}`, payload);
        if (res.success) {
          setSuccess('Engineer updated successfully!');
          fetchEngineers();
          setIsModalOpen(false);
        }
      } else {
        if (!password) {
          setError('Password is required for new engineers.');
          return;
        }
        const res = await api.post('/admin/engineers', payload);
        if (res.success) {
          setSuccess('Engineer created successfully!');
          fetchEngineers();
          setIsModalOpen(false);
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to save engineer.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this engineer? All linked reports will maintain a NULL reference.')) {
      return;
    }

    setError('');
    setSuccess('');

    try {
      const res = await api.delete(`/admin/engineers/${id}`);
      if (res.success) {
        setSuccess('Engineer deleted successfully.');
        fetchEngineers();
      }
    } catch (err) {
      setError(err.message || 'Failed to delete engineer.');
    }
  };

  if (loading) {
    return <div className="loading-container">Loading engineers panel...</div>;
  }

  return (
    <div className="main-content">
      <div className="header-actions">
        <div>
          <h1 style={{ fontSize: '2.5rem', fontWeight: 800, fontFamily: 'var(--font-title)' }}>Engineers Management</h1>
          <p style={{ color: 'var(--text-muted)' }}>Create and manage engineer accounts and credentials</p>
        </div>
        <button onClick={handleOpenCreateModal} className="btn btn-primary">
          <UserPlus size={18} /> Add Engineer
        </button>
      </div>

      {success && (
        <div className="alert alert-success" style={{ marginTop: '1.5rem' }}>
          <CheckCircle size={18} />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="alert alert-error" style={{ marginTop: '1.5rem' }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="table-container">
        <table className="custom-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Engineer ID</th>
              <th>Mobile</th>
              <th>Email</th>
              <th>Status</th>
              <th>Created At</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {engineers.map((eng) => (
              <tr key={eng.id}>
                <td style={{ fontWeight: 600 }}>{eng.name}</td>
                <td>
                  <span style={{ fontFamily: 'monospace', background: 'rgba(255,255,255,0.05)', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                    {eng.engineer_id}
                  </span>
                </td>
                <td>{eng.mobile || 'N/A'}</td>
                <td>{eng.email || 'N/A'}</td>
                <td>
                  <span className={`status-badge ${eng.is_active ? 'status-active' : 'status-inactive'}`}>
                    {eng.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td>{new Date(eng.created_at).toLocaleDateString()}</td>
                <td style={{ textAlign: 'right' }}>
                  <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                    <button
                      onClick={() => handleOpenEditModal(eng)}
                      className="btn btn-secondary"
                      style={{ padding: '0.4rem', fontSize: '0.85rem' }}
                      title="Edit Engineer"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      onClick={() => handleDelete(eng.id)}
                      className="btn btn-danger"
                      style={{ padding: '0.4rem', fontSize: '0.85rem' }}
                      title="Delete Engineer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {engineers.length === 0 && (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                  No engineers registered. Click 'Add Engineer' to onboard.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Engineer Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.4rem' }}>{editMode ? 'Edit Engineer Credentials' : 'Register New Engineer'}</h3>
              <button onClick={() => setIsModalOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="eng-name">Full Name</label>
                <input
                  id="eng-name"
                  type="text"
                  className="form-input"
                  placeholder="John Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="eng-id">Engineer ID (Unique)</label>
                <input
                  id="eng-id"
                  type="text"
                  className="form-input"
                  placeholder="ENG-101"
                  value={engineerId}
                  onChange={(e) => setEngineerId(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="eng-mobile">Mobile Number (For communications)</label>
                <input
                  id="eng-mobile"
                  type="tel"
                  className="form-input"
                  placeholder="+919876543210"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="eng-email">Email Address (Optional)</label>
                <input
                  id="eng-email"
                  type="email"
                  className="form-input"
                  placeholder="john.doe@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="eng-password">Password {editMode && '(Leave blank to keep unchanged)'}</label>
                <input
                  id="eng-password"
                  type="password"
                  className="form-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required={!editMode}
                />
              </div>

              {editMode && (
                <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem', marginTop: '1rem' }}>
                  <input
                    id="eng-status"
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    style={{ width: 'auto', cursor: 'pointer' }}
                  />
                  <label htmlFor="eng-status" className="form-label" style={{ cursor: 'pointer', marginBottom: 0 }}>
                    Account is Active
                  </label>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '2rem' }}>
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editMode ? 'Save Changes' : 'Register Engineer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Engineers;
