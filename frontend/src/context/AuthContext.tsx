import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AuthResponse, User } from '../types';
import { authApi, clearApiCache } from '../services/api';
import { queryClient } from '../api/queryClient';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  mustChangePassword: boolean;
  login: (credentials: { username: string; password: string }) => Promise<User>;
  logout: () => void;
  updateUser: (session: AuthResponse) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function clearSession() {
  sessionStorage.removeItem('token');
  clearApiCache();
  queryClient.clear();
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(() => !!sessionStorage.getItem('token'));
  const mustChangePassword = !!user?.mustChangePassword;

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    let current = true;
    const saved = sessionStorage.getItem('token');
    if (saved) {
      authApi.me().then((profile) => {
        if (!current || saved !== sessionStorage.getItem('token')) return;
        setUser(profile);
        setIsLoading(false);
      }).catch(() => {
        if (current && saved === sessionStorage.getItem('token')) logout();
      });
    }
    window.addEventListener('auth:unauthorized', logout);
    return () => {
      current = false;
      window.removeEventListener('auth:unauthorized', logout);
    };
  }, [logout]);

  const updateUser = useCallback((session: AuthResponse) => {
    if (!session.token || !session.user?.id || !session.user.role) {
      throw new Error('Incomplete sign-in response.');
    }
    sessionStorage.setItem('token', session.token);
    setUser(session.user);
    setIsLoading(false);
    return session.user;
  }, []);

  const login = useCallback(async (credentials: { username: string; password: string }) => {
    const session = await authApi.login(credentials);
    clearSession();
    return updateUser(session);
  }, [updateUser]);

  const token = sessionStorage.getItem('token');
  return (
    <AuthContext.Provider value={{
      user, token, isAuthenticated: !!token && !!user, isLoading, mustChangePassword,
      login, logout, updateUser,
    }}>
      <React.Fragment key={user?.id ?? 'signed-out'}>{children}</React.Fragment>
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
