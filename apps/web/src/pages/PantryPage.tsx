import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Ingredient } from '@mymenu/shared-types';
import { ingredientsApi } from '../lib/ingredients.api';
import { pantryApi, PantryItem } from '../lib/pantry.api';

export default function PantryPage() {
  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [allIngredients, setAllIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState<string | null>(null);

  let cancelled = false;
  function load() {
    setLoading(true);
    setError(null);
    Promise.all([pantryApi.list(), ingredientsApi.list()])
      .then(([p, all]) => {
        if (cancelled) return;
        setPantry(p);
        setAllIngredients(all);
      })
      .catch(e => {
        if (!cancelled) setError(e.message || '加载失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
  }
  useEffect(() => { cancelled = false; load(); return () => { cancelled = true; }; }, []);

  const pantryIds = new Set(pantry.map(p => p.ingredientId));
  const available = allIngredients
    .filter(ing => !pantryIds.has(ing.id))
    .filter(ing => !search.trim() || ing.name.includes(search.trim()))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'));

  async function onAdd(ingredientId: string) {
    setSubmitting(ingredientId);
    setError(null);
    try {
      await pantryApi.add(ingredientId);
      load();
    } catch (e) {
      setError((e as Error).message || '添加失败');
    } finally {
      setSubmitting(null);
    }
  }

  async function onRemove(ingredientId: string) {
    setSubmitting(ingredientId);
    setError(null);
    try {
      await pantryApi.remove(ingredientId);
      load();
    } catch (e) {
      setError((e as Error).message || '移除失败');
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div className="px-4 py-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-primary-800 mb-1">基础调料</h1>
      <p className="text-sm text-primary-400 mb-6">标记家里常备的调料，生成采购清单时自动排除</p>

      {error && <div className="bg-red-50 text-red-600 rounded-xl p-3 mb-4 text-sm">{error}</div>}

      <div className="bg-primary-50 rounded-xl p-4 mb-4">
        <h2 className="font-semibold text-primary-800 mb-2">已添加 ({pantry.length})</h2>
        {loading ? (
          <p className="text-sm text-primary-400">加载中...</p>
        ) : pantry.length === 0 ? (
          <p className="text-sm text-primary-400">还没有添加任何基础调料</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {pantry.map(p => (
              <span key={p.id} className="inline-flex items-center gap-2 bg-white rounded-full px-3 py-1.5 text-sm shadow-sm">
                <span className="font-medium text-primary-800">{p.ingredient.name}</span>
                <span className="text-xs text-primary-400">· {p.ingredient.category}</span>
                <button
                  onClick={() => onRemove(p.ingredientId)}
                  disabled={submitting === p.ingredientId}
                  className="text-primary-400 hover:text-red-500 transition-colors disabled:opacity-50 text-base leading-none"
                  aria-label="移除"
                >×</button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="bg-primary-50 rounded-xl p-4">
        <h2 className="font-semibold text-primary-800 mb-2">添加新调料</h2>
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="搜索食材..."
          className="w-full bg-white rounded-xl px-4 py-3 text-sm text-primary-800 placeholder-primary-400 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all mb-3"
        />
        {loading ? (
          <p className="text-sm text-primary-400">加载中...</p>
        ) : available.length === 0 ? (
          <p className="text-sm text-primary-400">{search ? '未找到匹配食材' : '所有食材都已添加'}</p>
        ) : (
          <div className="max-h-96 overflow-y-auto space-y-0.5">
            {available.map(ing => (
              <div key={ing.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="font-medium text-sm text-primary-800">{ing.name}</span>
                  <span className="text-xs text-primary-400 ml-2">· {ing.category} · {ing.defaultUnit}</span>
                </div>
                <button
                  onClick={() => onAdd(ing.id)}
                  disabled={submitting === ing.id}
                  className="text-sm bg-[#0071e3] hover:bg-[#0077ed] text-white px-4 py-1.5 rounded-full transition-colors disabled:opacity-50"
                >{submitting === ing.id ? '添加中...' : '+ 添加'}</button>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="mt-4 text-center">
        <Link to="/ingredients" className="text-sm text-[#0071e3] hover:underline">
          没有想要的食材？去食材库新增 →
        </Link>
      </div>
    </div>
  );
}
