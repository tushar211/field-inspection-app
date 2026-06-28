import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../services/api';
import { ClipboardList, Users, FileText, CheckCircle, Clock, AlertTriangle } from 'lucide-react';

const Dashboard = () => {
  const navigate = useNavigate();
  const [inspections, setInspections] = useState([]);
  const [engineersCount, setEngineersCount] = useState(0);
  const [templatesCount, setTemplatesCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [inspectionsRes, engineersRes, templatesRes] = await Promise.all([
          api.get('/admin/inspections'),
          api.get('/admin/engineers'),
          api.get('/admin/templates')
        ]);

        if (inspectionsRes.success) setInspections(inspectionsRes.data);
        if (engineersRes.success) setEngineersCount(engineersRes.data.length);
        if (templatesRes.success) setTemplatesCount(templatesRes.data.filter(t => t.is_active).length);
      } catch (err) {
        setError('Failed to fetch dashboard statistics.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const totalInspections = inspections.length;
  const submittedCount = inspections.filter(i => i.status === 'submitted').length;
  const draftCount = inspections.filter(i => i.status === 'draft').length;

  if (loading) {
    return <div className="loading-container">Loading analytics dashboard...</div>;
  }

  return (
    <div className="main-content">
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '2.5rem', fontWeight: 800, fontFamily: 'var(--font-title)' }}>Admin Dashboard</h1>
        <p style={{ color: 'var(--text-muted)' }}>Real-time overview of field inspections, personnel, and reporting</p>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Analytics Grid */}
      <div className="dashboard-grid">
        <div className="glass-card analytics-card">
          <div className="analytics-info">
            <h3>Total Inspections</h3>
            <span className="analytics-value">{totalInspections}</span>
          </div>
          <div className="analytics-icon" style={{ color: 'var(--color-primary)' }}>
            <ClipboardList size={28} />
          </div>
        </div>

        <div className="glass-card analytics-card">
          <div className="analytics-info">
            <h3>Submitted Reports</h3>
            <span className="analytics-value" style={{ color: 'var(--color-success)' }}>{submittedCount}</span>
          </div>
          <div className="analytics-icon" style={{ color: 'var(--color-success)' }}>
            <CheckCircle size={28} />
          </div>
        </div>

        <div className="glass-card analytics-card">
          <div className="analytics-info">
            <h3>Active Drafts</h3>
            <span className="analytics-value" style={{ color: 'var(--color-warning)' }}>{draftCount}</span>
          </div>
          <div className="analytics-icon" style={{ color: 'var(--color-warning)' }}>
            <Clock size={28} />
          </div>
        </div>

        <div className="glass-card analytics-card">
          <div className="analytics-info">
            <h3>Active Templates</h3>
            <span className="analytics-value" style={{ color: 'var(--color-secondary)' }}>{templatesCount}</span>
          </div>
          <div className="analytics-icon" style={{ color: 'var(--color-secondary)' }}>
            <FileText size={28} />
          </div>
        </div>
      </div>

      {/* Recent Inspections Table */}
      <div style={{ marginTop: '3rem' }}>
        <div className="header-actions">
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Recent Activities</h2>
          <Link to="/admin/inspections" className="btn btn-secondary" style={{ fontSize: '0.9rem' }}>
            View All Reports
          </Link>
        </div>

        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Report ID</th>
                <th>Template</th>
                <th>Engineer</th>
                <th>Client Mobile</th>
                <th>Status</th>
                <th>Date Initiated</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {inspections.slice(0, 5).map((item) => (
                <tr key={item.id}>
                  <td style={{ fontWeight: 600 }}>#{item.id}</td>
                  <td>{item.template_name || 'Template Deleted'}</td>
                  <td>
                    <div style={{ fontWeight: 500 }}>{item.engineer_name}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ID: {item.engineer_custom_id}</div>
                  </td>
                  <td>{item.client_mobile || 'N/A'}</td>
                  <td>
                    <span className={`status-badge status-${item.status}`}>
                      {item.status}
                    </span>
                  </td>
                  <td>{new Date(item.created_at).toLocaleDateString()}</td>
                  <td>
                    <button
                      onClick={() => navigate(`/admin/inspections/${item.id}`)}
                      className="btn btn-secondary"
                      style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
              {inspections.length === 0 && (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                    No field inspection reports found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
