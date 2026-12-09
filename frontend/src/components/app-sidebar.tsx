import React, { useState, useEffect, startTransition } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Warehouse,
  Receipt,
  Users,
  Wrench,
  BarChart3,
  Settings,
  ChevronDown,
  ChevronRight,
  TrendingUp,
  LogOut,
  Zap,
  Wifi,
  Info,
  Landmark,
  Video,
  Mail,
  Lock,
  FileText,
} from 'lucide-react';

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from '@/components/ui/sidebar';
import { useAuth } from '@/context/AuthContext';
import { perfLogger } from '@/utils/perfLogger';
import { queryClient, STALE_TIMES } from '@/api/queryClient';
import { queryKeys } from '@/api/queryKeys';
import {
  dashboardApi,
  godownApi,
  financeApi,
  employeeApi,
  assetApi,
  reportApi,
} from '@/services/api';

const chunkPrefetchers: Record<string, () => Promise<any>> = {
  '/': () => import('../pages/Dashboard'),
  '/hubs': () => import('../pages/Godowns'),
  '/finance/revenue': () => import('../pages/Finance'),
  '/finance/rent': () => import('../pages/Finance'),
  '/information/electricity': () => import('../pages/Expenses'),
  '/information/wifi': () => import('../pages/Expenses'),
  '/visualance': () => import('../pages/Visualance'),
  '/staff': () => import('../pages/Staff'),
  '/assets': () => import('../pages/Assets'),
  '/reports': () => import('../pages/Reports'),
  '/invoice': () => import('../pages/Invoice'),
  '/mailing': () => import('../pages/Mailing'),
  '/settings': () => import('../pages/Settings'),
};

const prefetchRoute = (path: string) => {
  const prefetcher = chunkPrefetchers[path];
  if (prefetcher) {
    prefetcher().catch(() => {});
  }

  try {
    if (path === '/') {
      queryClient.prefetchQuery({
        queryKey: queryKeys.dashboard.stats(),
        queryFn: () => dashboardApi.getStats(),
        staleTime: STALE_TIMES.STANDARD,
      });
      queryClient.prefetchQuery({
        queryKey: queryKeys.dashboard.reminders(),
        queryFn: () => dashboardApi.getReminders(),
        staleTime: STALE_TIMES.STANDARD,
      });
    } else if (path === '/hubs') {
      queryClient.prefetchQuery({
        queryKey: queryKeys.hubs.list({ page: 0, size: 100, showDeleted: false }),
        queryFn: async () => {
          const res: any = await godownApi.getAll(0, 100, true, { show_deleted: 'false' });
          return Array.isArray(res) ? res : res?.content || [];
        },
        staleTime: STALE_TIMES.DYNAMIC,
      });
    } else if (path.startsWith('/finance')) {
      queryClient.prefetchQuery({
        queryKey: queryKeys.finance.rents(),
        queryFn: async () => {
          const res: any = await financeApi.getRents();
          return Array.isArray(res) ? res : res?.content || [];
        },
        staleTime: STALE_TIMES.DYNAMIC,
      });
      queryClient.prefetchQuery({
        queryKey: queryKeys.finance.revenues(),
        queryFn: async () => {
          const res: any = await financeApi.getTotalRevenues();
          return Array.isArray(res) ? res : res?.content || [];
        },
        staleTime: STALE_TIMES.DYNAMIC,
      });
    } else if (path === '/staff') {
      queryClient.prefetchQuery({
        queryKey: queryKeys.staff.list(),
        queryFn: async () => {
          const res: any = await employeeApi.getAll();
          return Array.isArray(res) ? res : res?.content || [];
        },
        staleTime: STALE_TIMES.DYNAMIC,
      });
    } else if (path === '/assets') {
      queryClient.prefetchQuery({
        queryKey: queryKeys.assets.list(),
        queryFn: async () => {
          const res: any = await assetApi.getAll();
          return Array.isArray(res) ? res : res?.content || [];
        },
        staleTime: STALE_TIMES.STANDARD,
      });
    } else if (path === '/reports') {
      const yr = new Date().getFullYear();
      queryClient.prefetchQuery({
        queryKey: queryKeys.reports.summary(yr),
        queryFn: () => reportApi.getSummary(yr),
        staleTime: STALE_TIMES.DYNAMIC,
      });
    }
  } catch (err) {
    console.warn('Navigation prefetch failed silently:', err);
  }
};

interface NavItemConfig {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: string[];
  isAvailableSoon?: boolean;
  isLockedForOthers?: boolean;
  children?: {
    label: string;
    path: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

export function AppSidebar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { state, isMobile, setOpenMobile } = useSidebar();

  const [openMenu, setOpenMenu] = useState<string | null>(() => {
    if (location.pathname.startsWith('/finance')) return '/finance';
    if (location.pathname.startsWith('/information')) return '/information';
    return null;
  });

  useEffect(() => {
    if (location.pathname.startsWith('/finance')) {
      setOpenMenu('/finance');
    } else if (location.pathname.startsWith('/information')) {
      setOpenMenu('/information');
    }
  }, [location.pathname]);

  const userRole = (user?.role || 'ADMIN').toUpperCase();
  const userEmail = (user?.email || '').toLowerCase().trim();
  const userName = (user?.username || '').toLowerCase().trim();
  const userFullName = (user?.fullName || '').toLowerCase().trim();

  const isSaiBabu =
    userEmail === 'rgsenterprise2026@gmail.com' ||
    userName === 'saibabu' ||
    userName === 'sai babu p' ||
    userFullName.includes('sai babu');

  const allNavItems: NavItemConfig[] = [
    { label: 'Dashboard', path: '/', icon: LayoutDashboard },
    { label: 'Hubs', path: '/hubs', icon: Warehouse },
    {
      label: 'Finance',
      path: '/finance',
      icon: Landmark,
      roles: ['ADMIN'],
      children: [
        { label: 'Total Revenue', path: '/finance/revenue', icon: TrendingUp },
        { label: 'Rent', path: '/finance/rent', icon: Receipt },
      ],
    },
    {
      label: 'Information',
      path: '/information',
      icon: Info,
      children: [
        { label: 'Electricity Information', path: '/information/electricity', icon: Zap },
        { label: 'WiFi Information', path: '/information/wifi', icon: Wifi },
      ],
    },
    { label: 'Visualance', path: '/visualance', icon: Video },
    { label: 'Staff Directory', path: '/staff', icon: Users, roles: ['ADMIN', 'MANAGER'] },
    { label: 'Assets & Equipment', path: '/assets', icon: Wrench, roles: ['ADMIN', 'MANAGER'] },
    { label: 'Reports', path: '/reports', icon: BarChart3, roles: ['ADMIN'] },
    { label: 'Invoice', path: '/invoice', icon: FileText },
    { label: 'Mailing', path: '/mailing', icon: Mail, roles: ['ADMIN'], isLockedForOthers: true },
    { label: 'Settings', path: '/settings', icon: Settings, roles: ['ADMIN'] },
  ];

  const navItems = allNavItems.filter((item) => {
    if (!item.roles) return true;
    return item.roles.includes(userRole);
  });

  const navigateTo = (path: string) => {
    if (isMobile) setOpenMobile(false);
    if (location.pathname !== path) {
      perfLogger.startRoute(path);
      startTransition(() => {
        navigate(path);
      });
    }
  };

  const handleToggleGroup = (path: string, defaultChildPath: string) => {
    if (state === 'collapsed' && !isMobile) {
      navigateTo(defaultChildPath);
      return;
    }
    if (openMenu === path) {
      setOpenMenu(null);
    } else {
      setOpenMenu(path);
      if (!location.pathname.startsWith(path)) {
        navigateTo(defaultChildPath);
      }
    }
  };

  const handleLogout = () => {
    if (isMobile) setOpenMobile(false);
    logout();
    startTransition(() => {
      navigate('/login');
    });
  };

  return (
    <Sidebar variant="floating" collapsible="icon">
      {/* Brand Header */}
      <SidebarHeader className="h-[72px] justify-center border-b border-sidebar-border px-3.5 group-data-[collapsible=icon]:px-2">
        <div className="flex items-center gap-3 overflow-hidden group-data-[collapsible=icon]:justify-center">
          <div className="w-10 h-10 rounded-pill overflow-hidden border border-white/25 shrink-0 bg-surface-raised">
            <img
              src="/2.jpeg"
              alt="RGS Enterprises Logo"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="overflow-hidden group-data-[collapsible=icon]:hidden">
            <span className="block text-[14px] leading-[20px] font-medium tracking-[-0.01em] text-sidebar-text truncate">
              RGS ENTERPRISES
            </span>
            <span className="block text-[11px] leading-[14px] text-sidebar-text/60 truncate">
              Hub Operations
            </span>
          </div>
        </div>
      </SidebarHeader>

      {/* Main Navigation */}
      <SidebarContent className="py-3 px-1.5">
        <SidebarGroup>
          <SidebarGroupLabel className="text-[11px] uppercase tracking-wider text-sidebar-muted px-3">
            Navigation
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;

                if (item.children) {
                  const isGroupActive = location.pathname.startsWith(item.path);
                  const isGroupOpen = openMenu === item.path;
                  const defaultChildPath = item.children[0]?.path || item.path;

                  return (
                    <SidebarMenuItem key={item.path}>
                      <SidebarMenuButton
                        isActive={isGroupActive && state === 'collapsed'}
                        tooltip={item.label}
                        onClick={() => handleToggleGroup(item.path, defaultChildPath)}
                        onMouseEnter={() => prefetchRoute(defaultChildPath)}
                        onFocus={() => prefetchRoute(defaultChildPath)}
                        className={
                          isGroupActive && state === 'expanded'
                            ? 'bg-white/15 text-sidebar-text font-medium'
                            : undefined
                        }
                      >
                        <Icon />
                        <span className="flex-1 truncate">{item.label}</span>
                        <span className="ml-auto group-data-[collapsible=icon]:hidden opacity-80">
                          {isGroupOpen ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </span>
                      </SidebarMenuButton>

                      {isGroupOpen && (
                        <SidebarMenuSub className="border-sidebar-border mt-1">
                          {item.children.map((sub, idx) => {
                            const SubIcon = sub.icon;
                            const isSubActive =
                              location.pathname === sub.path ||
                              (location.pathname === item.path && idx === 0) ||
                              (sub.path === '/finance/revenue' &&
                                location.pathname === '/finance' &&
                                (!location.search || location.search.includes('revenue'))) ||
                              (sub.path === '/finance/rent' &&
                                location.pathname === '/finance' &&
                                location.search.includes('rent'));

                            return (
                              <SidebarMenuSubItem key={sub.path}>
                                <SidebarMenuSubButton
                                  asChild
                                  isActive={isSubActive}
                                >
                                  <a
                                    href={sub.path}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      navigateTo(sub.path);
                                    }}
                                    onMouseEnter={() => prefetchRoute(sub.path)}
                                    onFocus={() => prefetchRoute(sub.path)}
                                  >
                                    <SubIcon />
                                    <span>{sub.label}</span>
                                  </a>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            );
                          })}
                        </SidebarMenuSub>
                      )}
                    </SidebarMenuItem>
                  );
                }

                const isActive =
                  item.path === '/'
                    ? location.pathname === '/'
                    : location.pathname === item.path ||
                      location.pathname.startsWith(`${item.path}/`);
                const isLockedItem =
                  item.isAvailableSoon || (item.path === '/mailing' && !isSaiBabu);

                return (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={isLockedItem ? `${item.label} (Restricted)` : item.label}
                    >
                      <a
                        href={item.path}
                        onClick={(e) => {
                          e.preventDefault();
                          navigateTo(item.path);
                        }}
                        onMouseEnter={() => prefetchRoute(item.path)}
                        onFocus={() => prefetchRoute(item.path)}
                      >
                        <Icon />
                        <span className="flex-1 truncate">{item.label}</span>
                        {isLockedItem && (
                          <span
                            className={
                              isActive
                                ? 'ml-auto inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-pill font-medium bg-brand-soft text-text group-data-[collapsible=icon]:hidden'
                                : 'ml-auto inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-pill font-medium bg-white/15 text-sidebar-text/80 group-data-[collapsible=icon]:hidden'
                            }
                          >
                            <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                            Soon
                          </span>
                        )}
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarSeparator className="mx-3 bg-sidebar-border" />

      {/* User Footer */}
      <SidebarFooter className="p-3 group-data-[collapsible=icon]:p-2">
        {state === 'collapsed' && !isMobile ? (
          <div className="flex flex-col items-center gap-2">
            <div
              className="w-10 h-10 rounded-pill border border-white/25 bg-white/10 text-sidebar-text font-medium text-[13px] flex items-center justify-center shrink-0 cursor-default"
              title={`${user?.fullName || user?.username || 'Administrator'} (${userRole})`}
            >
              {user?.fullName?.charAt(0) || user?.username?.charAt(0) || 'A'}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              aria-label="Sign Out"
              className="w-10 h-10 touch-target-icon rounded-pill inline-flex items-center justify-center text-sidebar-text/75 hover:text-sidebar-text hover:bg-white/10 transition-all duration-150"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between p-2.5 rounded-[18px] bg-white/10 border border-white/15">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-9 h-9 rounded-pill border border-white/25 bg-sidebar-active-bg text-sidebar-active-text font-medium text-[13px] flex items-center justify-center shrink-0">
                {user?.fullName?.charAt(0) || user?.username?.charAt(0) || 'A'}
              </div>
              <div className="overflow-hidden">
                <p className="text-[13px] leading-[18px] font-medium text-sidebar-text truncate">
                  {user?.fullName || user?.username || 'Administrator'}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[11px] leading-[14px] text-sidebar-text/65 truncate">
                    {user?.email || user?.username || 'admin'}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-pill font-medium uppercase tracking-wider bg-white/15 text-sidebar-text shrink-0">
                    {userRole}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              aria-label="Sign Out"
              className="w-9 h-9 touch-target-icon rounded-pill inline-flex items-center justify-center text-sidebar-text/75 hover:text-sidebar-text hover:bg-white/15 transition-all duration-150 shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
export default AppSidebar;
