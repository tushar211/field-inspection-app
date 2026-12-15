import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Send, CornerDownRight, MessageSquare, User } from 'lucide-react';

const SlideComments = ({ inspectionId, slideIndex }) => {
  const { user } = useAuth();
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [replyToId, setReplyToId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fetchComments = async () => {
    if (!inspectionId) return;
    setLoading(true);
    try {
      const res = await api.get(`/comments/${inspectionId}`);
      if (res.success) {
        setComments(res.data);
      }
    } catch (err) {
      console.error('Failed to fetch comments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComments();
  }, [inspectionId, slideIndex]);

  // Filter comments for the current slide
  const slideComments = comments.filter(c => c.slide_index === slideIndex);

  // Group comments by parent_id
  const commentsByParent = {};
  const rootComments = [];

  slideComments.forEach(comment => {
    if (!comment.parent_id) {
      rootComments.push(comment);
    } else {
      if (!commentsByParent[comment.parent_id]) {
        commentsByParent[comment.parent_id] = [];
      }
      commentsByParent[comment.parent_id].push(comment);
    }
  });

  const handlePostComment = async (e, parentId = null) => {
    e.preventDefault();
    const text = parentId ? replyText : newComment;
    if (!text.trim()) return;

    setSubmitting(true);
    try {
      const res = await api.post(`/comments/${inspectionId}`, {
        slide_index: slideIndex,
        comment: text.trim(),
        parent_id: parentId
      });

      if (res.success) {
        // Add new comment to local state
        setComments(prev => [...prev, res.data]);
        if (parentId) {
          setReplyToId(null);
          setReplyText('');
        } else {
          setNewComment('');
        }
      }
    } catch (err) {
      console.error('Failed to submit comment:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const getRoleBadgeStyle = (role) => {
    switch (role) {
      case 'admin':
        return { background: 'rgba(239, 68, 68, 0.1)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.2)' };
      case 'main_engineer':
        return { background: 'rgba(139, 92, 246, 0.1)', color: '#c084fc', border: '1px solid rgba(139, 92, 246, 0.2)' };
      default:
        return { background: 'rgba(59, 130, 246, 0.1)', color: '#60a5fa', border: '1px solid rgba(59, 130, 246, 0.2)' };
    }
  };

  const formatRoleName = (role) => {
    if (role === 'admin') return 'Admin';
    if (role === 'main_engineer') return 'Lead Engineer';
    return 'Sub Engineer';
  };

  // Recursive component to render comments thread
  const CommentNode = ({ comment, depth = 0 }) => {
    const replies = commentsByParent[comment.id] || [];
    const isReplying = replyToId === comment.id;

    return (
      <div 
        style={{ 
          marginLeft: depth > 0 ? (depth <= 2 ? '0.85rem' : '0.4rem') : '0', 
          borderLeft: depth > 0 ? '1.5px solid var(--border-color)' : 'none',
          paddingLeft: depth > 0 ? '0.65rem' : '0',
          marginTop: '0.75rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.25rem',
          minWidth: 0
        }}
      >
        <div 
          className="glass-card" 
          style={{ 
            padding: '0.75rem 1rem', 
            background: 'var(--bg-card-hover)', 
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-sm)'
          }}
        >
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div style={{
                background: 'rgba(255,255,255,0.05)',
                width: '26px',
                height: '26px',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <User size={14} style={{ color: 'var(--text-muted)' }} />
              </div>
              <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{comment.user_name}</span>
              <span style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                padding: '0.1rem 0.4rem',
                borderRadius: '4px',
                textTransform: 'uppercase',
                ...getRoleBadgeStyle(comment.user_role)
              }}>
                {formatRoleName(comment.user_role)}
              </span>
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {new Date(comment.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} &middot; {new Date(comment.created_at).toLocaleDateString()}
            </span>
          </div>

          {/* Comment body */}
          <p style={{ fontSize: '0.9rem', color: 'var(--text-main)', margin: '0.2rem 0 0.5rem 0', whiteSpace: 'pre-wrap', lineHeight: '1.4' }}>
            {comment.comment}
          </p>

          {/* Actions */}
          {user && (
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button 
                onClick={() => {
                  if (isReplying) {
                    setReplyToId(null);
                    setReplyText('');
                  } else {
                    setReplyToId(comment.id);
                    setReplyText('');
                  }
                }} 
                style={{ 
                  background: 'none', 
                  border: 'none', 
                  color: 'var(--color-primary)', 
                  fontSize: '0.75rem', 
                  fontWeight: 600, 
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.2rem',
                  padding: 0
                }}
              >
                <CornerDownRight size={12} /> {isReplying ? 'Cancel' : 'Reply'}
              </button>
            </div>
          )}
        </div>

        {/* Reply form */}
        {isReplying && (
          <form 
            onSubmit={(e) => handlePostComment(e, comment.id)} 
            style={{ 
              marginLeft: '0.5rem', 
              display: 'flex', 
              gap: '0.5rem', 
              marginTop: '0.4rem',
              alignItems: 'center',
              flexWrap: 'wrap'
            }}
          >
            <input 
              type="text" 
              className="form-input" 
              placeholder={`Reply to ${comment.user_name}...`} 
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem', flex: '1 1 160px', minWidth: 0 }}
              required
              autoFocus
            />
            <button 
              type="submit" 
              className="btn btn-primary" 
              style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
              disabled={submitting || !replyText.trim()}
            >
              Post
            </button>
          </form>
        )}

        {/* Nested replies */}
        {replies.map(reply => (
          <CommentNode key={reply.id} comment={reply} depth={depth + 1} />
        ))}
      </div>
    );
  };

  return (
    <div style={{ marginTop: '2rem', borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem' }}>
      <h3 style={{ fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
        <MessageSquare size={18} style={{ color: 'var(--color-primary)' }} />
        Slide Discussion ({slideComments.length})
      </h3>

      {/* Main Comment Input */}
      {user && (
        <form onSubmit={(e) => handlePostComment(e)} style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
          <textarea 
            className="form-input" 
            placeholder="Add a slide review note / question here (Reddit-style replies allowed)..." 
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            style={{ flex: 1, height: '40px', minHeight: '40px', padding: '0.5rem 0.75rem', fontSize: '0.85rem', resize: 'none' }}
            required
          />
          <button 
            type="submit" 
            className="btn btn-primary" 
            style={{ padding: '0 1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            disabled={submitting || !newComment.trim()}
          >
            <Send size={16} />
          </button>
        </form>
      )}

      {/* Comment List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        {rootComments.map(comment => (
          <CommentNode key={comment.id} comment={comment} />
        ))}
        {rootComments.length === 0 && !loading && (
          <div style={{ 
            padding: '1.5rem', 
            textAlign: 'center', 
            background: 'rgba(255,255,255,0.01)', 
            border: '1px dashed var(--border-color)', 
            borderRadius: 'var(--radius-sm)'
          }}>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontStyle: 'italic', margin: 0 }}>
              No review notes for this slide yet.
            </p>
          </div>
        )}
        {loading && <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Loading discussion...</div>}
      </div>
    </div>
  );
};

export default SlideComments;
