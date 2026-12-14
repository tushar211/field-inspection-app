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
  const [role, setRole] = useState('engineer');
  const [supervisorId, setSupervisorId] = useState('');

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
    setRole('engineer');
    setSupervisorId('');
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
    setRole(engineer.role || 'engineer');
    setSupervisorId(engineer.supervisor_id || '');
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
      role,
      supervisor_id: role === 'engineer' && supervisorId ? parseInt(supervisorId) : null,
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
          <h1 className="page-title">Engineers</h1>
          <p className="page-subtitle">Manage engineer accounts and credentials</p>
        </div>
        <button onClick={handleOpenCreateModal} className="btn btn-primary" style={{ whiteSpace: 'nowrap' }}>
          <UserPlus size={16} /> Add Engineer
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
              <th>ID</th>
              <th>Role</th>
              <th>Supervisor</th>
              <th>Mobile</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {engineers.map((eng) => (
              <tr key={eng.id}>
                <td style={{ fontWeight: 600 }}>{eng.name}</td>
                <td>
                  <span style={{ fontFamily: 'monospace', background: 'rgba(255,255,255,0.05)', padding: '0.15rem 0.4rem', borderRadius: '4px', fontSize: '0.82rem' }}>
                    {eng.engineer_id}
                  </span>
                </td>
                <td style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                  <span style={{
                    fontSize: '0.75rem',
                    padding: '0.1rem 0.4rem',
                    borderRadius: '4px',
                    background: eng.role === 'main_engineer' ? 'rgba(139, 92, 246, 0.1)' : 'rgba(59, 130, 246, 0.1)',
                    color: eng.role === 'main_engineer' ? '#a78bfa' : '#60a5fa'
                  }}>
                    {eng.role === 'main_engineer' ? 'Lead' : 'Sub'}
                  </span>
                </td>
                <td style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  {eng.supervisor_id ? (engineers.find(e => e.id === eng.supervisor_id)?.name || 'Lead') : '-'}
                </td>
                <td style={{ fontSize: '0.85rem' }}>{eng.mobile || 'N/A'}</td>
                <td>
                  <span className={`status-badge ${eng.is_active ? 'status-active' : 'status-inactive'}`}>
                    {eng.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td style={{ textAlign: 'right' }}>
                  <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                    <button
                      onClick={() => handleOpenEditModal(eng)}
                      className="btn btn-secondary"
                      style={{ padding: '0.35rem', fontSize: '0.8rem' }}
                      title="Edit Engineer"
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      onClick={() => handleDelete(eng.id)}
                      className="btn btn-danger"
                      style={{ padding: '0.35rem', fontSize: '0.8rem' }}
                      title="Delete Engineer"
                    >
                      <Trash2 size={13} />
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
                <label className="form-label" htmlFor="eng-role">Role</label>
                <select
                  id="eng-role"
                  className="form-input"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option value="engineer">Sub Engineer (General Field Staff)</option>
                  <option value="main_engineer">Lead Engineer (Supervisor)</option>
                </select>
              </div>

              {role === 'engineer' && (
                <div className="form-group">
                  <label className="form-label" htmlFor="eng-supervisor">Lead Engineer Supervisor</label>
                  <select
                    id="eng-supervisor"
                    className="form-input"
                    value={supervisorId}
                    onChange={(e) => setSupervisorId(e.target.value)}
                  >
                    <option value="">-- No Supervisor Assigned --</option>
                    {engineers.filter(e => e.role === 'main_engineer' && e.id !== selectedId).map(lead => (
                      <option key={lead.id} value={lead.id}>{lead.name} ({lead.engineer_id})</option>
                    ))}
                  </select>
                </div>
              )}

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

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary" style={{ flex: '1', minWidth: '100px' }}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: '2', minWidth: '140px' }}>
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
