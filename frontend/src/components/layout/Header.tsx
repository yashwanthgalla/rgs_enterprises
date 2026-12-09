import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Sun, Moon, Monitor, Search, Bell } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { IconButton } from '../ui/Button';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { queryKeys } from '../../api/queryKeys';
import { STALE_TIMES } from '../../api/queryClient';
import { dashboardApi } from '../../services/api';
import { clsx } from 'clsx';

type ThemeMode = 'light' | 'dark' | 'system';

export const Header: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    return 'system';
  });

  const remindersQuery = useQuery({
    queryKey: queryKeys.dashboard.reminders(),
    queryFn: async () => {
      const res = await dashboardApi.getReminders();
      return Array.isArray(res) ? res : [];
    },
    staleTime: STALE_TIMES.DYNAMIC,
  });

  const alertCount = Array.isArray(remindersQuery.data) ? remindersQuery.data.length : 0;

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const cycleTheme = () => {
    const nextOrder: Record<ThemeMode, ThemeMode> = {
      light: 'dark',
      dark: 'system',
      system: 'light',
    };
    const next = nextOrder[themeMode];
    localStorage.setItem('theme', next);
    setThemeMode(next);

    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const shouldDark = next === 'dark' || (next === 'system' && prefersDark);
    document.documentElement.classList.toggle('dark', shouldDark);
  };

  return (
    <header
      className={clsx(
        'sticky top-0 z-30 h-[72px] px-4 sm:px-6 lg:px-10 flex items-center justify-between transition-all duration-150 ease-out',
        scrolled ? 'bg-surface-glass backdrop-blur-md border-b border-border-ink/25' : 'bg-transparent'
      )}
    >
      <div className="flex items-center gap-3">
        <SidebarTrigger className="w-10 h-10 touch-target-icon rounded-pill bg-surface-glass hover:bg-surface-raised border border-border-ink/60 text-text" />
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        <IconButton
          variant="ghost"
          size="md"
          label="Search hubs"
          onClick={() => navigate('/hubs')}
        >
          <Search className="w-[18px] h-[18px] stroke-[1.75]" aria-hidden="true" />
        </IconButton>

        <IconButton
          variant="ghost"
          size="md"
          label={`Alerts and reminders (${alertCount})`}
          badgeCount={alertCount}
          onClick={() => navigate('/')}
        >
          <Bell className="w-[18px] h-[18px] stroke-[1.75]" aria-hidden="true" />
        </IconButton>

        {/* Light / Dark / System Theme Toggle Pill */}
        <button
          type="button"
          onClick={cycleTheme}
          aria-label={`Theme: ${themeMode}. Click to switch`}
          title={`Theme: ${themeMode} (click to switch)`}
          className="h-10 touch-target-sm px-3.5 rounded-pill bg-surface-glass hover:bg-surface-raised border border-border-ink/60 text-text inline-flex items-center gap-2 text-[13px] leading-[18px] font-medium transition-all duration-150 ease-out active:scale-[0.97] backdrop-blur-sm capitalize"
        >
          {themeMode === 'dark' ? (
            <Moon className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
          ) : themeMode === 'light' ? (
            <Sun className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
          ) : (
            <Monitor className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{themeMode}</span>
        </button>

        {/* User Status Black Pill */}
        <div className="inline-flex items-center gap-2 h-10 px-4 rounded-pill bg-dock text-dock-text text-[13px] leading-[18px] font-medium shadow-sm">
          <span className="w-2 h-2 rounded-full bg-status-active shrink-0" aria-hidden="true" />
          <ShieldCheck className="w-3.5 h-3.5 text-dock-text shrink-0 hidden sm:block" aria-hidden="true" />
          <span className="truncate max-w-[140px]">{user?.fullName || user?.username}</span>
        </div>
      </div>
    </header>
  );
};
