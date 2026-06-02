import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { menusApi, MenuListItem } from '../lib/menus.api';

function fmtDate(s: string): string {
  return s.slice(0, 10);
}

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

type MenuStatus = 'FUTURE' | 'TODAY' | 'PAST';

function classifyMenu(menu: MenuListItem, today: string): MenuStatus {
  const start = fmtDate(menu.startDate);
  const end = fmtDate(menu.endDate);
  if (end < today) return 'PAST';
  if (start > today) return 'FUTURE';
  return 'TODAY';
}

const STATUS_LABEL: Record<MenuStatus, string> = {
  FUTURE: '未来',
  TODAY: '进行中',
  PAST: '已完成',
};

const STATUS_BADGE: Record<MenuStatus, string> = {
  FUTURE: 'bg-purple-100 text-purple-700',
  TODAY: 'bg-green-100 text-green-700',
  PAST: 'bg-gray-100 text-gray-600',
};

const SECTION_ORDER: MenuStatus[] = ['FUTURE', 'TODAY', 'PAST'];
const SECTION_TITLE: Record<MenuStatus, string> = {
  FUTURE: '未来',
  TODAY: '今天',
  PAST: '已完成',
};

export default function MenusPage() {
  const navigate = useNavigate();
  const [menus, setMenus] = useState<MenuListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      setMenus(await menusApi.list());
    } catch (e) {
      setError((e as Error).message || '加载失败');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const grouped = useMemo(() => {
    const today = todayISO();
    const buckets: Record<MenuStatus, MenuListItem[]> = { FUTURE: [], TODAY: [], PAST: [] };
    for (const m of menus) buckets[classifyMenu(m, today)].push(m);
    for (const status of SECTION_ORDER) {
      buckets[status].sort((a, b) => fmtDate(b.startDate).localeCompare(fmtDate(a.startDate)));
    }
    return buckets;
  }, [menus]);

  async function onDelete(m: MenuListItem) {
    if (!confirm(`确定要删除"${m.name}"吗？`)) return;
    setBusyId(m.id);
    try {
      await menusApi.remove(m.id);
      await load();
    } catch (e) {
      setError((e as Error).message || '删除失败');
    } finally {
      setBusyId(null);
    }
  }

  async function onRegenerate(m: MenuListItem) {
    if (!confirm(`重新生成"${m.name}"会删除当前所有菜品并重新随机，确定吗？`)) return;
    setBusyId(m.id);
    try {
      const newMenu = await menusApi.regenerate(m.id);
      navigate(`/menus/${newMenu.id}`);
    } catch (e) {
      setError((e as Error).message || '重新生成失败');
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center text-gray-500">加载中...</div>;

  return (
    <div className="min-h-screen bg-primary-50 p-4 md:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <Link to="/" className="text-sm text-primary-600 hover:underline">← 返回首页</Link>
          <Link
            to="/menus/new"
            className="bg-primary-500 hover:bg-primary-600 text-white text-sm font-medium px-4 py-2 rounded-md"
          >+ 生成新菜单</Link>
        </div>
        <h1 className="text-2xl font-bold text-primary-800 mb-4">菜单历史</h1>

        {error && <div className="bg-red-50 text-red-600 rounded-md p-3 mb-4 text-sm">{error}</div>}

        {!loading && menus.length === 0 && (
          <div className="text-center text-gray-500 py-8">
            <p className="mb-2">还没有菜单</p>
            <Link to="/menus/new" className="text-primary-600 hover:underline">生成第一个菜单 →</Link>
          </div>
        )}

        <div className="space-y-6">
          {SECTION_ORDER.map(status => {
            const items = grouped[status];
            if (items.length === 0) return null;
            return (
              <section key={status}>
                <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  ── {SECTION_TITLE[status]} ({items.length}) ──
                </h2>
                <div className="space-y-3">
                  {items.map(m => (
                    <div
                      key={m.id}
                      onClick={() => navigate(`/menus/${m.id}`)}
                      className={`block bg-white rounded-lg p-4 shadow-sm hover:shadow-md transition cursor-pointer ${
                        status === 'PAST' ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between mb-1 gap-2">
                        <h3 className="font-semibold text-primary-800 flex-1">{m.name}</h3>
                        <span className={`text-xs rounded-full px-2 py-0.5 whitespace-nowrap ${STATUS_BADGE[status]}`}>
                          {STATUS_LABEL[status]}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600">
                        {fmtDate(m.startDate)}{fmtDate(m.startDate) !== fmtDate(m.endDate) && ` ~ ${fmtDate(m.endDate)}`} · {m._count.items} 道菜
                      </p>
                      <div className="flex items-center gap-2 mt-2 text-sm">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); onDelete(m); }}
                          disabled={busyId === m.id}
                          className="text-red-500 hover:underline disabled:opacity-50"
                          title="删除菜单"
                        >🗑 删除</button>
                        {status !== 'PAST' && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onRegenerate(m); }}
                            disabled={busyId === m.id}
                            className="text-purple-600 hover:underline disabled:opacity-50"
                            title="整菜单重新生成"
                          >🔄 重新生成</button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
