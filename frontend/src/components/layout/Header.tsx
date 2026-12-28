import { useEffect, useState } from 'react';
import { LockKeyhole, Moon, Sun } from 'lucide-react';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';

export function Header() {
  const { user } = useAuth();
  const { settings } = useSettings();
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));

  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const follow = () => setDark(system.matches);
    system.addEventListener('change', follow);
    return () => {
      system.removeEventListener('change', follow);
      document.documentElement.classList.toggle('dark', system.matches);
    };
  }, []);

  const toggleAppearance = () => {
    document.documentElement.classList.toggle('dark', !dark);
    setDark(!dark);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-border-ink bg-bg/70 backdrop-blur-2xl">
      <div className="max-w-[1320px] mx-auto h-[60px] px-4 sm:px-6 lg:px-9 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <SidebarTrigger className="-ml-2 h-9 w-9 bg-transparent border-transparent text-muted" />
          <span className="h-4 w-px bg-border" />
          <span className="text-[13px] font-medium truncate">{settings.companyName}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-muted">
            <LockKeyhole size={13} /> Private workspace
          </span>
          <button type="button" onClick={toggleAppearance}
            aria-label={dark ? 'Use light mode' : 'Use dark mode'}
            className="w-9 h-9 touch-target-icon rounded-full hover:bg-surface-raised text-text grid place-items-center">
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <span className="md:hidden bg-brand-soft text-accent font-semibold rounded-full grid place-items-center w-8 h-8">
            {user?.fullName?.[0] || user?.username?.[0]}
          </span>
        </div>
      </div>
    </header>
  );
}
