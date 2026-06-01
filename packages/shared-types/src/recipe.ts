import type { ID, ISODateString } from './common';

export type DishType = 'MEAT' | 'SMALL_MEAT' | 'VEG' | 'SOUP' | 'COLD';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

export const DISH_TYPE_LABELS: Record<DishType, string> = {
  MEAT: '荤', SMALL_MEAT: '小荤', VEG: '素', SOUP: '汤', COLD: '凉菜',
};
export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  EASY: '简单', MEDIUM: '中等', HARD: '困难',
};

export interface RecipeIngredient {
  id: ID;
  ingredientId: ID;
  ingredientName: string;
  category: string;
  quantity: number;
  unit: string;
  note: string | null;
}

export interface Step { id: ID; order: number; description: string; }

export interface Recipe {
  id: ID; name: string; dishType: DishType; cuisine: string | null;
  difficulty: Difficulty; durationMin: number; description: string | null;
  coverImage: string | null; createdAt: ISODateString; updatedAt: ISODateString;
  ingredients?: RecipeIngredient[]; steps?: Step[];
}

export interface RecipeFilter {
  dishType?: DishType; cuisine?: string; difficulty?: Difficulty;
  search?: string; page?: number; pageSize?: number;
}
