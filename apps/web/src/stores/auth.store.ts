import { create } from 'zustand';
import { api, setAuthToken, ApiClientError } from '../lib/api';
import { storage } from '../lib/storage';
import { useUIStore } from './ui.store';

export interface User {
  id: string;
  username: string;
  role?: string;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
  initialized: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  logout: () => void;
  init: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: false,
  error: null,
  initialized: false,

  async login(username, password) {
    set({ loading: true, error: null });
    try {
      useUIStore.getState().clearHomeMenu();
      const data = await api.post<{ accessToken: string; user: User }>('/auth/login', { username, password });
      storage.setToken(data.accessToken);
      setAuthToken(data.accessToken);
      set({ user: data.user, loading: false });
    } catch (e) {
      const msg = e instanceof ApiClientError ? e.message : '登录失败';
      set({ error: msg, loading: false });
      throw e;
    }
  },

  async register(username, password) {
    set({ loading: true, error: null });
    try {
      useUIStore.getState().clearHomeMenu();
      const data = await api.post<{ accessToken: string; user: User }>('/auth/register', { username, password });
      storage.setToken(data.accessToken);
      setAuthToken(data.accessToken);
      set({ user: data.user, loading: false });
    } catch (e) {
      const msg = e instanceof ApiClientError ? e.message : '注册失败';
      set({ error: msg, loading: false });
      throw e;
    }
  },

  logout() {
    useUIStore.getState().clearHomeMenu();
    storage.clearToken();
    setAuthToken(null);
    set({ user: null });
  },

  async init() {
    const token = storage.getToken();
    if (token) {
      setAuthToken(token);
      try {
        const data = await api.get<{ user: User }>('/auth/me');
        set({ user: data.user, initialized: true });
      } catch {
        storage.clearToken();
        setAuthToken(null);
        set({ user: null, initialized: true });
      }
    } else {
      set({ initialized: true });
    }
  },
}));
