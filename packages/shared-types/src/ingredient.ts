import type { ID } from './common';

export interface Ingredient {
  id: ID; name: string; category: string; defaultUnit: string;
}

export const INGREDIENT_CATEGORIES = ['肉禽', '水产', '蔬菜', '豆制品', '调料', '其他'] as const;
export type IngredientCategory = typeof INGREDIENT_CATEGORIES[number];

export const CATEGORY_ORDER: Record<IngredientCategory, number> = {
  '肉禽': 1,
  '水产': 2,
  '蔬菜': 3,
  '豆制品': 4,
  '调料': 5,
  '其他': 6,
};
