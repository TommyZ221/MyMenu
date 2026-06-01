import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { recipesApi } from '../lib/recipes.api';
import type { Recipe, DishType, Difficulty } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS } from '@mymenu/shared-types';
import { RecipeCard } from '../components/RecipeCard';

const DISH_TYPES: DishType[] = ['MEAT', 'SMALL_MEAT', 'VEG', 'SOUP', 'COLD'];
const DIFFICULTIES: Difficulty[] = ['EASY', 'MEDIUM', 'HARD'];

export default function RecipesPage() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [dishType, setDishType] = useState<DishType | ''>('');
  const [difficulty, setDifficulty] = useState<Difficulty | ''>('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    recipesApi
      .list({
        search: search || undefined,
        dishType: dishType || undefined,
        difficulty: difficulty || undefined,
        pageSize: 50,
      })
      .then(res => {
        if (cancelled) return;
        setRecipes(res.items);
        setTotal(res.total);
      })
      .catch(e => !cancelled && setError(e.message || '加载失败'))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [search, dishType, difficulty]);

  return (
    <div className="min-h-screen bg-primary-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <Link to="/" className="text-sm text-primary-600 hover:underline">← 返回首页</Link>
          <Link
            to="/recipes/new"
            className="bg-primary-500 hover:bg-primary-600 text-white text-sm font-medium px-4 py-2 rounded-md"
          >+ 新建菜谱</Link>
        </div>
        <h1 className="text-2xl font-bold text-primary-800 mb-4">菜谱库 ({total})</h1>

        <div className="bg-white rounded-lg p-4 shadow-sm mb-4 space-y-3">
          <input
            type="text"
            placeholder="搜索菜名..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={dishType}
              onChange={e => setDishType(e.target.value as DishType | '')}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="">所有类型</option>
              {DISH_TYPES.map(t => <option key={t} value={t}>{DISH_TYPE_LABELS[t]}</option>)}
            </select>
            <select
              value={difficulty}
              onChange={e => setDifficulty(e.target.value as Difficulty | '')}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="">所有难度</option>
              {DIFFICULTIES.map(d => <option key={d} value={d}>{DIFFICULTY_LABELS[d]}</option>)}
            </select>
          </div>
        </div>

        {error && <div className="bg-red-50 text-red-600 rounded-md p-3 mb-4 text-sm">{error}</div>}

        {loading ? (
          <div className="text-center text-gray-500 py-8">加载中...</div>
        ) : recipes.length === 0 ? (
          <div className="text-center text-gray-500 py-8">
            <p>还没有菜谱</p>
            <Link to="/recipes/new" className="text-primary-600 hover:underline">创建第一个菜谱 →</Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recipes.map(r => <RecipeCard key={r.id} recipe={r} />)}
          </div>
        )}
      </div>
    </div>
  );
}
