import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import axios from 'axios';
import { ClipboardList, FileDown, Eye, AlertCircle } from 'lucide-react';

const Dashboard = () => {
  const navigate = useNavigate();
  const [inspections, setInspections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);

  useEffect(() => {
    const fetchClientInspections = async () => {
      try {
        const res = await api.get('/client/inspections');
        if (res.success) {
          setInspections(res.data);
        }
      } catch (err) {
        setError(err.message || 'Failed to retrieve your inspection reports.');
      } finally {
        setLoading(false);
      }
    };

    fetchClientInspections();
  }, []);

  const handleDownloadPdf = async (id) => {
    setDownloadingId(id);
    setError('');
    try {
      const apiUrlBase = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
      const response = await axios.get(`${apiUrlBase}/client/inspections/${id}/pdf`, {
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
      setError('Failed to download PDF report. Ensure backend server is running.');
    } finally {
      setDownloadingId(null);
    }
  };

  if (loading) {
    return <div className="loading-container">Loading your inspection logs...</div>;
  }

  return (
    <div className="main-content">
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '2.5rem', fontWeight: 800, fontFamily: 'var(--font-title)' }}>My Inspections</h1>
        <p style={{ color: 'var(--text-muted)' }}>View and download PDF reports of inspections conducted for your premises</p>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="table-container">
        <table className="custom-table">
          <thead>
            <tr>
              <th>Report ID</th>
              <th>Inspection Type</th>
              <th>Assigned Engineer</th>
              <th>Status</th>
              <th>Finalized Date</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {inspections.map((item) => (
              <tr key={item.id}>
                <td style={{ fontWeight: 600 }}>#{item.id}</td>
                <td>{item.template_name || 'Standard Inspection'}</td>
                <td>{item.engineer_name} (ID: {item.engineer_custom_id})</td>
                <td>
                  <span className="status-badge status-submitted">
                    {item.status}
                  </span>
                </td>
                <td>
                  {item.submitted_at 
                    ? new Date(item.submitted_at).toLocaleDateString() + ' ' + new Date(item.submitted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : 'N/A'}
                </td>
                <td style={{ textAlign: 'right' }}>
                  <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                    <button
                      onClick={() => navigate(`/inspections/${item.id}`)}
                      className="btn btn-secondary"
                      style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                    >
                      <Eye size={14} /> View Report
                    </button>
                    <button
                      onClick={() => handleDownloadPdf(item.id)}
                      className="btn btn-success"
                      style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                      disabled={downloadingId === item.id}
                    >
                      <FileDown size={14} /> {downloadingId === item.id ? 'Downloading...' : 'PDF'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {inspections.length === 0 && (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '3rem' }}>
                  <ClipboardList size={32} style={{ opacity: 0.3, marginBottom: '0.5rem' }} />
                  <p>No finalized inspection reports assigned to this mobile account.</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Dashboard;
