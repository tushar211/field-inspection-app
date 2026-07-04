import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../services/api';
import { ClipboardList, Users, CheckCircle, Clock, AlertTriangle } from 'lucide-react';

const Dashboard = () => {
  const navigate = useNavigate();
  const [inspections, setInspections] = useState([]);
  const [engineersCount, setEngineersCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [inspectionsRes, engineersRes] = await Promise.all([
          api.get('/admin/inspections'),
          api.get('/admin/engineers')
        ]);

        if (inspectionsRes.success) setInspections(inspectionsRes.data);
        if (engineersRes.success) setEngineersCount(engineersRes.data.length);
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

  const getSiteName = (item) => {
    try {
      const data = typeof item.form_data === 'string' ? JSON.parse(item.form_data) : item.form_data;
      return data.siteName || `Site #${item.id}`;
    } catch (e) {
      return `Site #${item.id}`;
    }
  };

  if (loading) {
    return <div className="loading-container">Loading analytics dashboard...</div>;
  }

  return (
    <div className="main-content">
      <div style={{ marginBottom: '1.5rem' }}>
        <h1 className="page-title">Admin Dashboard</h1>
        <p className="page-subtitle">Real-time overview of field engineers and active site inspection reports</p>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Analytics Grid */}
      <div className="dashboard-grid">
        <div className="glass-card analytics-card">
          <div className="analytics-info">
            <h3>Total Site Reports</h3>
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
            <h3>Registered Engineers</h3>
            <span className="analytics-value" style={{ color: 'var(--color-secondary)' }}>{engineersCount}</span>
          </div>
          <div className="analytics-icon" style={{ color: 'var(--color-secondary)' }}>
            <Users size={28} />
          </div>
        </div>
      </div>

      {/* Recent Inspections Table */}
      <div style={{ marginTop: '1.5rem' }}>
        <div className="header-actions">
          <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>Recent Activities</h2>
          <Link to="/admin/inspections" className="btn btn-secondary" style={{ fontSize: '0.85rem', padding: '0.4rem 0.8rem' }}>
            View All Reports
          </Link>
        </div>

        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Site Name</th>
                <th>Engineer</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {inspections.slice(0, 5).map((item) => (
                <tr key={item.id}>
                  <td style={{ fontWeight: 600 }}>#{item.id}</td>
                  <td style={{ fontWeight: 500 }}>{getSiteName(item)}</td>
                  <td>
                    <div style={{ fontWeight: 500 }}>{item.engineer_name || 'N/A'}</div>
                  </td>
                  <td>
                    <span className={`status-badge status-${item.status}`}>
                      {item.status}
                    </span>
                  </td>
                  <td>
                    <button
                      onClick={() => navigate(`/admin/inspections/${item.id}`)}
                      className="btn btn-secondary"
                      style={{ padding: '0.35rem 0.6rem', fontSize: '0.8rem' }}
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
              {inspections.length === 0 && (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                    No field reports found.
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
