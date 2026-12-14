import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import { ThemeProvider } from './context/ThemeContext';
import ThemeToggle from './components/ThemeToggle';

// Auth Pages
import ClientLogin from './pages/Auth/ClientLogin';
import AdminLogin from './pages/Auth/AdminLogin';
import EngineerLogin from './pages/Auth/EngineerLogin';

// Admin Pages
import AdminDashboard from './pages/Admin/Dashboard';
import AdminEngineers from './pages/Admin/Engineers';
import AdminTemplates from './pages/Admin/Templates';
import AdminInspections from './pages/Admin/Inspections';
import AdminInspectionDetail from './pages/Admin/InspectionDetail';

// Engineer Pages
import EngineerDashboard from './pages/Engineer/Dashboard';
import EngineerInspectionForm from './pages/Engineer/InspectionForm';

// Role Guard Component
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="loading-container">Authenticating session...</div>;
  }

  if (!user) {
    // If not authenticated, redirect to the corresponding login portal
    if (allowedRoles.includes('admin')) {
      return <Navigate to="/admin/login" replace />;
    } else if (allowedRoles.includes('engineer') || allowedRoles.includes('main_engineer')) {
      return <Navigate to="/engineer/login" replace />;
    } else {
      return <Navigate to="/login" replace />;
    }
  }

  if (!allowedRoles.includes(user.role)) {
    // If authenticated but role is not authorized, redirect to their home portal
    if (user.role === 'admin') {
      return <Navigate to="/admin/dashboard" replace />;
    } else if (user.role === 'engineer' || user.role === 'main_engineer') {
      return <Navigate to="/engineer/dashboard" replace />;
    } else {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return children;
};

// Home Redirect Component (Landing router)
const HomeRedirect = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="loading-container font-title">Loading FIMS...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />;
  } else if (user.role === 'engineer' || user.role === 'main_engineer') {
    return <Navigate to="/engineer/dashboard" replace />;
  } else {
    return <Navigate to="/dashboard" replace />;
  }
};

const App = () => {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <ThemeProvider>
          <div className="app-container">
            <Navbar />
            <ThemeToggle />
            <Routes>
            {/* Landing & Shared Login Routes */}
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<ClientLogin />} />
            <Route path="/admin" element={<Navigate to="/admin/login" replace />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/engineer/login" element={<EngineerLogin />} />

            {/* Admin Dashboard Protected Routes */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/engineers"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminEngineers />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/templates"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminTemplates />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/inspections"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminInspections />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/inspections/:id"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminInspectionDetail />
                </ProtectedRoute>
              }
            />

            {/* Engineer Dashboard Protected Routes */}
            <Route
              path="/engineer/dashboard"
              element={
                <ProtectedRoute allowedRoles={['engineer', 'main_engineer']}>
                  <EngineerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/engineer/inspection/:id"
              element={
                <ProtectedRoute allowedRoles={['engineer', 'main_engineer']}>
                  <EngineerInspectionForm />
                </ProtectedRoute>
              }
            />

            {/* Fallback Catch-all Route */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </div>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
