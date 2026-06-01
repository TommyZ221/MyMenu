import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { menusApi, MenuListItem } from '../lib/menus.api';

function fmtDate(s: string): string {
  return s.slice(0, 10);
}

export default function MenusPage() {
  const [menus, setMenus] = useState<MenuListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    menusApi
      .list()
      .then(setMenus)
      .catch(e => setError(e.message || '加载失败'))
      .finally(() => setLoading(false));
  }, []);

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

        {loading ? (
          <div className="text-center text-gray-500 py-8">加载中...</div>
        ) : menus.length === 0 ? (
          <div className="text-center text-gray-500 py-8">
            <p className="mb-2">还没有菜单</p>
            <Link to="/menus/new" className="text-primary-600 hover:underline">生成第一个菜单 →</Link>
          </div>
        ) : (
          <div className="space-y-3">
            {menus.map(m => (
              <Link
                key={m.id}
                to={`/menus/${m.id}`}
                className="block bg-white rounded-lg p-4 shadow-sm hover:shadow-md transition"
              >
                <div className="flex items-start justify-between mb-1">
                  <h3 className="font-semibold text-primary-800">{m.name}</h3>
                  <span className={`text-xs rounded-full px-2 py-0.5 ${
                    m.status === 'ACTIVE'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-gray-100 text-gray-600'
                  }`}>
                    {m.status === 'ACTIVE' ? '进行中' : '已归档'}
                  </span>
                </div>
                <p className="text-sm text-gray-600">
                  {fmtDate(m.startDate)} ~ {fmtDate(m.endDate)} · {m._count.items} 道菜
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
