/**
 * 餐次类型
 * - BREAKFAST: 早餐
 * - LUNCH: 中饭
 * - DINNER: 晚饭
 *
 * 语义约定：`null` 表示"任意餐次"（通配），不区分早中晚。
 */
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
