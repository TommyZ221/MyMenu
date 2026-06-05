import { Link } from 'react-router-dom';
import { useUIStore } from '../stores/ui.store';

const menuItems = [
  { label: '首页', path: '/' },
  { label: '食材库', path: '/ingredients' },
  { label: '菜谱库', path: '/recipes' },
  { label: '菜单历史', path: '/menus' },
  { label: '菜单配置', path: '/menu-configs' },
  { label: '基础调料', path: '/pantry' },
  { label: 'Bug 反馈', path: '/bug-reports' },
  { label: '社区菜谱', path: '/community' },
];

export default function SideMenu() {
  const { sideMenuOpen, closeSideMenu, showToast } = useUIStore();

  return (
    <>
      {sideMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30"
          onClick={closeSideMenu}
        />
      )}

      <nav
        className={`fixed top-0 left-0 z-50 h-full w-72 backdrop-blur-fallback shadow-xl transform transition-transform duration-300 ease-out ${
          sideMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-6 h-14 border-b border-primary-100">
          <Link to="/" onClick={closeSideMenu} className="text-lg font-semibold text-primary-800 hover:text-[#0071e3] transition-colors">MyMenu</Link>
          <button
            onClick={closeSideMenu}
            className="text-primary-400 hover:text-primary-600 text-2xl leading-none"
            aria-label="关闭菜单"
          >
            ×
          </button>
        </div>

        <div className="px-3 py-4">
          {menuItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              onClick={closeSideMenu}
              className="block px-4 py-3 rounded-lg text-primary-700 hover:bg-primary-100 transition-colors text-[15px]"
            >
              {item.label}
            </Link>
          ))}
          <button
            onClick={() => { closeSideMenu(); showToast('MyMenu v1.0 — 帮你决定今天吃什么', 'info'); }}
            className="block w-full text-left px-4 py-3 rounded-lg text-primary-400 hover:bg-primary-100 transition-colors text-[15px]"
          >
            关于
          </button>
        </div>
      </nav>
    </>
  );
}
