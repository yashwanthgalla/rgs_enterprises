import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './api/queryClient'
import './index.css'
import { App } from './App'

// Remove browser-wide credentials and private data from older releases.
for (const key of ['token', 'auth_token', 'user', 'auth_user', 'appSettings', 'RGS_QUERY_OFFLINE_CACHE']) {
  localStorage.removeItem(key)
}
sessionStorage.removeItem('auth_token')
const appearance = window.matchMedia('(prefers-color-scheme: dark)')
const followSystem = () => document.documentElement.classList.toggle('dark', appearance.matches)
followSystem()
appearance.addEventListener('change', followSystem)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
