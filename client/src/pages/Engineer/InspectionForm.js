import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api, { getApiUrl, getAssetUrl } from '../../services/api';
import axios from 'axios';
import { 
  ArrowLeft, ArrowUp, ArrowDown, Trash2, Edit3, Plus, 
  Upload, FileDown, CheckSquare, Save, Play, Image as ImageIcon,
  ArrowRightLeft, FileImage, ShieldAlert, Sparkles, CheckCircle, X
} from 'lucide-react';
import SlideComments from '../../components/SlideComments';

const InspectionForm = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [siteName, setSiteName] = useState('');
  const [slides, setSlides] = useState([]);
  const [status, setStatus] = useState('draft');
  const [createdDate, setCreatedDate] = useState('');
  const [submittedDate, setSubmittedDate] = useState('');
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  // Slide builder page state
  const [editingSlideIndex, setEditingSlideIndex] = useState(null); // null means list view, integer means editor view
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [uploadingField, setUploadingField] = useState(null); // 'image_1' or 'image_2'

  // Preview modal state
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);
  const [previewStyle, setPreviewStyle] = useState('pdf'); // 'pdf' or 'pptx'
  const [scale, setScale] = useState(1);
  const containerRef = useRef(null);
  
  // Temp slide states for editor form
  const [editTitle, setEditTitle] = useState('');
  const [editBuildingName, setEditBuildingName] = useState('');
  const [editWorkName, setEditWorkName] = useState('');
  const [editImage1, setEditImage1] = useState('');
  const [editImage2, setEditImage2] = useState('');
  const [editImage3, setEditImage3] = useState('');

  const fileInputRef1 = useRef(null);
  const fileInputRef2 = useRef(null);
  const fileInputRef3 = useRef(null);

  useEffect(() => {
    fetchSiteData();
    // eslint-disable-next-line
  }, [id]);

  useEffect(() => {
    if (!isPreviewOpen) return;
    
    const handleResize = () => {
      if (containerRef.current) {
        const containerWidth = containerRef.current.offsetWidth;
        const newScale = Math.min(1, containerWidth / 800);
        setScale(newScale);
      }
    };

    // Run slightly delayed to ensure DOM has rendered
    const timer = setTimeout(handleResize, 100);
    
    window.addEventListener('resize', handleResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
    };
  }, [isPreviewOpen, slides]);

  const fetchSiteData = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/engineer/inspections/${id}`);
      if (res.success && res.data) {
        const formData = typeof res.data.form_data === 'string'
          ? JSON.parse(res.data.form_data)
          : res.data.form_data;
        
        setSiteName(formData.siteName || 'Site Report');
        setSlides(formData.slides || []);
        setStatus(res.data.status || 'draft');
        setCreatedDate(res.data.created_at);
        setSubmittedDate(res.data.submitted_at || '');
      }
    } catch (err) {
      setError(err.message || 'Failed to load site report.');
    } finally {
      setLoading(false);
    }
  };

  const saveDraft = async (updatedSlides, updatedName = siteName) => {
    try {
      setError('');
      const payload = {
        form_data: {
          siteName: updatedName,
          slides: updatedSlides
        }
      };
      const res = await api.put(`/engineer/inspections/${id}`, payload);
      if (res.success) {
        setSuccess('Changes saved to draft.');
        setTimeout(() => setSuccess(''), 2000);
      }
    } catch (err) {
      setError(err.message || 'Failed to save changes.');
    }
  };

  const handleNameChange = (e) => {
    const newName = e.target.value;
    setSiteName(newName);
  };

  const handleNameBlur = () => {
    saveDraft(slides, siteName);
  };

  // Reordering Logic (Move)
  const handleMoveSlide = (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= slides.length) return;
    
    const updated = [...slides];
    const temp = updated[index];
    updated[index] = updated[targetIdx];
    updated[targetIdx] = temp;
    
    setSlides(updated);
    saveDraft(updated);
  };

  // Delete Slide
  const handleDeleteSlide = (index, e) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this slide?')) return;
    
    const updated = slides.filter((_, idx) => idx !== index);
    setSlides(updated);
    saveDraft(updated);
  };

  // Add Slide layout selector
  const handleAddSlide = (layoutType) => {
    let newSlide = {
      id: Date.now().toString(),
      layout: layoutType,
      title: layoutType === 'only_title' ? 'Presentation' : 'Slide Title',
    };

    if (layoutType === 'only_title') {
      newSlide.building_name = '';
      newSlide.work_name = '';
    } else if (layoutType === 'title_one_image') {
      newSlide.image_1 = '';
    } else if (layoutType === 'title_three_images') {
      newSlide.image_1 = '';
      newSlide.image_2 = '';
      newSlide.image_3 = '';
    } else {
      newSlide.image_1 = '';
      newSlide.image_2 = '';
    }

    const updated = [...slides, newSlide];
    setSlides(updated);
    setIsAddModalOpen(false);
    
    // Open editor for the newly created slide
    handleOpenEditor(updated.length - 1, updated);
  };

  // Open editor for a slide index
  const handleOpenEditor = (index, currentSlides = slides) => {
    const slide = currentSlides[index];
    setEditingSlideIndex(index);
    setEditTitle(slide.title || '');
    setEditBuildingName(slide.building_name || '');
    setEditWorkName(slide.work_name || '');
    setEditImage1(slide.image_1 || '');
    setEditImage2(slide.image_2 || '');
    setEditImage3(slide.image_3 || '');
    setError('');
  };

  // Save edits of current slide
  const handleSaveSlideEdits = () => {
    if (editingSlideIndex === null) return;

    const updated = [...slides];
    const current = { ...updated[editingSlideIndex] };
    
    current.title = editTitle;
    if (current.layout === 'only_title') {
      current.building_name = editBuildingName;
      current.work_name = editWorkName;
    } else if (current.layout === 'title_one_image') {
      current.image_1 = editImage1;
    } else if (current.layout === 'title_three_images') {
      current.image_1 = editImage1;
      current.image_2 = editImage2;
      current.image_3 = editImage3;
    } else {
      current.image_1 = editImage1;
      current.image_2 = editImage2;
    }

    updated[editingSlideIndex] = current;
    setSlides(updated);
    saveDraft(updated);
    
    // Close editor view and return to slide list
    setEditingSlideIndex(null);
  };

  // Handle image upload endpoint
  const handleFileUpload = async (e, field) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      alert('File size exceeds 10MB limit.');
      return;
    }

    setUploadingField(field);
    setError('');

    const formData = new FormData();
    formData.append('image', file);

    try {
      const apiUrlBase = getApiUrl();
      const response = await axios.post(`${apiUrlBase}/engineer/inspections/${id}/images`, formData, {
        withCredentials: true,
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      if (response.data && response.data.success) {
        const filePath = response.data.data.filePath;
        if (field === 'image_1') {
          setEditImage1(filePath);
        } else if (field === 'image_2') {
          setEditImage2(filePath);
        } else if (field === 'image_3') {
          setEditImage3(filePath);
        }

        // Auto-save the image path immediately to the slide draft
        if (editingSlideIndex !== null) {
          const updated = [...slides];
          const current = { ...updated[editingSlideIndex] };
          
          if (field === 'image_1') {
            current.image_1 = filePath;
          } else if (field === 'image_2') {
            current.image_2 = filePath;
          } else if (field === 'image_3') {
            current.image_3 = filePath;
          }

          updated[editingSlideIndex] = current;
          setSlides(updated);
          saveDraft(updated);
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to upload image.');
    } finally {
      setUploadingField(null);
    }
  };

  // Remove uploaded photo
  const handleRemoveImage = (field) => {
    if (status === 'submitted') return;

    if (field === 'image_1') {
      setEditImage1('');
    } else if (field === 'image_2') {
      setEditImage2('');
    } else if (field === 'image_3') {
      setEditImage3('');
    }

    if (editingSlideIndex !== null) {
      const updated = [...slides];
      const current = { ...updated[editingSlideIndex] };
      
      if (field === 'image_1') {
        current.image_1 = '';
      } else if (field === 'image_2') {
        current.image_2 = '';
      } else if (field === 'image_3') {
        current.image_3 = '';
      }

      updated[editingSlideIndex] = current;
      setSlides(updated);
      saveDraft(updated);
    }
  };

  // Submit report to lock it
  const handleSubmitReport = async () => {
    if (!window.confirm('Submit site report? This action is permanent and will lock all editing.')) return;
    
    setLoading(true);
    try {
      const payload = {
        form_data: { siteName, slides }
      };
      const res = await api.post(`/engineer/inspections/${id}/submit`, payload);
      if (res.success) {
        setStatus('submitted');
        setSuccess('Report submitted successfully! PDF report is ready.');
        fetchSiteData();
      }
    } catch (err) {
      setError(err.message || 'Failed to submit report.');
    } finally {
      setLoading(false);
    }
  };

  // Export functions
  const handleExportPdf = async () => {
    setLoading(true);
    setError('');
    try {
      const apiUrlBase = getApiUrl();
      const response = await axios.get(`${apiUrlBase}/engineer/inspections/${id}/pdf`, {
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
      setError('Failed to download PDF report.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportPptx = async () => {
    setLoading(true);
    setError('');
    try {
      const apiUrlBase = getApiUrl();
      const response = await axios.get(`${apiUrlBase}/engineer/inspections/${id}/pptx`, {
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
      setError('Failed to download PowerPoint slides.');
    } finally {
      setLoading(false);
    }
  };

  const getImageUrl = (path) => getAssetUrl(path);

  if (loading && slides.length === 0) {
    return <div className="loading-container">Loading Site Builder...</div>;
  }

  // --- SUB-VIEW: SLIDE CONTENT EDITOR ---
  if (editingSlideIndex !== null) {
    const currentSlide = slides[editingSlideIndex];
    return (
      <div className="main-content">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button onClick={() => setEditingSlideIndex(null)} className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <ArrowLeft size={16} /> Back to Slides
          </button>
          <span className="user-badge" style={{ background: 'var(--color-primary-hover)', fontSize: '0.72rem' }}>
            {currentSlide.layout.replace(/_/g, ' ').toUpperCase()}
          </span>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>
            <ShieldAlert size={18} />
            <span>{error}</span>
          </div>
        )}

        <div className="glass-card" style={{ margin: '0 auto', padding: '1.5rem' }}>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Edit3 style={{ color: 'var(--color-primary)' }} /> Edit Slide #{editingSlideIndex + 1}
          </h2>

          {/* 1. Only Title / Cover Layout Fields */}
          {currentSlide.layout === 'only_title' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <div className="form-group">
                <label className="form-label">Presentation Title</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={editTitle} 
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="e.g. Metro Line Safety Audit"
                  disabled={status === 'submitted'}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Name Of Building</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={editBuildingName} 
                  onChange={(e) => setEditBuildingName(e.target.value)}
                  placeholder="e.g. Terminal A Main Depot"
                  disabled={status === 'submitted'}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Name Of Work</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={editWorkName} 
                  onChange={(e) => setEditWorkName(e.target.value)}
                  placeholder="e.g. Foundation & Pillar Reinforcements"
                  disabled={status === 'submitted'}
                />
              </div>
            </div>
          )}

          {/* 2. Layouts with Title Header */}
          {currentSlide.layout !== 'only_title' && (
            <div className="form-group" style={{ marginBottom: '2rem' }}>
              <label className="form-label">Slide Title</label>
              <input 
                type="text" 
                className="form-input" 
                value={editTitle} 
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="e.g. Concrete Cracks Inspection"
                disabled={status === 'submitted'}
              />
            </div>
          )}

          {/* 3. Image Upload Zones */}
          {currentSlide.layout === 'title_one_image' && (
            <div className="form-group" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <label className="form-label" style={{ alignSelf: 'flex-start' }}>Slide Photo (Portrait)</label>
              <input 
                type="file" 
                accept="image/*" 
                ref={fileInputRef1} 
                style={{ display: 'none' }} 
                onChange={(e) => handleFileUpload(e, 'image_1')}
              />
              <div 
                className="glass-card portrait-image-wrapper" 
                style={{ 
                  display: 'flex', 
                  flexDirection: 'column', 
                  justifyContent: 'center', 
                  alignItems: 'center', 
                  border: '2px dashed var(--border-color)',
                  cursor: status === 'submitted' ? 'default' : 'pointer',
                }}
                onClick={() => status === 'draft' && fileInputRef1.current.click()}
              >
                {editImage1 ? (
                  <div style={{ width: '100%', height: '100%', position: 'relative' }}>
                    <img src={getImageUrl(editImage1)} alt="Upload Preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                    {status === 'draft' && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleRemoveImage('image_1'); }}
                        style={{
                          position: 'absolute',
                          top: '10px',
                          right: '10px',
                          background: 'rgba(239, 68, 68, 0.9)',
                          color: 'white',
                          border: 'none',
                          borderRadius: '50%',
                          width: '28px',
                          height: '28px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          boxShadow: '0 2px 5px rgba(0,0,0,0.3)',
                          zIndex: 10
                        }}
                        title="Remove Photo"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <Upload size={40} style={{ color: 'var(--text-muted)', marginBottom: '1rem' }} />
                    <span style={{ fontSize: '0.95rem' }}>{uploadingField === 'image_1' ? 'Uploading Image...' : 'Click to Upload Photo'}</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>PNG, JPG up to 10MB</span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* 4. Split Layouts (2 Images / Before & After) */}
          {(currentSlide.layout === 'title_two_images' || currentSlide.layout === 'title_before_after') && (
            <div className="two-image-grid">
              
              {/* Photo 1 (Left / Before) */}
              <div className="form-group">
                <label className="form-label">
                  {currentSlide.layout === 'title_before_after' ? 'Before Photo' : 'Left Photo'}
                </label>
                <input 
                  type="file" 
                  accept="image/*" 
                  ref={fileInputRef1} 
                  style={{ display: 'none' }} 
                  onChange={(e) => handleFileUpload(e, 'image_1')}
                />
                <div 
                  className="glass-card" 
                  style={{ 
                    height: '180px', 
                    display: 'flex', 
                    flexDirection: 'column', 
                    justifyContent: 'center', 
                    alignItems: 'center', 
                    border: '2px dashed var(--border-color)',
                    cursor: status === 'submitted' ? 'default' : 'pointer',
                    overflow: 'hidden',
                    position: 'relative'
                  }}
                  onClick={() => status === 'draft' && fileInputRef1.current.click()}
                >
                  {currentSlide.layout === 'title_before_after' && (
                    <span className="badge badge-before" style={{ position: 'absolute', top: 10, left: 10, background: 'var(--color-danger)', color: 'white', padding: '0.2rem 0.5rem', fontSize: '0.75rem', fontWeight: 'bold', borderRadius: '4px' }}>BEFORE</span>
                  )}
                  {editImage1 ? (
                    <>
                      <img src={getImageUrl(editImage1)} alt="Upload Preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                      {status === 'draft' && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleRemoveImage('image_1'); }}
                          style={{
                            position: 'absolute',
                            top: '10px',
                            right: '10px',
                            background: 'rgba(239, 68, 68, 0.9)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '50%',
                            width: '28px',
                            height: '28px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            boxShadow: '0 2px 5px rgba(0,0,0,0.3)',
                            zIndex: 10
                          }}
                          title="Remove Photo"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <Upload size={32} style={{ color: 'var(--text-muted)', marginBottom: '0.75rem' }} />
                      <span style={{ fontSize: '0.85rem' }}>{uploadingField === 'image_1' ? 'Uploading...' : 'Upload Photo'}</span>
                    </>
                  )}
                </div>
              </div>

              {/* Photo 2 (Right / After) */}
              <div className="form-group">
                <label className="form-label">
                  {currentSlide.layout === 'title_before_after' ? 'After Photo' : 'Right Photo'}
                </label>
                <input 
                  type="file" 
                  accept="image/*" 
                  ref={fileInputRef2} 
                  style={{ display: 'none' }} 
                  onChange={(e) => handleFileUpload(e, 'image_2')}
                />
                <div 
                  className="glass-card" 
                  style={{ 
                    height: '180px', 
                    display: 'flex', 
                    flexDirection: 'column', 
                    justifyContent: 'center', 
                    alignItems: 'center', 
                    border: '2px dashed var(--border-color)',
                    cursor: status === 'submitted' ? 'default' : 'pointer',
                    overflow: 'hidden',
                    position: 'relative'
                  }}
                  onClick={() => status === 'draft' && fileInputRef2.current.click()}
                >
                  {currentSlide.layout === 'title_before_after' && (
                    <span className="badge badge-after" style={{ position: 'absolute', top: 10, left: 10, background: 'var(--color-success)', color: 'white', padding: '0.2rem 0.5rem', fontSize: '0.75rem', fontWeight: 'bold', borderRadius: '4px' }}>AFTER</span>
                  )}
                  {editImage2 ? (
                    <>
                      <img src={getImageUrl(editImage2)} alt="Upload Preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                      {status === 'draft' && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleRemoveImage('image_2'); }}
                          style={{
                            position: 'absolute',
                            top: '10px',
                            right: '10px',
                            background: 'rgba(239, 68, 68, 0.9)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '50%',
                            width: '28px',
                            height: '28px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            boxShadow: '0 2px 5px rgba(0,0,0,0.3)',
                            zIndex: 10
                          }}
                          title="Remove Photo"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <Upload size={32} style={{ color: 'var(--text-muted)', marginBottom: '0.75rem' }} />
                      <span style={{ fontSize: '0.85rem' }}>{uploadingField === 'image_2' ? 'Uploading...' : 'Upload Photo'}</span>
                    </>
                  )}
                </div>
              </div>

            </div>
          )}

            {/* 5. Three Images Layout */}
            {currentSlide.layout === 'title_three_images' && (
              <div className="three-image-grid">
                
                {/* Photo 1 (Left) */}
                <div className="form-group">
                  <label className="form-label">Left Photo</label>
                  <input 
                    type="file" 
                    accept="image/*" 
                    ref={fileInputRef1} 
                    style={{ display: 'none' }} 
                    onChange={(e) => handleFileUpload(e, 'image_1')}
                  />
                  <div 
                    className="glass-card" 
                    style={{ 
                      height: '140px', 
                      display: 'flex', 
                      flexDirection: 'column', 
                      justifyContent: 'center', 
                      alignItems: 'center', 
                      border: '2px dashed var(--border-color)',
                      cursor: status === 'submitted' ? 'default' : 'pointer',
                      overflow: 'hidden',
                      position: 'relative'
                    }}
                    onClick={() => status === 'draft' && fileInputRef1.current.click()}
                  >
                    {editImage1 ? (
                      <>
                        <img src={getImageUrl(editImage1)} alt="Upload Preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                        {status === 'draft' && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleRemoveImage('image_1'); }}
                            style={{
                              position: 'absolute',
                              top: '10px',
                              right: '10px',
                              background: 'rgba(239, 68, 68, 0.9)',
                              color: 'white',
                              border: 'none',
                              borderRadius: '50%',
                              width: '28px',
                              height: '28px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              boxShadow: '0 2px 5px rgba(0,0,0,0.3)',
                              zIndex: 10
                            }}
                            title="Remove Photo"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <Upload size={32} style={{ color: 'var(--text-muted)', marginBottom: '0.75rem' }} />
                        <span style={{ fontSize: '0.85rem' }}>{uploadingField === 'image_1' ? 'Uploading...' : 'Upload Left Photo'}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Photo 2 (Middle) */}
                <div className="form-group">
                  <label className="form-label">Middle Photo</label>
                  <input 
                    type="file" 
                    accept="image/*" 
                    ref={fileInputRef2} 
                    style={{ display: 'none' }} 
                    onChange={(e) => handleFileUpload(e, 'image_2')}
                  />
                  <div 
                    className="glass-card" 
                    style={{ 
                      height: '140px', 
                      display: 'flex', 
                      flexDirection: 'column', 
                      justifyContent: 'center', 
                      alignItems: 'center', 
                      border: '2px dashed var(--border-color)',
                      cursor: status === 'submitted' ? 'default' : 'pointer',
                      overflow: 'hidden',
                      position: 'relative'
                    }}
                    onClick={() => status === 'draft' && fileInputRef2.current.click()}
                  >
                    {editImage2 ? (
                      <>
                        <img src={getImageUrl(editImage2)} alt="Upload Preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                        {status === 'draft' && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleRemoveImage('image_2'); }}
                            style={{
                              position: 'absolute',
                              top: '10px',
                              right: '10px',
                              background: 'rgba(239, 68, 68, 0.9)',
                              color: 'white',
                              border: 'none',
                              borderRadius: '50%',
                              width: '28px',
                              height: '28px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              boxShadow: '0 2px 5px rgba(0,0,0,0.3)',
                              zIndex: 10
                            }}
                            title="Remove Photo"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <Upload size={32} style={{ color: 'var(--text-muted)', marginBottom: '0.75rem' }} />
                        <span style={{ fontSize: '0.85rem' }}>{uploadingField === 'image_2' ? 'Uploading...' : 'Upload Middle Photo'}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Photo 3 (Right) */}
                <div className="form-group">
                  <label className="form-label">Right Photo</label>
                  <input 
                    type="file" 
                    accept="image/*" 
                    ref={fileInputRef3} 
                    style={{ display: 'none' }} 
                    onChange={(e) => handleFileUpload(e, 'image_3')}
                  />
                  <div 
                    className="glass-card" 
                    style={{ 
                      height: '140px', 
                      display: 'flex', 
                      flexDirection: 'column', 
                      justifyContent: 'center', 
                      alignItems: 'center', 
                      border: '2px dashed var(--border-color)',
                      cursor: status === 'submitted' ? 'default' : 'pointer',
                      overflow: 'hidden',
                      position: 'relative'
                    }}
                    onClick={() => status === 'draft' && fileInputRef3.current.click()}
                  >
                    {editImage3 ? (
                      <>
                        <img src={getImageUrl(editImage3)} alt="Upload Preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                        {status === 'draft' && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleRemoveImage('image_3'); }}
                            style={{
                              position: 'absolute',
                              top: '10px',
                              right: '10px',
                              background: 'rgba(239, 68, 68, 0.9)',
                              color: 'white',
                              border: 'none',
                              borderRadius: '50%',
                              width: '28px',
                              height: '28px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              boxShadow: '0 2px 5px rgba(0,0,0,0.3)',
                              zIndex: 10
                            }}
                            title="Remove Photo"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <Upload size={32} style={{ color: 'var(--text-muted)', marginBottom: '0.75rem' }} />
                        <span style={{ fontSize: '0.85rem' }}>{uploadingField === 'image_3' ? 'Uploading...' : 'Upload Right Photo'}</span>
                      </>
                    )}
                  </div>
                </div>

              </div>
            )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '3rem' }}>
            <button onClick={() => setEditingSlideIndex(null)} className="btn btn-secondary">
              Cancel
            </button>
            {status === 'draft' && (
              <button onClick={handleSaveSlideEdits} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <Save size={16} /> Save Slide
              </button>
            )}
          </div>
          {/* Slide reviews and comments panel */}
          <SlideComments inspectionId={id} slideIndex={editingSlideIndex} />
        </div>
      </div>
    );
  }

  // --- MAIN VIEW: SITE SLIDE CHECKLIST/LIST ---
  return (
    <div className="main-content">
      {/* Upper header action area */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <button onClick={() => navigate('/engineer/dashboard')} className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          <ArrowLeft size={16} /> Dashboard
        </button>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button 
            onClick={() => { setPreviewSlideIdx(0); setIsPreviewOpen(true); }}
            className="btn btn-secondary" 
            style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.85rem', borderColor: 'var(--color-primary)', color: 'var(--color-primary)' }}
            disabled={slides.length === 0}
          >
            <Play size={14} /> Preview Report
          </button>

          {status === 'submitted' && (
            <>
              <button onClick={handleExportPdf} className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.85rem' }}>
                <FileDown size={14} /> PDF
              </button>
              <button onClick={handleExportPptx} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.85rem' }}>
                <Sparkles size={14} /> PPTX
              </button>
            </>
          )}

          {status === 'draft' && (
            <button 
              onClick={handleSubmitReport} 
              className="btn btn-success" 
              style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.85rem' }}
              disabled={slides.length === 0}
            >
              <CheckCircle size={15} /> Submit Report
            </button>
          )}
        </div>
      </div>

      {success && (
        <div className="alert alert-success" style={{ marginBottom: '1.5rem' }}>
          <CheckCircle size={18} />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>
          <ShieldAlert size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Main card panel */}
      <div className="glass-card" style={{ padding: '1.25rem' }}>
        <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem', marginBottom: '1.5rem' }}>
          <input 
            type="text" 
            className="form-input" 
            style={{ fontSize: '1.3rem', fontWeight: 800, border: 'none', background: 'transparent', padding: 0, outline: 'none', color: 'var(--text-main)', borderBottom: '1px dashed var(--border-color)', width: '100%' }}
            value={siteName} 
            onChange={handleNameChange}
            onBlur={handleNameBlur}
            placeholder="Enter Site Name..."
            disabled={status === 'submitted'}
          />
          <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem', marginTop: '0.4rem' }}>
            {new Date(createdDate).toLocaleDateString()} &middot;{' '}
            <span className={`status-badge status-${status}`} style={{ display: 'inline', padding: '0.1rem 0.4rem', fontSize: '0.7rem' }}>{status.toUpperCase()}</span>
          </p>
        </div>

        {/* Slides list grid */}
        <h3 style={{ fontSize: '1.2rem', fontWeight: 600, marginBottom: '1rem', color: 'var(--text-muted)' }}>Slides in Presentation</h3>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '2.5rem' }}>
          {slides.map((slide, idx) => (
            <div 
              key={slide.id}
              className="glass-card"
              style={{ 
                padding: '1rem 1.5rem', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'space-between',
                background: 'rgba(255,255,255,0.015)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-sm)',
                cursor: 'pointer'
              }}
              onClick={() => handleOpenEditor(idx)}
            >
              {/* Left move handles & name */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleMoveSlide(idx, -1); }} 
                    style={{ background: 'none', border: 'none', color: idx === 0 ? 'rgba(255,255,255,0.05)' : 'var(--text-muted)', cursor: idx === 0 ? 'default' : 'pointer' }}
                    disabled={idx === 0 || status === 'submitted'}
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleMoveSlide(idx, 1); }} 
                    style={{ background: 'none', border: 'none', color: idx === slides.length - 1 ? 'rgba(255,255,255,0.05)' : 'var(--text-muted)', cursor: idx === slides.length - 1 ? 'default' : 'pointer' }}
                    disabled={idx === slides.length - 1 || status === 'submitted'}
                  >
                    <ArrowDown size={16} />
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{ padding: '8px', borderRadius: '8px', background: 'rgba(59,130,246,0.1)', color: 'var(--color-primary)' }}>
                    {slide.layout === 'only_title' ? <CheckSquare size={18} /> : <ImageIcon size={18} />}
                  </div>
                  <div>
                    <h4 style={{ fontSize: '1rem', fontWeight: 600 }}>
                      {idx + 1}. {slide.title || 'Slide Title'}
                    </h4>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                      Layout: {slide.layout.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Edit/Delete buttons */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <button 
                  onClick={(e) => { e.stopPropagation(); handleOpenEditor(idx); }}
                  className="btn btn-secondary" 
                  style={{ padding: '0.4rem 0.6rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                >
                  <Edit3 size={12} /> Edit
                </button>
                {status === 'draft' && (
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleDeleteSlide(idx, e); }}
                    className="btn btn-secondary" 
                    style={{ padding: '0.4rem 0.6rem', fontSize: '0.8rem', border: '1px solid rgba(239,68,68,0.2)', color: 'var(--color-danger)' }}
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>
          ))}

          {slides.length === 0 && (
            <div style={{ padding: '3rem 1.5rem', textAlign: 'center', border: '1px dashed var(--border-color)', borderRadius: 'var(--radius-sm)', background: 'rgba(255,255,255,0.005)' }}>
              <ImageIcon size={36} style={{ color: 'var(--text-muted)', marginBottom: '0.75rem' }} />
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No slides created. Add your first cover or photo slide to get started.</p>
            </div>
          )}
        </div>

        {status === 'draft' && (
          <button onClick={() => setIsAddModalOpen(true)} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', padding: '0.75rem 1.5rem' }}>
            <Plus size={18} /> Add Slide
          </button>
        )}
      </div>

      {/* --- ADD SLIDE LAYOUT SELECTOR MODAL --- */}
      {isAddModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsAddModalOpen(false)}>
          <div className="glass-card modal-content" style={{ maxWidth: '600px', padding: '2rem' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', textAlign: 'center' }}>Select Slide Layout</h3>
            
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1.5rem' }}>
              
              {/* 1. Only Title */}
              <div 
                className="glass-card" 
                style={{ padding: '1rem', cursor: 'pointer', textAlign: 'center', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)' }}
                onClick={() => handleAddSlide('only_title')}
              >
                <div style={{ height: '100px', border: '1px solid var(--border-color)', borderRadius: '6px', background: 'rgba(255,255,255,0.01)', marginBottom: '0.75rem', padding: '0.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 'bold', color: 'var(--text-muted)' }}>Presentation Title</div>
                  <div style={{ fontSize: '0.5rem', color: 'var(--text-muted)', borderBottom: '1px dashed var(--border-color)', width: '60%', margin: '0.25rem 0' }}></div>
                  <div style={{ fontSize: '0.5rem', color: 'var(--text-muted)', borderBottom: '1px dashed var(--border-color)', width: '60%' }}></div>
                </div>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 600 }}>Only Title</h4>
              </div>

              {/* 2. Title + 1 Image */}
              <div 
                className="glass-card" 
                style={{ padding: '1rem', cursor: 'pointer', textAlign: 'center', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)' }}
                onClick={() => handleAddSlide('title_one_image')}
              >
                <div style={{ height: '100px', border: '1px solid var(--border-color)', borderRadius: '6px', background: 'rgba(255,255,255,0.01)', marginBottom: '0.75rem', padding: '0.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>Title Header</div>
                  <div style={{ width: '80%', height: '60px', background: 'rgba(59,130,246,0.2)', borderRadius: '4px', border: '1px solid var(--color-primary)' }}></div>
                </div>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 600 }}>Title + 1 Image</h4>
              </div>

              {/* 3. Title + 2 Images */}
              <div 
                className="glass-card" 
                style={{ padding: '1rem', cursor: 'pointer', textAlign: 'center', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)' }}
                onClick={() => handleAddSlide('title_two_images')}
              >
                <div style={{ height: '100px', border: '1px solid var(--border-color)', borderRadius: '6px', background: 'rgba(255,255,255,0.01)', marginBottom: '0.75rem', padding: '0.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>Title Header</div>
                  <div style={{ display: 'flex', gap: '0.25rem', width: '90%', height: '60px' }}>
                    <div style={{ width: '50%', background: 'rgba(59,130,246,0.2)', borderRadius: '4px', border: '1px solid var(--color-primary)' }}></div>
                    <div style={{ width: '50%', background: 'rgba(59,130,246,0.2)', borderRadius: '4px', border: '1px solid var(--color-primary)' }}></div>
                  </div>
                </div>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 600 }}>Title + 2 Images</h4>
              </div>

              {/* 4. Before / After */}
              <div 
                className="glass-card" 
                style={{ padding: '1rem', cursor: 'pointer', textAlign: 'center', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)' }}
                onClick={() => handleAddSlide('title_before_after')}
              >
                <div style={{ height: '100px', border: '1px solid var(--border-color)', borderRadius: '6px', background: 'rgba(255,255,255,0.01)', marginBottom: '0.75rem', padding: '0.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>Title Header</div>
                  <div style={{ display: 'flex', gap: '0.25rem', width: '90%', height: '60px' }}>
                    <div style={{ width: '50%', background: 'rgba(239,68,68,0.1)', borderRadius: '4px', border: '1px solid rgba(239,68,68,0.4)', position: 'relative' }}><span style={{ position: 'absolute', fontSize: '0.4rem', color: 'red', bottom: 2, left: 2 }}>B</span></div>
                    <div style={{ width: '50%', background: 'rgba(16,185,129,0.1)', borderRadius: '4px', border: '1px solid rgba(16,185,129,0.4)', position: 'relative' }}><span style={{ position: 'absolute', fontSize: '0.4rem', color: 'green', bottom: 2, left: 2 }}>A</span></div>
                  </div>
                </div>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 600 }}>Before / After</h4>
              </div>

              {/* 5. Title + 3 Images */}
              <div 
                className="glass-card" 
                style={{ padding: '1rem', cursor: 'pointer', textAlign: 'center', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)' }}
                onClick={() => handleAddSlide('title_three_images')}
              >
                <div style={{ height: '100px', border: '1px solid var(--border-color)', borderRadius: '6px', background: 'rgba(255,255,255,0.01)', marginBottom: '0.75rem', padding: '0.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>Title Header</div>
                  <div style={{ display: 'flex', gap: '0.25rem', width: '95%', height: '60px' }}>
                    <div style={{ width: '33.3%', background: 'rgba(59,130,246,0.2)', borderRadius: '4px', border: '1px solid var(--color-primary)' }}></div>
                    <div style={{ width: '33.3%', background: 'rgba(59,130,246,0.2)', borderRadius: '4px', border: '1px solid var(--color-primary)' }}></div>
                    <div style={{ width: '33.3%', background: 'rgba(59,130,246,0.2)', borderRadius: '4px', border: '1px solid var(--color-primary)' }}></div>
                  </div>
                </div>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 600 }}>Title + 3 Images</h4>
              </div>

            </div>

            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '2rem' }}>
              <button onClick={() => setIsAddModalOpen(false)} className="btn btn-secondary">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- PREVIEW MODAL --- */}
      {isPreviewOpen && slides.length > 0 && (
        <div className="modal-backdrop" onClick={() => setIsPreviewOpen(false)}>
          <div className="glass-card modal-content" style={{ maxWidth: '900px', width: '95%', padding: '1.25rem' }} onClick={(e) => e.stopPropagation()}>
            
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <h3 style={{ fontSize: '1.3rem', fontWeight: 700 }}>Site Presentation Preview</h3>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>Preview the report layout before downloading</p>
              </div>
              
              {/* Style selector toggles */}
              <div style={{ display: 'flex', gap: '0.5rem', background: 'rgba(255,255,255,0.03)', padding: '0.25rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <button 
                  onClick={() => setPreviewStyle('pdf')}
                  className="btn"
                  style={{
                    padding: '0.25rem 0.75rem',
                    fontSize: '0.75rem',
                    background: previewStyle === 'pdf' ? 'var(--color-primary)' : 'transparent',
                    color: previewStyle === 'pdf' ? '#fff' : 'var(--text-muted)',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    transition: 'var(--transition)'
                  }}
                >
                  PDF Style (Light)
                </button>
                <button 
                  onClick={() => setPreviewStyle('pptx')}
                  className="btn"
                  style={{
                    padding: '0.25rem 0.75rem',
                    fontSize: '0.75rem',
                    background: previewStyle === 'pptx' ? 'var(--color-primary)' : 'transparent',
                    color: previewStyle === 'pptx' ? '#fff' : 'var(--text-muted)',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    transition: 'var(--transition)'
                  }}
                >
                  PPTX Style (Dark)
                </button>
              </div>
            </div>

            {/* Slide Viewer Frame */}
            <div 
              ref={containerRef}
              style={{ 
                width: '100%', 
                display: 'flex', 
                justifyContent: 'center', 
                alignItems: 'flex-start', 
                overflow: 'hidden', 
                height: `${450 * scale}px`,
                margin: '0.5rem 0 1.5rem 0',
                transition: 'height 0.2s ease'
              }}
            >
              {/* Actual Slide (Fixed internally at 800x450 and scaled) */}
              <div style={{
                width: '800px',
                height: '450px',
                transform: `scale(${scale})`,
                transformOrigin: 'top center',
                flexShrink: 0,
                borderRadius: '12px',
                padding: '2rem',
                boxSizing: 'border-box',
                transition: 'all 0.3s ease',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-start',
                position: 'relative',
                overflow: 'hidden',
                // Conditional styling based on previewStyle
                background: previewStyle === 'pdf' ? '#ffffff' : '#0B0F19',
                color: previewStyle === 'pdf' ? '#0f172a' : '#f3f4f6',
                border: previewStyle === 'pdf' ? '1px solid #cbd5e1' : '1px solid rgba(255,255,255,0.05)',
                boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.3)'
              }}>
                {/* Header or border inside PDF style */}
                {previewStyle === 'pdf' && (
                  <div style={{
                    fontSize: '9px',
                    color: '#94a3b8',
                    borderBottom: '1px solid #e2e8f0',
                    paddingBottom: '5px',
                    marginBottom: '15px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    width: '100%',
                    fontFamily: 'sans-serif'
                  }}>
                    <span>Field Inspection Report - Site: {siteName}</span>
                    <span>Report #{id}</span>
                  </div>
                )}

                {/* Inner layout rendering */}
                {(() => {
                  const currentSlide = slides[previewSlideIdx];
                  if (!currentSlide) return null;

                  if (currentSlide.layout === 'only_title') {
                    return (
                      <div style={{
                        margin: 'auto',
                        width: '85%',
                        border: '2px solid #3b82f6',
                        borderRadius: '16px',
                        padding: '2rem 1.5rem',
                        boxSizing: 'border-box',
                        textAlign: 'center',
                        background: previewStyle === 'pdf' ? '#f8fafc' : '#111827'
                      }}>
                        <h1 style={{
                          fontSize: '2rem',
                          fontWeight: 800,
                          margin: '0 0 1.25rem 0',
                          color: previewStyle === 'pdf' ? '#1e40af' : '#3B82F6'
                        }}>
                          {currentSlide.title || 'Presentation'}
                        </h1>
                        <div style={{
                          borderTop: previewStyle === 'pdf' ? '1px dashed #cbd5e1' : '1px dashed rgba(255,255,255,0.15)',
                          paddingTop: '0.75rem',
                          textAlign: 'left',
                          width: '90%',
                          margin: '0 auto'
                        }}>
                          <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                            Name Of Building:
                          </div>
                          <div style={{ fontSize: '1.1rem', fontWeight: 700, color: previewStyle === 'pdf' ? '#0f172a' : '#f3f4f6', marginTop: '0.1rem' }}>
                            {currentSlide.building_name || 'N/A'}
                          </div>
                        </div>
                        <div style={{
                          borderTop: previewStyle === 'pdf' ? '1px dashed #cbd5e1' : '1px dashed rgba(255,255,255,0.15)',
                          paddingTop: '0.75rem',
                          textAlign: 'left',
                          width: '90%',
                          margin: '0.75rem auto 0 auto'
                        }}>
                          <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                            Name Of Work:
                          </div>
                          <div style={{ fontSize: '1.1rem', fontWeight: 700, color: previewStyle === 'pdf' ? '#0f172a' : '#f3f4f6', marginTop: '0.1rem' }}>
                            {currentSlide.work_name || 'N/A'}
                          </div>
                        </div>
                      </div>
                    );
                  }

                  // Non-cover layouts
                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%', justifyContent: 'flex-start' }}>
                      <h2 style={{
                        fontSize: '1.3rem',
                        fontWeight: 700,
                        margin: '0 0 0.75rem 0',
                        color: previewStyle === 'pdf' ? '#1e3a8a' : '#f3f4f6',
                        borderBottom: previewStyle === 'pdf' ? '2px solid #e2e8f0' : '2px solid rgba(255,255,255,0.08)',
                        paddingBottom: '6px'
                      }}>
                        Step {previewSlideIdx + 1}: {currentSlide.title || 'Site Details'}
                      </h2>

                      {/* Layout: title_one_image */}
                      {currentSlide.layout === 'title_one_image' && (
                        <div style={{
                          display: 'flex',
                          justifyContent: 'center',
                          alignItems: 'center',
                          width: '100%',
                          flex: 1,
                          minHeight: 0
                        }}>
                          <div style={{
                            width: '240px',
                            height: '320px',
                            border: previewStyle === 'pdf' ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.05)',
                            borderRadius: '8px',
                            background: previewStyle === 'pdf' ? '#f8fafc' : '#111827',
                            padding: '0.5rem',
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            overflow: 'hidden'
                          }}>
                            {currentSlide.image_1 ? (
                              <img 
                                src={getImageUrl(currentSlide.image_1)} 
                                alt="Site Preview" 
                                style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain', borderRadius: '4px' }} 
                              />
                            ) : (
                              <div style={{ color: '#94a3b8', fontSize: '0.9rem', fontStyle: 'italic' }}>No Image Uploaded</div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Layout: title_two_images */}
                      {currentSlide.layout === 'title_two_images' && (
                        <div style={{ display: 'flex', gap: '1rem', width: '100%', flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center' }}>
                          <div style={{
                            width: '50%',
                            height: '240px',
                            border: previewStyle === 'pdf' ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.05)',
                            borderRadius: '8px',
                            background: previewStyle === 'pdf' ? '#f8fafc' : '#111827',
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            overflow: 'hidden',
                            padding: '0.5rem'
                          }}>
                            {currentSlide.image_1 ? (
                              <img src={getImageUrl(currentSlide.image_1)} alt="Left" style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain', borderRadius: '4px' }} />
                            ) : (
                              <div style={{ color: '#94a3b8', fontSize: '0.8rem', fontStyle: 'italic' }}>No Image (Left)</div>
                            )}
                          </div>
                          <div style={{
                            width: '50%',
                            height: '240px',
                            border: previewStyle === 'pdf' ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.05)',
                            borderRadius: '8px',
                            background: previewStyle === 'pdf' ? '#f8fafc' : '#111827',
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            overflow: 'hidden',
                            padding: '0.5rem'
                          }}>
                            {currentSlide.image_2 ? (
                              <img src={getImageUrl(currentSlide.image_2)} alt="Right" style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain', borderRadius: '4px' }} />
                            ) : (
                              <div style={{ color: '#94a3b8', fontSize: '0.8rem', fontStyle: 'italic' }}>No Image (Right)</div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Layout: title_before_after */}
                      {currentSlide.layout === 'title_before_after' && (
                        <div style={{ display: 'flex', gap: '1rem', width: '100%', flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center' }}>
                          <div style={{
                            width: '50%',
                            height: '240px',
                            border: previewStyle === 'pdf' ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.05)',
                            borderRadius: '8px',
                            background: previewStyle === 'pdf' ? '#f8fafc' : '#111827',
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            overflow: 'hidden',
                            position: 'relative',
                            padding: '0.5rem'
                          }}>
                            <span style={{
                              position: 'absolute',
                              top: '10px',
                              left: '10px',
                              background: '#ef4444',
                              color: 'white',
                              fontSize: '0.65rem',
                              fontWeight: 'bold',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                              zIndex: 2
                            }}>BEFORE</span>
                            {currentSlide.image_1 ? (
                              <img src={getImageUrl(currentSlide.image_1)} alt="Before" style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain', borderRadius: '4px' }} />
                            ) : (
                              <div style={{ color: '#94a3b8', fontSize: '0.8rem', fontStyle: 'italic' }}>No BEFORE Image</div>
                            )}
                          </div>
                          <div style={{
                            width: '50%',
                            height: '240px',
                            border: previewStyle === 'pdf' ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.05)',
                            borderRadius: '8px',
                            background: previewStyle === 'pdf' ? '#f8fafc' : '#111827',
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            overflow: 'hidden',
                            position: 'relative',
                            padding: '0.5rem'
                          }}>
                            <span style={{
                              position: 'absolute',
                              top: '10px',
                              left: '10px',
                              background: '#10b981',
                              color: 'white',
                              fontSize: '0.65rem',
                              fontWeight: 'bold',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                              zIndex: 2
                            }}>AFTER</span>
                            {currentSlide.image_2 ? (
                              <img src={getImageUrl(currentSlide.image_2)} alt="After" style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain', borderRadius: '4px' }} />
                            ) : (
                              <div style={{ color: '#94a3b8', fontSize: '0.8rem', fontStyle: 'italic' }}>No AFTER Image</div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Layout: title_three_images */}
                      {currentSlide.layout === 'title_three_images' && (
                        <div style={{ display: 'flex', gap: '1rem', width: '100%', flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center' }}>
                          <div style={{
                            width: '33.3%',
                            height: '160px',
                            border: previewStyle === 'pdf' ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.05)',
                            borderRadius: '8px',
                            background: previewStyle === 'pdf' ? '#f8fafc' : '#111827',
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            overflow: 'hidden',
                            padding: '0.5rem'
                          }}>
                            {currentSlide.image_1 ? (
                              <img src={getImageUrl(currentSlide.image_1)} alt="Left" style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain', borderRadius: '4px' }} />
                            ) : (
                              <div style={{ color: '#94a3b8', fontSize: '0.75rem', fontStyle: 'italic' }}>No Image (Left)</div>
                            )}
                          </div>
                          <div style={{
                            width: '33.3%',
                            height: '160px',
                            border: previewStyle === 'pdf' ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.05)',
                            borderRadius: '8px',
                            background: previewStyle === 'pdf' ? '#f8fafc' : '#111827',
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            overflow: 'hidden',
                            padding: '0.5rem'
                          }}>
                            {currentSlide.image_2 ? (
                              <img src={getImageUrl(currentSlide.image_2)} alt="Middle" style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain', borderRadius: '4px' }} />
                            ) : (
                              <div style={{ color: '#94a3b8', fontSize: '0.75rem', fontStyle: 'italic' }}>No Image (Middle)</div>
                            )}
                          </div>
                          <div style={{
                            width: '33.3%',
                            height: '160px',
                            border: previewStyle === 'pdf' ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.05)',
                            borderRadius: '8px',
                            background: previewStyle === 'pdf' ? '#f8fafc' : '#111827',
                            display: 'flex',
                            justifyContent: 'center',
                            alignItems: 'center',
                            overflow: 'hidden',
                            padding: '0.5rem'
                          }}>
                            {currentSlide.image_3 ? (
                              <img src={getImageUrl(currentSlide.image_3)} alt="Right" style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain', borderRadius: '4px' }} />
                            ) : (
                              <div style={{ color: '#94a3b8', fontSize: '0.75rem', fontStyle: 'italic' }}>No Image (Right)</div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Footer Template in PDF style */}
                {previewStyle === 'pdf' && (
                  <div style={{
                    fontSize: '9px',
                    color: '#94a3b8',
                    borderTop: '1px solid #e2e8f0',
                    paddingTop: '5px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    width: '100%',
                    position: 'absolute',
                    bottom: '15px',
                    left: '2rem',
                    right: '2rem',
                    width: 'calc(100% - 4rem)',
                    fontFamily: 'sans-serif'
                  }}>
                    <span>Generated by FIMS Engine</span>
                    <span>Page {previewSlideIdx + 1} of {slides.length}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Pagination Controls */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <button 
                onClick={() => setPreviewSlideIdx(prev => Math.max(0, prev - 1))}
                className="btn btn-secondary"
                disabled={previewSlideIdx === 0}
                style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', flex: 1, maxWidth: '120px' }}
              >
                &larr; Prev
              </button>
              
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textAlign: 'center', flexShrink: 0 }}>
                Slide <strong>{previewSlideIdx + 1}</strong> of <strong>{slides.length}</strong>
              </span>

              <button 
                onClick={() => setPreviewSlideIdx(prev => Math.min(slides.length - 1, prev + 1))}
                className="btn btn-secondary"
                disabled={previewSlideIdx === slides.length - 1}
                style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', flex: 1, maxWidth: '120px' }}
              >
                Next &rarr;
              </button>
            </div>

            {/* Slide comments and notes section inside preview */}
            <SlideComments inspectionId={id} slideIndex={previewSlideIdx} />

            {/* Modal Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1.5rem', borderTop: '1px solid var(--border-color)', paddingTop: '1.25rem' }}>
              <button onClick={() => setIsPreviewOpen(false)} className="btn btn-primary">
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InspectionForm;
