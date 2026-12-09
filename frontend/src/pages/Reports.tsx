import React, { useState, useMemo } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { STALE_TIMES } from '../api/queryClient';
import { queryKeys } from '../api/queryKeys';
import {
  BarChart3,
  Download,
  Calendar,
  FileSpreadsheet,
  CheckCircle2,
  Layers,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { FormField, Select } from '../components/ui/Input';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { reportApi, godownApi } from '../services/api';
import { Godown, ReportSummary, GodownPnlItem } from '../types';
import { clsx } from 'clsx';

export const Reports: React.FC = () => {
  const { formatCurrency } = useSettings();
  const { success, error } = useToast();

  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  // 1. Fetch Hub facilities list once on mount (30 min cache)
  const hubsQuery = useQuery({
    queryKey: queryKeys.hubs.compact(),
    queryFn: async () => {
      const gList: any = await godownApi.getAllList();
      return Array.isArray(gList) ? gList : (gList as any)?.content || [];
    },
    staleTime: STALE_TIMES.LONG_LIVED,
  });
  const godowns: Godown[] = useMemo(() => hubsQuery.data || [], [hubsQuery.data]);

  // 2. Fetch Yearly Report Data with race condition prevention and instant cache
  const summaryQuery = useQuery({
    queryKey: queryKeys.reports.summary(selectedYear),
    queryFn: () => reportApi.getSummary(selectedYear) as Promise<ReportSummary>,
    staleTime: STALE_TIMES.STANDARD,
    placeholderData: keepPreviousData,
  });

  const pnlQuery = useQuery({
    queryKey: queryKeys.reports.pnl(selectedYear),
    queryFn: async () => {
      const res = await reportApi.getGodownPnl(selectedYear);
      return Array.isArray(res) ? (res as GodownPnlItem[]) : [];
    },
    staleTime: STALE_TIMES.STANDARD,
    placeholderData: keepPreviousData,
  });

  const summary = summaryQuery.data || null;
  const pnlList = useMemo(() => pnlQuery.data || [], [pnlQuery.data]);
  const loading = (summaryQuery.isLoading && !summaryQuery.data) || (pnlQuery.isLoading && !pnlQuery.data);
  const fetchError = (summaryQuery.isError || pnlQuery.isError)
    ? 'Some report data could not be loaded. Please check your network and try again.'
    : null;

  const handleRetry = () => {
    summaryQuery.refetch();
    pnlQuery.refetch();
  };

  // Export Modal State
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportScope, setExportScope] = useState<'total' | 'single'>('total');
  const [selectedExportHubId, setSelectedExportHubId] = useState<string>('');
  const [exportYear, setExportYear] = useState(new Date().getFullYear());

  // Set default export hub when godowns load
  React.useEffect(() => {
    if (godowns.length > 0 && !selectedExportHubId) {
      setSelectedExportHubId(String(godowns[0].id));
    }
  }, [godowns, selectedExportHubId]);

  const handleDownloadCsv = async () => {
    if (exportScope === 'single' && !selectedExportHubId) {
      error('Please select a Hub facility to export its monthly data.');
      return;
    }

    try {
      setIsExporting(true);
      await reportApi.downloadCsv({
        year: exportYear,
        type: exportScope,
        hubId: exportScope === 'single' ? selectedExportHubId : undefined,
      });
      success(
        exportScope === 'total'
          ? 'Total Hubs financial report exported successfully.'
          : 'Single Hub monthly financial breakdown exported successfully.'
      );
      setIsExportModalOpen(false);
    } catch (err: any) {
      console.error('Direct blob download failed, trying fallback URL with token...', err);
      try {
        const downloadUrl = reportApi.exportCsvUrl({
          year: exportYear,
          type: exportScope,
          hubId: exportScope === 'single' ? selectedExportHubId : undefined,
        });
        window.open(downloadUrl, '_blank');
        success('Export initiated.');
        setIsExportModalOpen(false);
      } catch {
        error(err?.message || 'Failed to export report. Please try again.');
      }
    } finally {
      setIsExporting(false);
    }
  };

  // Standardized schema metrics with clean fallback (memoized to prevent recalculation)
  const { totalRevenue, totalRent, totalProfit, totalMargin, marginPct } = useMemo(() => {
    const rev = summary?.totalRevenue ?? summary?.totalRentalIncome ?? 0;
    const rent = summary?.totalRent ?? summary?.totalRentOutflow ?? summary?.totalExpenses ?? 0;
    const profit = summary?.totalProfit ?? (rev - rent);
    const margin = summary?.totalMargin ?? profit;
    const pct = summary?.marginPercent ?? (rev > 0 ? Math.round((profit / rev) * 100) : 0);
    return { totalRevenue: rev, totalRent: rent, totalProfit: profit, totalMargin: margin, marginPct: pct };
  }, [summary]);

  // Sums across PnL list for table footer (memoized)
  const { tableTotalRevenue, tableTotalRent, tableTotalProfit, tableTotalMargin } = useMemo(() => {
    return pnlList.reduce(
      (acc, r) => ({
        tableTotalRevenue: acc.tableTotalRevenue + (r.totalRevenue ?? 0),
        tableTotalRent: acc.tableTotalRent + (r.totalRent ?? 0),
        tableTotalProfit: acc.tableTotalProfit + (r.totalProfit ?? 0),
        tableTotalMargin: acc.tableTotalMargin + (r.margin ?? 0),
      }),
      { tableTotalRevenue: 0, tableTotalRent: 0, tableTotalProfit: 0, tableTotalMargin: 0 }
    );
  }, [pnlList]);

  const selectedExportGodown = useMemo(() => {
    return godowns.find((g) => String(g.id) === String(selectedExportHubId));
  }, [godowns, selectedExportHubId]);

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] leading-[38px] lg:text-[40px] lg:leading-[44px] font-light tracking-[-0.02em] text-text flex items-center gap-3">
            <BarChart3 className="w-7 h-7 text-accent shrink-0" aria-hidden="true" />
            <span>
              Financial <span className="font-normal">Reports</span>
            </span>
          </h1>
          <p className="text-[14px] leading-[22px] text-muted mt-1">
            Standard enterprise profit &amp; loss statements, revenue ledgers, and template CSV exports
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Select
            value={selectedYear}
            onChange={(e) => {
              const y = Number(e.target.value);
              setSelectedYear(y);
              setExportYear(y);
            }}
            className="w-36"
          >
            <option value={2025}>FY 2025</option>
            <option value={2026}>FY 2026</option>
            <option value={2027}>FY 2027</option>
          </Select>

          <Button
            onClick={() => setIsExportModalOpen(true)}
            icon={<Download className="w-4 h-4" aria-hidden="true" />}
            variant="primary"
          >
            Export CSV
          </Button>
        </div>
      </div>

      {/* Error Feedback Banner */}
      {fetchError && (
        <div className="p-4 rounded-lg bg-status-danger-bg border border-status-danger/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px]">
          <div className="flex items-center gap-2.5 text-status-danger font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={handleRetry}
            icon={<RefreshCw className="w-3.5 h-3.5" />}
            className="shrink-0"
          >
            Retry Loading
          </Button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 min-w-0">
          <span className="text-[12px] leading-[16px] font-medium uppercase tracking-wider text-muted block">
            Total Revenue
          </span>
          <p className="text-[22px] sm:text-[24px] leading-[28px] font-medium text-text tabular-nums mt-2 break-words">
            {formatCurrency(totalRevenue)}
          </p>
          <span className="text-[12px] text-status-active font-medium mt-1.5 block">
            Portfolio Revenue
          </span>
        </Card>

        <Card className="p-5 min-w-0">
          <span className="text-[12px] leading-[16px] font-medium uppercase tracking-wider text-muted block">
            Total Rent Outflow
          </span>
          <p className="text-[22px] sm:text-[24px] leading-[28px] font-medium text-text tabular-nums mt-2 break-words">
            {formatCurrency(totalRent)}
          </p>
          <span className="text-[12px] text-muted mt-1.5 block">
            Rent &amp; operational outflow
          </span>
        </Card>

        <Card className="p-5 min-w-0" highlighted={totalProfit >= 0}>
          <span className="text-[12px] leading-[16px] font-medium uppercase tracking-wider text-muted block">
            Total Profit
          </span>
          <p
            className={`text-[22px] sm:text-[24px] leading-[28px] font-medium tabular-nums mt-2 break-words ${
              totalProfit >= 0 ? 'text-status-active' : 'text-status-danger'
            }`}
          >
            {formatCurrency(totalProfit)}
          </p>
          <span className="text-[12px] text-muted font-medium mt-1.5 block">
            Total Revenue − Total Rent
          </span>
        </Card>

        <Card className="p-5 min-w-0">
          <span className="text-[12px] leading-[16px] font-medium uppercase tracking-wider text-muted block">
            Total Margin
          </span>
          <p className="text-[22px] sm:text-[24px] leading-[28px] font-medium text-accent tabular-nums mt-2 break-words">
            {formatCurrency(totalMargin)}
          </p>
          <span className="text-[12px] text-muted mt-1.5 block tabular-nums">
            Margin Efficiency ({marginPct}%)
          </span>
        </Card>
      </div>

      {/* Hub-by-Hub P&L Table */}
      <Card padded>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-[20px] leading-[28px] font-medium text-text">
              Hub Profit &amp; Loss Analysis ({selectedYear})
            </h2>
            <p className="text-[13px] text-muted mt-0.5">
              Live financial margins and Total Profit calculated from Total Revenue and Rent ledgers
            </p>
          </div>

          <Button
            size="sm"
            variant="secondary"
            onClick={() => setIsExportModalOpen(true)}
            icon={<FileSpreadsheet className="w-3.5 h-3.5" />}
          >
            Export Template Format
          </Button>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border-ink bg-surface-raised">
          <table className="w-full text-left text-[13px] leading-[20px] border-collapse">
            <thead>
              <tr className="bg-surface-sunken border-b border-border-ink text-muted uppercase tracking-wider font-medium text-[11px]">
                <th className="py-3.5 px-4">Hub Facility</th>
                <th className="py-3.5 px-4 text-right">Total Revenue</th>
                <th className="py-3.5 px-4 text-right">Total Rent Outflow</th>
                <th className="py-3.5 px-4 text-right">Total Profit</th>
                <th className="py-3.5 px-4 text-right">Margin</th>
                <th className="py-3.5 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted">
                    <div className="flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-accent" />
                      <span>Computing financial summary...</span>
                    </div>
                  </td>
                </tr>
              ) : pnlList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted">
                    No financial data recorded for {selectedYear}.
                  </td>
                </tr>
              ) : (
                <>
                  {pnlList.map((row) => {
                    const rowRev = row.totalRevenue ?? 0;
                    const rowRent = row.totalRent ?? 0;
                    const rowProfit = row.totalProfit ?? (rowRev - rowRent);
                    const rowMargin = row.margin ?? 0;
                    const mPct = row.profitMargin ?? (rowRev > 0 ? Math.round((rowProfit / rowRev) * 100) : 0);

                    return (
                      <tr
                        key={row.godownId}
                        className="h-[52px] hover:bg-surface-raised transition-colors duration-150"
                      >
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-text">
                            {row.godownName}
                          </p>
                          {row.godownCode && (
                            <p className="text-[11px] text-muted font-mono">
                              {row.godownCode} • {row.city || 'Hub'}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-medium text-text tabular-nums">
                          {formatCurrency(rowRev)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-medium text-text tabular-nums">
                          {formatCurrency(rowRent)}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right font-medium tabular-nums ${
                            rowProfit >= 0 ? 'text-status-active' : 'text-status-danger'
                          }`}
                        >
                          {formatCurrency(rowProfit)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-medium text-text tabular-nums">
                          {formatCurrency(rowMargin)}
                          <span className="text-[12px] text-muted ml-1.5">
                            ({mPct}%)
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <Badge dot variant={rowProfit >= 0 ? 'active' : 'danger'} size="sm">
                            {rowProfit >= 0 ? 'Profitable' : 'Deficit'}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}

                  {/* Summary Total Row */}
                  <tr className="bg-surface-sunken font-medium border-t border-border-strong tabular-nums">
                    <td className="py-4 px-4 uppercase tracking-wider text-text">
                      TOTAL ({pnlList.length} Hub{pnlList.length !== 1 ? 's' : ''})
                    </td>
                    <td className="py-4 px-4 text-right text-text">
                      {formatCurrency(tableTotalRevenue)}
                    </td>
                    <td className="py-4 px-4 text-right text-text">
                      {formatCurrency(tableTotalRent)}
                    </td>
                    <td
                      className={`py-4 px-4 text-right font-semibold text-[14px] ${
                        tableTotalProfit >= 0 ? 'text-status-active' : 'text-status-danger'
                      }`}
                    >
                      {formatCurrency(tableTotalProfit)}
                    </td>
                    <td className="py-4 px-4 text-right text-accent">
                      {formatCurrency(tableTotalMargin)}
                    </td>
                    <td className="py-4 px-4 text-right">
                      <Badge variant="dock" size="sm">
                        Portfolio Total
                      </Badge>
                    </td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* EXPORT CSV MODAL */}
      <Modal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        title="Export Financial Report (CSV)"
        description="Choose export mode. Output is generated following the exact standardized enterprise template."
      >
        <div className="space-y-5">
          <div className="space-y-2.5">
            <label className="text-[13px] font-medium text-text">
              Select Export Option:
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div
                onClick={() => setExportScope('total')}
                className={clsx(
                  'p-4 rounded-lg border cursor-pointer transition-all duration-150 select-none flex flex-col justify-between',
                  exportScope === 'total'
                    ? 'border-border-ink bg-surface-raised ring-2 ring-brand/15 shadow-sm'
                    : 'border-border-ink/60 bg-surface-raised/80 hover:bg-surface-raised hover:border-border-ink'
                )}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="w-9 h-9 rounded-pill bg-accent-soft text-accent flex items-center justify-center">
                    <Layers className="w-4 h-4" />
                  </div>
                  {exportScope === 'total' && (
                    <CheckCircle2 className="w-4 h-4 text-brand" />
                  )}
                </div>
                <div>
                  <h4 className="font-medium text-[14px] text-text">
                    Total Hubs Data
                  </h4>
                  <p className="text-[12px] text-muted mt-0.5 leading-snug">
                    Portfolio statement covering all registered hubs with revenue, rent, and margin columns.
                  </p>
                </div>
              </div>

              <div
                onClick={() => setExportScope('single')}
                className={clsx(
                  'p-4 rounded-lg border cursor-pointer transition-all duration-150 select-none flex flex-col justify-between',
                  exportScope === 'single'
                    ? 'border-border-ink bg-surface-raised ring-2 ring-brand/15 shadow-sm'
                    : 'border-border-ink/60 bg-surface-raised/80 hover:bg-surface-raised hover:border-border-ink'
                )}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="w-9 h-9 rounded-pill bg-status-pending-bg text-status-pending flex items-center justify-center">
                    <Calendar className="w-4 h-4" />
                  </div>
                  {exportScope === 'single' && (
                    <CheckCircle2 className="w-4 h-4 text-brand" />
                  )}
                </div>
                <div>
                  <h4 className="font-medium text-[14px] text-text">
                    Single Hub (Entered Months Only)
                  </h4>
                  <p className="text-[12px] text-muted mt-0.5 leading-snug">
                    Monthly financial breakdown exported only for entered months for this hub, with total summary.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {exportScope === 'single' && (
            <FormField label="Select Hub Facility" required>
              <Select
                value={selectedExportHubId}
                onChange={(e) => setSelectedExportHubId(e.target.value)}
              >
                {godowns.map((g) => (
                  <option key={g.id} value={g.id}>
                    [{g.code || `Hub #${g.id}`}] {g.erpName || g.name}{g.city ? ` - ${g.city}` : ''}
                  </option>
                ))}
              </Select>
            </FormField>
          )}

          <FormField label="Financial Year">
            <Select
              value={exportYear}
              onChange={(e) => setExportYear(Number(e.target.value))}
            >
              <option value={2025}>2025 (FY 2025-26)</option>
              <option value={2026}>2026 (FY 2026-27)</option>
              <option value={2027}>2027 (FY 2027-28)</option>
            </Select>
          </FormField>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-border/70">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsExportModalOpen(false)}
              disabled={isExporting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={handleDownloadCsv}
              loading={isExporting}
              disabled={isExporting}
              icon={<Download className="w-4 h-4" />}
            >
              {isExporting
                ? 'Exporting...'
                : exportScope === 'total'
                ? 'Export All Hubs CSV'
                : `Export ${selectedExportGodown?.erpName || selectedExportGodown?.name || 'Hub'} CSV`}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
