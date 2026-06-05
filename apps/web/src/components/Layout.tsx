import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { useUIStore } from '../stores/ui.store';
import SideMenu from './SideMenu';
import Toast from './Toast';

export default function Layout() {
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const { toggleSideMenu, sideMenuOpen } = useUIStore();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const hideNav = ['/login', '/register'].includes(location.pathname);
  const pageTitles: Record<string, string> = {
    '/': '今天吃什么',
    '/recipes': '菜谱库',
    '/menus': '菜单历史',
    '/menu-configs': '菜单配置',
    '/pantry': '基础调料',
  };

  useEffect(() => {
    const base = '/' + location.pathname.split('/').filter(Boolean)[0] || '/';
    document.title = `MyMenu - ${pageTitles[base] || '今天吃什么'}`;
  }, [location.pathname]);

  if (hideNav) {
    return <Outlet />;
  }

  return (
    <div className="min-h-screen bg-white text-primary-800">
      <header className="fixed top-0 left-0 right-0 z-30 backdrop-blur-fallback border-b border-primary-100">
        <div className="flex items-center justify-between h-12 px-4 max-w-5xl mx-auto w-full">
          <div className="flex items-center gap-3">
            <button
              onClick={toggleSideMenu}
              className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors hover:bg-primary-100 ${
                sideMenuOpen ? 'bg-primary-100' : ''
              }`}
              aria-label="菜单"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M2.5 5h15M2.5 10h15M2.5 15h15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
            <Link to="/" className="text-[15px] font-semibold text-primary-800 no-underline">MyMenu</Link>
          </div>

          <div className="flex items-center gap-2 text-sm">
            {user && (
              <div className="relative">
                <button
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="text-primary-400 hover:text-primary-600 transition-colors px-2 py-1"
                >
                  {user.username} ▼
                </button>
                {dropdownOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setDropdownOpen(false)} />
                    <div className="absolute right-0 top-full mt-1 z-20 w-36 bg-white rounded-xl shadow-lg border border-primary-100 py-1">
                      <Link
                        to="/change-password"
                        onClick={() => setDropdownOpen(false)}
                        className="block px-4 py-2 text-sm text-primary-700 hover:bg-primary-50"
                      >
                        修改密码
                      </Link>
                      <button
                        onClick={() => { logout(); setDropdownOpen(false); }}
                        className="block w-full text-left px-4 py-2 text-sm text-red-500 hover:bg-red-50"
                      >
                        退出登录
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <SideMenu />
      <Toast />

      <main className="pt-12 min-h-screen">
        <Outlet />
      </main>
    </div>
  );
}
