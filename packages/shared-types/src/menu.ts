import type { ConfigRule } from './menu-config';
import type { ID, ISODateString } from './common';
import type { DishType, Recipe } from './recipe';

export type MealType = 'BREAKFAST' | 'LUNCH' | 'DINNER';

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  BREAKFAST: '早餐',
  LUNCH: '中饭',
  DINNER: '晚饭',
};

export const MEAL_TYPE_ORDER: Record<MealType, number> = {
  BREAKFAST: 1,
  LUNCH: 2,
  DINNER: 3,
};

export interface MenuConfig {
  id: ID; name: string; rules: ConfigRule[]; isDefault: boolean; createdAt: ISODateString;
}

export interface MenuItem {
  id: ID; date: ISODateString; mealType: MealType | null; dishType: DishType; position: number; recipe: Recipe;
}

export interface Menu {
  id: ID; name: string; startDate: ISODateString; endDate: ISODateString;
  configId: ID | null; status: 'ACTIVE' | 'ARCHIVED'; createdAt: ISODateString;
  items: MenuItem[];
}

export interface ShoppingListItem {
  ingredientId: ID; name: string; category: string; totalQuantity: number;
  unit: string; fromRecipes: string[];
}

export interface ShoppingList {
  menuId: ID; dateRange: string; items: ShoppingListItem[];
  summary: { totalItems: number; filteredPantryItems: number; recipeCount: number };
}

export interface GenerateMenuInput {
  configId: ID;
  startDate: string;
  endDate?: string;
  name?: string;
}
