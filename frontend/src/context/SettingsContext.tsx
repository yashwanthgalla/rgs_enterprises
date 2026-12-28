import React, { createContext, useContext, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { AppSettings } from '../types';
import { settingsApi } from '../services/api';
import { useAuth } from './AuthContext';
import { queryClient } from '../api/queryClient';

interface SettingsContextType {
  settings: AppSettings;
  updateSettings: (newSettings: Partial<AppSettings>) => Promise<void>;
  formatCurrency: (amount: number | undefined | null) => string;
}

const defaultSettings: AppSettings = {
  companyName: 'RGS Enterprises',
  companyTagline: 'Hub management',
  contactEmail: '',
  currency: '₹',
  logoUrl: '/2.jpeg',
};

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, mustChangePassword } = useAuth();
  const queryKey = ['settings', user?.id];
  const { data: settings = defaultSettings } = useQuery({
    queryKey,
    queryFn: () => settingsApi.get(),
    enabled: !!user && !mustChangePassword,
  });

  const updateSettings = async (newSettings: Partial<AppSettings>) => {
    const updated = await settingsApi.update(newSettings);
    if (user) queryClient.setQueryData(queryKey, updated);
  };

  const formatCurrency = useCallback((amount: number | undefined | null) =>
    (settings.currency || '₹') + (Number(amount) || 0).toLocaleString('en-IN'), [settings.currency]);

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, formatCurrency }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) throw new Error('useSettings must be used within a SettingsProvider');
  return context;
};
