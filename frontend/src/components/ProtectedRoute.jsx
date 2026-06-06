import { Navigate } from 'react-router-dom';

export default function ProtectedRoute({ children, adminOnly = false }) {
  const token = sessionStorage.getItem('hf_token') || localStorage.getItem('hf_token');
  const role = sessionStorage.getItem('role') || localStorage.getItem('role');

  if (!token) return <Navigate to="/login" replace />;
  if (adminOnly && role !== 'admin') return <Navigate to="/" replace />;
  return children;
}
