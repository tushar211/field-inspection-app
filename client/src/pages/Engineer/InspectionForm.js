import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { ArrowLeft, ArrowRight, Save, CheckCircle, MapPin, Upload, FileImage, ShieldCheck, AlertCircle } from 'lucide-react';

const InspectionForm = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [inspection, setInspection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form answers and steps
  const [activeStep, setActiveStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [imagesList, setImagesList] = useState([]);

  // Client Details editing support
  const [clientMobile, setClientMobile] = useState('');
  const [clientName, setClientName] = useState('');

  // GPS coordinates state
  const [gps, setGps] = useState({ lat: null, lng: null });
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('Not Captured');

  // Loading states for actions
  const [savingDraft, setSavingDraft] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(null); // stores field name/type of image currently uploading

  useEffect(() => {
    const fetchInspection = async () => {
      try {
        const res = await api.get(`/engineer/inspections/${id}`);
        if (res.success) {
          setInspection(res.data);
          setClientMobile(res.data.client_mobile || '');
          setClientName(res.data.client_name || '');
          setAnswers(res.data.form_data || {});
          setImagesList(res.data.images || []);
        }
      } catch (err) {
        setError(err.message || 'Failed to load inspection draft.');
      } finally {
        setLoading(false);
      }
    };

    fetchInspection();
    autoCaptureLocation();
    // eslint-disable-next-line
  }, [id]);

  // Try to capture location automatically on load
  const autoCaptureLocation = () => {
    if (navigator.geolocation) {
      setGpsLoading(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setGps({
            lat: position.coords.latitude,
            longitude: position.coords.longitude // Wait, it should be position.coords.longitude
          });
          // Fix property mapping
          setGps({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
          setGpsStatus('GPS Ready');
          setGpsLoading(false);
        },
        (err) => {
          console.warn('Auto location capture failed', err);
          setGpsStatus('Permission Denied (Click manual check)');
          setGpsLoading(false);
        },
        { enableHighAccuracy: true, timeout: 5000 }
      );
    }
  };

  const manualCaptureLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setGpsLoading(true);
    setGpsStatus('Capturing Coordinates...');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGps({
          lat: position.coords.latitude,
          lng: position.coords.longitude
        });
        setGpsStatus('GPS Ready');
        setGpsLoading(false);
      },
      (err) => {
        console.error('Manual location capture failed', err);
        alert('Failed to capture location. Please check browser location permissions.');
        setGpsStatus('GPS Failed');
        setGpsLoading(false);
      },
      { enableHighAccuracy: true }
    );
  };

  const handleInputChange = (fieldId, value) => {
    const slideKey = `slide_${activeStep}`;
    setAnswers(prev => ({
      ...prev,
      [slideKey]: {
        ...prev[slideKey],
        [fieldId]: value
      }
    }));
  };

  // Upload image logic
  const handleImageUpload = async (e, type, slideIdx) => {
    const file = e.target.files[0];
    if (!file) return;

    // Check size limit: 10MB
    if (file.size > 10 * 1024 * 1024) {
      alert('Image size exceeds the 10MB limit.');
      return;
    }

    const uniqueUploadKey = `${type}-${slideIdx}`;
    setUploadingImage(uniqueUploadKey);
    setError('');

    // Ensure GPS coordinates are fresh or fall back to captured coordinates
    let currentLat = gps.lat;
    let currentLng = gps.lng;

    // Build Form Data payload
    const formData = new FormData();
    formData.append('image', file);
    formData.append('slide_index', slideIdx);
    formData.append('type', type);
    if (currentLat && currentLng) {
      formData.append('gps_lat', currentLat);
      formData.append('gps_lng', currentLng);
    }

    try {
      const response = await api.post(`/engineer/inspections/${id}/images`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      if (response.success) {
        setImagesList(prev => [...prev, response.data]);
        setSuccess('Photo uploaded and coordinates geocoded successfully!');
        setTimeout(() => setSuccess(''), 3000);
      }
    } catch (err) {
      setError(err.message || 'Failed to upload photo.');
    } finally {
      setUploadingImage(null);
      // Reset input element
      e.target.value = '';
    }
  };

  // Save draft details (Text responses)
  const saveDraft = async (showNotification = false) => {
    setSavingDraft(true);
    setError('');
    if (showNotification) setSuccess('');

    try {
      const res = await api.put(`/engineer/inspections/${id}`, {
        form_data: answers,
        client_mobile: clientMobile,
        client_name: clientName
      });

      if (res.success && showNotification) {
        setSuccess('Inspection draft progress saved successfully!');
        setTimeout(() => setSuccess(''), 3000);
      }
      return true;
    } catch (err) {
      setError(err.message || 'Failed to save progress.');
      return false;
    } finally {
      setSavingDraft(false);
    }
  };

  // Navigations between steps
  const handleNextStep = async () => {
    // Auto-save progress when moving forward
    const saved = await saveDraft(false);
    if (saved) {
      setActiveStep(prev => prev + 1);
      // Re-trigger auto GPS grab
      autoCaptureLocation();
    }
  };

  const handlePrevStep = () => {
    setActiveStep(prev => prev - 1);
  };

  // Final Submit
  const handleSubmitInspection = async () => {
    if (!window.confirm('Are you sure you want to finalize this inspection? Once submitted, it cannot be edited.')) {
      return;
    }

    setSubmittingReport(true);
    setError('');

    try {
      // First save standard draft entries
      const saved = await saveDraft(false);
      if (!saved) {
        setSubmittingReport(false);
        return;
      }

      // Submit report
      const res = await api.post(`/engineer/inspections/${id}/submit`, {
        form_data: answers
      });

      if (res.success) {
        alert('Inspection report submitted and finalized! PDF report is now generated.');
        navigate('/engineer/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Failed to submit finalized report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  if (loading) {
    return <div className="loading-container">Loading slide-based assessment layout...</div>;
  }

  if (error && !inspection) {
    return (
      <div className="main-content">
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
        <button onClick={() => navigate('/engineer/dashboard')} className="btn btn-secondary">
          <ArrowLeft size={16} /> Back to Portal
        </button>
      </div>
    );
  }

  const slides = inspection.template_slides || [];
  const activeSlide = slides[activeStep];
  const slideFields = activeSlide?.fields || [];
  const slideKey = `slide_${activeStep}`;
  const currentSlideAnswers = answers[slideKey] || {};

  // Filter photos matching current step
  const currentSlideImages = imagesList.filter(img => img.slide_index === activeStep);
  
  // Construct helper function to get image path for dev/production local static proxy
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

  return (
    <div className="main-content" style={{ maxWidth: '900px' }}>
      
      {/* Upper Navigation Back Button */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <button onClick={() => navigate('/engineer/dashboard')} className="btn btn-secondary" style={{ display: 'flex', gap: '0.25rem' }}>
          <ArrowLeft size={16} /> Quit Form
        </button>
        
        <button onClick={() => saveDraft(true)} className="btn btn-secondary" style={{ display: 'flex', gap: '0.25rem', borderColor: 'var(--color-primary)' }} disabled={savingDraft}>
          <Save size={16} /> {savingDraft ? 'Saving...' : 'Save Draft'}
        </button>
      </div>

      {success && (
        <div className="alert alert-success">
          <CheckCircle size={18} />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Slide nodes progress bar */}
      <div className="step-bar">
        <div className="step-progress-fill" style={{ width: `${(activeStep / (slides.length - 1)) * 100}%` }}></div>
        {slides.map((_, idx) => (
          <div
            key={idx}
            className={`step-node ${idx === activeStep ? 'active' : ''} ${idx < activeStep ? 'completed' : ''}`}
            onClick={() => {
              if (idx < activeStep) setActiveStep(idx);
            }}
            style={{ cursor: idx < activeStep ? 'pointer' : 'default' }}
            title={`Go to step ${idx + 1}`}
          >
            {idx + 1}
          </div>
        ))}
      </div>

      {/* Main Form container */}
      <div className="glass-card" style={{ padding: '2.5rem' }}>
        
        {/* Step Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem', marginBottom: '2rem' }}>
          <div>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: 'bold' }}>
              Step {activeStep + 1} of {slides.length}
            </span>
            <h2 style={{ fontSize: '1.8rem', fontFamily: 'var(--font-title)', color: 'var(--text-main)', marginTop: '0.25rem' }}>
              {activeSlide?.title}
            </h2>
          </div>

          {/* GPS Coordinates Display info */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <button
              type="button"
              onClick={manualCaptureLocation}
              className="btn btn-secondary"
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', display: 'flex', gap: '0.25rem' }}
              disabled={gpsLoading}
            >
              <MapPin size={12} style={{ color: gps.lat ? 'var(--color-success)' : 'inherit' }} />
              {gpsLoading ? 'Reading Location...' : 'Refresh GPS'}
            </button>
            <span style={{ fontSize: '0.7rem', color: gps.lat ? 'var(--color-success)' : 'var(--text-muted)', marginTop: '0.25rem', fontFamily: 'monospace' }}>
              {gpsStatus} {gps.lat && `(${gps.lat.toFixed(4)}, ${gps.lng.toFixed(4)})`}
            </span>
          </div>
        </div>

        {/* Dynamic Slide Fields */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          {/* Loop fields */}
          {slideFields.map(field => {
            const val = currentSlideAnswers[field.id] || '';

            if (field.type === 'text') {
              return (
                <div className="form-group" key={field.id}>
                  <label className="form-label" htmlFor={field.id}>{field.label}</label>
                  <input
                    id={field.id}
                    type="text"
                    className="form-input"
                    placeholder="Enter observation notes..."
                    value={val}
                    onChange={(e) => handleInputChange(field.id, e.target.value)}
                  />
                </div>
              );
            }

            if (field.type === 'dropdown') {
              const options = field.options ? field.options.split(',') : [];
              return (
                <div className="form-group" key={field.id}>
                  <label className="form-label" htmlFor={field.id}>{field.label}</label>
                  <select
                    id={field.id}
                    className="form-select"
                    value={val}
                    onChange={(e) => handleInputChange(field.id, e.target.value)}
                  >
                    <option value="">-- Choose Option --</option>
                    {options.map((opt, oIdx) => (
                      <option key={oIdx} value={opt.trim()}>{opt.trim()}</option>
                    ))}
                  </select>
                </div>
              );
            }

            // Slide layout before/after comparison
            if (field.type === 'before_after') {
              // Find uploaded photos of this type
              const beforeImg = currentSlideImages.find(img => img.type === 'before');
              const afterImg = currentSlideImages.find(img => img.type === 'after');

              return (
                <div key={field.id} style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '1.5rem', background: 'rgba(255,255,255,0.01)' }}>
                  <h4 style={{ fontSize: '1rem', color: 'var(--text-muted)', marginBottom: '1rem', textTransform: 'uppercase' }}>Before / After Comparison Check</h4>
                  <div className="before-after-grid">
                    
                    {/* Before Image Box */}
                    <div>
                      <div className="form-label" style={{ marginBottom: '0.5rem' }}>Before Photo</div>
                      {beforeImg ? (
                        <div className="image-preview-container">
                          <span className="image-badge" style={{ background: 'var(--color-danger)' }}>Before</span>
                          <img src={getImageUrl(beforeImg.file_path)} alt="Before" className="image-preview" />
                          <div className="gps-metadata">
                            <span><MapPin size={8} /> {beforeImg.gps_lat}, {beforeImg.gps_lng}</span>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{beforeImg.address}</span>
                          </div>
                        </div>
                      ) : (
                        <label className="upload-image-box">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleImageUpload(e, 'before', activeStep)}
                            style={{ display: 'none' }}
                            disabled={uploadingImage !== null}
                          />
                          <Upload size={24} style={{ color: 'var(--text-muted)', marginBottom: '0.5rem' }} />
                          <span style={{ fontSize: '0.85rem' }}>
                            {uploadingImage === `before-${activeStep}` ? 'Uploading...' : 'Upload BEFORE Photo'}
                          </span>
                        </label>
                      )}
                    </div>

                    {/* After Image Box */}
                    <div>
                      <div className="form-label" style={{ marginBottom: '0.5rem' }}>After Photo</div>
                      {afterImg ? (
                        <div className="image-preview-container">
                          <span className="image-badge" style={{ background: 'var(--color-success)' }}>After</span>
                          <img src={getImageUrl(afterImg.file_path)} alt="After" className="image-preview" />
                          <div className="gps-metadata">
                            <span><MapPin size={8} /> {afterImg.gps_lat}, {afterImg.gps_lng}</span>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{afterImg.address}</span>
                          </div>
                        </div>
                      ) : (
                        <label className="upload-image-box">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleImageUpload(e, 'after', activeStep)}
                            style={{ display: 'none' }}
                            disabled={uploadingImage !== null}
                          />
                          <Upload size={24} style={{ color: 'var(--text-muted)', marginBottom: '0.5rem' }} />
                          <span style={{ fontSize: '0.85rem' }}>
                            {uploadingImage === `after-${activeStep}` ? 'Uploading...' : 'Upload AFTER Photo'}
                          </span>
                        </label>
                      )}
                    </div>

                  </div>
                </div>
              );
            }

            // General image upload
            if (field.type === 'image_upload') {
              const regularImages = currentSlideImages.filter(img => img.type === 'regular');
              return (
                <div key={field.id} style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '1.5rem', background: 'rgba(255,255,255,0.01)' }}>
                  <h4 style={{ fontSize: '1rem', color: 'var(--text-muted)', marginBottom: '1rem', textTransform: 'uppercase' }}>Uploaded Inspection Photos</h4>
                  
                  <div className="before-after-grid" style={{ marginBottom: '1rem' }}>
                    {regularImages.map((img, idx) => (
                      <div key={idx} className="image-preview-container">
                        <img src={getImageUrl(img.file_path)} alt="Inspection regular" className="image-preview" />
                        <div className="gps-metadata">
                          <span><MapPin size={8} /> {img.gps_lat}, {img.gps_lng}</span>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{img.address}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <label className="upload-image-box" style={{ minHeight: '130px' }}>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUpload(e, 'regular', activeStep)}
                      style={{ display: 'none' }}
                      disabled={uploadingImage !== null}
                    />
                    <Upload size={24} style={{ color: 'var(--text-muted)', marginBottom: '0.5rem' }} />
                    <span style={{ fontSize: '0.85rem' }}>
                      {uploadingImage === `regular-${activeStep}` ? 'Uploading...' : 'Upload General Field Photo'}
                    </span>
                  </label>
                </div>
              );
            }

            return null;
          })}

        </div>

        {/* Client details verification panel on final slide */}
        {activeStep === slides.length - 1 && (
          <div style={{ marginTop: '2.5rem', borderTop: '1px solid var(--border-color)', paddingTop: '2rem' }}>
            <h4 style={{ fontSize: '1.2rem', marginBottom: '1rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ShieldCheck size={20} style={{ color: 'var(--color-success)' }} />
              Final Report Client Verification
            </h4>
            <div className="responsive-two-column-grid">
              <div className="form-group">
                <label className="form-label" htmlFor="client-mobile">Client Mobile (Assigned)</label>
                <input
                  id="client-mobile"
                  type="text"
                  className="form-input"
                  value={clientMobile}
                  onChange={(e) => setClientMobile(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="client-name">Client Name (Assigned)</label>
                <input
                  id="client-name"
                  type="text"
                  className="form-input"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                />
              </div>
            </div>
          </div>
        )}

        {/* Slide progression controls */}
        <div className="form-navigation-actions">
          <button
            type="button"
            onClick={handlePrevStep}
            className="btn btn-secondary"
            disabled={activeStep === 0}
            style={{ display: 'flex', gap: '0.2rem' }}
          >
            <ArrowLeft size={16} /> Prev Step
          </button>

          {activeStep < slides.length - 1 ? (
            <button
              type="button"
              onClick={handleNextStep}
              className="btn btn-primary"
              style={{ display: 'flex', gap: '0.2rem' }}
            >
              Next Step <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmitInspection}
              className="btn btn-success"
              style={{ display: 'flex', gap: '0.2rem' }}
              disabled={submittingReport}
            >
              <CheckCircle size={16} /> {submittingReport ? 'Submitting...' : 'Submit Report'}
            </button>
          )}
        </div>

      </div>
    </div>
  );
};

export default InspectionForm;
