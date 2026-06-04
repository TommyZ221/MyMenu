import { Link } from 'react-router-dom';
import { DISH_TYPE_LABELS } from '@mymenu/shared-types';
import type { Menu, MenuItem, DishType } from '@mymenu/shared-types';
import ShoppingList from './ShoppingList';

interface TodayMenuProps {
  menu: Menu;
  shoppingItems: { ingredientId: string; name: string; category: string; totalQuantity: number; unit: string; fromRecipes: string[] }[];
}

function groupByMealType(items: MenuItem[]) {
  const groups: Record<string, MenuItem[]> = {};
  for (const item of items) {
    const key = item.mealType || 'OTHER';
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  }
  return groups;
}

function mealTypeOrder(key: string): number {
  if (key === 'BREAKFAST') return 1;
  if (key === 'LUNCH') return 2;
  if (key === 'DINNER') return 3;
  return 99;
}

function mealTypeLabel(key: string): string {
  if (key === 'BREAKFAST') return '早餐';
  if (key === 'LUNCH') return '中饭';
  if (key === 'DINNER') return '晚饭';
  return '其他';
}

export default function TodayMenu({ menu, shoppingItems }: TodayMenuProps) {
  const groups = groupByMealType(menu.items);
  const sortedMeals = Object.entries(groups).sort(
    ([a], [b]) => mealTypeOrder(a) - mealTypeOrder(b)
  );

  return (
    <div className="w-full max-w-lg mx-auto mt-10 animate-fade-in">
      {sortedMeals.map(([mealType, items]) => (
        <div key={mealType} className="mb-6">
          <h3 className="text-sm font-semibold text-primary-400 uppercase tracking-wide mb-3">
            {mealTypeLabel(mealType)}
          </h3>
          <div className="space-y-2">
              {items
              .sort((a, b) => a.position - b.position)
              .map((item) => (
                <Link
                  key={item.id}
                  to={`/recipes/${item.recipe.id}`}
                  className="block bg-primary-50 rounded-xl px-4 py-3 flex items-center justify-between hover:bg-primary-100 transition-colors"
                >
                  <div>
                    <span className="text-[15px] text-primary-800 font-medium">{item.recipe.name}</span>
                    <span className="ml-2 text-xs text-primary-400">{item.recipe.durationMin}分钟</span>
                  </div>
                  <span className="text-xs text-primary-400 bg-white rounded-full px-2.5 py-0.5">
                    {DISH_TYPE_LABELS[item.dishType as DishType]}
                  </span>
                </Link>
              ))}
          </div>
        </div>
      ))}

      <div className="mt-8 pt-6 border-t border-primary-100">
        <h3 className="text-sm font-semibold text-primary-400 uppercase tracking-wide mb-3">
          采购清单
        </h3>
        <ShoppingList items={shoppingItems} />
      </div>


    </div>
  );
}
