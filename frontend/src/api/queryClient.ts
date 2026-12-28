import { QueryClient } from '@tanstack/react-query';

// Stale time constants
export const STALE_TIMES = {
  LONG_LIVED: 30 * 60 * 1000,   // 30 min: states, organization settings, compact hub list
  STANDARD: 5 * 60 * 1000,      // 5 min: dashboard, hub details, assets
  DYNAMIC: 60 * 1000,           // 1 min: finance revenues, rent ledger, expenses, salaries
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: STALE_TIMES.STANDARD,
      gcTime: 30 * 60 * 1000, // 30 minutes in garbage collection
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
