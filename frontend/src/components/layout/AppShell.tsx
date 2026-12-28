import React, { Suspense, lazy, useEffect } from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/app-sidebar';
import { Header } from './Header';
import { useAuth } from '../../context/AuthContext';
import { PageSkeleton } from '../ui/Skeleton';
import { perfLogger } from '../../utils/perfLogger';

const FirstLoginModal = lazy(() =>
  import('../common/FirstLoginModal').then((m) => ({ default: m.FirstLoginModal }))
);

const currentYear = new Date().getFullYear();

export const AppShell: React.FC = () => {
  const { isAuthenticated, isLoading, mustChangePassword } = useAuth();
  const location = useLocation();

  useEffect(() => {
    perfLogger.endRoute(location.pathname);
  }, [location.pathname]);

  if (isLoading && !isAuthenticated) {
    return (
      <div className="min-h-screen p-4 sm:p-6 lg:p-10 max-w-[1320px] mx-auto">
        <PageSkeleton />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (mustChangePassword) {
    return <Suspense fallback={<PageSkeleton />}><FirstLoginModal /></Suspense>;
  }

  return (
    <SidebarProvider>
      <AppSidebar />

      <SidebarInset className="flex flex-col flex-1 relative z-10 min-h-screen bg-transparent">
        <Header />

        <div className="workspace flex-1 min-w-0 px-4 sm:px-6 lg:px-9 pt-6 pb-12 max-w-[1320px] w-full mx-auto">
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </div>

        {/* Footer */}
        <footer className="mt-auto w-full border-t border-border-ink">
          <div className="px-4 sm:px-6 lg:px-10 py-4 max-w-[1320px] w-full mx-auto flex flex-wrap items-center justify-between gap-2 text-[12px] leading-[16px] text-muted">
            <span className="truncate">
              © {currentYear} RGS ENTERPRISES. All rights reserved.
            </span>
            <a
              href="https://github.com/yashwanthgalla/rgs_enterprises"
              target="_blank"
              rel="noopener noreferrer"
              className="text-text hover:text-accent transition-colors duration-150 font-medium hover:underline lowercase"
            >
              github
            </a>
          </div>
        </footer>
      </SidebarInset>

    </SidebarProvider>
  );
};
