import { api } from './api';
import type { Menu, ShoppingList } from '@mymenu/shared-types';

export interface MenuListItem {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'ARCHIVED';
  createdAt: string;
  _count: { items: number };
}

export interface GenerateMenuInput {
  configId: string;
  startDate: string;
  name?: string;
}

export const menusApi = {
  list: () => api.get<MenuListItem[]>('/menus'),
  get: (id: string) => api.get<Menu>(`/menus/${id}`),
  generate: (data: GenerateMenuInput) => api.post<{ menu: Menu; warnings: string[] }>('/menus/generate', data),
  shoppingList: (id: string) => api.get<ShoppingList>(`/menus/${id}/shopping-list`),
  remove: (id: string) => api.delete<void>(`/menus/${id}`),
};
