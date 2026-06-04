import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Menu, ShoppingList as ShoppingListType } from '@mymenu/shared-types';

interface HomeDateRange {
  start: string;
  end: string;
}

export interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface UIState {
  sideMenuOpen: boolean;
  toasts: Toast[];
  homeConfigId: string | null;
  homeMenu: Menu | null;
  homeShoppingItems: ShoppingListType['items'];
  homeDateRange: HomeDateRange;
  openSideMenu: () => void;
  closeSideMenu: () => void;
  toggleSideMenu: () => void;
  showToast: (message: string, type?: Toast['type']) => void;
  dismissToast: (id: string) => void;
  setHomeConfigId: (id: string | null) => void;
  setHomeMenu: (menu: Menu | null, items: ShoppingListType['items']) => void;
  setHomeDateRange: (range: HomeDateRange) => void;
  clearHomeMenu: () => void;
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

let toastCounter = 0;

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sideMenuOpen: false,
      toasts: [],
      homeConfigId: null,
      homeMenu: null,
      homeShoppingItems: [],
      homeDateRange: { start: todayISO(), end: todayISO() },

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

      setHomeConfigId: (id) => set({ homeConfigId: id }),
      setHomeMenu: (menu, items) => set({ homeMenu: menu, homeShoppingItems: items }),
      setHomeDateRange: (range) => set({ homeDateRange: range }),
      clearHomeMenu: () => set({ homeMenu: null, homeShoppingItems: [], homeConfigId: null, homeDateRange: { start: todayISO(), end: todayISO() } }),
    }),
    {
      name: 'mymenu-ui',
      partialize: (state) => ({
        homeConfigId: state.homeConfigId,
        homeMenu: state.homeMenu,
        homeShoppingItems: state.homeShoppingItems,
        homeDateRange: state.homeDateRange,
      }),
    }
  )
);
