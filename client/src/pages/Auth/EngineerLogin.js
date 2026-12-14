import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { UserCheck, KeyRound, AlertCircle, HardHat } from 'lucide-react';

const EngineerLogin = () => {
  const { loginEngineer, user, loading: authLoading } = useAuth();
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
  const [engineerId, setEngineerId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await loginEngineer(engineerId, password);
      if (res.success) {
        navigate('/engineer/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Invalid Engineer ID or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="glass-card auth-card">
        <div className="auth-header">
          <div style={{ display: 'inline-flex', padding: '12px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '12px', marginBottom: '1rem', color: 'var(--color-success)' }}>
            <HardHat size={32} />
          </div>
          <h2 className="auth-title">Engineer Portal</h2>
          <p className="auth-subtitle">Sign in using your assigned Engineer ID and password</p>
        </div>

        {error && (
          <div className="alert alert-error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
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
                placeholder="ENG-101"
                value={engineerId}
                onChange={(e) => setEngineerId(e.target.value)}
                style={{ paddingLeft: '40px' }}
                required
              />
            </div>
          </div>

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
            {loading ? 'Verifying Credentials...' : 'Sign In as Engineer'}
          </button>
        </form>

        <div style={{ marginTop: '1.5rem', textAlign: 'center', fontSize: '0.9rem' }}>
          <p style={{ color: 'var(--text-muted)' }}>
            Not an engineer?{' '}
            <Link to="/login" style={{ color: 'var(--color-secondary)', textDecoration: 'none', fontWeight: 600 }}>
              Client Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default EngineerLogin;
