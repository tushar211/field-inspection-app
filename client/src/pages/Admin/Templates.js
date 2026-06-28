import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Plus, Trash2, Edit2, FileText, CheckCircle, AlertCircle, X, ChevronRight } from 'lucide-react';

const Templates = () => {
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Editor states
  const [isEditing, setIsEditing] = useState(false);
  const [editMode, setEditMode] = useState(false); // true if editing existing, false if creating new
  const [templateName, setTemplateName] = useState('');
  const [templateDesc, setTemplateDesc] = useState('');
  const [slides, setSlides] = useState([]);
  const [isActive, setIsActive] = useState(true);

  const fetchTemplates = async () => {
    try {
      const res = await api.get('/admin/templates');
      if (res.success) {
        setTemplates(res.data);
        if (res.data.length > 0 && !selectedTemplate) {
          setSelectedTemplate(res.data[0]);
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to fetch templates.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  const handleSelectTemplate = (template) => {
    setSelectedTemplate(template);
    setIsEditing(false);
  };

  const handleStartCreate = () => {
    setEditMode(false);
    setTemplateName('');
    setTemplateDesc('');
    setSlides([
      {
        title: 'General Information',
        fields: [
          { id: 'notes', label: 'Inspector Notes', type: 'text', options: '' }
        ]
      }
    ]);
    setIsActive(true);
    setIsEditing(true);
  };

  const handleStartEdit = (template) => {
    setEditMode(true);
    setTemplateName(template.name);
    setTemplateDesc(template.description || '');
    // Parse slides if string, else use direct JSON object
    const parsedSlides = typeof template.slides === 'string' ? JSON.parse(template.slides) : template.slides;
    setSlides(parsedSlides || []);
    setIsActive(template.is_active);
    setIsEditing(true);
  };

  // Slides and fields editor actions
  const handleAddSlide = () => {
    setSlides([
      ...slides,
      {
        title: `Step ${slides.length + 1} Assessment`,
        fields: [{ id: `field_${Date.now()}`, label: 'Notes', type: 'text', options: '' }]
      }
    ]);
  };

  const handleRemoveSlide = (slideIndex) => {
    if (slides.length <= 1) {
      alert('A template must have at least 1 slide step.');
      return;
    }
    const copy = [...slides];
    copy.splice(slideIndex, 1);
    setSlides(copy);
  };

  const handleSlideTitleChange = (slideIndex, newTitle) => {
    const copy = [...slides];
    copy[slideIndex].title = newTitle;
    setSlides(copy);
  };

  const handleAddField = (slideIndex) => {
    const copy = [...slides];
    copy[slideIndex].fields.push({
      id: `field_${Date.now()}`,
      label: 'New Question/Label',
      type: 'text',
      options: ''
    });
    setSlides(copy);
  };

  const handleRemoveField = (slideIndex, fieldIndex) => {
    const copy = [...slides];
    copy[slideIndex].fields.splice(fieldIndex, 1);
    setSlides(copy);
  };

  const handleFieldChange = (slideIndex, fieldIndex, key, value) => {
    const copy = [...slides];
    copy[slideIndex].fields[fieldIndex][key] = value;
    
    // Auto-update ID to match label in a safe camelCase way
    if (key === 'label') {
      const safeId = value
        .toLowerCase()
        .replace(/[^a-zA-Z0-9 ]/g, '')
        .replace(/\s+/g, '_');
      copy[slideIndex].fields[fieldIndex].id = safeId || `field_${Date.now()}`;
    }
    setSlides(copy);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    // Quick validation
    if (!templateName.trim()) {
      setError('Template name is required.');
      return;
    }

    if (slides.some(slide => !slide.title.trim() || slide.fields.some(f => !f.label.trim()))) {
      setError('All slide titles and question labels must be filled.');
      return;
    }

    const payload = {
      name: templateName,
      description: templateDesc,
      slides,
      is_active: isActive
    };

    try {
      if (editMode) {
        const res = await api.put(`/admin/templates/${selectedTemplate.id}`, payload);
        if (res.success) {
          setSuccess('Template updated successfully!');
          setIsEditing(false);
          setSelectedTemplate(res.data);
          fetchTemplates();
        }
      } else {
        const res = await api.post('/admin/templates', payload);
        if (res.success) {
          setSuccess('Template created successfully!');
          setIsEditing(false);
          setSelectedTemplate(res.data);
          fetchTemplates();
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to save template.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this template? Any inspections referencing this template will remain but it will be removed from new selection logs.')) {
      return;
    }

    setError('');
    setSuccess('');

    try {
      const res = await api.delete(`/admin/templates/${id}`);
      if (res.success) {
        setSuccess('Template deleted successfully.');
        setSelectedTemplate(null);
        fetchTemplates();
      }
    } catch (err) {
      setError(err.message || 'Failed to delete template. Make sure it has no active inspections linked.');
    }
  };

  if (loading) {
    return <div className="loading-container">Loading inspection templates panel...</div>;
  }

  return (
    <div className="main-content">
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '2.5rem', fontWeight: 800, fontFamily: 'var(--font-title)' }}>Inspection Templates</h1>
        <p style={{ color: 'var(--text-muted)' }}>Build and configure slides and form steps for field inspections</p>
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

      <div className="templates-split-grid">
        {/* Left Side: Templates List */}
        <div className="glass-card" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '1.1rem' }}>Templates list</h3>
            <button onClick={handleStartCreate} className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}>
              <Plus size={14} /> New
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {templates.map((temp) => (
              <div
                key={temp.id}
                onClick={() => handleSelectTemplate(temp)}
                style={{
                  padding: '1rem',
                  borderRadius: 'var(--radius-sm)',
                  border: `1px solid ${selectedTemplate?.id === temp.id ? 'var(--color-primary)' : 'var(--border-color)'}`,
                  background: selectedTemplate?.id === temp.id ? 'rgba(59, 130, 246, 0.05)' : 'none',
                  cursor: 'pointer',
                  transition: 'var(--transition)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h4 style={{ fontSize: '1rem', fontWeight: 600 }}>{temp.name}</h4>
                  <span className={`status-badge ${temp.is_active ? 'status-active' : 'status-inactive'}`} style={{ fontSize: '0.7rem', padding: '0.1rem 0.4rem' }}>
                    {temp.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {temp.description || 'No description provided'}
                </p>
              </div>
            ))}
            {templates.length === 0 && (
              <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1rem' }}>No templates found.</p>
            )}
          </div>
        </div>

        {/* Right Side: template details or editor */}
        <div className="glass-card" style={{ minHeight: '500px' }}>
          {!isEditing ? (
            /* Selected Template details view */
            selectedTemplate ? (
              <div>
                <div className="header-actions" style={{ marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
                  <div>
                    <h2 style={{ fontSize: '1.8rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <FileText size={24} style={{ color: 'var(--color-primary)' }} />
                      {selectedTemplate.name}
                    </h2>
                    <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>{selectedTemplate.description || 'No description'}</p>
                  </div>
                  <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                    <button onClick={() => handleStartEdit(selectedTemplate)} className="btn btn-secondary" style={{ padding: '0.5rem 1rem' }}>
                      <Edit2 size={14} /> Edit Template
                    </button>
                    <button onClick={() => handleDelete(selectedTemplate.id)} className="btn btn-danger" style={{ padding: '0.5rem 1rem' }}>
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                </div>

                <div style={{ marginTop: '1.5rem' }}>
                  <h3 style={{ fontSize: '1.2rem', marginBottom: '1rem', color: 'var(--text-muted)' }}>Slide Flow Structure</h3>
                  {(() => {
                    const parsedSlides = typeof selectedTemplate.slides === 'string'
                      ? JSON.parse(selectedTemplate.slides)
                      : selectedTemplate.slides;
                    
                    return (parsedSlides || []).map((slide, sIdx) => (
                      <div key={sIdx} style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', padding: '1.2rem', marginBottom: '1rem' }}>
                        <h4 style={{ fontSize: '1.05rem', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                          <ChevronRight size={18} />
                          Step {sIdx + 1}: {slide.title}
                        </h4>
                        
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', paddingLeft: '1.5rem' }}>
                          {slide.fields.map((f, fIdx) => (
                            <div key={fIdx} style={{ background: 'rgba(255,255,255,0.02)', padding: '0.75rem', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
                              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Type: <strong style={{ textTransform: 'uppercase', color: 'var(--text-main)', fontSize: '0.75rem' }}>{f.type.replace('_', ' ')}</strong></div>
                              <div style={{ fontWeight: 600, fontSize: '0.95rem', marginTop: '0.2rem' }}>{f.label}</div>
                              {f.type === 'dropdown' && f.options && (
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                                  Options: {f.options}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '400px', color: 'var(--text-muted)' }}>
                <FileText size={48} style={{ opacity: 0.5, marginBottom: '1rem' }} />
                <p>No template selected. Register one to see details.</p>
              </div>
            )
          ) : (
            /* Creating or editing template form */
            <form onSubmit={handleSave}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.5rem' }}>{editMode ? 'Modify Template Layout' : 'Create Template Layout'}</h3>
                <button type="button" onClick={() => setIsEditing(false)} className="btn btn-secondary" style={{ padding: '0.4rem 0.8rem' }}>
                  <X size={16} /> Close Editor
                </button>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="template-name-input">Template Name</label>
                <input
                  id="template-name-input"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Electrical Safety Inspection"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="template-desc-input">Description / Scope of Inspection</label>
                <textarea
                  id="template-desc-input"
                  className="form-textarea"
                  rows={2}
                  placeholder="Describe when to use this checklist..."
                  value={templateDesc}
                  onChange={(e) => setTemplateDesc(e.target.value)}
                />
              </div>

              {/* Dynamic Slides Section */}
              <div style={{ marginTop: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <h4 style={{ fontSize: '1.2rem', color: 'var(--text-muted)' }}>Slide Steps Sequence</h4>
                  <button type="button" onClick={handleAddSlide} className="btn btn-secondary" style={{ fontSize: '0.85rem', padding: '0.4rem 0.8rem' }}>
                    <Plus size={14} /> Add Slide Step
                  </button>
                </div>

                {slides.map((slide, slideIndex) => (
                  <div key={slideIndex} className="slide-builder-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', width: '70%' }}>
                        <span style={{ fontSize: '0.95rem', fontWeight: 'bold', color: 'var(--color-primary)' }}>Step {slideIndex + 1}:</span>
                        <input
                          type="text"
                          className="form-input"
                          style={{ padding: '0.4rem 0.75rem', fontSize: '0.95rem' }}
                          value={slide.title}
                          onChange={(e) => handleSlideTitleChange(slideIndex, e.target.value)}
                          placeholder="e.g., Structural Foundation Inspection"
                          required
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveSlide(slideIndex)}
                        className="btn btn-danger"
                        style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
                      >
                        <Trash2 size={14} /> Delete Slide
                      </button>
                    </div>

                    {/* Slide Fields list */}
                    <div style={{ marginTop: '1rem', paddingLeft: '1rem', borderLeft: '2px solid rgba(255,255,255,0.03)' }}>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.5rem', fontWeight: 600 }}>Questions / Input Fields</div>
                      {slide.fields.map((field, fieldIndex) => (
                        <div key={fieldIndex} className="field-builder-row">
                          <input
                            type="text"
                            className="form-input"
                            style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
                            value={field.label}
                            onChange={(e) => handleFieldChange(slideIndex, fieldIndex, 'label', e.target.value)}
                            placeholder="Question text or input label"
                            required
                          />
                          <select
                            className="form-select"
                            style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
                            value={field.type}
                            onChange={(e) => handleFieldChange(slideIndex, fieldIndex, 'type', e.target.value)}
                          >
                            <option value="text">Text Input / Note</option>
                            <option value="dropdown">Dropdown (Selection List)</option>
                            <option value="image_upload">Photo Capture / Regular Upload</option>
                            <option value="before_after">Before/After Image side-by-side</option>
                          </select>
                          {field.type === 'dropdown' ? (
                            <input
                              type="text"
                              className="form-input"
                              style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
                              value={field.options}
                              onChange={(e) => handleFieldChange(slideIndex, fieldIndex, 'options', e.target.value)}
                              placeholder="Pass,Fail,Repaired"
                              title="Comma-separated list of select options"
                              required
                            />
                          ) : (
                            <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', textAlign: 'center' }}>No options</div>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveField(slideIndex, fieldIndex)}
                            style={{ background: 'none', border: 'none', color: 'var(--color-danger)', cursor: 'pointer', padding: '0.2rem' }}
                            title="Remove Question"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleAddField(slideIndex)}
                        className="btn btn-secondary"
                        style={{ fontSize: '0.8rem', padding: '0.25rem 0.5rem', marginTop: '0.5rem' }}
                      >
                        <Plus size={12} /> Add Question
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem', marginTop: '1.5rem' }}>
                <input
                  id="template-active-input"
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  style={{ width: 'auto', cursor: 'pointer' }}
                />
                <label htmlFor="template-active-input" className="form-label" style={{ cursor: 'pointer', marginBottom: 0 }}>
                  Publish Template (Available to Engineers)
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '2.5rem' }}>
                <button type="button" onClick={() => setIsEditing(false)} className="btn btn-secondary">
                  Discard
                </button>
                <button type="submit" className="btn btn-primary">
                  {editMode ? 'Save Template Layout' : 'Create Template'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default Templates;
