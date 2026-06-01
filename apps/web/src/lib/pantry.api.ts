import { api } from './api';
import type { Ingredient } from '@mymenu/shared-types';

export interface PantryItem {
  id: string;
  ingredientId: string;
  ingredient: Ingredient;
  createdAt: string;
}

export const pantryApi = {
  list: () => api.get<PantryItem[]>('/pantry'),
  add: (ingredientId: string) => api.post<PantryItem>('/pantry', { ingredientId }),
  remove: (ingredientId: string) => api.delete<void>(`/pantry/${ingredientId}`),
};
