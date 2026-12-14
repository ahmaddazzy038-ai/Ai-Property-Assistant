import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { Property, User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  favouriteIds: Set<string>;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
    city?: string;
    role?: 'user' | 'agent';
    agency_name?: string;
  }) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  toggleFavourite: (propertyId: string) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [favouriteIds, setFavouriteIds] = useState<Set<string>>(new Set());

  const loadFavourites = async () => {
    try {
      const favs = await apiRequest<Property[]>('/api/inquiries/favourites');
      setFavouriteIds(new Set(favs.map((f) => f.id)));
    } catch {
      setFavouriteIds(new Set());
    }
  };

  const refreshUser = async () => {
    const token = localStorage.getItem('ppa_token');
    if (!token) {
      setUser(null);
      setFavouriteIds(new Set());
      setLoading(false);
      return;
    }
    try {
      const me = await apiRequest<User>('/api/auth/me');
      setUser(me);
      await loadFavourites();
    } catch {
      localStorage.removeItem('ppa_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ access_token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    localStorage.setItem('ppa_token', res.access_token);
    setUser(res.user);
    await loadFavourites();
    return res.user;
  };

  const register = async (payload: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
    city?: string;
    role?: 'user' | 'agent';
    agency_name?: string;
  }) => {
    const res = await apiRequest<{ access_token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    localStorage.setItem('ppa_token', res.access_token);
    setUser(res.user);
    await loadFavourites();
    return res.user;
  };

  const logout = () => {
    localStorage.removeItem('ppa_token');
    setUser(null);
    setFavouriteIds(new Set());
  };

  const toggleFavourite = async (propertyId: string) => {
    const res = await apiRequest<{ is_favourite: boolean }>(`/api/inquiries/favourites/${propertyId}`, {
      method: 'POST',
    });
    setFavouriteIds((prev) => {
      const next = new Set(prev);
      if (res.is_favourite) next.add(propertyId);
      else next.delete(propertyId);
      return next;
    });
    return res.is_favourite;
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, favouriteIds, login, register, logout, refreshUser, toggleFavourite }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
