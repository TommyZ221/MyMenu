import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { Menu, ShoppingList, DishType } from '@mymenu/shared-types';
import { CATEGORY_ORDER, DISH_TYPE_LABELS, MEAL_TYPE_ORDER } from '@mymenu/shared-types';
import { menusApi } from '../lib/menus.api';

function fmtDate(s: string): string {
  return s.slice(0, 10);
}

function mealLabel(mealType: string | null | undefined): string {
  if (mealType === 'BREAKFAST') return '早餐';
  if (mealType === 'LUNCH') return '中饭';
  if (mealType === 'DINNER') return '晚饭';
  return '未指定';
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
    let cancelled = false;
    setLoading(true);
    Promise.all([menusApi.get(id), menusApi.shoppingList(id)])
      .then(([m, sl]) => { if (!cancelled) { setMenu(m); setShoppingList(sl); } })
      .catch(e => { if (!cancelled) setError(e.message || '加载失败'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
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
      await menusApi.regenerateItem(id, itemId);
      const [menuData, sl] = await Promise.all([menusApi.get(id), menusApi.shoppingList(id)]);
      setMenu(menuData);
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

  if (loading) return <div className="flex items-center justify-center pt-16 text-primary-400">加载中...</div>;
  if (error) return (
    <div className="flex items-center justify-center pt-16">
      <div className="bg-red-50 text-red-600 rounded-xl p-4 text-sm">{error}</div>
    </div>
  );
  if (!menu) return null;

  const startStr = fmtDate(menu.startDate);
  const endStr = fmtDate(menu.endDate);
  const dateLabel = startStr === endStr ? startStr : `${startStr} ~ ${endStr}`;

  return (
    <div className="px-4 py-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <Link to="/menus" className="text-sm text-[#0071e3] hover:underline">← 返回菜单列表</Link>
        <button
          onClick={onDelete}
          disabled={deleting}
          className="text-sm text-red-500 hover:text-red-600 transition-colors disabled:opacity-50"
        >{deleting ? '删除中...' : '删除菜单'}</button>
      </div>

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-primary-800 mb-1">{menu.name}</h1>
        <p className="text-sm text-primary-400">
          {dateLabel} · {menu.items.length} 道菜
        </p>
      </div>

      <div className="mb-8">
        <h2 className="text-sm font-semibold text-primary-400 uppercase tracking-wide mb-3">菜单</h2>
        <div className="space-y-4">
          {grouped.map(day => (
            <div key={day.date}>
              <p className="text-[15px] font-semibold text-primary-700 mb-2">{day.date}</p>
              <div className="space-y-2">
                {day.byMeal.map(item => (
                  <div key={item.id} className="bg-primary-50 rounded-xl px-4 py-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-primary-400 mb-0.5">{mealLabel(item.mealType)}</p>
                        <Link to={`/recipes/${item.recipe.id}`} className="text-[15px] text-primary-800 font-medium hover:text-[#0071e3] transition-colors">
                          {item.recipe.name}
                        </Link>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-primary-400">
                          {DISH_TYPE_LABELS[item.dishType as DishType]} · {item.recipe.durationMin}分钟
                        </span>
                        <button
                          onClick={() => onRegenerate(item.id)}
                          disabled={regenerating === item.id}
                          className="text-xs text-[#0071e3] hover:text-[#0077ed] transition-colors disabled:opacity-50"
                        >{regenerating === item.id ? '换菜中...' : '换一道'}</button>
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
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-primary-400 uppercase tracking-wide">采购清单</h2>
            <span className="text-xs text-primary-400">{shoppingList.summary.totalItems} 项</span>
          </div>
          {shoppingList.summary.filteredPantryItems > 0 && (
            <p className="text-xs text-primary-400 mb-3">已过滤 {shoppingList.summary.filteredPantryItems} 项基础调料</p>
          )}
          {shoppingList.items.length === 0 ? (
            <p className="text-sm text-primary-400">没有需要采购的食材</p>
          ) : (
            <div className="space-y-3">
              {(() => {
                const byCategory: Record<string, ShoppingList['items']> = {};
                for (const item of shoppingList.items) {
                  if (!byCategory[item.category]) byCategory[item.category] = [];
                  byCategory[item.category].push(item);
                }
                return Object.entries(byCategory)
                  .sort(([a], [b]) => {
                    const oa = CATEGORY_ORDER[a as keyof typeof CATEGORY_ORDER] ?? 99;
                    const ob = CATEGORY_ORDER[b as keyof typeof CATEGORY_ORDER] ?? 99;
                    return oa - ob;
                  })
                  .map(([cat, catItems]) => (
                  <div key={cat}>
                    <h3 className="text-xs font-semibold text-primary-400 uppercase tracking-wide mb-2">{cat}</h3>
                    <div className="space-y-1">
                      {catItems.map(item => (
                        <div key={item.ingredientId} className="bg-primary-50 rounded-xl px-4 py-3 flex items-start justify-between gap-3">
                          <div>
                            <span className="font-medium text-sm text-primary-800">{item.name}</span>
                            <p className="text-xs text-primary-400 mt-0.5">用于: {item.fromRecipes.join('、')}</p>
                          </div>
                          <span className="text-sm font-semibold text-primary-600 whitespace-nowrap">{item.totalQuantity} {item.unit}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ));
              })()}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
