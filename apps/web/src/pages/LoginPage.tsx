import { FormEvent, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';

export default function LoginPage() {
  const { login, loading, error } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await login(username, password);
      const from = (location.state as { from?: Location })?.from?.pathname || '/';
      navigate(from, { replace: true });
    } catch (e) {
      console.error('Login failed:', e);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-white">
      <div className="w-full max-w-sm">
        <div className="text-center mb-10">
          <h1 className="text-[40px] font-bold text-primary-800">MyMenu</h1>
          <p className="text-primary-400 mt-2 text-[17px]">今天吃什么好呢？</p>
        </div>
        <form onSubmit={onSubmit} className="space-y-4">
          <label htmlFor="login-username" className="sr-only">用户名</label>
          <input
            id="login-username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="用户名"
            className="w-full bg-primary-50 rounded-xl px-4 py-3.5 text-[15px] text-primary-800 placeholder-primary-400 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
            required
            autoComplete="username"
          />
          <label htmlFor="login-password" className="sr-only">密码</label>
          <input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="密码"
            className="w-full bg-primary-50 rounded-xl px-4 py-3.5 text-[15px] text-primary-800 placeholder-primary-400 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
            required
            autoComplete="current-password"
          />
          {error && <div className="text-sm text-red-500 text-center">{error}</div>}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#0071e3] hover:bg-[#0077ed] active:bg-[#006edb] text-white font-medium py-3.5 rounded-full text-[15px] transition-all disabled:opacity-50"
          >
            {loading ? '登录中...' : '登录'}
          </button>
        </form>
        <p className="text-sm text-primary-400 mt-6 text-center">
          还没有账号？
          <Link to="/register" className="text-[#0071e3] hover:underline ml-1">注册</Link>
        </p>
      </div>
    </div>
  );
}
