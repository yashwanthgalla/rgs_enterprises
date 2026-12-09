import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { queryClient, syncStoragePersister, dehydrateOptions } from './api/queryClient'

const applyInitialTheme = () => {
  const saved = localStorage.getItem('theme') || 'system';
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const shouldDark = saved === 'dark' || (saved === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', shouldDark);
};

applyInitialTheme();

window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', (e) => {
  if ((localStorage.getItem('theme') || 'system') === 'system') {
    document.documentElement.classList.toggle('dark', e.matches);
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister: syncStoragePersister, dehydrateOptions }}
    >
      <App />
    </PersistQueryClientProvider>
  </StrictMode>,
)
