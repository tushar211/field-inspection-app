import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import axios from 'axios';
import { ClipboardList, Filter, FileDown, Search, Eye, AlertCircle } from 'lucide-react';

const Inspections = () => {
  const navigate = useNavigate();
  const [inspections, setInspections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);

  // Filters
  const [status, setStatus] = useState('');
  const [engineerQuery, setEngineerQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchInspections = async () => {
    try {
      setLoading(true);
      // Query parameters
      const params = {};
      if (status) params.status = status;
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;

      const res = await api.get('/admin/inspections', { params });
      if (res.success) {
        let filtered = res.data;
        if (engineerQuery.trim()) {
          const q = engineerQuery.toLowerCase();
          filtered = filtered.filter(
            item => 
              item.engineer_name.toLowerCase().includes(q) || 
              item.engineer_custom_id.toLowerCase().includes(q)
          );
        }
        setInspections(filtered);
      }
    } catch (err) {
      setError(err.message || 'Failed to fetch inspections.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInspections();
    // eslint-disable-next-line
  }, [status, startDate, endDate]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchInspections();
  };

  // Robust PDF download using Axios blob response
  const handleDownloadPdf = async (id) => {
    setDownloadingId(id);
    setError('');
    try {
      const apiUrlBase = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
      const response = await axios.get(`${apiUrlBase}/admin/inspections/${id}/pdf`, {
        withCredentials: true,
        responseType: 'blob'
      });
      
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', `FIMS_Inspection_Report_${id}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error(err);
      setError('Failed to download PDF report. Ensure backend is running and PDF exists.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="main-content">
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '2.5rem', fontWeight: 800, fontFamily: 'var(--font-title)' }}>Inspection Reports</h1>
        <p style={{ color: 'var(--text-muted)' }}>Browse, filter, and download reports for all submitted field inspections</p>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Filters bar */}
      <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem', alignItems: 'end' }}>
          
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Search Engineer</label>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}>
                <Search size={16} />
              </span>
              <input
                type="text"
                className="form-input"
                placeholder="Name or ID..."
                value={engineerQuery}
                onChange={(e) => setEngineerQuery(e.target.value)}
                style={{ paddingLeft: '32px' }}
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Status</label>
            <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="draft">Draft (In Progress)</option>
              <option value="submitted">Submitted (Finalized)</option>
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Start Date</label>
            <input type="date" className="form-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">End Date</label>
            <input type="date" className="form-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>

          <button type="submit" className="btn btn-primary" style={{ height: '42px', display: 'flex', gap: '0.25rem' }}>
            <Filter size={16} /> Apply Filters
          </button>
        </form>
      </div>

      {loading ? (
        <div className="loading-container">Loading inspections matching filter...</div>
      ) : (
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Report ID</th>
                <th>Template</th>
                <th>Engineer Name & ID</th>
                <th>Client Name & Phone</th>
                <th>Status</th>
                <th>Submitted Date</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {inspections.map((item) => (
                <tr key={item.id}>
                  <td style={{ fontWeight: 600 }}>#{item.id}</td>
                  <td>{item.template_name || 'Template Deleted'}</td>
                  <td>
                    <div style={{ fontWeight: 500 }}>{item.engineer_name}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>ID: {item.engineer_custom_id}</div>
                  </td>
                  <td>
                    <div>{item.client_name || 'N/A'}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{item.client_mobile || 'N/A'}</div>
                  </td>
                  <td>
                    <span className={`status-badge status-${item.status}`}>
                      {item.status}
                    </span>
                  </td>
                  <td>
                    {item.submitted_at 
                      ? new Date(item.submitted_at).toLocaleDateString() + ' ' + new Date(item.submitted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : 'Not Submitted (Draft)'}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                      <button
                        onClick={() => navigate(`/admin/inspections/${item.id}`)}
                        className="btn btn-secondary"
                        style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                        title="View Full Report Details"
                      >
                        <Eye size={14} /> View
                      </button>
                      
                      {item.status === 'submitted' && (
                        <button
                          onClick={() => handleDownloadPdf(item.id)}
                          className="btn btn-success"
                          style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                          disabled={downloadingId === item.id}
                        >
                          <FileDown size={14} /> {downloadingId === item.id ? 'Saving...' : 'PDF'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {inspections.length === 0 && (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '3rem' }}>
                    <ClipboardList size={32} style={{ opacity: 0.3, marginBottom: '0.5rem' }} />
                    <p>No field inspections matching criteria found.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Inspections;
