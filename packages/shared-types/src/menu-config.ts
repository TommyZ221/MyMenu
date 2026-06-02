import type { DishType, Difficulty } from './recipe';
import type { MealType } from './menu';

export interface ConfigRule {
  type: DishType;
  mealType?: MealType;
  difficultyMax?: Difficulty;
  durationMax?: number;
}
