import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { ClipboardList, Plus, FileSpreadsheet, Play, CheckCircle, AlertTriangle, X, LayoutGrid } from 'lucide-react';

const Dashboard = () => {
  const navigate = useNavigate();
  const [inspections, setInspections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Modal for new site creation
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newSiteName, setNewSiteName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/engineer/inspections');
      if (res.success) {
        setInspections(res.data);
      }
    } catch (err) {
      setError(err.message || 'Failed to fetch engineer dashboard information.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleCreateSite = async (e) => {
    e.preventDefault();
    if (!newSiteName.trim()) {
      setError('Site name is required.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const res = await api.post('/engineer/inspections', {
        siteName: newSiteName.trim()
      });

      if (res.success) {
        setIsModalOpen(false);
        navigate(`/engineer/inspection/${res.data.id}`);
      }
    } catch (err) {
      setError(err.message || 'Failed to create site draft.');
    } finally {
      setSubmitting(false);
    }
  };

  const getSiteName = (item) => {
    try {
      const data = typeof item.form_data === 'string' ? JSON.parse(item.form_data) : item.form_data;
      return data.siteName || `Site #${item.id}`;
    } catch (e) {
      return `Site #${item.id}`;
    }
  };

  if (loading) {
    return <div className="loading-container">Loading engineer dashboard...</div>;
  }

  const drafts = inspections.filter(i => i.status === 'draft');
  const completed = inspections.filter(i => i.status === 'submitted');

  return (
    <div className="main-content">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Create and manage site inspection reports</p>
        </div>
        <button onClick={() => { setNewSiteName(''); setIsModalOpen(true); }} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', whiteSpace: 'nowrap' }}>
          <Plus size={16} /> New Site Report
        </button>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="responsive-split-grid">
        
        {/* Drafts Section */}
        <div className="glass-card" style={{ height: 'fit-content' }}>
          <h3 style={{ fontSize: '1.25rem', marginBottom: '1.5rem', color: 'var(--color-warning)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileSpreadsheet size={20} />
            In Progress Sites ({drafts.length})
          </h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {drafts.map(draft => (
              <div
                key={draft.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '1rem',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-sm)',
                  background: 'rgba(245,158,11,0.02)',
                  gap: '0.75rem',
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h4 style={{ fontWeight: 600, fontSize: '0.95rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{getSiteName(draft)}</h4>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                    #{draft.id} &middot; {new Date(draft.created_at).toLocaleDateString()}
                    {draft.engineer_name && ` \u00b7 Assigned to: ${draft.engineer_name}`}
                  </div>
                </div>
                <button onClick={() => navigate(`/engineer/inspection/${draft.id}`)} className="btn btn-secondary" style={{ padding: '0.35rem 0.6rem', fontSize: '0.8rem', display: 'flex', gap: '0.2rem', borderColor: 'var(--color-warning)', flexShrink: 0 }}>
                  <Play size={11} /> Edit
                </button>
              </div>
            ))}
            {drafts.length === 0 && (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', padding: '2rem' }}>No pending drafts. Click 'New Site Report' to start.</p>
            )}
          </div>
        </div>

        {/* Completed Section */}
        <div className="glass-card" style={{ height: 'fit-content' }}>
          <h3 style={{ fontSize: '1.25rem', marginBottom: '1.5rem', color: 'var(--color-success)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <CheckCircle size={20} />
            Submitted Sites ({completed.length})
          </h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {completed.map(comp => (
              <div
                key={comp.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '1rem',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-sm)',
                  background: 'rgba(16,185,129,0.02)',
                  gap: '0.75rem',
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h4 style={{ fontWeight: 600, fontSize: '0.95rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{getSiteName(comp)}</h4>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                    #{comp.id} &middot; {new Date(comp.submitted_at).toLocaleDateString()}
                    {comp.engineer_name && ` \u00b7 Inspector: ${comp.engineer_name}`}
                  </div>
                </div>
                <button onClick={() => navigate(`/engineer/inspection/${comp.id}`)} className="btn btn-secondary" style={{ padding: '0.35rem 0.6rem', fontSize: '0.8rem', display: 'flex', gap: '0.2rem', flexShrink: 0 }}>
                  <LayoutGrid size={11} /> View
                </button>
              </div>
            ))}
            {completed.length === 0 && (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', padding: '2rem' }}>No submitted sites yet.</p>
            )}
          </div>
        </div>

      </div>

      {/* Create Site Modal */}
      {isModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="glass-card modal-content" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.3rem', fontWeight: 700 }}>Initialize New Site Report</h3>
              <button onClick={() => setIsModalOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateSite}>
              <div className="form-group" style={{ marginBottom: '2rem' }}>
                <label className="form-label" htmlFor="site-name-input">Site / Building Name</label>
                <input
                  id="site-name-input"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Metro Station Terminal A"
                  value={newSiteName}
                  onChange={(e) => setNewSiteName(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Site'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
