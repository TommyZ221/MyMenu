import type { ID } from './common';

export interface Ingredient {
  id: ID; name: string; category: string; defaultUnit: string;
}

export const INGREDIENT_CATEGORIES = ['肉禽', '水产', '蔬菜', '豆制品', '调料', '其他'] as const;
export type IngredientCategory = typeof INGREDIENT_CATEGORIES[number];
