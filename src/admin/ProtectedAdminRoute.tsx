import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { apiUrl } from '../api/config';
import AdminLayout from './AdminLayout';

const ProtectedAdminRoute = () => {
  const [state, setState] = useState<'checking' | 'valid' | 'invalid' | 'error'>('checking');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const token = localStorage.getItem('adminToken');
    if (!token) { setState('invalid'); return; }
    setState('checking');
    fetch(apiUrl('/api/admin/me'), { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(async response => {
        if (response.status === 401 || response.status === 403) {
          for (const key of ['adminToken', 'adminRole', 'adminUser']) localStorage.removeItem(key);
          setState('invalid');
          return;
        }
        if (!response.ok) throw new Error('Session validation failed');
        const user = await response.json();
        if (!['admin', 'superadmin'].includes(user.role)) { setState('invalid'); return; }
        localStorage.setItem('adminRole', user.role);
        setState('valid');
      }).catch(() => { if (!controller.signal.aborted) setState('error'); });
    return () => controller.abort();
  }, [attempt]);
  if (state === 'invalid') return <Navigate to="/admin/login" replace />;
  if (state === 'checking') return <p role="status">Checking your session...</p>;
  if (state === 'error') return <div role="alert">Could not connect to the server. <button onClick={() => setAttempt(value => value + 1)}>Retry</button></div>;
  return <AdminLayout />;
};
export default ProtectedAdminRoute;
