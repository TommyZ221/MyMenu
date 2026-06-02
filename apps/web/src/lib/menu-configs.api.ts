import type { MenuConfig, CreateMenuConfigInput, UpdateMenuConfigInput } from '@mymenu/shared-types';
import { api } from './api';

export const menuConfigsApi = {
  list: () => api.get<MenuConfig[]>('/menu-configs'),
  create: (input: CreateMenuConfigInput) => api.post<MenuConfig>('/menu-configs', input),
  update: (id: string, input: UpdateMenuConfigInput) => api.patch<MenuConfig>(`/menu-configs/${id}`, input),
  setDefault: (id: string) => api.patch<MenuConfig>(`/menu-configs/${id}`, { isDefault: true }),
  remove: (id: string) => api.delete<void>(`/menu-configs/${id}`),
};
