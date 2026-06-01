import { useEffect } from 'react';
import { Link, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuthStore } from './stores/auth.store';
import { ProtectedRoute } from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import RecipesPage from './pages/RecipesPage';
import RecipeFormPage from './pages/RecipeFormPage';
import RecipeDetailPage from './pages/RecipeDetailPage';
import MenuConfigsPage from './pages/MenuConfigsPage';
import GenerateMenuPage from './pages/GenerateMenuPage';
import MenusPage from './pages/MenusPage';
import MenuDetailPage from './pages/MenuDetailPage';
import PantryPage from './pages/PantryPage';

function Home() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-primary-50 p-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-4xl font-bold text-primary-800">MyMenu</h1>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-gray-600">{user?.username}</span>
            <button
              onClick={() => { logout(); navigate('/login'); }}
              className="text-primary-600 hover:underline"
            >退出</button>
          </div>
        </div>
        <p className="text-primary-700 mb-6">今天吃什么？让 MyMenu 帮你决定</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link to="/recipes" className="bg-white rounded-lg p-6 shadow-sm hover:shadow-md transition">
            <h2 className="text-lg font-semibold text-primary-800">菜谱库</h2>
            <p className="text-sm text-gray-600 mt-1">管理你的家常菜</p>
          </Link>
          <Link to="/menus" className="bg-white rounded-lg p-6 shadow-sm hover:shadow-md transition">
            <h2 className="text-lg font-semibold text-primary-800">菜单</h2>
            <p className="text-sm text-gray-600 mt-1">生成周菜单 + 采购清单</p>
          </Link>
          <Link to="/menu-configs" className="bg-white rounded-lg p-6 shadow-sm hover:shadow-md transition">
            <h2 className="text-lg font-semibold text-primary-800">菜单配置</h2>
            <p className="text-sm text-gray-600 mt-1">管理多套预设</p>
          </Link>
          <Link to="/pantry" className="bg-white rounded-lg p-6 shadow-sm hover:shadow-md transition">
            <h2 className="text-lg font-semibold text-primary-800">基础调料</h2>
            <p className="text-sm text-gray-600 mt-1">标记家里常备的调料</p>
          </Link>
        </div>
      </div>
    </div>
  );
}

function App() {
  const init = useAuthStore((s) => s.init);
  useEffect(() => { init(); }, [init]);
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />
      <Route path="/recipes" element={<ProtectedRoute><RecipesPage /></ProtectedRoute>} />
      <Route path="/recipes/new" element={<ProtectedRoute><RecipeFormPage /></ProtectedRoute>} />
      <Route path="/recipes/:id/edit" element={<ProtectedRoute><RecipeFormPage /></ProtectedRoute>} />
      <Route path="/recipes/:id" element={<ProtectedRoute><RecipeDetailPage /></ProtectedRoute>} />
      <Route path="/menu-configs" element={<ProtectedRoute><MenuConfigsPage /></ProtectedRoute>} />
      <Route path="/menus" element={<ProtectedRoute><MenusPage /></ProtectedRoute>} />
      <Route path="/menus/new" element={<ProtectedRoute><GenerateMenuPage /></ProtectedRoute>} />
      <Route path="/menus/:id" element={<ProtectedRoute><MenuDetailPage /></ProtectedRoute>} />
      <Route path="/pantry" element={<ProtectedRoute><PantryPage /></ProtectedRoute>} />
      <Route path="*" element={<div className="p-8">页面不存在</div>} />
    </Routes>
  );
}

export default App;
