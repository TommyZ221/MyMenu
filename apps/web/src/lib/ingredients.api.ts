import { api } from './api';
import type { Ingredient } from '@mymenu/shared-types';

export const ingredientsApi = {
  list: (params?: { search?: string; category?: string }) => {
    const search = new URLSearchParams();
    if (params?.search) search.set('search', params.search);
    if (params?.category) search.set('category', params.category);
    const qs = search.toString();
    return api.get<Ingredient[]>(`/ingredients${qs ? `?${qs}` : ''}`);
  },
  create: (data: { name: string; category: string; defaultUnit: string }) =>
    api.post<Ingredient>('/ingredients', data),
  update: (id: string, data: Partial<{ name: string; category: string; defaultUnit: string }>) =>
    api.patch<Ingredient>(`/ingredients/${id}`, data),
  remove: (id: string) => api.delete<void>(`/ingredients/${id}`),
};
