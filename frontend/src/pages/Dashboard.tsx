import React, { useMemo, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Warehouse,
  CheckCircle2,
  Wrench,
  IndianRupee,
  Receipt,
  AlertTriangle,
  AlertCircle,
  ShieldCheck,
  Wifi,
  Video,
  FileWarning,
  Plus,
  RefreshCw,
  ArrowRight,
  ArrowUpRight,
  TrendingUp,
  Activity,
  Building2,
  Clock,
  Search,
  Bell,
} from 'lucide-react';
import { queryKeys } from '../api/queryKeys';
import { STALE_TIMES } from '../api/queryClient';
import { StatCard } from '../components/ui/StatCard';
import { Card } from '../components/ui/Card';
import { Button, IconButton } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { FilterChipGroup } from '../components/ui/Chips';
import { DockBar } from '../components/ui/DockBar';
import { Input } from '../components/ui/Input';
import { CardSkeleton, TableSkeleton } from '../components/ui/Skeleton';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableEmpty,
} from '../components/ui/Table';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';
import { dashboardApi, godownApi, expenseApi } from '../services/api';
import { Godown, Expense } from '../types';

type AttentionSeverity = 'critical' | 'warning' | 'info';
type AttentionCategory = 'ALL' | 'COMPLIANCE' | 'INFRA' | 'BILLING';
type HubFilterStatus = 'ALL' | 'ACTIVE' | 'MAINT' | 'PENDING';

interface AttentionItem {
  id: string;
  hubId?: number;
  hubCode?: string;
  hubName: string;
  title: string;
  detail: string;
  dueDate?: string;
  severity: AttentionSeverity;
  category: Exclude<AttentionCategory, 'ALL'>;
  targetPath: string;
}

const CHART_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
];

function daysUntil(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  parsed.setHours(0, 0, 0, 0);
  return Math.round((parsed.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function formatShortDate(dateStr?: string | null): string {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function normalizeStatusKey(raw?: string): 'ACTIVE' | 'MAINT' | 'YET_TO_LIVE' | 'CLOSED' {
  const s = (raw || 'ACTIVE').toUpperCase();
  if (s === 'ACTIVE') return 'ACTIVE';
  if (s === 'UNDER_MAINTENANCE' || s === 'MAINTENANCE') return 'MAINT';
  if (s === 'YET_TO_LIVE' || s === 'INACTIVE') return 'YET_TO_LIVE';
  return 'CLOSED';
}

function formatStatusLabel(raw?: string): string {
  const s = (raw || 'ACTIVE').toUpperCase();
  if (s === 'UNDER_MAINTENANCE' || s === 'MAINTENANCE') return 'Maintenance';
  if (s === 'YET_TO_LIVE') return 'Pending';
  if (s === 'ACTIVE') return 'Active';
  return s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');
}

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { formatCurrency } = useSettings();
  const { user } = useAuth();
  const isAdmin = (user?.role || '').toUpperCase() === 'ADMIN';

  const [attentionFilter, setAttentionFilter] = useState<AttentionCategory>('ALL');
  const [hubStatusFilter, setHubStatusFilter] = useState<HubFilterStatus>('ALL');
  const [showQuickSearch, setShowQuickSearch] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const attentionRef = useRef<HTMLDivElement>(null);

  const statsQuery = useQuery({
    queryKey: queryKeys.dashboard.stats(),
    queryFn: () => dashboardApi.getStats(),
    staleTime: STALE_TIMES.DYNAMIC,
  });

  const remindersQuery = useQuery({
    queryKey: queryKeys.dashboard.reminders(),
    queryFn: async () => {
      const res = await dashboardApi.getReminders();
      return Array.isArray(res) ? res : [];
    },
    staleTime: STALE_TIMES.DYNAMIC,
  });

  const trendQuery = useQuery({
    queryKey: queryKeys.dashboard.cashflow(6),
    queryFn: async () => {
      const res = await dashboardApi.getCashflowTrend(6);
      return Array.isArray(res) ? res : [];
    },
    staleTime: STALE_TIMES.STANDARD,
  });

  const hubsQuery = useQuery({
    queryKey: queryKeys.hubs.compact(),
    queryFn: async () => {
      const res = await godownApi.getAllList();
      return Array.isArray(res) ? res : [];
    },
    staleTime: STALE_TIMES.STANDARD,
  });

  const expensesQuery = useQuery({
    queryKey: queryKeys.expenses.list({ page: 0, size: 200 }),
    queryFn: async () => {
      const res: any = await expenseApi.getAll({ page: 0, size: 200 });
      return Array.isArray(res) ? res : res?.content || [];
    },
    staleTime: STALE_TIMES.STANDARD,
  });

  const stats = statsQuery.data;
  const reminders = useMemo(() => remindersQuery.data || [], [remindersQuery.data]);
  const trends = useMemo(() => trendQuery.data || [], [trendQuery.data]);
  const hubs: Godown[] = useMemo(() => hubsQuery.data || [], [hubsQuery.data]);
  const expenses: Expense[] = useMemo(() => expensesQuery.data || [], [expensesQuery.data]);

  const initialLoading =
    (statsQuery.isLoading && !stats) || (hubsQuery.isLoading && hubs.length === 0);
  const hasError =
    (statsQuery.isError && !stats) || (hubsQuery.isError && hubs.length === 0);
  const isRefreshing =
    statsQuery.isFetching || hubsQuery.isFetching || remindersQuery.isFetching;

  const refreshAll = () => {
    void statsQuery.refetch();
    void remindersQuery.refetch();
    void trendQuery.refetch();
    void hubsQuery.refetch();
    void expensesQuery.refetch();
  };

  const displayName = useMemo(() => {
    const raw = user?.fullName || user?.username || 'Operator';
    return raw.trim();
  }, [user]);

  const currentMonthLabel = useMemo(() => {
    return new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }, []);

  // Portfolio Status & KPI derivations
  const portfolioMetrics = useMemo(() => {
    let active = 0;
    let maint = 0;
    let yetToLive = 0;
    let closed = 0;
    let activeRentSum = 0;
    let occupiedCount = 0;

    for (const h of hubs) {
      const key = normalizeStatusKey(h.hubStatus || h.status);
      if (key === 'ACTIVE') {
        active += 1;
        activeRentSum += Number(h.monthlyRent || 0);
      } else if (key === 'MAINT') {
        maint += 1;
      } else if (key === 'YET_TO_LIVE') {
        yetToLive += 1;
      } else {
        closed += 1;
      }
      if (h.currentTenant && h.currentTenant.trim()) {
        occupiedCount += 1;
      }
    }

    const total = stats?.totalGodowns ?? hubs.length;
    const activeTotal = stats?.activeGodowns ?? active;
    const maintOrYet = maint + yetToLive;
    const activeSharePct = total > 0 ? Math.round((activeTotal / total) * 100) : 0;
    const activeMonthlyRent = stats?.monthlyRentExpected ?? activeRentSum;
    const pendingBillsCount = expenses.filter(
      (e) => (e.status || '').toUpperCase() === 'PENDING'
    ).length;

    return {
      total,
      activeTotal,
      maint,
      yetToLive,
      maintOrYet,
      closed,
      activeSharePct,
      occupiedCount,
      activeMonthlyRent,
      monthlyExpenses: stats?.monthlyExpenses ?? 0,
      pendingBillsCount,
    };
  }, [hubs, stats, expenses]);

  // Filtered hubs for the Snapshot Table + Filter Chips
  const filteredHubs = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    return hubs.filter((h) => {
      const key = normalizeStatusKey(h.hubStatus || h.status);
      if (hubStatusFilter === 'ACTIVE' && key !== 'ACTIVE') return false;
      if (hubStatusFilter === 'MAINT' && key !== 'MAINT') return false;
      if (hubStatusFilter === 'PENDING' && key !== 'YET_TO_LIVE') return false;
      if (q) {
        const hay = `${h.code || ''} ${h.erpName || h.name} ${h.city || ''} ${h.location || ''} ${h.currentTenant || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [hubs, hubStatusFilter, quickQuery]);

  // "Needs Attention" Hero Feed
  const attentionItems = useMemo<AttentionItem[]>(() => {
    const items: AttentionItem[] = [];

    for (const h of hubs) {
      const hubLabel = h.erpName || h.name;
      const targetPath = `/hubs/${h.id}`;

      const leaseDays = daysUntil(h.leaseEndDate);
      if (leaseDays !== null && leaseDays <= 45) {
        items.push({
          id: `lease-${h.id}`,
          hubId: h.id,
          hubCode: h.code,
          hubName: hubLabel,
          title: leaseDays < 0 ? 'Lease agreement expired' : `Lease expires in ${leaseDays}d`,
          detail: `End date ${formatShortDate(h.leaseEndDate)}`,
          dueDate: h.leaseEndDate || undefined,
          severity: leaseDays < 0 ? 'critical' : 'warning',
          category: 'COMPLIANCE',
          targetPath,
        });
      }

      if (!h.hasLabourLicence) {
        items.push({
          id: `labour-missing-${h.id}`,
          hubId: h.id,
          hubCode: h.code,
          hubName: hubLabel,
          title: 'Labour licence missing',
          detail: 'Compliance record not configured',
          severity: 'warning',
          category: 'COMPLIANCE',
          targetPath,
        });
      } else {
        const lDays = daysUntil(h.labourLicenceExpiryDate);
        if (lDays !== null && lDays <= 45) {
          items.push({
            id: `labour-exp-${h.id}`,
            hubId: h.id,
            hubCode: h.code,
            hubName: hubLabel,
            title: lDays < 0 ? 'Labour licence expired' : `Labour licence expires in ${lDays}d`,
            detail: `Expiry ${formatShortDate(h.labourLicenceExpiryDate)}`,
            dueDate: h.labourLicenceExpiryDate || undefined,
            severity: lDays < 0 ? 'critical' : 'warning',
            category: 'COMPLIANCE',
            targetPath,
          });
        }
      }

      if (!h.hasTradeLicence) {
        items.push({
          id: `trade-missing-${h.id}`,
          hubId: h.id,
          hubCode: h.code,
          hubName: hubLabel,
          title: 'Trade licence missing',
          detail: 'Trade licence record not configured',
          severity: 'warning',
          category: 'COMPLIANCE',
          targetPath,
        });
      } else {
        const tDays = daysUntil(h.tradeLicenceExpiryDate);
        if (tDays !== null && tDays <= 45) {
          items.push({
            id: `trade-exp-${h.id}`,
            hubId: h.id,
            hubCode: h.code,
            hubName: hubLabel,
            title: tDays < 0 ? 'Trade licence expired' : `Trade licence expires in ${tDays}d`,
            detail: `Expiry ${formatShortDate(h.tradeLicenceExpiryDate)}`,
            dueDate: h.tradeLicenceExpiryDate || undefined,
            severity: tDays < 0 ? 'critical' : 'warning',
            category: 'COMPLIANCE',
            targetPath,
          });
        }
      }

      const bbs = Array.isArray(h.broadbandDetails) ? h.broadbandDetails : [];
      bbs.forEach((bb, idx) => {
        const bbDays = daysUntil(bb.currentPlanEndDate);
        if (bbDays !== null && bbDays <= 30) {
          items.push({
            id: `bb-${h.id}-${idx}`,
            hubId: h.id,
            hubCode: h.code,
            hubName: hubLabel,
            title: bbDays < 0 ? 'Broadband plan expired' : `Broadband renewal in ${bbDays}d`,
            detail: `${bb.networkProvider || 'ISP'} · ${bb.accountNumber || 'Active line'}`,
            dueDate: bb.currentPlanEndDate || undefined,
            severity: bbDays < 0 ? 'critical' : 'info',
            category: 'INFRA',
            targetPath,
          });
        }
      });

      const hasCctv = Boolean(
        h.cctvAccessUrl || h.cctvUsername || h.cctvPassword || (h as any).hasCctvPassword
      );
      if (!hasCctv) {
        items.push({
          id: `cctv-${h.id}`,
          hubId: h.id,
          hubCode: h.code,
          hubName: hubLabel,
          title: 'CCTV access not configured',
          detail: 'Missing NVR portal URL or surveillance credentials',
          severity: 'warning',
          category: 'INFRA',
          targetPath,
        });
      }
    }

    for (const r of reminders) {
      items.push({
        id: `rem-${r.id || r.title}`,
        hubName: r.tenantName || 'Portfolio Billing',
        title: r.title || 'Pending Action',
        detail:
          r.amount !== undefined
            ? `${formatCurrency(Number(r.amount || 0))} · ${r.status || 'PENDING'}`
            : r.description || r.message || 'Requires review',
        dueDate: r.dueDate,
        severity: (r.status || '').toUpperCase() === 'OVERDUE' ? 'critical' : 'warning',
        category: 'BILLING',
        targetPath: r.type === 'RENT' ? '/finance/rent' : '/information/electricity',
      });
    }

    const severityOrder: Record<AttentionSeverity, number> = { critical: 0, warning: 1, info: 2 };
    return items.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
  }, [hubs, reminders, formatCurrency]);

  const filteredAttention = useMemo(() => {
    if (attentionFilter === 'ALL') return attentionItems;
    return attentionItems.filter((item) => item.category === attentionFilter);
  }, [attentionItems, attentionFilter]);

  // Status Donut segments
  const statusSegments = useMemo(() => {
    const raw = [
      { key: 'ACTIVE', label: 'Active', count: portfolioMetrics.activeTotal, color: 'var(--chart-1)' },
      { key: 'MAINT', label: 'Maintenance', count: portfolioMetrics.maint, color: 'var(--chart-2)' },
      { key: 'YET_TO_LIVE', label: 'Pending', count: portfolioMetrics.yetToLive, color: 'var(--chart-3)' },
      { key: 'CLOSED', label: 'Closed', count: portfolioMetrics.closed, color: 'var(--chart-4)' },
    ];
    const total = raw.reduce((s, r) => s + r.count, 0);
    return {
      total,
      items: raw.map((r) => ({
        ...r,
        pct: total > 0 ? Math.round((r.count / total) * 100) : 0,
      })),
    };
  }, [portfolioMetrics]);

  // Hub Model distribution
  const modelBreakdown = useMemo(() => {
    const counts = new Map<string, { count: number; rent: number }>();
    for (const h of hubs) {
      const key = (h.hubModel || h.model || 'LDP').toUpperCase();
      const prev = counts.get(key) || { count: 0, rent: 0 };
      counts.set(key, {
        count: prev.count + 1,
        rent: prev.rent + Number(h.monthlyRent || 0),
      });
    }
    const total = hubs.length || 1;
    return Array.from(counts.entries())
      .map(([model, data], idx) => ({
        model,
        count: data.count,
        rent: data.rent,
        pct: Math.round((data.count / total) * 100),
        color: CHART_COLORS[idx % CHART_COLORS.length],
      }))
      .sort((a, b) => b.count - a.count);
  }, [hubs]);

  // Operating Bills 6-Month Bar Data + Category Breakdown
  const billsInsights = useMemo(() => {
    const maxExpense = trends.reduce((m, t) => Math.max(m, Number(t.expenses || 0)), 0);
    const catMap = new Map<string, { amount: number; count: number }>();
    let totalBills = 0;

    for (const e of expenses) {
      const amt = Number(e.amount || 0);
      totalBills += amt;
      const cat = (e.category || 'OTHER').toUpperCase();
      const prev = catMap.get(cat) || { amount: 0, count: 0 };
      catMap.set(cat, { amount: prev.amount + amt, count: prev.count + 1 });
    }

    const categories = Array.from(catMap.entries())
      .map(([category, data], idx) => ({
        category: category.charAt(0) + category.slice(1).toLowerCase().replace(/_/g, ' '),
        amount: data.amount,
        count: data.count,
        pct: totalBills > 0 ? Math.round((data.amount / totalBills) * 100) : 0,
        color: CHART_COLORS[idx % CHART_COLORS.length],
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    return {
      maxExpense: maxExpense > 0 ? maxExpense : 1,
      categories,
      totalBills,
    };
  }, [trends, expenses]);

  // Recent Activity
  const recentActivity = useMemo(() => {
    const entries: Array<{
      id: string;
      title: string;
      meta: string;
      timestamp: string;
      path: string;
      kind: 'hub' | 'bill';
    }> = [];

    for (const h of hubs) {
      const ts = h.updatedAt || h.createdAt;
      if (!ts) continue;
      entries.push({
        id: `hub-${h.id}`,
        title: `${h.code ? `[${h.code}] ` : ''}${h.erpName || h.name}`,
        meta: `${formatStatusLabel(h.hubStatus || h.status)} · ${h.city || h.location || 'Hub updated'}`,
        timestamp: ts,
        path: `/hubs/${h.id}`,
        kind: 'hub',
      });
    }

    for (const e of expenses) {
      const ts = e.billDate || e.expenseDate;
      if (!ts) continue;
      entries.push({
        id: `exp-${e.id}`,
        title: `${e.category || 'Bill'} · ${formatCurrency(Number(e.amount || 0))}`,
        meta: `${e.godownName || 'Portfolio'} · ${e.status || 'PENDING'}`,
        timestamp: ts,
        path: '/information/electricity',
        kind: 'bill',
      });
    }

    return entries
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 6);
  }, [hubs, expenses, formatCurrency]);

  const donutRadius = 52;
  const donutCircumference = 2 * Math.PI * donutRadius;

  return (
    <div className="space-y-7 animate-fadeIn duration-320 ease-out">
      {/* Greeting Header (Large Light Type + Round Glass Actions + Filter Chips) */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-[34px] leading-[40px] lg:text-[40px] lg:leading-[44px] font-light tracking-[-0.02em] text-text">
              <span className="font-light">Hey, </span>
              <span className="font-normal">{displayName}</span>
            </h1>
            <p className="text-[14px] leading-[22px] text-muted mt-1.5">
              Managing <strong className="font-medium text-text tabular-nums">{portfolioMetrics.total}</strong> facilities across your hub network
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <IconButton
              variant="ghost"
              size="md"
              label="Filter hubs on console"
              onClick={() => setShowQuickSearch((prev) => !prev)}
            >
              <Search className="w-[18px] h-[18px] stroke-[1.75]" aria-hidden="true" />
            </IconButton>

            <IconButton
              variant="ghost"
              size="md"
              label={`Needs Attention (${attentionItems.length})`}
              badgeCount={attentionItems.length}
              onClick={() => attentionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              <Bell className="w-[18px] h-[18px] stroke-[1.75]" aria-hidden="true" />
            </IconButton>

            <IconButton
              variant="ghost"
              size="md"
              label="Refresh console data"
              onClick={refreshAll}
            >
              <RefreshCw className={`w-[18px] h-[18px] stroke-[1.75] ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            </IconButton>

            <Button
              variant="primary"
              size="md"
              onClick={() => navigate('/hubs')}
              icon={<Plus className="w-4 h-4" aria-hidden="true" />}
            >
              New Hub
            </Button>
          </div>
        </div>

        {/* Filter Chips Row + Expandable Pill Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <FilterChipGroup<HubFilterStatus>
            value={hubStatusFilter}
            onChange={setHubStatusFilter}
            options={[
              { value: 'ALL', label: 'All', count: portfolioMetrics.total },
              { value: 'ACTIVE', label: 'Active', count: portfolioMetrics.activeTotal },
              { value: 'MAINT', label: 'Maintenance', count: portfolioMetrics.maint },
              { value: 'PENDING', label: 'Pending', count: portfolioMetrics.yetToLive },
            ]}
          />

          {showQuickSearch && (
            <div className="w-full md:w-72 animate-fadeIn duration-150">
              <Input
                type="search"
                pill
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Quick search hub, code, city..."
                aria-label="Quick search hubs"
              />
            </div>
          )}
        </div>
      </section>

      {/* Error State */}
      {hasError && (
        <Card className="p-5 border border-status-danger/30 bg-status-danger-bg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-status-danger shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-[14px] leading-[20px] font-medium text-status-danger">
                Unable to load live portfolio telemetry
              </p>
              <p className="text-[13px] leading-[18px] text-text mt-0.5">
                Check backend connectivity or try refreshing the console data.
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={refreshAll}>
            Retry
          </Button>
        </Card>
      )}

      {/* Top Row: 5 Cream KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {initialLoading ? (
          <>
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              title="Total Hubs"
              value={portfolioMetrics.total}
              subtitle={`${(stats?.totalCapacitySqFt || 0).toLocaleString('en-IN')} sq.ft network`}
              icon={Warehouse}
              color="brand"
              onClick={() => navigate('/hubs')}
            />
            <StatCard
              title="Active Hubs"
              value={portfolioMetrics.activeTotal}
              subtitle={`${portfolioMetrics.occupiedCount} with active tenant`}
              trend={{ value: `${portfolioMetrics.activeSharePct}% live`, isPositive: true }}
              icon={CheckCircle2}
              color="active"
              onClick={() => navigate('/hubs')}
            />
            <StatCard
              title="Maint / Yet to Live"
              value={portfolioMetrics.maintOrYet}
              subtitle={`${portfolioMetrics.maint} maint · ${portfolioMetrics.yetToLive} onboarding`}
              trend={
                portfolioMetrics.maintOrYet > 0
                  ? { value: `${portfolioMetrics.maintOrYet} offline`, isPositive: false }
                  : undefined
              }
              icon={Wrench}
              color={portfolioMetrics.maintOrYet > 0 ? 'accent' : 'maint'}
              onClick={() => navigate('/hubs')}
            />
            <StatCard
              title="Active Monthly Rent"
              value={formatCurrency(portfolioMetrics.activeMonthlyRent)}
              subtitle={`Outflow ${formatCurrency(stats?.monthlyRentTotal ?? 0)}`}
              icon={IndianRupee}
              color="brand"
              onClick={() => navigate(isAdmin ? '/finance/rent' : '/hubs')}
            />
            <StatCard
              title="Monthly Operating Bills"
              value={formatCurrency(portfolioMetrics.monthlyExpenses)}
              subtitle={`${portfolioMetrics.pendingBillsCount} pending payment`}
              trend={
                portfolioMetrics.pendingBillsCount > 0
                  ? { value: `${portfolioMetrics.pendingBillsCount} due`, isPositive: false }
                  : undefined
              }
              icon={Receipt}
              color="pending"
              onClick={() => navigate('/information/electricity')}
            />
          </>
        )}
      </section>

      {/* Main Operations Grid: Needs Attention Hero Card (Ember Gradient) + Status & Hub Model */}
      <section ref={attentionRef} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Hero Card: Orange gradient, white text ONLY at >=24px at deep end, white rounded rows inside */}
        <Card variant="hero" className="lg:col-span-7 p-6 lg:p-7 flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-pill bg-surface-raised text-accent flex items-center justify-center shrink-0 shadow-sm">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-[24px] leading-[30px] sm:text-[28px] sm:leading-[34px] font-normal tracking-[-0.015em] text-accent-contrast">
                  Needs Attention
                </h2>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 h-9 rounded-pill bg-surface-raised text-text text-[13px] font-medium shadow-sm tabular-nums">
              <span className="w-2 h-2 rounded-full bg-accent" aria-hidden="true" />
              <span>{attentionItems.length} Open Items</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <FilterChipGroup<AttentionCategory>
              value={attentionFilter}
              onChange={setAttentionFilter}
              glass={false}
              options={[
                { value: 'ALL', label: `All (${attentionItems.length})` },
                { value: 'COMPLIANCE', label: 'Lease & Licences' },
                { value: 'INFRA', label: 'Broadband & CCTV' },
                { value: 'BILLING', label: 'Billing' },
              ]}
            />
          </div>

          {/* White rounded rows inside Hero Card */}
          <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1 flex-1">
            {filteredAttention.length === 0 ? (
              <div className="p-8 rounded-lg bg-surface-raised text-center space-y-2">
                <ShieldCheck className="w-8 h-8 mx-auto text-status-active" aria-hidden="true" />
                <p className="text-[15px] leading-[22px] font-medium text-text">
                  Zero open compliance or infrastructure alerts
                </p>
                <p className="text-[13px] leading-[18px] text-muted">
                  All tracked leases, licences, broadband plans, and CCTV nodes look healthy.
                </p>
              </div>
            ) : (
              filteredAttention.slice(0, 12).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.targetPath)}
                  className="w-full p-3.5 sm:p-4 rounded-lg bg-surface-raised hover:bg-surface text-left flex items-center justify-between gap-3 transition-all duration-150 ease-out active:scale-[0.99] shadow-sm group"
                >
                  <div className="min-w-0 flex items-start gap-3">
                    <span className="w-9 h-9 rounded-pill bg-accent-soft flex items-center justify-center shrink-0">
                      {item.category === 'COMPLIANCE' ? (
                        <FileWarning className="w-4 h-4 text-accent" aria-hidden="true" />
                      ) : item.id.startsWith('bb-') ? (
                        <Wifi className="w-4 h-4 text-status-pending" aria-hidden="true" />
                      ) : item.id.startsWith('cctv-') ? (
                        <Video className="w-4 h-4 text-status-maint" aria-hidden="true" />
                      ) : (
                        <Receipt className="w-4 h-4 text-status-danger" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.hubCode && (
                          <span className="font-mono text-[11px] font-medium px-2 py-0.5 rounded-pill bg-brand-soft text-text">
                            {item.hubCode}
                          </span>
                        )}
                        <span className="text-[14px] leading-[20px] font-medium text-text truncate">
                          {item.hubName}
                        </span>
                      </div>
                      <p className="text-[13px] leading-[18px] text-muted mt-0.5 truncate">
                        {item.title} · {item.detail}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      dot
                      variant={
                        item.severity === 'critical'
                          ? 'danger'
                          : item.severity === 'warning'
                            ? 'maint'
                            : 'pending'
                      }
                    >
                      {item.severity === 'critical'
                        ? 'Overdue'
                        : item.severity === 'warning'
                          ? 'Attention'
                          : 'Upcoming'}
                    </Badge>
                    <ArrowUpRight
                      className="w-4 h-4 text-muted group-hover:text-brand transition-colors duration-150"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              ))
            )}
          </div>
        </Card>

        {/* Right Stack (5 cols): Status Donut & Hub Model Mix */}
        <div className="lg:col-span-5 space-y-6 flex flex-col">
          {/* Status Donut */}
          <Card padded>
            <div className="flex items-center justify-between pb-4 border-b border-border/70">
              <h2 className="text-[20px] leading-[28px] font-medium text-text">
                Hub Status Distribution
              </h2>
              <Badge variant="neutral">{statusSegments.total} total</Badge>
            </div>

            {statusSegments.total === 0 ? (
              <p className="py-8 text-center text-[13px] text-muted">
                No hub status records yet.
              </p>
            ) : (
              <div className="pt-5 flex flex-col sm:flex-row items-center gap-6">
                <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                  <svg viewBox="0 0 128 128" className="w-full h-full -rotate-90" role="img" aria-label="Hub status donut chart">
                    <circle
                      cx="64"
                      cy="64"
                      r={donutRadius}
                      fill="none"
                      stroke="var(--border)"
                      strokeWidth="12"
                    />
                    {statusSegments.items.reduce<{ offset: number; nodes: React.ReactNode[] }>(
                      (acc, seg) => {
                        const length = (seg.count / statusSegments.total) * donutCircumference;
                        const node =
                          seg.count > 0 ? (
                            <circle
                              key={seg.key}
                              cx="64"
                              cy="64"
                              r={donutRadius}
                              fill="none"
                              stroke={seg.color}
                              strokeWidth="12"
                              strokeDasharray={`${Math.max(length - 2, 1)} ${donutCircumference - Math.max(length - 2, 1)}`}
                              strokeDashoffset={-acc.offset}
                              strokeLinecap="round"
                            />
                          ) : null;
                        return { offset: acc.offset + length, nodes: [...acc.nodes, node] };
                      },
                      { offset: 0, nodes: [] }
                    ).nodes}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                    <span className="text-[22px] leading-[26px] font-medium text-text tabular-nums">
                      {statusSegments.total}
                    </span>
                    <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
                      Hubs
                    </span>
                  </div>
                </div>

                <div className="w-full space-y-3">
                  {statusSegments.items.map((seg) => (
                    <div key={seg.key} className="flex items-center justify-between text-[13px] leading-[18px]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: seg.color }}
                          aria-hidden="true"
                        />
                        <span className="text-text font-medium truncate">{seg.label}</span>
                      </div>
                      <div className="flex items-center gap-2 tabular-nums shrink-0">
                        <span className="font-medium text-text">{seg.count}</span>
                        <span className="text-muted text-[12px]">({seg.pct}%)</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* Hub Model Mix */}
          <Card padded className="flex-1">
            <div className="flex items-center justify-between pb-4 border-b border-border/70">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-accent" aria-hidden="true" />
                <h2 className="text-[20px] leading-[28px] font-medium text-text">
                  Hub Model Mix
                </h2>
              </div>
              <span className="text-[12px] leading-[16px] text-muted">By facility count</span>
            </div>

            {modelBreakdown.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-muted">No hub model data available.</p>
            ) : (
              <div className="pt-4 space-y-4">
                {modelBreakdown.map((m) => (
                  <div key={m.model} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px] leading-[18px]">
                      <span className="font-medium text-text">{m.model}</span>
                      <span className="text-muted tabular-nums">
                        <strong className="font-medium text-text">{m.count}</strong> hubs · {m.pct}% · {formatCurrency(m.rent)}/mo
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-pill bg-surface-raised overflow-hidden">
                      <div
                        className="h-full rounded-pill transition-all duration-320 ease-out"
                        style={{ width: `${Math.max(m.pct, 4)}%`, backgroundColor: m.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </section>

      {/* Middle Row: Operating Bills Insights (6-mo rounded bars) + Live Finance Highlights */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padded className="lg:col-span-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-border/70">
            <div>
              <h2 className="text-[20px] leading-[28px] font-medium text-text">
                Operating Bills Insights
              </h2>
              <p className="text-[13px] leading-[18px] text-muted mt-0.5">
                6-month rounded expense trend and category breakdown
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/information/electricity')}
              icon={<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Manage Bills
            </Button>
          </div>

          <div className="pt-5 grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* 6-Month Bar Chart */}
            <div className="md:col-span-7 flex flex-col justify-between">
              {trends.length === 0 ? (
                <div className="h-44 flex items-center justify-center text-[13px] text-muted border border-dashed border-border rounded-lg bg-surface-raised">
                  No 6-month billing trend data available
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="relative h-44 flex items-end justify-between gap-2.5 pt-6 pb-2 border-b border-border">
                    <div className="absolute inset-x-0 top-6 border-t border-dashed border-border pointer-events-none" />
                    <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-border pointer-events-none" />

                    {trends.map((t: any) => {
                      const val = Number(t.expenses || 0);
                      const pct = Math.round((val / billsInsights.maxExpense) * 100);
                      const isPeak = val > 0 && val === billsInsights.maxExpense;
                      return (
                        <div key={t.month} className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 z-10 min-w-0">
                          <span className="text-[11px] leading-[14px] font-medium text-muted tabular-nums truncate max-w-full">
                            {val > 0 ? formatCurrency(val) : '—'}
                          </span>
                          <div className="w-full max-w-[38px] flex-1 flex items-end">
                            <div
                              className="w-full rounded-t-[8px] transition-all duration-320 ease-out"
                              style={{
                                height: `${Math.max(val > 0 ? pct : 3, 3)}%`,
                                backgroundColor: isPeak ? 'var(--chart-2)' : 'var(--chart-1)',
                              }}
                              title={`${t.monthLabel}: ${formatCurrency(val)}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between gap-2.5">
                    {trends.map((t: any) => (
                      <span
                        key={`${t.month}-lbl`}
                        className="flex-1 text-center text-[12px] leading-[16px] text-muted truncate"
                      >
                        {(t.monthLabel || t.month || '').split(' ')[0]}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Category Breakdown */}
            <div className="md:col-span-5 space-y-3 border-t md:border-t-0 md:border-l border-border/70 pt-4 md:pt-0 md:pl-5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] leading-[16px] font-medium uppercase tracking-wider text-muted">
                  By Category
                </span>
                <span className="text-[13px] leading-[18px] font-medium text-text tabular-nums">
                  {formatCurrency(billsInsights.totalBills)}
                </span>
              </div>

              {billsInsights.categories.length === 0 ? (
                <p className="py-6 text-[13px] text-muted">No operating bills recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {billsInsights.categories.map((c) => (
                    <div key={c.category} className="space-y-1.5">
                      <div className="flex items-center justify-between text-[12px] leading-[16px]">
                        <span className="font-medium text-text truncate">
                          {c.category} ({c.count})
                        </span>
                        <span className="font-medium text-text tabular-nums shrink-0">
                          {formatCurrency(c.amount)} · {c.pct}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-pill bg-surface-raised overflow-hidden">
                        <div
                          className="h-full rounded-pill"
                          style={{ width: `${Math.max(c.pct, 4)}%`, backgroundColor: c.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Live Finance Highlights */}
        <Card padded className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-border/70">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-accent" aria-hidden="true" />
                <h2 className="text-[20px] leading-[28px] font-medium text-text">
                  Live Finance Highlights
                </h2>
              </div>
              {isAdmin && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate('/finance/revenue')}
                  icon={<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
                >
                  Finance
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-5">
              <Card variant="nested" className="p-4">
                <p className="text-[12px] leading-[16px] text-muted">Monthly Total Revenue</p>
                <p className="text-[22px] leading-[28px] font-normal text-text tabular-nums mt-1.5">
                  {formatCurrency(stats?.monthlyTotalRevenue ?? 0)}
                </p>
              </Card>
              <Card variant="nested" className="p-4">
                <p className="text-[12px] leading-[16px] text-muted">Monthly Net Profit</p>
                <p className="text-[22px] leading-[28px] font-normal text-status-active tabular-nums mt-1.5">
                  {formatCurrency(
                    stats?.monthlyProfit ??
                      (stats?.monthlyTotalRevenue ?? 0) - (stats?.monthlyRentTotal ?? 0)
                  )}
                </p>
              </Card>
              <Card variant="nested" className="p-4">
                <p className="text-[12px] leading-[16px] text-muted">Rent Collected (Month)</p>
                <p className="text-[22px] leading-[28px] font-normal text-text tabular-nums mt-1.5">
                  {formatCurrency(stats?.monthlyRentCollected ?? 0)}
                </p>
              </Card>
              <Card variant="nested" className="p-4">
                <p className="text-[12px] leading-[16px] text-muted">Portfolio Occupancy</p>
                <p className="text-[22px] leading-[28px] font-normal text-accent tabular-nums mt-1.5">
                  {stats?.occupancyPercentage ?? stats?.occupancyRate ?? 0}%
                </p>
              </Card>
            </div>
          </div>

          <div className="pt-4 mt-5 border-t border-border/70 flex flex-wrap items-center justify-between gap-2 text-[13px] leading-[18px]">
            <span className="text-muted">
              Staff: <strong className="font-medium text-text tabular-nums">{stats?.totalStaff ?? 0}</strong> · Assets:{' '}
              <strong className="font-medium text-text tabular-nums">{stats?.totalAssets ?? 0}</strong>
            </span>
            {isAdmin && (
              <Button variant="primary" size="sm" onClick={() => navigate('/reports')}>
                View P&amp;L Reports
              </Button>
            )}
          </div>
        </Card>
      </section>

      {/* Bottom Row: Hubs Snapshot Table + Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8 overflow-hidden flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5 lg:px-7 border-b border-border/70">
            <div>
              <h2 className="text-[20px] leading-[28px] font-medium text-text">
                Hubs Network Snapshot
              </h2>
              <p className="text-[13px] leading-[18px] text-muted mt-0.5">
                Showing {Math.min(filteredHubs.length, 8)} of {filteredHubs.length} matching hubs
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/hubs')}
              icon={<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              All Hubs
            </Button>
          </div>

          {initialLoading ? (
            <div className="p-6">
              <TableSkeleton rows={5} cols={5} />
            </div>
          ) : (
            <Table density="compact">
              <TableHeader>
                <TableRow>
                  <TableHead>Hub</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Tenant</TableHead>
                  <TableHead numeric>Monthly Rent</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredHubs.length === 0 ? (
                  <TableEmpty
                    colSpan={5}
                    title="No matching hubs found"
                    description="Try clearing the status chip filter or adding a new warehouse facility."
                    icon={<Warehouse className="w-7 h-7" aria-hidden="true" />}
                  />
                ) : (
                  filteredHubs.slice(0, 8).map((g) => {
                    const key = normalizeStatusKey(g.hubStatus || g.status);
                    return (
                      <TableRow
                        key={g.id}
                        onClick={() => navigate(`/hubs/${g.id}`)}
                        className="cursor-pointer"
                      >
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            {g.code && (
                              <span className="font-mono text-[11px] px-2 py-0.5 rounded-pill bg-surface-sunken text-text font-medium shrink-0">
                                {g.code}
                              </span>
                            )}
                            <span className="truncate max-w-[180px]">{g.erpName || g.name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted truncate max-w-[160px]">
                          {g.city || g.location || '—'}
                        </TableCell>
                        <TableCell className="truncate max-w-[160px]">
                          {g.currentTenant || <span className="text-faint italic">Vacant</span>}
                        </TableCell>
                        <TableCell numeric>
                          {formatCurrency(g.monthlyRent)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            dot
                            variant={
                              key === 'ACTIVE'
                                ? 'online'
                                : key === 'MAINT'
                                  ? 'maint'
                                  : key === 'YET_TO_LIVE'
                                    ? 'pending'
                                    : 'offline'
                            }
                          >
                            {formatStatusLabel(g.hubStatus || g.status)}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </Card>

        {/* Recent Activity */}
        <Card padded className="lg:col-span-4 flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b border-border/70">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-accent" aria-hidden="true" />
              <h2 className="text-[20px] leading-[28px] font-medium text-text">
                Recent Activity
              </h2>
            </div>
            <span className="text-[12px] leading-[16px] text-muted">Latest updates</span>
          </div>

          <div className="space-y-2.5 pt-4 flex-1">
            {recentActivity.length === 0 ? (
              <div className="py-10 text-center space-y-1.5">
                <Clock className="w-6 h-6 mx-auto text-muted" aria-hidden="true" />
                <p className="text-[13px] text-muted">No recent updates recorded yet.</p>
              </div>
            ) : (
              recentActivity.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => navigate(act.path)}
                  className="w-full p-3.5 rounded-lg bg-surface-raised hover:bg-surface-sunken border border-border-ink/80 text-left flex items-start justify-between gap-3 transition-all duration-150 ease-out"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] leading-[18px] font-medium text-text truncate">
                      {act.title}
                    </p>
                    <p className="text-[12px] leading-[16px] text-muted truncate mt-0.5">
                      {act.meta}
                    </p>
                  </div>
                  <span className="text-[12px] leading-[16px] text-muted tabular-nums shrink-0">
                    {formatShortDate(act.timestamp)}
                  </span>
                </button>
              ))
            )}
          </div>
        </Card>
      </section>

      {/* Docked Black Bottom Bar */}
      <DockBar
        label={currentMonthLabel}
        summary={`${portfolioMetrics.activeTotal} Active Hubs · ${formatCurrency(portfolioMetrics.activeMonthlyRent)}/mo Rent`}
        secondaryLabel={`${attentionItems.length} alerts open`}
        secondaryAction={{
          label: isAdmin ? 'Open Rent Ledger' : 'View Hubs',
          onClick: () => navigate(isAdmin ? '/finance/rent' : '/hubs'),
        }}
        primaryAction={{
          label: isAdmin ? 'Monthly Billing' : 'New Hub',
          onClick: () => navigate(isAdmin ? '/rent-ledger' : '/hubs'),
          icon: <ArrowRight className="w-4 h-4" aria-hidden="true" />,
        }}
      />
    </div>
  );
};
