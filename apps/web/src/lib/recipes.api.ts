import { api } from './api';
import type { Recipe, DishType, Difficulty } from '@mymenu/shared-types';

export interface RecipeIngredientInput {
  ingredientId: string;
  quantity: number;
  unit: string;
  note?: string;
  order?: number;
}
export interface RecipeStepInput {
  order: number;
  description: string;
}
export interface CreateRecipeInput {
  name: string;
  dishType: DishType;
  cuisine?: string;
  difficulty: Difficulty;
  durationMin: number;
  description?: string;
  coverImage?: string;
  ingredients: RecipeIngredientInput[];
  steps: RecipeStepInput[];
}
export interface UpdateRecipeInput {
  name?: string;
  dishType?: DishType;
  cuisine?: string;
  difficulty?: Difficulty;
  durationMin?: number;
  description?: string;
  coverImage?: string;
  ingredients?: RecipeIngredientInput[];
  steps?: RecipeStepInput[];
}
export interface FilterRecipeInput {
  dishType?: DishType;
  cuisine?: string;
  difficulty?: Difficulty;
  search?: string;
  page?: number;
  pageSize?: number;
}
export interface PaginatedRecipes {
  items: Recipe[];
  total: number;
  page: number;
  pageSize: number;
}

export const recipesApi = {
  list: (filter: FilterRecipeInput = {}) => {
    const search = new URLSearchParams();
    Object.entries(filter).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') search.set(k, String(v));
    });
    const qs = search.toString();
    return api.get<PaginatedRecipes>(`/recipes${qs ? `?${qs}` : ''}`);
  },
  get: (id: string) => api.get<Recipe>(`/recipes/${id}`),
  create: (data: CreateRecipeInput) => api.post<Recipe>('/recipes', data),
  update: (id: string, data: UpdateRecipeInput) => api.patch<Recipe>(`/recipes/${id}`, data),
  remove: (id: string) => api.delete<void>(`/recipes/${id}`),
  listCommunity: (filter: FilterRecipeInput = {}) => {
    const search = new URLSearchParams();
    Object.entries(filter).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') search.set(k, String(v));
    });
    const qs = search.toString();
    return api.get<PaginatedRecipes>(`/recipes/community${qs ? `?${qs}` : ''}`);
  },
  createCommunity: (data: CreateRecipeInput) => api.post<Recipe>('/recipes/community', data),
  fork: (id: string) => api.post<Recipe>(`/recipes/${id}/fork`),
  toggleLike: (id: string) => api.post<{ liked: boolean }>(`/recipes/${id}/like`),
  toggleBookmark: (id: string) => api.post<{ bookmarked: boolean }>(`/recipes/${id}/bookmark`),
  listBookmarked: () => api.get<Recipe[]>('/recipes/community/bookmarked'),
  shareToCommunity: (id: string) => api.post<{ shared: boolean }>(`/recipes/${id}/share-to-community`),
};
