import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Shield, Users, FileText, ClipboardList, LogOut, CheckSquare } from 'lucide-react';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) return null;

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="navbar">
      <div className="nav-brand" style={{ cursor: 'pointer' }} onClick={() => {
        if (user.role === 'admin') navigate('/admin/dashboard');
        else if (user.role === 'engineer') navigate('/engineer/dashboard');
        else navigate('/dashboard');
      }}>
        <CheckSquare size={26} style={{ color: 'var(--color-primary)' }} />
        <span>FIMS</span>
      </div>

      <div className="nav-links">
        {/* Admin Navigation */}
        {user.role === 'admin' && (
          <>
            <Link to="/admin/dashboard" className={`nav-link ${isActive('/admin/dashboard') ? 'active' : ''}`}>
              Dashboard
            </Link>
            <Link to="/admin/engineers" className={`nav-link ${isActive('/admin/engineers') ? 'active' : ''}`}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <Users size={16} /> Engineers
              </span>
            </Link>
            <Link to="/admin/templates" className={`nav-link ${isActive('/admin/templates') ? 'active' : ''}`}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <FileText size={16} /> Templates
              </span>
            </Link>
            <Link to="/admin/inspections" className={`nav-link ${isActive('/admin/inspections') ? 'active' : ''}`}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <ClipboardList size={16} /> Inspections
              </span>
            </Link>
          </>
        )}

        {/* Engineer Navigation */}
        {user.role === 'engineer' && (
          <>
            <Link to="/engineer/dashboard" className={`nav-link ${isActive('/engineer/dashboard') ? 'active' : ''}`}>
              Dashboard
            </Link>
          </>
        )}

        {/* Client Navigation */}
        {user.role === 'client' && (
          <>
            <Link to="/dashboard" className={`nav-link ${isActive('/dashboard') ? 'active' : ''}`}>
              My Inspections
            </Link>
          </>
        )}

        {/* User profile & Logout */}
        <div className="nav-user">
          <span className="user-badge" style={{ textTransform: 'capitalize' }}>
            {user.role === 'admin' ? 'Admin' : user.role === 'engineer' ? `Eng: ${user.name}` : `Client`}
          </span>
          <button
            onClick={logout}
            className="btn btn-secondary"
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
