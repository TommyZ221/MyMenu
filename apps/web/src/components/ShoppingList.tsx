import { CATEGORY_ORDER } from '@mymenu/shared-types';

interface ShoppingListItem {
  ingredientId: string;
  name: string;
  category: string;
  totalQuantity: number;
  unit: string;
  fromRecipes?: string[];
}

interface ShoppingListProps {
  items: ShoppingListItem[];
  grouped?: boolean;
}

export default function ShoppingList({ items, grouped = false }: ShoppingListProps) {
  if (items.length === 0) return <p className="text-sm text-primary-400">暂无采购清单</p>;

  const sorted = [...items].sort((a, b) => {
    const oa = CATEGORY_ORDER[a.category as keyof typeof CATEGORY_ORDER] ?? 99;
    const ob = CATEGORY_ORDER[b.category as keyof typeof CATEGORY_ORDER] ?? 99;
    return oa - ob;
  });

  if (grouped) {
    const byCategory: Record<string, ShoppingListItem[]> = {};
    for (const item of sorted) {
      if (!byCategory[item.category]) byCategory[item.category] = [];
      byCategory[item.category].push(item);
    }
    return (
      <div className="space-y-4">
        {Object.entries(byCategory).map(([cat, catItems]) => (
          <div key={cat}>
            <h4 className="text-xs font-semibold text-primary-400 uppercase tracking-wide mb-2">{cat}</h4>
            <ul className="space-y-1">
              {catItems.map((item) => (
                <li key={item.ingredientId} className="flex items-center justify-between text-sm text-primary-700 py-1">
                  <span>
                    {item.name}
                    {item.fromRecipes && item.fromRecipes.length > 0 && (
                      <span className="text-primary-400 text-xs ml-2">
                        ({item.fromRecipes.join(', ')})
                      </span>
                    )}
                  </span>
                  <span className="text-primary-400 text-xs">{item.totalQuantity}{item.unit}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-1">
      {sorted.map((item) => (
        <div key={item.ingredientId} className="flex items-center justify-between text-sm text-primary-700 py-1">
          <span>
            {item.name}
          </span>
          <span className="text-primary-400 text-xs ml-2">{item.totalQuantity}{item.unit}</span>
        </div>
      ))}
    </div>
  );
}
