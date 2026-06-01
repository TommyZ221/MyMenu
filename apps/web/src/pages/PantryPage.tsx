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

  function load() {
    setLoading(true);
    Promise.all([pantryApi.list(), ingredientsApi.list()])
      .then(([p, all]) => {
        setPantry(p);
        setAllIngredients(all);
      })
      .catch(e => setError(e.message || '加载失败'))
      .finally(() => setLoading(false));
  }
  useEffect(load, []);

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
    <div className="min-h-screen bg-primary-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <Link to="/" className="text-sm text-primary-600 hover:underline">← 返回首页</Link>
        <h1 className="text-2xl font-bold text-primary-800 mt-4 mb-2">基础调料</h1>
        <p className="text-sm text-gray-600 mb-4">标记家里常备的调料，生成采购清单时自动排除</p>

        {error && <div className="bg-red-50 text-red-600 rounded-md p-3 mb-4 text-sm">{error}</div>}

        <div className="bg-white rounded-lg p-4 shadow-sm mb-4">
          <h2 className="font-semibold text-primary-800 mb-2">已添加 ({pantry.length})</h2>
          {loading ? (
            <p className="text-sm text-gray-500">加载中...</p>
          ) : pantry.length === 0 ? (
            <p className="text-sm text-gray-500">还没有添加任何基础调料</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {pantry.map(p => (
                <span key={p.id} className="inline-flex items-center gap-2 bg-primary-100 text-primary-800 rounded-full px-3 py-1 text-sm">
                  <span className="font-medium">{p.ingredient.name}</span>
                  <span className="text-xs text-primary-600">· {p.ingredient.category}</span>
                  <button
                    onClick={() => onRemove(p.ingredientId)}
                    disabled={submitting === p.ingredientId}
                    className="text-primary-700 hover:text-red-600 disabled:opacity-50"
                    aria-label="移除"
                  >×</button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-lg p-4 shadow-sm">
          <h2 className="font-semibold text-primary-800 mb-2">添加新调料</h2>
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="搜索食材..."
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm mb-2"
          />
          {loading ? (
            <p className="text-sm text-gray-500">加载中...</p>
          ) : available.length === 0 ? (
            <p className="text-sm text-gray-500">{search ? '未找到匹配食材' : '所有食材都已添加'}</p>
          ) : (
            <div className="max-h-96 overflow-y-auto divide-y divide-gray-100">
              {available.map(ing => (
                <div key={ing.id} className="py-2 flex items-center justify-between">
                  <div>
                    <span className="font-medium text-sm">{ing.name}</span>
                    <span className="text-xs text-gray-500 ml-2">· {ing.category} · {ing.defaultUnit}</span>
                  </div>
                  <button
                    onClick={() => onAdd(ing.id)}
                    disabled={submitting === ing.id}
                    className="text-sm bg-primary-500 hover:bg-primary-600 text-white px-3 py-1 rounded-md disabled:opacity-50"
                  >{submitting === ing.id ? '添加中...' : '+ 添加'}</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
