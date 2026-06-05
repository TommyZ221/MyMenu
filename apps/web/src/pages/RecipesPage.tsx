import { useEffect, useState, useRef } from 'react';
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
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const searchTimer = useRef<ReturnType<typeof setTimeout>>();
  const [dishType, setDishType] = useState<DishType | ''>('');
  const [difficulty, setDifficulty] = useState<Difficulty | ''>('');

  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setDebouncedSearch(search), 300);
    return () => { if (searchTimer.current) clearTimeout(searchTimer.current); };
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    recipesApi
      .list({
        search: debouncedSearch || undefined,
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
  }, [debouncedSearch, dishType, difficulty]);

  return (
    <div className="px-4 py-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-primary-800">菜谱库 ({total})</h1>
        <Link
          to="/recipes/new"
          className="bg-[#0071e3] hover:bg-[#0077ed] text-white text-sm font-medium px-5 py-2.5 rounded-full transition-colors"
        >+ 新建菜谱</Link>
      </div>

      <div className="bg-primary-50 rounded-xl p-4 mb-6 space-y-3">
        <input
          type="text"
          placeholder="搜索菜名..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full bg-white rounded-xl px-4 py-3 text-sm text-primary-800 placeholder-primary-400 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
        />
        <div className="grid grid-cols-2 gap-3">
          <select
            value={dishType}
            onChange={e => setDishType(e.target.value as DishType | '')}
            className="bg-white rounded-xl px-4 py-3 text-sm text-primary-700 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
          >
            <option value="">所有类型</option>
            {DISH_TYPES.map(t => <option key={t} value={t}>{DISH_TYPE_LABELS[t]}</option>)}
          </select>
          <select
            value={difficulty}
            onChange={e => setDifficulty(e.target.value as Difficulty | '')}
            className="bg-white rounded-xl px-4 py-3 text-sm text-primary-700 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
          >
            <option value="">所有难度</option>
            {DIFFICULTIES.map(d => <option key={d} value={d}>{DIFFICULTY_LABELS[d]}</option>)}
          </select>
        </div>
      </div>

      {error && <div className="bg-red-50 text-red-600 rounded-xl p-3 mb-4 text-sm">{error}</div>}

      {loading ? (
        <div className="text-center text-primary-400 py-8">加载中...</div>
      ) : recipes.length === 0 ? (
        <div className="text-center text-primary-400 py-16">
          <p>还没有菜谱</p>
          <Link to="/recipes/new" className="text-[#0071e3] hover:underline">创建第一个菜谱 →</Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {recipes.map(r => (
            <div key={r.id} className="relative group">
              <RecipeCard recipe={r} />
              <button
                onClick={() => {
                  recipesApi.shareToCommunity(r.id).then(() => {
                    setRecipes(prev => prev.filter(x => x.id !== r.id));
                    setTotal(t => t - 1);
                  }).catch(e => setError(e.message || '分享失败'));
                }}
                className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity text-xs bg-green-500 text-white px-2 py-1 rounded-full hover:bg-green-600"
              >分享到社区</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
