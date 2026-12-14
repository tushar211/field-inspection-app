import axios from 'axios';

export const getApiUrl = () => {
  if (process.env.REACT_APP_API_URL) {
    return process.env.REACT_APP_API_URL.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location.port) {
    return `http://${window.location.hostname}:5001/api`;
  }
  return '/api';
};

export const getAssetUrl = (filePath) => {
  if (!filePath) return '';
  if (filePath.startsWith('http://') || filePath.startsWith('https://') || filePath.startsWith('data:')) {
    return filePath;
  }
  const apiUrl = getApiUrl();
  const origin = apiUrl.endsWith('/api') ? apiUrl.slice(0, -4) : apiUrl.replace(/\/api$/, '');
  return `${origin}${filePath}`;
};

const API_URL = getApiUrl();

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true, // Crucial for sending and receiving httpOnly cookies
  headers: {
    'Content-Type': 'application/json'
  }
});

// Response Interceptor for centralized error and data mapping
api.interceptors.response.use(
  (response) => {
    // Check if response matches standard { success, data, message, error }
    return response.data;
  },
  (error) => {
    const errorResponse = error.response?.data;
    console.log(errorResponse);
    // Format error payload to match consistent response structure
    const formattedError = {
      success: false,
      data: null,
      message: errorResponse?.message || 'A network error occurred. Please check your connection and try again.',
      error: errorResponse?.error || error.message || 'NetworkError',
      status: error.response?.status || 500
    };

    return Promise.reject(formattedError);
  }
);

export default api;
