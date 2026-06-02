import type { DishType, Difficulty } from './recipe';
import type { MealType } from './meal-type';

/**
 * 菜单配置规则
 *
 * `mealType` 语义：
 * - `undefined` 或 `null`：表示"任意餐次"（通配），该规则适用于所有早中晚
 * - 具体 `MealType` 值：仅适用于指定餐次
 */
export interface ConfigRule {
  type: DishType;
  mealType?: MealType | null;
  difficultyMax?: Difficulty;
  durationMax?: number;
}

/** 前端表单输入 - 与后端 UpdateMenuConfigDto 对齐 */
export interface CreateMenuConfigInput {
  name: string;
  rules: ConfigRule[];
  isDefault?: boolean;
}

export interface UpdateMenuConfigInput {
  name?: string;
  rules?: ConfigRule[];
  isDefault?: boolean;
}
