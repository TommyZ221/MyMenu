import { useState, useEffect, useRef } from 'react';
import { useAuthStore, User } from '../stores/auth.store';
import { api } from '../lib/api';

interface BugReport {
  id: string;
  title: string;
  description: string;
  screenshot: string | null;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'WONT_FIX';
  createdAt: string;
  user: { id: string; username: string };
}

function isAdmin(user: User | null): boolean {
  return (user as any)?.role === 'ADMIN';
}

const STATUS_LABELS: Record<string, string> = {
  OPEN: '待处理',
  IN_PROGRESS: '处理中',
  RESOLVED: '已修复',
  WONT_FIX: '忽略',
};

const STATUS_COLORS: Record<string, string> = {
  OPEN: 'bg-yellow-100 text-yellow-800',
  IN_PROGRESS: 'bg-blue-100 text-blue-800',
  RESOLVED: 'bg-green-100 text-green-800',
  WONT_FIX: 'bg-gray-100 text-gray-500',
};

export default function BugReportsPage() {
  const { user } = useAuthStore();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const [reports, setReports] = useState<BugReport[]>([]);
  const [filter, setFilter] = useState('');
  const [loadingReports, setLoadingReports] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      if (file) formData.append('screenshot', file);
      const API_BASE = (import.meta as any).env?.VITE_API_BASE_URL || '/api';
      const token = localStorage.getItem('mymenu.token');
      const res = await fetch(`${API_BASE}/bug-reports`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      if (!res.ok) throw new Error('提交失败');
      setTitle('');
      setDescription('');
      setFile(null);
      setPreview(null);
      setDone(true);
      if (isAdmin(user)) loadReports();
    } catch (e: any) {
      alert(e.message || '提交失败');
    } finally {
      setSubmitting(false);
    }
  }

  async function loadReports() {
    setLoadingReports(true);
    try {
      const url = filter ? `/bug-reports/admin?status=${filter}` : '/bug-reports/admin';
      const data = await api.get<BugReport[]>(url);
      setReports(data);
    } catch { /* ignore */ }
    setLoadingReports(false);
  }

  async function updateStatus(id: string, status: string) {
    try {
      await api.patch(`/bug-reports/${id}/status`, { status });
      loadReports();
    } catch { alert('更新失败'); }
  }

  useEffect(() => {
    if (isAdmin(user)) loadReports();
  }, [user, filter]);

  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="max-w-2xl mx-auto px-4 pt-6 pb-12">
      <h1 className="text-xl font-semibold text-primary-800 mb-6">Bug 反馈</h1>

      {done ? (
        <div className="bg-green-50 border border-green-200 rounded-xl p-6 text-center">
          <p className="text-green-800 font-medium mb-2">感谢你的反馈！</p>
          <p className="text-green-600 text-sm mb-4">我们会尽快处理。</p>
          <button
            onClick={() => setDone(false)}
            className="text-[#0071e3] hover:underline text-sm"
          >
            再提交一条
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 mb-8">
          <div>
            <label className="block text-sm font-medium text-primary-700 mb-1">标题</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              placeholder="简述遇到的问题..."
              className="w-full rounded-xl border border-primary-200 px-4 py-2.5 text-sm outline-none focus:border-[#0071e3] transition-colors"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-primary-700 mb-1">描述</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
              rows={4}
              placeholder="详细描述操作步骤、期望结果和实际结果..."
              className="w-full rounded-xl border border-primary-200 px-4 py-2.5 text-sm outline-none focus:border-[#0071e3] transition-colors resize-y"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-primary-700 mb-1">截图（可选）</label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded-xl border border-primary-200 text-sm text-primary-600 hover:bg-primary-50 transition-colors"
              >
                选择图片
              </button>
              {file && (
                <span className="text-sm text-primary-500">{file.name}</span>
              )}
            </div>
            {preview && (
              <div className="mt-2">
                <img src={preview} alt="预览" className="max-h-40 rounded-lg border border-primary-200" />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-[#0071e3] text-white text-sm font-medium hover:bg-[#0077ed] disabled:opacity-50 transition-colors"
          >
            {submitting ? '提交中...' : '提交反馈'}
          </button>
        </form>
      )}

      {isAdmin(user) && (
        <div>
          <h2 className="text-lg font-semibold text-primary-800 mb-4">所有反馈</h2>

          <div className="flex gap-2 mb-4 flex-wrap">
            {['', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'WONT_FIX'].map((s) => (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={`px-3 py-1 rounded-lg text-xs transition-colors ${
                  filter === s
                    ? 'bg-[#0071e3] text-white'
                    : 'bg-primary-50 text-primary-600 hover:bg-primary-100'
                }`}
              >
                {s ? STATUS_LABELS[s] : '全部'}
              </button>
            ))}
          </div>

          {loadingReports ? (
            <p className="text-primary-400 text-sm">加载中...</p>
          ) : reports.length === 0 ? (
            <p className="text-primary-400 text-sm">暂无反馈</p>
          ) : (
            <div className="space-y-3">
              {reports.map((r) => (
                <div key={r.id} className="border border-primary-100 rounded-xl p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h3 className="font-medium text-primary-800">{r.title}</h3>
                      <p className="text-xs text-primary-400 mt-0.5">
                        {r.user.username} · {new Date(r.createdAt).toLocaleDateString('zh-CN')}
                      </p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[r.status]}`}>
                      {STATUS_LABELS[r.status]}
                    </span>
                  </div>
                  <p className="text-sm text-primary-600 whitespace-pre-wrap">{r.description}</p>
                  {r.screenshot && (
                    <a
                      href={`${(import.meta as any).env?.VITE_API_BASE_URL || '/api'}/../${r.screenshot}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block mt-2 text-xs text-[#0071e3] hover:underline"
                    >
                      查看截图 ↗
                    </a>
                  )}
                  <div className="mt-3 flex gap-2">
                    {['OPEN', 'IN_PROGRESS', 'RESOLVED', 'WONT_FIX'].filter((s) => s !== r.status).map((s) => (
                      <button
                        key={s}
                        onClick={() => updateStatus(r.id, s)}
                        className="text-xs px-2 py-1 rounded-lg bg-primary-50 text-primary-600 hover:bg-primary-100 transition-colors"
                      >
                        标记为{STATUS_LABELS[s]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
