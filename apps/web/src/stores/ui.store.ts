import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Menu, ShoppingList as ShoppingListType } from '@mymenu/shared-types';

export interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface UIState {
  sideMenuOpen: boolean;
  toasts: Toast[];
  homeMenu: Menu | null;
  homeShoppingItems: ShoppingListType['items'];
  openSideMenu: () => void;
  closeSideMenu: () => void;
  toggleSideMenu: () => void;
  showToast: (message: string, type?: Toast['type']) => void;
  dismissToast: (id: string) => void;
  setHomeMenu: (menu: Menu | null, items: ShoppingListType['items']) => void;
  clearHomeMenu: () => void;
}

let toastCounter = 0;

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sideMenuOpen: false,
      toasts: [],
      homeMenu: null,
      homeShoppingItems: [],

      openSideMenu: () => set({ sideMenuOpen: true }),
      closeSideMenu: () => set({ sideMenuOpen: false }),
      toggleSideMenu: () => set((s) => ({ sideMenuOpen: !s.sideMenuOpen })),

      showToast: (message, type = 'info') => {
        const id = `toast-${++toastCounter}`;
        set((s) => ({ toasts: [...s.toasts, { id, message, type }] }));
        setTimeout(() => {
          set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
        }, 3000);
      },

      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      setHomeMenu: (menu, items) => set({ homeMenu: menu, homeShoppingItems: items }),
      clearHomeMenu: () => set({ homeMenu: null, homeShoppingItems: [] }),
    }),
    {
      name: 'mymenu-ui',
      partialize: (state) => ({
        homeMenu: state.homeMenu,
        homeShoppingItems: state.homeShoppingItems,
      }),
    }
  )
);
