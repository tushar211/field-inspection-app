import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Check user session on app mount
  const checkAuth = async () => {
    try {
      const response = await api.get('/auth/self');
      if (response.success) {
        setUser(response.data);
      } else {
        setUser(null);
      }
    } catch (error) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const loginWithPassword = async (identifier, password) => {
    const res = await api.post('/auth/login', { identifier, password });
    if (res.success) setUser(res.data);
    return res;
  };

  const loginAdmin = async (email, password) => {
    const res = await api.post('/auth/admin-login', { email, password });
    if (res.success) setUser(res.data);
    return res;
  };

  const loginEngineer = async (engineer_id, password) => {
    const res = await api.post('/auth/engineer-login', { engineer_id, password });
    if (res.success) setUser(res.data);
    return res;
  };

  const sendOtp = async (mobile) => {
    return await api.post('/auth/send-otp', { mobile });
  };

  const verifyOtp = async (mobile, otp) => {
    const res = await api.post('/auth/verify-otp', { mobile, otp });
    if (res.success) setUser(res.data);
    return res;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (err) {
      console.error('Logout request failed', err);
    } finally {
      setUser(null);
      // Redirect to landing
      window.location.href = '/';
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        loginWithPassword,
        loginAdmin,
        loginEngineer,
        sendOtp,
        verifyOtp,
        logout,
        checkAuth
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
