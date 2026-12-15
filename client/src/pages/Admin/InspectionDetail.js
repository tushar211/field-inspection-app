import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api, { getApiUrl, getAssetUrl } from '../../services/api';
import axios from 'axios';
import { ArrowLeft, FileDown, Calendar, HardHat, ShieldCheck, AlertCircle, Sparkles } from 'lucide-react';
import SlideComments from '../../components/SlideComments';

const InspectionDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [inspection, setInspection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exportingType, setExportingType] = useState(null); // 'pdf' or 'pptx'

  useEffect(() => {
    const fetchInspection = async () => {
      try {
        const res = await api.get(`/admin/inspections/${id}`);
        if (res.success) {
          setInspection(res.data);
        }
      } catch (err) {
        setError(err.message || 'Failed to retrieve site report details.');
      } finally {
        setLoading(false);
      }
    };

    fetchInspection();
  }, [id]);

  const getImageUrl = (filePath) => getAssetUrl(filePath);

  const getSiteName = () => {
    if (!inspection) return 'Site Report';
    try {
      const data = typeof inspection.form_data === 'string' ? JSON.parse(inspection.form_data) : inspection.form_data;
      return data.siteName || `Site #${inspection.id}`;
    } catch (e) {
      return `Site #${inspection.id}`;
    }
  };

  const getSlides = () => {
    if (!inspection) return [];
    try {
      const data = typeof inspection.form_data === 'string' ? JSON.parse(inspection.form_data) : inspection.form_data;
      return data.slides || [];
    } catch (e) {
      return [];
    }
  };

  const handleDownloadPdf = async () => {
    setExportingType('pdf');
    setError('');
    const siteName = getSiteName();
    try {
      const apiUrlBase = getApiUrl();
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
      setError('Failed to download PDF report. Ensure backend is running.');
    } finally {
      setExportingType(null);
    }
  };

  const handleDownloadPptx = async () => {
    setExportingType('pptx');
    setError('');
    const siteName = getSiteName();
    try {
      const apiUrlBase = getApiUrl();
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
      setError('Failed to download PowerPoint slides. Ensure backend is running.');
    } finally {
      setExportingType(null);
    }
  };

  if (loading) {
    return <div className="loading-container">Loading site report details...</div>;
  }

  if (error && !inspection) {
    return (
      <div className="main-content">
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
        <button onClick={() => navigate('/admin/dashboard')} className="btn btn-secondary">
          <ArrowLeft size={16} /> Back to Dashboard
        </button>
      </div>
    );
  }

  const slides = getSlides();
  const siteName = getSiteName();

  return (
    <div className="main-content">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <button onClick={() => navigate(-1)} className="btn btn-secondary" style={{ display: 'flex', gap: '0.25rem' }}>
          <ArrowLeft size={16} /> Back
        </button>
        
        {inspection.status === 'submitted' && (
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button onClick={handleDownloadPdf} className="btn btn-secondary" style={{ display: 'flex', gap: '0.25rem', fontSize: '0.85rem' }} disabled={exportingType !== null}>
              <FileDown size={15} /> {exportingType === 'pdf' ? 'Downloading...' : 'PDF'}
            </button>
            <button onClick={handleDownloadPptx} className="btn btn-primary" style={{ display: 'flex', gap: '0.25rem', fontSize: '0.85rem' }} disabled={exportingType !== null}>
              <Sparkles size={15} /> {exportingType === 'pptx' ? 'Downloading...' : 'PPTX'}
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Report Header Metadata Card */}
      <div className="glass-card" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <h2 style={{ fontSize: '1.4rem', fontFamily: 'var(--font-title)' }}>{siteName}</h2>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Report ID: <strong>#{inspection.id}</strong></span>
          </div>
          <span className={`status-badge status-${inspection.status}`} style={{ padding: '0.35rem 0.8rem', fontSize: '0.82rem' }}>
            {inspection.status.toUpperCase()}
          </span>
        </div>

        <div className="detail-header-grid">
          <div className="detail-block">
            <h4><HardHat size={14} style={{ marginRight: '0.2rem', verticalAlign: 'middle' }} /> Field Engineer</h4>
            <p>{inspection.engineer_name || 'N/A'}</p>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ID: {inspection.engineer_custom_id || 'N/A'}</span>
          </div>

          <div className="detail-block">
            <h4><Calendar size={14} style={{ marginRight: '0.2rem', verticalAlign: 'middle' }} /> Timestamps</h4>
            <div style={{ fontSize: '0.85rem' }}>
              Created: {new Date(inspection.created_at).toLocaleString()}<br />
              Submitted: {inspection.submitted_at ? new Date(inspection.submitted_at).toLocaleString() : 'N/A'}
            </div>
          </div>
        </div>
      </div>

      {/* Slides Read-Only Review */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        <h3 style={{ fontSize: '1.4rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', color: 'var(--text-muted)' }}>Site Slides Review</h3>
        
        {slides.map((slide, slideIdx) => (
          <div key={slide.id || slideIdx} className="glass-card">
            <h4 style={{ fontSize: '1.15rem', color: 'var(--color-primary)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
              <ShieldCheck size={20} /> Slide {slideIdx + 1}: {slide.title || 'Slide Title'}
              <span style={{ marginLeft: 'auto', fontSize: '0.75rem', padding: '0.1rem 0.5rem', borderRadius: '4px', background: 'rgba(255,255,255,0.05)', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                {slide.layout.replace(/_/g, ' ')}
              </span>
            </h4>

            {/* Layout 1: Only Title */}
            {slide.layout === 'only_title' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', padding: '1.25rem', borderRadius: 'var(--radius-sm)', width: '100%', maxWidth: '520px', margin: '0 auto', textAlign: 'center' }}>
                <h3 style={{ fontSize: '1.8rem', color: 'var(--color-secondary)' }}>{slide.title || 'Presentation'}</h3>
                <div>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Name Of Building</span>
                  <p style={{ fontSize: '1.1rem', fontWeight: 600 }}>{slide.building_name || 'N/A'}</p>
                </div>
                <div>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Name Of Work</span>
                  <p style={{ fontSize: '1.1rem', fontWeight: 600 }}>{slide.work_name || 'N/A'}</p>
                </div>
              </div>
            )}

            {/* Layout 2: Title + 1 Image */}
            {slide.layout === 'title_one_image' && (
              <div style={{ display: 'flex', justifyContent: 'center', marginTop: '1rem' }}>
                {slide.image_1 ? (
                  <div className="portrait-image-wrapper">
                    <img src={getImageUrl(slide.image_1)} alt={slide.title} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  </div>
                ) : (
                  <div style={{ padding: '2rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>No photo uploaded.</div>
                )}
              </div>
            )}

            {/* Layout 3: Title + 2 Images */}
            {slide.layout === 'title_two_images' && (
              <div className="two-image-grid">
                <div className="image-preview-container">
                  {slide.image_1 ? (
                    <img src={getImageUrl(slide.image_1)} alt="Left Side" className="image-preview" style={{ maxHeight: '180px', objectFit: 'contain' }} />
                  ) : (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontStyle: 'italic' }}>No left photo.</div>
                  )}
                </div>
                <div className="image-preview-container">
                  {slide.image_2 ? (
                    <img src={getImageUrl(slide.image_2)} alt="Right Side" className="image-preview" style={{ maxHeight: '180px', objectFit: 'contain' }} />
                  ) : (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontStyle: 'italic' }}>No right photo.</div>
                  )}
                </div>
              </div>
            )}

            {/* Layout 5: Title + 3 Images */}
            {slide.layout === 'title_three_images' && (
              <div className="three-image-grid">
                <div className="image-preview-container">
                  {slide.image_1 ? (
                    <img src={getImageUrl(slide.image_1)} alt="Left Side" className="image-preview" style={{ maxHeight: '140px', objectFit: 'contain' }} />
                  ) : (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontStyle: 'italic' }}>No left photo.</div>
                  )}
                </div>
                <div className="image-preview-container">
                  {slide.image_2 ? (
                    <img src={getImageUrl(slide.image_2)} alt="Middle" className="image-preview" style={{ maxHeight: '140px', objectFit: 'contain' }} />
                  ) : (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontStyle: 'italic' }}>No middle photo.</div>
                  )}
                </div>
                <div className="image-preview-container">
                  {slide.image_3 ? (
                    <img src={getImageUrl(slide.image_3)} alt="Right Side" className="image-preview" style={{ maxHeight: '140px', objectFit: 'contain' }} />
                  ) : (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontStyle: 'italic' }}>No right photo.</div>
                  )}
                </div>
              </div>
            )}

            {/* Layout 4: Before / After */}
            {slide.layout === 'title_before_after' && (
              <div className="two-image-grid">
                <div className="image-preview-container" style={{ position: 'relative' }}>
                  <span className="image-badge" style={{ background: 'var(--color-danger)' }}>Before</span>
                  {slide.image_1 ? (
                    <img src={getImageUrl(slide.image_1)} alt="Before" className="image-preview" style={{ maxHeight: '180px', objectFit: 'contain' }} />
                  ) : (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontStyle: 'italic' }}>No before photo.</div>
                  )}
                </div>
                <div className="image-preview-container" style={{ position: 'relative' }}>
                  <span className="image-badge" style={{ background: 'var(--color-success)' }}>After</span>
                  {slide.image_2 ? (
                    <img src={getImageUrl(slide.image_2)} alt="After" className="image-preview" style={{ maxHeight: '180px', objectFit: 'contain' }} />
                  ) : (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontStyle: 'italic' }}>No after photo.</div>
                  )}
                </div>
              </div>
            )}
            {/* Slide comments and notes section */}
            <SlideComments inspectionId={id} slideIndex={slideIdx} />
          </div>
        ))}

        {slides.length === 0 && (
          <div style={{ padding: '3rem', textAlign: 'center', background: 'rgba(255,255,255,0.01)', border: '1px dashed var(--border-color)', borderRadius: 'var(--radius-sm)' }}>
            <p style={{ color: 'var(--text-muted)' }}>No slides have been created for this site report.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default InspectionDetail;
