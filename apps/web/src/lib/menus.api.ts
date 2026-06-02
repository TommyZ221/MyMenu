import type { Menu, ShoppingList, GenerateMenuInput } from '@mymenu/shared-types';
import { api } from './api';

export interface MenuListItem {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'ARCHIVED';
  createdAt: string;
  _count: { items: number };
}

export const menusApi = {
  list: () => api.get<MenuListItem[]>('/menus'),
  get: (id: string) => api.get<Menu>(`/menus/${id}`),
  shoppingList: (id: string) => api.get<ShoppingList>(`/menus/${id}/shopping-list`),
  generate: (input: GenerateMenuInput) => api.post<{ menu: Menu; warnings: string[] }>('/menus/generate', input),
  remove: (id: string) => api.delete<void>(`/menus/${id}`),
  regenerate: (id: string) => api.post<Menu>(`/menus/${id}/regenerate`),
  regenerateItem: (menuId: string, itemId: string) =>
    api.patch<{ id: string; recipeId: string }>(`/menus/${menuId}/items/${itemId}`),
};
