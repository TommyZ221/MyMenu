import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { setAuthToken } from '../lib/api';
import { storage } from '../lib/storage';
import { useAuthStore } from '../stores/auth.store';

export default function OAuthCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const init = useAuthStore(s => s.init);
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const token = params.get('token');
    if (!token) { navigate('/login', { replace: true }); return; }
    storage.setToken(token);
    setAuthToken(token);
    init().then(() => navigate('/', { replace: true }));
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-primary-400">登录中...</p>
    </div>
  );
}
