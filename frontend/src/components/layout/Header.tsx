import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { clsx } from 'clsx';

export const Header: React.FC = () => {
  const { user } = useAuth();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
        {/* User Status Black Pill */}
        <div className="inline-flex items-center gap-2 h-10 px-4 rounded-pill bg-dock text-dock-text text-[13px] leading-[18px] font-medium shadow-sm">
          <ShieldCheck className="w-3.5 h-3.5 text-dock-text shrink-0 hidden sm:block" aria-hidden="true" />
          <span className="truncate max-w-[160px]">{user?.fullName || user?.username}</span>
        </div>
      </div>
    </header>
  );
};
