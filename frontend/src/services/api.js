import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json'
  }
});

function getSessionToken() {
  return sessionStorage.getItem('hf_token') || localStorage.getItem('hf_token');
}

api.interceptors.request.use((config) => {
  const token = getSessionToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use((response) => response, (error) => {
  const status = error?.response?.status;
  if (status === 401) {
    sessionStorage.removeItem('hf_token');
    localStorage.removeItem('hf_token');
  }
  return Promise.reject(error);
});

export default api;
