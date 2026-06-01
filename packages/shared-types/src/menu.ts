import type { ID, ISODateString } from './common';
import type { DishType, Difficulty, Recipe } from './recipe';

export interface ConfigRule {
  type: DishType; difficultyMax?: Difficulty; durationMax?: number;
}

export interface MenuConfig {
  id: ID; name: string; rules: ConfigRule[]; isDefault: boolean; createdAt: ISODateString;
}

export interface MenuItem {
  id: ID; date: ISODateString; dishType: DishType; position: number; recipe: Recipe;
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
