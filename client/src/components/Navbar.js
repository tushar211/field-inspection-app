import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Users, ClipboardList, LogOut, CheckSquare } from 'lucide-react';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) return null;

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="navbar">
      <div className="navbar-top">
        <div className="nav-brand" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }} onClick={() => {
          if (user.role === 'admin') navigate('/admin/dashboard');
          else if (user.role === 'engineer' || user.role === 'main_engineer') navigate('/engineer/dashboard');
        }}>
          <img src="/logo.png" alt="Nandan Group Logo" style={{ height: '28px', objectFit: 'contain', display: 'block' }} />
        </div>

        <div className="nav-user">
          <span className="user-badge" style={{ textTransform: 'capitalize' }}>
            {user.role === 'admin' ? 'Admin' : (user.role === 'main_engineer' ? `Lead: ${user.name}` : `Eng: ${user.name}`)}
          </span>
          <button
            onClick={logout}
            className="logout-btn"
            title="Logout"
          >
            <LogOut size={14} />
          </button>
        </div>
      </div>

      <div className="navbar-bottom">
        {/* Admin Navigation */}
        {user.role === 'admin' && (
          <>
            <Link to="/admin/dashboard" className={`nav-link ${isActive('/admin/dashboard') ? 'active' : ''}`}>
              Dashboard
            </Link>
            <Link to="/admin/engineers" className={`nav-link ${isActive('/admin/engineers') ? 'active' : ''}`}>
              <Users size={14} /> Engineers
            </Link>
            <Link to="/admin/inspections" className={`nav-link ${isActive('/admin/inspections') ? 'active' : ''}`}>
              <ClipboardList size={14} /> Sites
            </Link>
          </>
        )}

        {/* Engineer Navigation */}
        {(user.role === 'engineer' || user.role === 'main_engineer') && (
          <>
            <Link to="/engineer/dashboard" className={`nav-link ${isActive('/engineer/dashboard') ? 'active' : ''}`}>
              Dashboard
            </Link>
          </>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
