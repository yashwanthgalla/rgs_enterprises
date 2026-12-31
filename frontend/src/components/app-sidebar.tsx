import React, { useEffect, useMemo, useRef, useState, startTransition } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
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
  Search,
  X,
  CornerDownLeft,
  Building2,
  UserPlus,
  Activity,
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
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { canManageUserCredentials, isExecutiveMember } from '@/utils/accessControl';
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

const chunkPrefetchers: Record<string, () => Promise<unknown>> = {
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
  '/administration/users': () => import('../pages/UserCredentials'),
  '/administration/activity': () => import('../pages/ActivityLog'),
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

type DomainId = 'core' | 'finance' | 'operations' | 'system';

interface NavChildConfig {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords?: string;
}

interface NavItemConfig {
  domain: DomainId;
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: string[];
  executiveOnly?: boolean;
  saiBabuOnly?: boolean;
  keywords?: string;
  isAvailableSoon?: boolean;
  children?: NavChildConfig[];
}

interface QuickJumpResult {
  id: string;
  kind: 'page' | 'hub';
  label: string;
  subtitle?: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  locked?: boolean;
}

const DOMAIN_SECTIONS: { id: DomainId; label: string }[] = [
  { id: 'core', label: 'Overview' },
  { id: 'finance', label: 'Finance & Billing' },
  { id: 'operations', label: 'Operations & Assets' },
  { id: 'system', label: 'Administration' },
];

const ALL_NAV_ITEMS: NavItemConfig[] = [
  {
    domain: 'core',
    label: 'Dashboard',
    path: '/',
    icon: LayoutDashboard,
    keywords: 'home overview kpis attention summary',
  },
  {
    domain: 'core',
    label: 'Hubs',
    path: '/hubs',
    icon: Warehouse,
    keywords: 'godowns locations facilities leases',
  },
  {
    domain: 'finance',
    label: 'Finance',
    path: '/finance',
    icon: Landmark,
    roles: ['ADMIN'],
    keywords: 'accounts ledger pnl',
    children: [
      {
        label: 'Total Revenue',
        path: '/finance/revenue',
        icon: TrendingUp,
        keywords: 'setup cost revenue income margin',
      },
      {
        label: 'Rent',
        path: '/finance/rent',
        icon: Receipt,
        keywords: 'tds gst landlord lease rent',
      },
    ],
  },
  {
    domain: 'finance',
    label: 'Invoice',
    path: '/invoice',
    icon: FileText,
    roles: ['ADMIN'],
    executiveOnly: true,
    keywords: 'tax invoice gst billing pdf cgst sgst igst',
  },
  {
    domain: 'finance',
    label: 'Reports',
    path: '/reports',
    icon: BarChart3,
    roles: ['ADMIN'],
    keywords: 'analytics exports statements annual',
  },
  {
    domain: 'operations',
    label: 'Utilities',
    path: '/information',
    icon: Info,
    keywords: 'utilities bills',
    children: [
      {
        label: 'Electricity',
        path: '/information/electricity',
        icon: Zap,
        keywords: 'power meter eb units',
      },
      {
        label: 'Wi-Fi',
        path: '/information/wifi',
        icon: Wifi,
        keywords: 'broadband internet router isp',
      },
    ],
  },
  {
    domain: 'operations',
    label: 'Surveillance',
    path: '/visualance',
    icon: Video,
    keywords: 'cctv cameras nvr dvr surveillance',
  },
  {
    domain: 'operations',
    label: 'Assets',
    path: '/assets',
    icon: Wrench,
    roles: ['ADMIN', 'MANAGER'],
    keywords: 'it printer scanner ccm electrical inventory',
  },
  {
    domain: 'operations',
    label: 'Staff',
    path: '/staff',
    icon: Users,
    roles: ['ADMIN', 'MANAGER'],
    keywords: 'employees payroll salaries contacts',
  },
  {
    domain: 'system',
    label: 'Mailing',
    path: '/mailing',
    icon: Mail,
    roles: ['ADMIN'],
    executiveOnly: true,
    keywords: 'email notifications alerts',
  },
  {
    domain: 'system',
    label: 'User Credentials',
    path: '/administration/users',
    icon: UserPlus,
    roles: ['ADMIN'],
    saiBabuOnly: true,
    keywords: 'create user username password credentials access accounts',
  },
  {
    domain: 'system',
    label: 'Activity Log',
    path: '/administration/activity',
    icon: Activity,
    roles: ['ADMIN'],
    saiBabuOnly: true,
    keywords: 'audit changes history logs track users activity',
  },
  {
    domain: 'system',
    label: 'Settings',
    path: '/settings',
    icon: Settings,
    roles: ['ADMIN'],
    keywords: 'preferences users configuration profile',
  },
];

export function AppSidebar() {
  const { user, logout, isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { state, isMobile, setOpen, setOpenMobile } = useSidebar();

  const isCollapsedDesktop = state === 'collapsed' && !isMobile;

  // User-controlled group open/close overrides; falls back to active route matching
  const [groupOverrides, setGroupOverrides] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [activeResultIdx, setActiveResultIdx] = useState(0);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const userRole = (user?.role || 'VIEWER').toUpperCase();
  const canAccessExecutive = isExecutiveMember(user);
  const canCreateUsers = canManageUserCredentials(user);

  // Share query cache with Hubs page for live badge + Quick Jump search
  const hubsQuery = useQuery({
    queryKey: queryKeys.hubs.list({ page: 0, size: 100, showDeleted: false }),
    queryFn: async () => {
      const res: any = await godownApi.getAll(0, 100, true, { show_deleted: 'false' });
      return Array.isArray(res) ? res : res?.content || [];
    },
    enabled: isAuthenticated,
    staleTime: STALE_TIMES.STANDARD,
  });

  const hubsList = useMemo(() => (Array.isArray(hubsQuery.data) ? hubsQuery.data : []), [hubsQuery.data]);

  const navItems = useMemo(
    () =>
      ALL_NAV_ITEMS.filter((item) => {
        if (item.executiveOnly && !canAccessExecutive) return false;
        if (item.saiBabuOnly && !canCreateUsers) return false;
        if (!item.roles) return true;
        return item.roles.includes(userRole);
      }),
    [userRole, canAccessExecutive, canCreateUsers]
  );

  // Keyboard shortcut: Ctrl/Cmd+K or '/' opens and focuses Quick Jump
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isCmdK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      const target = event.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      const isSlash = event.key === '/' && !isEditable && !event.metaKey && !event.ctrlKey;

      if (isCmdK || isSlash) {
        event.preventDefault();
        if (isMobile) {
          setOpenMobile(true);
        } else {
          setOpen(true);
        }
        window.requestAnimationFrame(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobile, setOpen, setOpenMobile]);

  const navigateTo = (path: string) => {
    if (isMobile) setOpenMobile(false);

    // Ensure the parent accordion opens automatically when navigating to a nested route
    if (path.startsWith('/finance')) {
      setGroupOverrides((prev) => ({ ...prev, '/finance': true }));
    } else if (path.startsWith('/information')) {
      setGroupOverrides((prev) => ({ ...prev, '/information': true }));
    }

    if (location.pathname !== path) {
      perfLogger.startRoute(path);
      startTransition(() => {
        navigate(path);
      });
    }
  };

  const isGroupExpanded = (path: string) => {
    if (path in groupOverrides) {
      return groupOverrides[path];
    }
    return location.pathname.startsWith(path);
  };

  const handleToggleGroup = (path: string, defaultChildPath: string) => {
    if (isCollapsedDesktop) {
      navigateTo(defaultChildPath);
      return;
    }
    const currentlyOpen = isGroupExpanded(path);
    setGroupOverrides((prev) => ({ ...prev, [path]: !currentlyOpen }));
    if (!currentlyOpen && !location.pathname.startsWith(path)) {
      navigateTo(defaultChildPath);
    }
  };

  const handleCollapsedSearchClick = () => {
    if (isMobile) {
      setOpenMobile(true);
    } else {
      setOpen(true);
    }
    window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  };

  const handleLogout = () => {
    if (isMobile) setOpenMobile(false);
    logout();
    startTransition(() => {
      navigate('/login');
    });
  };

  // Build quick jump matches for pages & hubs
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const quickJumpResults = useMemo<QuickJumpResult[]>(() => {
    if (!normalizedQuery) return [];
    const results: QuickJumpResult[] = [];

    for (const item of navItems) {
      if (item.children) {
        for (const sub of item.children) {
          const hay = `${item.label} ${sub.label} ${sub.keywords || ''} ${item.keywords || ''}`.toLowerCase();
          if (hay.includes(normalizedQuery)) {
            results.push({
              id: `page:${sub.path}`,
              kind: 'page',
              label: sub.label,
              subtitle: item.label,
              path: sub.path,
              icon: sub.icon,
            });
          }
        }
      } else {
        const hay = `${item.label} ${item.keywords || ''} ${item.path}`.toLowerCase();
        if (hay.includes(normalizedQuery)) {
          const isLocked = Boolean(item.isAvailableSoon);
          results.push({
            id: `page:${item.path}`,
            kind: 'page',
            label: item.label,
            subtitle: DOMAIN_SECTIONS.find((d) => d.id === item.domain)?.label,
            path: item.path,
            icon: item.icon,
            locked: isLocked,
          });
        }
      }
    }

    for (const hub of hubsList) {
      if (!hub?.id) continue;
      const name = String(hub.erpName || hub.name || '').trim();
      const city = String(hub.city || '').trim();
      const stateName = String(hub.state || '').trim();
      const code = String(hub.code || '').trim();
      const hay = `${name} ${city} ${stateName} ${code}`.toLowerCase();
      if (hay.includes(normalizedQuery)) {
        results.push({
          id: `hub:${hub.id}`,
          kind: 'hub',
          label: name || `Hub #${hub.id}`,
          subtitle: [city || stateName, hub.hubModel].filter(Boolean).join(' • ') || 'Facility',
          path: `/hubs/${hub.id}`,
          icon: Building2,
        });
      }
      if (results.filter((r) => r.kind === 'hub').length >= 6) break;
    }

    return results;
  }, [normalizedQuery, navItems, hubsList]);

  const clampedResultIdx =
    quickJumpResults.length > 0 ? Math.min(activeResultIdx, quickJumpResults.length - 1) : 0;

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setSearchQuery('');
      setActiveResultIdx(0);
      event.currentTarget.blur();
      return;
    }
    if (!quickJumpResults.length) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveResultIdx((prev) => (prev + 1) % quickJumpResults.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveResultIdx((prev) => (prev - 1 + quickJumpResults.length) % quickJumpResults.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = quickJumpResults[clampedResultIdx];
      if (target) {
        setSearchQuery('');
        setActiveResultIdx(0);
        navigateTo(target.path);
      }
    }
  };

  const pageResults = quickJumpResults.filter((r) => r.kind === 'page');
  const hubResults = quickJumpResults.filter((r) => r.kind === 'hub');

  const displayName = user?.fullName || user?.username || 'Administrator';
  const avatarInitial = displayName.charAt(0).toUpperCase() || 'A';

  return (
    <Sidebar variant="sidebar" collapsible="icon">
      {/* Brand Header */}
      <SidebarHeader className="gap-5 px-4 pt-5 pb-2 group-data-[collapsible=icon]:px-2">
        <div className="flex items-center justify-start gap-2 group-data-[collapsible=icon]:justify-center">
          <button
            type="button"
            onClick={() => {
              if (isCollapsedDesktop) {
                setOpen(true);
              } else {
                navigateTo('/');
              }
            }}
            className="flex items-center gap-3 overflow-hidden text-left rounded-pill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:justify-center"
            title={isCollapsedDesktop ? 'Expand sidebar' : 'Go to Dashboard'}
          >
            <div className="relative w-10 h-10 rounded-md overflow-hidden border border-sidebar-border shrink-0 bg-surface-raised">
              <img
                src="/2.jpeg"
                alt="RGS Enterprises Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="overflow-hidden group-data-[collapsible=icon]:hidden">
              <span className="block text-[15px] leading-[20px] font-semibold tracking-[-0.02em] text-sidebar-text truncate">
                RGS Enterprises
              </span>
              <span className="block text-[12px] leading-[16px] text-sidebar-muted truncate">
                Hub management
              </span>
            </div>
          </button>
        </div>

        {/* Inline Quick Jump Search (Expanded) or Trigger Icon (Collapsed) */}
        {isCollapsedDesktop ? (
          <button
            type="button"
            onClick={handleCollapsedSearchClick}
            aria-label="Quick jump search (Ctrl+K)"
            className="mx-auto flex size-10 items-center justify-center rounded-pill border border-sidebar-border bg-surface-glass text-sidebar-text/85 hover:bg-sidebar-accent hover:text-sidebar-text transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          >
            <Search className="w-4 h-4" />
          </button>
        ) : (
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3 w-3.5 h-3.5 text-sidebar-muted"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setActiveResultIdx(0);
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search"
              aria-label="Quick jump to page or hub"
              className="h-9 w-full rounded-md border border-sidebar-border bg-surface-glass pl-8 pr-14 text-[12.5px] leading-[18px] text-sidebar-text placeholder:text-sidebar-muted outline-none transition-colors duration-150 focus:border-white/45 focus:bg-surface"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveResultIdx(0);
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-2 flex h-5 w-5 items-center justify-center rounded-full bg-white/25 text-sidebar-text hover:bg-white/35 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-2 hidden sm:inline-flex items-center gap-0.5 rounded-md border border-sidebar-border bg-surface px-2 py-0.5 text-[10px] font-semibold tracking-tight text-sidebar-muted">
                Ctrl K
              </kbd>
            )}
          </div>
        )}
      </SidebarHeader>

      {/* Main Navigation or Quick Jump Results */}
      <SidebarContent className="py-2.5 px-1.5 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:py-2">
        {normalizedQuery && !isCollapsedDesktop ? (
          <SidebarGroup>
            <SidebarGroupLabel className="flex items-center justify-between text-[10.5px] uppercase tracking-wider text-sidebar-muted px-3">
              <span>Quick Jump</span>
              <span>{quickJumpResults.length} matches</span>
            </SidebarGroupLabel>
            <SidebarGroupContent>
              {quickJumpResults.length === 0 ? (
                <div className="mx-2 mt-2 rounded-[16px] border border-white/10 bg-white/5 px-3 py-4 text-center">
                  <p className="text-[12.5px] text-sidebar-text/80">No pages or hubs found</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    className="mt-2 inline-flex items-center gap-1 rounded-pill bg-sidebar-accent px-3 py-1 text-[11.5px] font-medium text-sidebar-text hover:bg-white/25 transition-colors"
                  >
                    Clear filter
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {pageResults.length > 0 && (
                    <div>
                      <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-sidebar-muted/80">
                        Pages
                      </p>
                      <SidebarMenu className="gap-1">
                        {pageResults.map((res) => {
                          const globalIdx = quickJumpResults.findIndex((r) => r.id === res.id);
                          const isHighlighted = globalIdx === clampedResultIdx;
                          const ResIcon = res.icon;
                          return (
                            <SidebarMenuItem key={res.id}>
                              <SidebarMenuButton
                                isActive={isHighlighted}
                                onMouseEnter={() => {
                                  setActiveResultIdx(globalIdx);
                                  prefetchRoute(res.path);
                                }}
                                onClick={() => {
                                  setSearchQuery('');
                                  navigateTo(res.path);
                                }}
                              >
                                <ResIcon />
                                <div className="min-w-0 flex-1">
                                  <span className="block truncate text-[13px]">{res.label}</span>
                                  {res.subtitle && (
                                    <span
                                      className={cn(
                                        'block truncate text-[10.5px]',
                                        isHighlighted
                                          ? 'text-sidebar-active-text/65'
                                          : 'text-sidebar-muted'
                                      )}
                                    >
                                      {res.subtitle}
                                    </span>
                                  )}
                                </div>
                                {res.locked ? (
                                  <Lock className="w-3 h-3 shrink-0 opacity-70" />
                                ) : (
                                  isHighlighted && <CornerDownLeft className="w-3 h-3 shrink-0 opacity-70" />
                                )}
                              </SidebarMenuButton>
                            </SidebarMenuItem>
                          );
                        })}
                      </SidebarMenu>
                    </div>
                  )}

                  {hubResults.length > 0 && (
                    <div>
                      <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-sidebar-muted/80">
                        Hubs
                      </p>
                      <SidebarMenu className="gap-1">
                        {hubResults.map((res) => {
                          const globalIdx = quickJumpResults.findIndex((r) => r.id === res.id);
                          const isHighlighted = globalIdx === clampedResultIdx;
                          const ResIcon = res.icon;
                          return (
                            <SidebarMenuItem key={res.id}>
                              <SidebarMenuButton
                                isActive={isHighlighted}
                                onMouseEnter={() => setActiveResultIdx(globalIdx)}
                                onClick={() => {
                                  setSearchQuery('');
                                  navigateTo(res.path);
                                }}
                              >
                                <ResIcon />
                                <div className="min-w-0 flex-1">
                                  <span className="block truncate text-[13px]">{res.label}</span>
                                  {res.subtitle && (
                                    <span
                                      className={cn(
                                        'block truncate text-[10.5px]',
                                        isHighlighted
                                          ? 'text-sidebar-active-text/65'
                                          : 'text-sidebar-muted'
                                      )}
                                    >
                                      {res.subtitle}
                                    </span>
                                  )}
                                </div>
                                {isHighlighted && (
                                  <CornerDownLeft className="w-3 h-3 shrink-0 opacity-70" />
                                )}
                              </SidebarMenuButton>
                            </SidebarMenuItem>
                          );
                        })}
                      </SidebarMenu>
                    </div>
                  )}
                </div>
              )}
            </SidebarGroupContent>
          </SidebarGroup>
        ) : (
          DOMAIN_SECTIONS.map((section, sectionIdx) => {
            const sectionItems = navItems.filter((item) => item.domain === section.id);
            if (sectionItems.length === 0) return null;

            return (
              <SidebarGroup
                key={section.id}
                className={cn(
                  sectionIdx > 0 && 'pt-1',
                  'group-data-[collapsible=icon]:px-1.5 group-data-[collapsible=icon]:py-0.5'
                )}
              >
                <SidebarGroupLabel className="text-[10.5px] font-semibold uppercase tracking-wider text-sidebar-muted px-3 h-7">
                  {section.label}
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu className="gap-1">
                    {sectionItems.map((item) => {
                      const Icon = item.icon;

                      if (item.children) {
                        const isGroupActive = location.pathname.startsWith(item.path);
                        const isGroupOpen = isGroupExpanded(item.path);
                        const defaultChildPath = item.children[0]?.path || item.path;

                        const parentButton = (
                          <SidebarMenuButton
                            isActive={isGroupActive && isCollapsedDesktop}
                            onClick={() => handleToggleGroup(item.path, defaultChildPath)}
                            onMouseEnter={() => prefetchRoute(defaultChildPath)}
                            onFocus={() => prefetchRoute(defaultChildPath)}
                            aria-label={isCollapsedDesktop ? item.label : undefined}
                            aria-expanded={isCollapsedDesktop ? undefined : isGroupOpen}
                            className={
                              isGroupActive && !isCollapsedDesktop
                                ? 'bg-sidebar-accent text-sidebar-text font-medium'
                                : undefined
                            }
                          >
                            <Icon />
                            {!isCollapsedDesktop && (
                              <>
                                <span className="flex-1 truncate">{item.label}</span>
                                <span className="ml-auto opacity-80 transition-transform duration-150">
                                  {isGroupOpen ? (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  )}
                                </span>
                              </>
                            )}
                          </SidebarMenuButton>
                        );

                        return (
                          <SidebarMenuItem key={item.path}>
                            {parentButton}

                            {/* Smooth CSS Grid Accordion in Expanded State */}
                            {!isCollapsedDesktop && (
                              <div
                                className={cn(
                                  'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
                                  isGroupOpen
                                    ? 'grid-rows-[1fr] opacity-100 mt-1'
                                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                                )}
                              >
                                <div className="overflow-hidden">
                                  <SidebarMenuSub className="border-sidebar-border">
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
                                          <SidebarMenuSubButton asChild isActive={isSubActive}>
                                            <a
                                              href={sub.path}
                                              tabIndex={isGroupOpen ? 0 : -1}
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
                                </div>
                              </div>
                            )}
                          </SidebarMenuItem>
                        );
                      }

                      const isActive =
                        item.path === '/'
                          ? location.pathname === '/'
                          : location.pathname === item.path ||
                            location.pathname.startsWith(`${item.path}/`);
                      const isLockedItem = Boolean(item.isAvailableSoon);
                      const showHubsCount = item.path === '/hubs' && hubsList.length > 0;

                      return (
                        <SidebarMenuItem key={item.path}>
                          <SidebarMenuButton
                            asChild
                            isActive={isActive}
                            aria-label={isCollapsedDesktop ? item.label : undefined}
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
                              {!isCollapsedDesktop && (
                                <>
                                  <span className="flex-1 truncate">{item.label}</span>
                                  {showHubsCount && (
                                    <SidebarMenuBadge
                                      className={
                                        isActive
                                          ? 'static bg-sidebar-active-text/10 text-sidebar-active-text rounded-pill px-2 py-0.5 text-[11px] font-semibold'
                                          : 'static bg-sidebar-accent text-sidebar-text rounded-pill px-2 py-0.5 text-[11px] font-medium'
                                      }
                                    >
                                      {hubsList.length}
                                    </SidebarMenuBadge>
                                  )}
                                  {isLockedItem && (
                                    <span
                                      className={
                                        isActive
                                          ? 'ml-auto inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-pill font-medium bg-brand-soft text-text'
                                          : 'ml-auto inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-pill font-medium bg-sidebar-accent text-sidebar-text/80'
                                      }
                                    >
                                      <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                                      Soon
                                    </span>
                                  )}
                                </>
                              )}
                            </a>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            );
          })
        )}
      </SidebarContent>

      <SidebarSeparator className="mx-3 bg-sidebar-border" />

      {/* NavUser Footer Card */}
      <SidebarFooter className="p-3 group-data-[collapsible=icon]:p-2">
        {isCollapsedDesktop ? (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => navigateTo(userRole === 'ADMIN' ? '/settings' : '/')}
              aria-label={`${displayName} (${userRole})`}
              className="relative w-10 h-10 rounded-pill border border-sidebar-border bg-sidebar-active-bg text-sidebar-active-text font-semibold text-[13px] flex items-center justify-center shrink-0 hover:scale-[1.03] transition-transform duration-150"
            >
              {avatarInitial}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign Out"
              className="w-10 h-10 touch-target-icon rounded-pill inline-flex items-center justify-center text-sidebar-text/75 hover:text-sidebar-text hover:bg-sidebar-accent transition-all duration-150"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-[18px] bg-surface-glass border border-sidebar-border">
            <div className="flex items-center gap-2.5 overflow-hidden min-w-0">
              <div className="relative w-9 h-9 rounded-pill border border-sidebar-border bg-sidebar-active-bg text-sidebar-active-text font-semibold text-[13px] flex items-center justify-center shrink-0">
                {avatarInitial}
              </div>
              <div className="overflow-hidden min-w-0">
                <p className="text-[13px] leading-[18px] font-medium text-sidebar-text truncate">
                  {displayName}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[12px] leading-[16px] text-sidebar-muted truncate">
                    {userRole.charAt(0) + userRole.slice(1).toLowerCase()}
                  </span>

                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleLogout}
                title="Sign Out"
                aria-label="Sign Out"
                className="w-9 h-9 touch-target-icon rounded-pill inline-flex items-center justify-center text-sidebar-text/75 hover:text-sidebar-text hover:bg-sidebar-accent transition-all duration-150"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}

export default AppSidebar;
