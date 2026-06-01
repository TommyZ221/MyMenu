export interface ShoppingRecipeIngredient {
  ingredientId: string;
  ingredientName: string;
  category: string;
  quantity: number;
  unit: string;
}

export interface ShoppingRecipe {
  id: string;
  name: string;
  ingredients: ShoppingRecipeIngredient[];
}

export interface ShoppingItem {
  ingredientId: string;
  name: string;
  category: string;
  totalQuantity: number;
  unit: string;
  fromRecipes: string[];
}

export interface ShoppingListResult {
  items: ShoppingItem[];
  filteredPantryCount: number;
  totalItems: number;
  recipeCount: number;
}

const CATEGORY_ORDER: Record<string, number> = {
  '肉禽': 1,
  '水产': 2,
  '蔬菜': 3,
  '豆制品': 4,
  '其他': 5,
  '调料': 6,
};

function categoryRank(c: string): number {
  return CATEGORY_ORDER[c] ?? 99;
}

export function buildShoppingList(
  recipes: ShoppingRecipe[],
  pantryIngredientIds: Set<string>,
): ShoppingListResult {
  const map = new Map<string, ShoppingItem>();
  let filteredPantryCount = 0;

  for (const recipe of recipes) {
    for (const ing of recipe.ingredients) {
      if (pantryIngredientIds.has(ing.ingredientId)) {
        filteredPantryCount++;
        continue;
      }
      const key = `${ing.ingredientId}::${ing.unit}`;
      const existing = map.get(key);
      if (existing) {
        existing.totalQuantity += ing.quantity;
        if (!existing.fromRecipes.includes(recipe.name)) {
          existing.fromRecipes.push(recipe.name);
        }
      } else {
        map.set(key, {
          ingredientId: ing.ingredientId,
          name: ing.ingredientName,
          category: ing.category,
          totalQuantity: ing.quantity,
          unit: ing.unit,
          fromRecipes: [recipe.name],
        });
      }
    }
  }

  const items = Array.from(map.values()).sort((a, b) => {
    const r = categoryRank(a.category) - categoryRank(b.category);
    if (r !== 0) return r;
    return a.name.localeCompare(b.name, 'zh-Hans-CN');
  });

  return {
    items,
    filteredPantryCount,
    totalItems: items.length,
    recipeCount: recipes.length,
  };
}
