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

const SECTION_TITLE: Record<MenuStatus, string> = {
  FUTURE: '未来',
  TODAY: '今天',
  PAST: '已完成',
};

const STATUS_BADGE: Record<MenuStatus, string> = {
  FUTURE: 'bg-primary-100 text-primary-600',
  TODAY: 'bg-green-100 text-green-700',
  PAST: 'bg-primary-100 text-primary-300',
};

const SECTION_ORDER: MenuStatus[] = ['FUTURE', 'TODAY', 'PAST'];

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
    setError(null);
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
    setError(null);
    try {
      const newMenu = await menusApi.regenerate(m.id);
      navigate(`/menus/${newMenu.id}`);
    } catch (e) {
      setError((e as Error).message || '重新生成失败');
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <div className="flex items-center justify-center pt-16 text-primary-400">加载中...</div>;

  return (
    <div className="px-4 py-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-primary-800">菜单历史</h1>
        <Link
          to="/menus/new"
          className="bg-[#0071e3] hover:bg-[#0077ed] text-white text-sm font-medium px-5 py-2.5 rounded-full transition-colors"
        >+ 生成新菜单</Link>
      </div>

      {error && <div className="bg-red-50 text-red-600 rounded-xl p-3 mb-4 text-sm">{error}</div>}

      {!loading && !error && menus.length === 0 && (
        <div className="text-center text-primary-400 py-16">
          <p className="mb-2">还没有菜单</p>
          <Link to="/menus/new" className="text-[#0071e3] hover:underline">生成第一个菜单 →</Link>
        </div>
      )}

      <div className="space-y-8">
        {SECTION_ORDER.map(status => {
          const items = grouped[status];
          if (items.length === 0) return null;
          return (
            <section key={status}>
              <h2 className="text-sm font-semibold text-primary-400 uppercase tracking-wide mb-3">
                {SECTION_TITLE[status]} ({items.length})
              </h2>
              <div className="space-y-2">
                {items.map(m => (
                  <div
                    key={m.id}
                    onClick={() => navigate(`/menus/${m.id}`)}
                    onKeyDown={(e) => e.key === 'Enter' && navigate(`/menus/${m.id}`)}
                    role="button"
                    tabIndex={0}
                    className={`bg-primary-50 rounded-xl px-4 py-3.5 cursor-pointer hover:bg-primary-100 transition-colors ${
                      status === 'PAST' ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between mb-1 gap-2">
                      <h3 className="font-semibold text-primary-800 flex-1">{m.name}</h3>
                      <span className={`text-xs rounded-full px-2.5 py-0.5 whitespace-nowrap ${STATUS_BADGE[status]}`}>
                        {status === 'TODAY' ? '进行中' : status === 'FUTURE' ? '未来' : '已完成'}
                      </span>
                    </div>
                    <p className="text-sm text-primary-400">
                      {fmtDate(m.startDate)}{fmtDate(m.startDate) !== fmtDate(m.endDate) && ` ~ ${fmtDate(m.endDate)}`} · {m._count.items} 道菜
                    </p>
                    <div className="flex items-center gap-3 mt-2 text-sm">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onDelete(m); }}
                        disabled={busyId === m.id}
                        className="text-red-500 hover:text-red-600 transition-colors disabled:opacity-50"
                      >删除</button>
                      {status !== 'PAST' && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); onRegenerate(m); }}
                          disabled={busyId === m.id}
                          className="text-[#0071e3] hover:text-[#0077ed] transition-colors disabled:opacity-50"
                        >重新生成</button>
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
  );
}
