import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';

export default function RegisterPage() {
  const { register, loading, error } = useAuthStore();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setLocalError('两次密码不一致');
      return;
    }
    setLocalError(null);
    try {
      await register(username, password);
      navigate('/', { replace: true });
    } catch (e) {
      console.error('Register failed:', e);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-white">
      <div className="w-full max-w-sm">
        <div className="text-center mb-10">
          <h1 className="text-[40px] font-bold text-primary-800">MyMenu</h1>
          <p className="text-primary-400 mt-2 text-[17px]">创建你的菜单管家</p>
        </div>
        <form onSubmit={onSubmit} className="space-y-4">
          <label htmlFor="reg-username" className="sr-only">用户名</label>
          <input
            id="reg-username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="用户名"
            className="w-full bg-primary-50 rounded-xl px-4 py-3.5 text-[15px] text-primary-800 placeholder-primary-400 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
            required
            minLength={3}
            maxLength={20}
            pattern="[a-zA-Z0-9_]+"
            autoComplete="username"
          />
          <p className="text-xs text-primary-400 -mt-2">3-20 字符，字母数字下划线</p>
          <label htmlFor="reg-password" className="sr-only">密码</label>
          <input
            id="reg-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="密码"
            className="w-full bg-primary-50 rounded-xl px-4 py-3.5 text-[15px] text-primary-800 placeholder-primary-400 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
            required
            minLength={6}
            autoComplete="new-password"
          />
          <label htmlFor="reg-confirm" className="sr-only">确认密码</label>
          <input
            id="reg-confirm"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="确认密码"
            className="w-full bg-primary-50 rounded-xl px-4 py-3.5 text-[15px] text-primary-800 placeholder-primary-400 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
            required
            minLength={6}
            autoComplete="new-password"
          />
          {password !== confirm && confirm && (
            <div className="text-xs text-red-500">两次密码不一致</div>
          )}
          {(localError || error) && <div className="text-sm text-red-500 text-center">{localError || error}</div>}
          <button
            type="submit"
            disabled={loading || password !== confirm}
            className="w-full bg-[#0071e3] hover:bg-[#0077ed] active:bg-[#006edb] text-white font-medium py-3.5 rounded-full text-[15px] transition-all disabled:opacity-50"
          >
            {loading ? '注册中...' : '注册'}
          </button>
        </form>
        <p className="text-sm text-primary-400 mt-6 text-center">
          已有账号？
          <Link to="/login" className="text-[#0071e3] hover:underline ml-1">登录</Link>
        </p>
      </div>
    </div>
  );
}
