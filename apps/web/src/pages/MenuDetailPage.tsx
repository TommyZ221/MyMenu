import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { Menu, ShoppingList, DishType, MealType } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS, MEAL_TYPE_LABELS, MEAL_TYPE_ORDER } from '@mymenu/shared-types';
import { menusApi } from '../lib/menus.api';

function fmtDate(s: string): string {
  return s.slice(0, 10);
}

function mealLabel(m: MealType | null | undefined): string {
  return m ? MEAL_TYPE_LABELS[m] : '未指定';
}

export default function MenuDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [menu, setMenu] = useState<Menu | null>(null);
  const [shoppingList, setShoppingList] = useState<ShoppingList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [regenerating, setRegenerating] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([menusApi.get(id), menusApi.shoppingList(id)])
      .then(([m, sl]) => { setMenu(m); setShoppingList(sl); })
      .catch(e => setError(e.message || '加载失败'))
      .finally(() => setLoading(false));
  }, [id]);

  async function onDelete() {
    if (!menu || !id) return;
    if (!confirm(`确定要删除"${menu.name}"吗？`)) return;
    setDeleting(true);
    try {
      await menusApi.remove(id);
      navigate('/menus');
    } catch (e) {
      setError((e as Error).message || '删除失败');
      setDeleting(false);
    }
  }

  async function onRegenerate(itemId: string) {
    if (!id) return;
    setRegenerating(itemId);
    try {
      const updated = await menusApi.regenerateItem(id, itemId);
      setMenu(m => m ? {
        ...m,
        items: m.items.map(it => it.id === itemId ? { ...it, recipeId: updated.recipeId } : it),
      } : m);
      const sl = await menusApi.shoppingList(id);
      setShoppingList(sl);
    } catch (e) {
      setError((e as Error).message || '重新生成失败');
    } finally {
      setRegenerating(null);
    }
  }

  const grouped = useMemo(() => {
    if (!menu) return [];
    const byDate = new Map<string, Menu['items']>();
    for (const it of menu.items) {
      const date = fmtDate(it.date);
      if (!byDate.has(date)) byDate.set(date, []);
      byDate.get(date)!.push(it);
    }
    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, items]) => ({
        date,
        byMeal: items.sort((a, b) => {
          const oa = a.mealType ? MEAL_TYPE_ORDER[a.mealType] : 99;
          const ob = b.mealType ? MEAL_TYPE_ORDER[b.mealType] : 99;
          if (oa !== ob) return oa - ob;
          return a.position - b.position;
        }),
      }));
  }, [menu]);

  if (loading) return <div className="min-h-screen flex items-center justify-center text-gray-500">加载中...</div>;
  if (error) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="bg-red-50 text-red-600 rounded-md p-4 text-sm">{error}</div>
    </div>
  );
  if (!menu) return null;

  const startStr = fmtDate(menu.startDate);
  const endStr = fmtDate(menu.endDate);
  const dateLabel = startStr === endStr ? startStr : `${startStr} ~ ${endStr}`;

  return (
    <div className="min-h-screen bg-primary-50 p-4 md:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <Link to="/menus" className="text-sm text-primary-600 hover:underline">← 返回菜单列表</Link>
          <button
            onClick={onDelete}
            disabled={deleting}
            className="text-sm bg-white border border-red-200 text-red-600 px-3 py-1.5 rounded-md hover:bg-red-50 disabled:opacity-50"
          >{deleting ? '删除中...' : '删除菜单'}</button>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6 mb-4">
          <h1 className="text-2xl font-bold text-primary-800 mb-2">{menu.name}</h1>
          <p className="text-sm text-gray-600">
            {dateLabel} · {menu.items.length} 道菜
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6 mb-4">
          <h2 className="text-lg font-semibold text-primary-800 mb-3">菜单</h2>
          <div className="space-y-4">
            {grouped.map(day => (
              <div key={day.date} className="border-l-2 border-primary-300 pl-3">
                <p className="text-sm font-medium text-primary-700 mb-2">{day.date}</p>
                <div className="space-y-3">
                  {day.byMeal.map(item => (
                    <div key={item.id}>
                      <p className="text-xs text-gray-500 mb-1">{mealLabel(item.mealType)}</p>
                      <div className="flex items-center justify-between">
                        <Link to={`/recipes/${item.recipe.id}`} className="text-primary-700 hover:underline font-medium">
                          {item.recipe.name}
                        </Link>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-500">
                            {DISH_TYPE_LABELS[item.dishType as DishType]} · {DIFFICULTY_LABELS[item.recipe.difficulty as keyof typeof DIFFICULTY_LABELS]} · {item.recipe.durationMin} 分钟
                          </span>
                          <button
                            onClick={() => onRegenerate(item.id)}
                            disabled={regenerating === item.id}
                            className="text-xs text-primary-600 hover:underline disabled:opacity-50"
                            title="换一道菜"
                          >{regenerating === item.id ? '换菜中...' : '🔄'}</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {shoppingList && (
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-primary-800">采购清单</h2>
              <span className="text-xs text-gray-500">{shoppingList.summary.totalItems} 项</span>
            </div>
            {shoppingList.summary.filteredPantryItems > 0 && (
              <p className="text-xs text-gray-500 mb-2">已过滤 {shoppingList.summary.filteredPantryItems} 项基础调料</p>
            )}
            {shoppingList.items.length === 0 ? (
              <p className="text-sm text-gray-500">没有需要采购的食材</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {shoppingList.items.map(item => (
                  <li key={item.ingredientId} className="py-2 flex items-start justify-between gap-3">
                    <div>
                      <span className="font-medium">{item.name}</span>
                      <span className="text-xs text-gray-500 ml-2">· {item.category}</span>
                      <p className="text-xs text-gray-500 mt-0.5">用于: {item.fromRecipes.join('、')}</p>
                    </div>
                    <span className="text-sm font-semibold text-primary-700 whitespace-nowrap">{item.totalQuantity} {item.unit}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
