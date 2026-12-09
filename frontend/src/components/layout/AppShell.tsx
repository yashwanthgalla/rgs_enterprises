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

export const AppShell: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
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

  const currentYear = 2026;

  return (
    <SidebarProvider>
      {/* Background Brand Watermark */}
      <div className="site-bg-watermark app-shell-watermark" aria-hidden="true" />

      <AppSidebar />

      <SidebarInset className="flex flex-col flex-1 relative z-10 min-h-screen bg-transparent">
        <Header />

        <main className="flex-1 px-4 sm:px-6 lg:px-10 pt-2 pb-20 max-w-[1320px] w-full mx-auto">
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </main>

        {/* Fixed Bottom Footer */}
        <footer className="sticky bottom-0 z-20 mt-auto w-full bg-surface/90 backdrop-blur-md border-t border-border-ink/20">
          <div className="px-4 sm:px-6 lg:px-10 py-2.5 max-w-[1320px] w-full mx-auto flex flex-wrap items-center justify-between gap-2 text-[12px] leading-[16px] text-muted">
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

      <Suspense fallback={null}>
        <FirstLoginModal />
      </Suspense>
    </SidebarProvider>
  );
};
