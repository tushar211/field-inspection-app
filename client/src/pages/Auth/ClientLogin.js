import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Smartphone, Lock, AlertCircle, CheckCircle, ArrowLeft } from 'lucide-react';

const ClientLogin = () => {
  const { sendOtp, verifyOtp, user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!authLoading && user) {
      if (user.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else if (user.role === 'engineer') {
        navigate('/engineer/dashboard', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    }
  }, [user, authLoading, navigate]);
  
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const res = await sendOtp(mobile);
      if (res.success) {
        setOtpSent(true);
        const mockOtpText = res.data && res.data.otp ? ` (Mock OTP: ${res.data.otp})` : ' (check server console log)';
        setSuccess(`OTP sent successfully!${mockOtpText}`);
      }
    } catch (err) {
      setError(err.message || 'Failed to send OTP. Make sure mobile number is valid and registered.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const res = await verifyOtp(mobile, otp);
      if (res.success) {
        // Redirection will happen automatically via useEffect based on user.role
        if (res.data.role === 'admin') {
          navigate('/admin/dashboard', { replace: true });
        } else {
          navigate('/engineer/dashboard', { replace: true });
        }
      }
    } catch (err) {
      setError(err.message || 'Invalid or expired OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setOtpSent(false);
    setOtp('');
    setError('');
    setSuccess('');
  };

  return (
    <div className="auth-page">
      <div className="glass-card auth-card">
        <div className="auth-header">
          <div style={{ display: 'inline-flex', padding: '12px', background: 'rgba(99, 102, 241, 0.1)', borderRadius: '12px', marginBottom: '1rem', color: 'var(--color-secondary)' }}>
            <Smartphone size={32} />
          </div>
          <h2 className="auth-title">FIMS Portal Login</h2>
          <p className="auth-subtitle">Log in using your registered mobile number</p>
        </div>

        {error && (
          <div className="alert alert-error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="alert alert-success">
            <CheckCircle size={18} />
            <span>{success}</span>
          </div>
        )}

        {!otpSent ? (
          /* Step 1: Input Mobile Number */
          <form onSubmit={handleSendOtp}>
            <div className="form-group" style={{ marginBottom: '2rem' }}>
              <label className="form-label" htmlFor="mobile-input">Mobile Number</label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}>
                  <Smartphone size={18} />
                </span>
                <input
                  id="mobile-input"
                  type="tel"
                  className="form-input"
                  placeholder="+919876543210"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  style={{ paddingLeft: '40px' }}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Sending OTP...' : 'Send OTP'}
            </button>
          </form>
        ) : (
          /* Step 2: Input OTP Code */
          <form onSubmit={handleVerifyOtp}>
            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
              <label className="form-label">Phone Number</label>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(255,255,255,0.03)', padding: '0.5rem 1rem', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
                <span>{mobile}</span>
                <button type="button" onClick={handleReset} style={{ background: 'none', border: 'none', color: 'var(--color-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.85rem' }}>
                  <ArrowLeft size={14} /> Change
                </button>
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '2rem' }}>
              <label className="form-label" htmlFor="otp-input">Enter OTP Code</label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}>
                  <Lock size={18} />
                </span>
                <input
                  id="otp-input"
                  type="text"
                  maxLength={6}
                  className="form-input"
                  placeholder="123456"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  style={{ paddingLeft: '40px', letterSpacing: '0.5rem', textAlign: 'center', fontWeight: 'bold' }}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Verifying...' : 'Verify & Sign In'}
            </button>
          </form>
        )}

        <div style={{ marginTop: '1.5rem', textAlign: 'center', fontSize: '0.9rem' }}>
          <p style={{ color: 'var(--text-muted)' }}>
            Are you staff?{' '}
            <Link to="/engineer/login" style={{ color: 'var(--color-success)', textDecoration: 'none', fontWeight: 600 }}>
              Engineer Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default ClientLogin;
