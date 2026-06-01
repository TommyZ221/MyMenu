import { api } from './api';
import type { MenuConfig, DishType, Difficulty } from '@mymenu/shared-types';

export interface ConfigRuleInput {
  type: DishType;
  difficultyMax?: Difficulty;
  durationMax?: number;
}
export interface CreateMenuConfigInput {
  name: string;
  rules: ConfigRuleInput[];
  isDefault?: boolean;
}
export interface UpdateMenuConfigInput {
  name?: string;
  rules?: ConfigRuleInput[];
  isDefault?: boolean;
}

export const menuConfigsApi = {
  list: () => api.get<MenuConfig[]>('/menu-configs'),
  get: (id: string) => api.get<MenuConfig>(`/menu-configs/${id}`),
  create: (data: CreateMenuConfigInput) => api.post<MenuConfig>('/menu-configs', data),
  update: (id: string, data: UpdateMenuConfigInput) => api.patch<MenuConfig>(`/menu-configs/${id}`, data),
  remove: (id: string) => api.delete<void>(`/menu-configs/${id}`),
};
