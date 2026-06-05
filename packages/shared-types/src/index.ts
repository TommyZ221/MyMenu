export type ID = string;
export type ISODateString = string;

export interface Ingredient {
  id: ID; name: string; category: string; defaultUnit: string;
}
export const INGREDIENT_CATEGORIES = ['肉禽', '水产', '蔬菜', '豆制品', '调料', '其他'] as const;
export type IngredientCategory = typeof INGREDIENT_CATEGORIES[number];
export const CATEGORY_ORDER: Record<IngredientCategory, number> = {
  '肉禽': 1, '水产': 2, '蔬菜': 3, '豆制品': 4, '调料': 5, '其他': 6,
};

export type MealType = 'BREAKFAST' | 'LUNCH' | 'DINNER';

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  BREAKFAST: '早餐', LUNCH: '中饭', DINNER: '晚饭',
};

export const MEAL_TYPE_ORDER: Record<MealType, number> = {
  BREAKFAST: 1, LUNCH: 2, DINNER: 3,
};

export type DishType = 'MEAT' | 'SMALL_MEAT' | 'VEG' | 'SOUP' | 'COLD';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

export type Source = 'SYSTEM' | 'COMMUNITY' | 'USER';

export const SOURCE_LABELS: Record<Source, string> = {
  SYSTEM: '官方', COMMUNITY: '社区', USER: '个人',
};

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
  source?: Source;
  originalRecipeId?: string | null;
  isDefault?: boolean;
  contributedById?: string | null;
  contributedByName?: string | null;
  likeCount?: number;
  bookmarkCount?: number;
  isLiked?: boolean;
  isBookmarked?: boolean;
  ingredients?: RecipeIngredient[]; steps?: Step[];
}

export interface RecipeFilter {
  dishType?: DishType; cuisine?: string; difficulty?: Difficulty;
  search?: string; page?: number; pageSize?: number;
}

export interface ConfigRule {
  type: DishType;
  mealType?: MealType | null;
  difficultyMax?: Difficulty;
  durationMax?: number;
}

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
