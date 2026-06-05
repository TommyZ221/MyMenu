import { useEffect, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useAuthStore } from './stores/auth.store';
import { ProtectedRoute } from './components/ProtectedRoute';
import Layout from './components/Layout';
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
import IngredientsPage from './pages/IngredientsPage';
import HomePage from './pages/HomePage';
import BugReportsPage from './pages/BugReportsPage';
const CommunityRecipesPage = lazy(() => import('./pages/CommunityRecipesPage'));
import ChangePasswordPage from './pages/ChangePasswordPage';
import OAuthCallbackPage from './pages/OAuthCallbackPage';

function App() {
  const init = useAuthStore((s) => s.init);
  useEffect(() => { init(); }, [init]);
  return (
    <Routes>
      <Route path="/oauth-callback" element={<OAuthCallbackPage />} />
      <Route element={<Layout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
        <Route path="/recipes" element={<ProtectedRoute><RecipesPage /></ProtectedRoute>} />
        <Route path="/recipes/new" element={<ProtectedRoute><RecipeFormPage /></ProtectedRoute>} />
        <Route path="/recipes/:id/edit" element={<ProtectedRoute><RecipeFormPage /></ProtectedRoute>} />
        <Route path="/recipes/:id" element={<ProtectedRoute><RecipeDetailPage /></ProtectedRoute>} />
        <Route path="/menu-configs" element={<ProtectedRoute><MenuConfigsPage /></ProtectedRoute>} />
        <Route path="/menus" element={<ProtectedRoute><MenusPage /></ProtectedRoute>} />
        <Route path="/menus/new" element={<ProtectedRoute><GenerateMenuPage /></ProtectedRoute>} />
        <Route path="/menus/:id" element={<ProtectedRoute><MenuDetailPage /></ProtectedRoute>} />
        <Route path="/pantry" element={<ProtectedRoute><PantryPage /></ProtectedRoute>} />
        <Route path="/ingredients" element={<ProtectedRoute><IngredientsPage /></ProtectedRoute>} />
        <Route path="/bug-reports" element={<ProtectedRoute><BugReportsPage /></ProtectedRoute>} />
        <Route path="/community" element={<ProtectedRoute><CommunityRecipesPage /></ProtectedRoute>} />
        <Route path="/change-password" element={<ProtectedRoute><ChangePasswordPage /></ProtectedRoute>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center pt-24 text-primary-400">
      <p className="text-lg">页面不存在</p>
      <a href="/" className="mt-4 text-[#0071e3] hover:underline">返回首页</a>
    </div>
  );
}

export default App;
