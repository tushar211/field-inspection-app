import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import axios from 'axios';
import { ClipboardList, Filter, FileDown, Search, Eye, AlertCircle, Sparkles } from 'lucide-react';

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
              (item.engineer_name && item.engineer_name.toLowerCase().includes(q)) || 
              (item.engineer_custom_id && item.engineer_custom_id.toLowerCase().includes(q))
          );
        }
        setInspections(filtered);
      }
    } catch (err) {
      setError(err.message || 'Failed to fetch site reports.');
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

  // PDF download
  const handleDownloadPdf = async (id, siteName) => {
    setDownloadingId(`pdf-${id}`);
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
      link.setAttribute('download', `${siteName.replace(/\s+/g, '_')}_Report.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error(err);
      setError('Failed to download PDF report.');
    } finally {
      setDownloadingId(null);
    }
  };

  // PowerPoint download
  const handleDownloadPptx = async (id, siteName) => {
    setDownloadingId(`pptx-${id}`);
    setError('');
    try {
      const apiUrlBase = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
      const response = await axios.get(`${apiUrlBase}/admin/inspections/${id}/pptx`, {
        withCredentials: true,
        responseType: 'blob'
      });
      
      const blob = new Blob([response.data], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', `${siteName.replace(/\s+/g, '_')}_Slides.pptx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error(err);
      setError('Failed to download PowerPoint slides.');
    } finally {
      setDownloadingId(null);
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

  return (
    <div className="main-content">
      <div style={{ marginBottom: '1.5rem' }}>
        <h1 className="page-title">Site Inspection Reports</h1>
        <p className="page-subtitle">Browse, filter, and export field site audit reports</p>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Filters bar */}
      <div className="glass-card" style={{ padding: '1rem', marginBottom: '1.5rem' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Engineer</label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}>
                  <Search size={14} />
                </span>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Name or ID..."
                  value={engineerQuery}
                  onChange={(e) => setEngineerQuery(e.target.value)}
                  style={{ paddingLeft: '30px' }}
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Status</label>
              <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="draft">Draft</option>
                <option value="submitted">Submitted</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">From Date</label>
              <input type="date" className="form-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">To Date</label>
              <input type="date" className="form-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ height: '42px', width: '100%' }}>
            <Filter size={15} /> Apply Filters
          </button>
        </form>
      </div>

      {loading ? (
        <div className="loading-container">Loading reports matching filter...</div>
      ) : (
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Site Name</th>
                <th>Engineer</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {inspections.map((item) => {
                const siteName = getSiteName(item);
                return (
                  <tr key={item.id}>
                    <td style={{ fontWeight: 600 }}>#{item.id}</td>
                    <td style={{ fontWeight: 500 }}>{siteName}</td>
                    <td>
                      <div style={{ fontWeight: 500, fontSize: '0.88rem' }}>{item.engineer_name || 'N/A'}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>{item.engineer_custom_id || ''}</div>
                    </td>
                    <td>
                      <span className={`status-badge status-${item.status}`}>
                        {item.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        <button
                          onClick={() => navigate(`/admin/inspections/${item.id}`)}
                          className="btn btn-secondary"
                          style={{ padding: '0.35rem 0.6rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                          title="View Full Report Details"
                        >
                          <Eye size={13} /> View
                        </button>
                        
                        {item.status === 'submitted' && (
                          <>
                            <button
                              onClick={() => handleDownloadPdf(item.id, siteName)}
                              className="btn btn-success"
                              style={{ padding: '0.35rem 0.6rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                              disabled={downloadingId === `pdf-${item.id}`}
                            >
                              <FileDown size={13} /> {downloadingId === `pdf-${item.id}` ? '...' : 'PDF'}
                            </button>
                            <button
                              onClick={() => handleDownloadPptx(item.id, siteName)}
                              className="btn btn-primary"
                              style={{ padding: '0.35rem 0.6rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                              disabled={downloadingId === `pptx-${item.id}`}
                            >
                              <Sparkles size={13} /> {downloadingId === `pptx-${item.id}` ? '...' : 'PPTX'}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {inspections.length === 0 && (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '3rem' }}>
                    <ClipboardList size={28} style={{ opacity: 0.3, marginBottom: '0.5rem' }} />
                    <p>No site reports matching criteria found.</p>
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
