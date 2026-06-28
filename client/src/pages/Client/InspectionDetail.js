import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import axios from 'axios';
import { ArrowLeft, FileDown, Calendar, HardHat, ShieldCheck, MapPin, AlertCircle } from 'lucide-react';

const InspectionDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [inspection, setInspection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const fetchInspection = async () => {
      try {
        const res = await api.get(`/client/inspections/${id}`);
        if (res.success) {
          setInspection(res.data);
        }
      } catch (err) {
        setError(err.message || 'Failed to retrieve report details or unauthorized access.');
      } finally {
        setLoading(false);
      }
    };

    fetchInspection();
  }, [id]);

  const getImageUrl = (filePath) => {
    if (!filePath) return '';
    if (filePath.startsWith('http://') || filePath.startsWith('https://')) {
      return filePath;
    }
    if (window.location.port === '3000') {
      return `http://${window.location.hostname}:5001${filePath}`;
    }
    return filePath;
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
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
      setError('Failed to download PDF report. Ensure backend is running.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return <div className="loading-container">Loading report details...</div>;
  }

  if (error && !inspection) {
    return (
      <div className="main-content">
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
        <button onClick={() => navigate('/dashboard')} className="btn btn-secondary">
          <ArrowLeft size={16} /> Back to Dashboard
        </button>
      </div>
    );
  }

  const slides = inspection.template_slides || [];
  const formData = inspection.form_data || {};
  const images = inspection.images || [];

  return (
    <div className="main-content">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <button onClick={() => navigate('/dashboard')} className="btn btn-secondary" style={{ display: 'flex', gap: '0.25rem' }}>
          <ArrowLeft size={16} /> Back to Reports
        </button>
        <button onClick={handleDownloadPdf} className="btn btn-primary" style={{ display: 'flex', gap: '0.25rem' }} disabled={downloading}>
          <FileDown size={16} /> {downloading ? 'Downloading...' : 'Download PDF Report'}
        </button>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Report Header Metadata Card */}
      <div className="glass-card" style={{ marginBottom: '2.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.8rem', fontFamily: 'var(--font-title)' }}>Inspection Report #{inspection.id}</h2>
            <span style={{ fontSize: '0.95rem', color: 'var(--text-muted)' }}>Type: <strong>{inspection.template_name}</strong></span>
          </div>
          <span className="status-badge status-submitted" style={{ padding: '0.4rem 1rem', fontSize: '0.9rem' }}>
            Submitted
          </span>
        </div>

        <div className="detail-header-grid">
          <div className="detail-block">
            <h4><HardHat size={14} style={{ marginRight: '0.2rem', verticalAlign: 'middle' }} /> Conducted By</h4>
            <p>{inspection.engineer_name}</p>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Engineer ID: {inspection.engineer_custom_id}</span>
          </div>

          <div className="detail-block">
            <h4><Calendar size={14} style={{ marginRight: '0.2rem', verticalAlign: 'middle' }} /> Inspection Date</h4>
            <p>{inspection.submitted_at ? new Date(inspection.submitted_at).toLocaleDateString() : 'N/A'}</p>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Time: {inspection.submitted_at ? new Date(inspection.submitted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'N/A'}</span>
          </div>
        </div>
      </div>

      {/* Slide Steps Responses */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        <h3 style={{ fontSize: '1.4rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', color: 'var(--text-muted)' }}>Inspection Observations</h3>
        
        {slides.map((slide, slideIdx) => {
          const slideId = `slide_${slideIdx}`;
          const slideAnswers = formData[slideId] || {};
          const slideFields = slide.fields || [];

          // Filters images for this slide
          const slideImages = images.filter(img => img.slide_index === slideIdx);
          const beforeImages = slideImages.filter(img => img.type === 'before');
          const afterImages = slideImages.filter(img => img.type === 'after');
          const regularImages = slideImages.filter(img => img.type === 'regular');

          const hasFormData = slideFields.some(f => f.type !== 'before_after');

          return (
            <div key={slideIdx} className="glass-card" style={{ padding: '1.5rem' }}>
              <h4 style={{ fontSize: '1.2rem', color: 'var(--color-primary)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ShieldCheck size={20} /> Step {slideIdx + 1}: {slide.title}
              </h4>

              {/* Text Fields Grid */}
              {hasFormData && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem', marginBottom: '1.5rem' }}>
                  {slideFields.map((field) => {
                    if (field.type === 'before_after') return null;
                    const answer = slideAnswers[field.id] !== undefined ? slideAnswers[field.id] : 'N/A';
                    return (
                      <div key={field.id} style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', padding: '1rem', borderRadius: 'var(--radius-sm)' }}>
                        <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 500 }}>{field.label}</span>
                        <p style={{ fontSize: '1.05rem', fontWeight: 600, marginTop: '0.2rem' }}>{answer}</p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Before/After side-by-side view */}
              {Math.max(beforeImages.length, afterImages.length) > 0 && (
                <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem' }}>
                  <h5 style={{ fontSize: '0.9rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '1rem' }}>Before / After Comparison</h5>
                  {Array.from({ length: Math.max(beforeImages.length, afterImages.length) }).map((_, idx) => {
                    const beforeImg = beforeImages[idx];
                    const afterImg = afterImages[idx];
                    return (
                      <div key={idx} className="before-after-grid" style={{ marginBottom: '1rem' }}>
                        {/* Before Side */}
                        <div className="image-preview-container">
                          <span className="image-badge" style={{ background: 'var(--color-danger)' }}>Before</span>
                          {beforeImg ? (
                            <>
                              <img src={getImageUrl(beforeImg.file_path)} alt="Before" className="image-preview" />
                              <div className="gps-metadata">
                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}><MapPin size={10} /> {beforeImg.gps_lat}, {beforeImg.gps_lng}</span>
                                <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{beforeImg.address || 'Address unresolved'}</span>
                              </div>
                            </>
                          ) : (
                            <div style={{ display: 'flex', height: '200px', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', background: '#181f2f' }}>
                              No before image uploaded
                            </div>
                          )}
                        </div>

                        {/* After Side */}
                        <div className="image-preview-container">
                          <span className="image-badge" style={{ background: 'var(--color-success)' }}>After</span>
                          {afterImg ? (
                            <>
                              <img src={getImageUrl(afterImg.file_path)} alt="After" className="image-preview" />
                              <div className="gps-metadata">
                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}><MapPin size={10} /> {afterImg.gps_lat}, {afterImg.gps_lng}</span>
                                <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{afterImg.address || 'Address unresolved'}</span>
                              </div>
                            </>
                          ) : (
                            <div style={{ display: 'flex', height: '200px', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', background: '#181f2f' }}>
                              No after image uploaded
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Regular photos view */}
              {regularImages.length > 0 && (
                <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem' }}>
                  <h5 style={{ fontSize: '0.9rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '1rem' }}>Uploaded Photos</h5>
                  <div className="before-after-grid">
                    {regularImages.map((img, idx) => (
                      <div key={idx} className="image-preview-container">
                        <img src={getImageUrl(img.file_path)} alt="Inspection regular capture" className="image-preview" />
                        <div className="gps-metadata">
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}><MapPin size={10} /> {img.gps_lat}, {img.gps_lng}</span>
                          <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{img.address || 'Address unresolved'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default InspectionDetail;
