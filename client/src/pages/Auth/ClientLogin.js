import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Smartphone, Lock, AlertCircle, CheckCircle, ArrowLeft, UserCheck, Mail, KeyRound } from 'lucide-react';

const ClientLogin = () => {
  const { loginAdmin, loginEngineer, sendOtp, verifyOtp, user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!authLoading && user) {
      if (user.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else if (user.role === 'engineer' || user.role === 'main_engineer') {
        navigate('/engineer/dashboard', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    }
  }, [user, authLoading, navigate]);

  const [loginMode, setLoginMode] = useState('engineer'); // 'engineer' | 'admin' | 'otp'
  const [engineerId, setEngineerId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const switchMode = (mode) => {
    setLoginMode(mode);
    setError('');
    setSuccess('');
    setPassword('');
    setOtpSent(false);
    setOtp('');
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      if (loginMode === 'admin') {
        const res = await loginAdmin(email, password);
        if (res.success) {
          navigate('/admin/dashboard', { replace: true });
        }
      } else {
        const res = await loginEngineer(engineerId, password);
        if (res.success) {
          navigate('/engineer/dashboard', { replace: true });
        }
      }
    } catch (err) {
      setError(err.message || 'Invalid credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const res = await sendOtp(mobile);
      if (res.success) {
        setOtpSent(true);
        const mockOtpText = res.data && res.data.otp ? ` (Mock OTP: ${res.data.otp})` : '';
        setSuccess(mockOtpText ? `OTP sent successfully!${mockOtpText}` : (res.message || 'OTP sent to your mobile number via SMS.'));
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

  const tabButtonStyle = (active) => ({
    flex: 1,
    padding: '0.55rem 0.75rem',
    borderRadius: 'var(--radius-sm)',
    border: active ? '1px solid var(--color-primary)' : '1px solid var(--border-color)',
    background: active ? 'var(--color-primary)' : 'transparent',
    color: active ? '#ffffff' : 'var(--text-muted)',
    fontWeight: 600,
    fontSize: '0.85rem',
    cursor: 'pointer',
    transition: 'all 0.2s ease'
  });

  return (
    <div className="auth-page">
      <div className="glass-card auth-card">
        <div className="auth-header">
          <div style={{ display: 'inline-flex', marginBottom: '1.5rem', background: '#ffffff', padding: '12px', borderRadius: '12px' }}>
            <img src="/logo.png" alt="Nandan Group Logo" style={{ height: '70px', objectFit: 'contain', display: 'block' }} />
          </div>
          <h2 className="auth-title">Field Inspection Portal</h2>
          <p className="auth-subtitle">Sign in for Administrators and Engineers</p>
        </div>

        {/* Mode Switcher */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
          <button type="button" onClick={() => switchMode('engineer')} style={tabButtonStyle(loginMode === 'engineer')}>
            Engineer
          </button>
          <button type="button" onClick={() => switchMode('admin')} style={tabButtonStyle(loginMode === 'admin')}>
            Admin
          </button>
          <button type="button" onClick={() => switchMode('otp')} style={tabButtonStyle(loginMode === 'otp')}>
            OTP
          </button>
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

        {loginMode !== 'otp' ? (
          <form onSubmit={handlePasswordLogin}>
            {loginMode === 'admin' ? (
              <div className="form-group">
                <label className="form-label" htmlFor="admin-email-input">Admin Email</label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}>
                    <Mail size={18} />
                  </span>
                  <input
                    id="admin-email-input"
                    type="email"
                    className="form-input"
                    placeholder="admin@fimapp.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    style={{ paddingLeft: '40px' }}
                    required
                  />
                </div>
              </div>
            ) : (
              <div className="form-group">
                <label className="form-label" htmlFor="engineer-id-input">Engineer ID</label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}>
                    <UserCheck size={18} />
                  </span>
                  <input
                    id="engineer-id-input"
                    type="text"
                    className="form-input"
                    placeholder="LEAD001 or SUB001"
                    value={engineerId}
                    onChange={(e) => setEngineerId(e.target.value)}
                    style={{ paddingLeft: '40px' }}
                    required
                  />
                </div>
              </div>
            )}

            <div className="form-group" style={{ marginBottom: '2rem' }}>
              <label className="form-label" htmlFor="password-input">Password</label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}>
                  <KeyRound size={18} />
                </span>
                <input
                  id="password-input"
                  type="password"
                  className="form-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ paddingLeft: '40px' }}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Signing In...' : (loginMode === 'admin' ? 'Sign In as Admin' : 'Sign In as Engineer')}
            </button>
          </form>
        ) : !otpSent ? (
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

        <div style={{ marginTop: '1.5rem', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          <p>
            {loginMode === 'otp'
              ? 'Please enter your registered mobile number to receive a one-time passcode.'
              : 'Use your assigned credentials to sign in without OTP.'}
          </p>
        </div>
      </div>
    </div>
  );
};

export default ClientLogin;
