import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { ClipboardList, Plus, FileSpreadsheet, Play, CheckCircle, AlertTriangle, Smartphone, User, X } from 'lucide-react';

const Dashboard = () => {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Modal for new inspection creation
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [clientMobile, setClientMobile] = useState('');
  const [clientName, setClientName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [templatesRes, inspectionsRes] = await Promise.all([
        api.get('/engineer/templates'),
        api.get('/engineer/inspections')
      ]);

      if (templatesRes.success) setTemplates(templatesRes.data);
      if (inspectionsRes.success) setInspections(inspectionsRes.data);
    } catch (err) {
      setError(err.message || 'Failed to fetch engineer dashboard information.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleStartInspectionClick = (template) => {
    setSelectedTemplate(template);
    setClientMobile('');
    setClientName('');
    setError('');
    setIsModalOpen(true);
  };

  const handleCreateInspection = async (e) => {
    e.preventDefault();
    if (!clientMobile.trim()) {
      setError('Client mobile number is required.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const res = await api.post('/engineer/inspections', {
        template_id: selectedTemplate.id,
        client_mobile: clientMobile,
        client_name: clientName || null
      });

      if (res.success) {
        setIsModalOpen(false);
        navigate(`/engineer/inspection/${res.data.id}`);
      }
    } catch (err) {
      setError(err.message || 'Failed to create inspection draft.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="loading-container">Loading engineer dashboard...</div>;
  }

  const drafts = inspections.filter(i => i.status === 'draft');
  const completed = inspections.filter(i => i.status === 'submitted');

  return (
    <div className="main-content">
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '2.5rem', fontWeight: 800, fontFamily: 'var(--font-title)' }}>Engineer Dashboard</h1>
        <p style={{ color: 'var(--text-muted)' }}>Initiate inspections and resume drafts in progress</p>
      </div>

      {success && (
        <div className="alert alert-success">
          <CheckCircle size={18} />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="alert alert-error">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="responsive-split-grid">
        {/* Templates Selection */}
        <div className="glass-card">
          <h3 style={{ fontSize: '1.2rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ClipboardList size={20} style={{ color: 'var(--color-primary)' }} />
            New Inspection Checklists
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {templates.map(t => (
              <div
                key={t.id}
                style={{
                  border: '1px solid var(--border-color)',
                  padding: '1.2rem',
                  borderRadius: 'var(--radius-sm)',
                  background: 'rgba(255,255,255,0.01)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div style={{ width: '70%' }}>
                  <h4 style={{ fontSize: '1.05rem', fontWeight: 600 }}>{t.name}</h4>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>{t.description || 'No description'}</p>
                </div>
                <button onClick={() => handleStartInspectionClick(t)} className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}>
                  <Plus size={14} /> Start
                </button>
              </div>
            ))}
            {templates.length === 0 && (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center' }}>No active templates published by admin.</p>
            )}
          </div>
        </div>

        {/* Inspections Draft & Log */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          {/* Drafts Section */}
          <div className="glass-card">
            <h3 style={{ fontSize: '1.2rem', marginBottom: '1.25rem', color: 'var(--color-warning)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <FileSpreadsheet size={20} />
              In Progress Drafts ({drafts.length})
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
                    background: 'rgba(245,158,11,0.02)'
                  }}
                >
                  <div>
                    <h4 style={{ fontWeight: 600 }}>#{draft.id} - {draft.template_name || 'Inspection'}</h4>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      Client Mob: {draft.client_mobile || 'N/A'} | Created: {new Date(draft.created_at).toLocaleDateString()}
                    </div>
                  </div>
                  <button onClick={() => navigate(`/engineer/inspection/${draft.id}`)} className="btn btn-secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', display: 'flex', gap: '0.2rem', borderColor: 'var(--color-warning)' }}>
                    <Play size={12} /> Resume
                  </button>
                </div>
              ))}
              {drafts.length === 0 && (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', padding: '1rem' }}>No pending drafts. Start a new report on the left.</p>
              )}
            </div>
          </div>

          {/* Completed Section */}
          <div className="glass-card">
            <h3 style={{ fontSize: '1.2rem', marginBottom: '1.25rem', color: 'var(--color-success)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <CheckCircle size={20} />
              Submitted Inspections ({completed.length})
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {completed.slice(0, 5).map(comp => (
                <div
                  key={comp.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '1rem',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-sm)',
                    background: 'rgba(16,185,129,0.02)'
                  }}
                >
                  <div>
                    <h4 style={{ fontWeight: 600 }}>#{comp.id} - {comp.template_name || 'Inspection'}</h4>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      Client: {comp.client_name || 'N/A'} | Submitted: {new Date(comp.submitted_at).toLocaleDateString()}
                    </div>
                  </div>
                  <span className="status-badge status-submitted">Submitted</span>
                </div>
              ))}
              {completed.length === 0 && (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', padding: '1rem' }}>No finalized inspections submitted yet.</p>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* Start Inspection Modal (Input client details) */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '480px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.3rem' }}>Assign Client Details</h3>
              <button onClick={() => setIsModalOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
              Initializing checklist: <strong>{selectedTemplate?.name}</strong>. Enter client info to proceed.
            </p>

            <form onSubmit={handleCreateInspection}>
              <div className="form-group">
                <label className="form-label" htmlFor="client-mobile-input">Client Mobile Number</label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}>
                    <Smartphone size={16} />
                  </span>
                  <input
                    id="client-mobile-input"
                    type="tel"
                    className="form-input"
                    placeholder="+919876543210"
                    value={clientMobile}
                    onChange={(e) => setClientMobile(e.target.value)}
                    style={{ paddingLeft: '40px' }}
                    required
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '2rem' }}>
                <label className="form-label" htmlFor="client-name-input">Client Name (Optional)</label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}>
                    <User size={16} />
                  </span>
                  <input
                    id="client-name-input"
                    type="text"
                    className="form-input"
                    placeholder="Acme Corp"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    style={{ paddingLeft: '40px' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Creating Draft...' : 'Launch Inspection'}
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
