import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) { setError('两次密码不一致'); return; }
    setLoading(true);
    try {
      await api.patch('/auth/password', { oldPassword, newPassword });
      setDone(true);
    } catch (e: any) {
      setError(e.message || '修改失败');
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="max-w-md mx-auto px-4 pt-12 text-center">
        <div className="bg-green-50 border border-green-200 rounded-xl p-6">
          <p className="text-green-800 font-medium mb-4">密码修改成功</p>
          <button onClick={() => navigate('/')} className="text-[#0071e3] hover:underline text-sm">返回首页</button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 pt-12">
      <h1 className="text-xl font-semibold text-primary-800 mb-6">修改密码</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          type="password"
          value={oldPassword}
          onChange={e => setOldPassword(e.target.value)}
          placeholder="当前密码"
          className="w-full rounded-xl border border-primary-200 px-4 py-2.5 text-sm outline-none focus:border-[#0071e3] transition-colors"
          required
        />
        <input
          type="password"
          value={newPassword}
          onChange={e => setNewPassword(e.target.value)}
          placeholder="新密码（6位以上）"
          className="w-full rounded-xl border border-primary-200 px-4 py-2.5 text-sm outline-none focus:border-[#0071e3] transition-colors"
          required
          minLength={6}
        />
        <input
          type="password"
          value={confirmPassword}
          onChange={e => setConfirmPassword(e.target.value)}
          placeholder="确认新密码"
          className="w-full rounded-xl border border-primary-200 px-4 py-2.5 text-sm outline-none focus:border-[#0071e3] transition-colors"
          required
          minLength={6}
        />
        {error && <p className="text-sm text-red-500">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-xl bg-[#0071e3] text-white text-sm font-medium hover:bg-[#0077ed] disabled:opacity-50 transition-colors"
        >
          {loading ? '修改中...' : '确认修改'}
        </button>
      </form>
    </div>
  );
}
