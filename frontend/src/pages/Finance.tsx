import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { queryClient, STALE_TIMES } from '../api/queryClient';
import { queryKeys } from '../api/queryKeys';
import {
  Landmark,
  Plus,
  Edit,
  Trash2,
  Building,
  Calculator,
  TrendingUp,
  Receipt,
  AlertCircle,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { FormField, Input, Select } from '../components/ui/Input';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { godownApi, financeApi } from '../services/api';
import { Godown, FinanceTotalRevenue, FinanceRent } from '../types';

const FINANCIAL_YEARS = [
  '2023-2024',
  '2024-2025',
  '2025-2026',
  '2026-2027',
  '2027-2028',
  '2028-2029',
];

export const Finance: React.FC = () => {
  const { formatCurrency } = useSettings();
  const { success, error } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Determine initial tab from route or query params
  const getInitialTab = (): 'REVENUE' | 'RENT' => {
    if (location.pathname.includes('/rent') || searchParams.get('tab') === 'rent') {
      return 'RENT';
    }
    return 'REVENUE';
  };

  const [activeTab, setActiveTab] = useState<'REVENUE' | 'RENT'>(getInitialTab);

  // Keep activeTab in sync with route changes; redirect /finance to /finance/revenue
  useEffect(() => {
    if (location.pathname === '/finance') {
      navigate('/finance/revenue', { replace: true });
    } else if (location.pathname.includes('/rent') || searchParams.get('tab') === 'rent') {
      setActiveTab('RENT');
    } else if (location.pathname.includes('/revenue') || searchParams.get('tab') === 'revenue') {
      setActiveTab('REVENUE');
    }
  }, [location.pathname, searchParams, navigate]);

  const [selectedHubId, setSelectedHubId] = useState<string>('ALL');

  // Load Hubs with session-long cache
  const hubsQuery = useQuery({
    queryKey: queryKeys.hubs.compact(),
    queryFn: async () => {
      const res: any = await godownApi.getAllList();
      return Array.isArray(res) ? res : res?.content || [];
    },
    staleTime: STALE_TIMES.LONG_LIVED,
  });
  const hubs: Godown[] = hubsQuery.data || [];

  // Query Total Revenues with keepPreviousData to prevent flashing on hub filter change
  const revenuesQuery = useQuery({
    queryKey: queryKeys.finance.revenues(selectedHubId !== 'ALL' ? { hubId: selectedHubId } : undefined),
    queryFn: async () => {
      const params: any = {};
      if (selectedHubId !== 'ALL') params.hubId = selectedHubId;
      const res: any = await financeApi.getTotalRevenues(params);
      return Array.isArray(res) ? res : res?.content || [];
    },
    staleTime: STALE_TIMES.DYNAMIC,
    placeholderData: keepPreviousData,
  });

  // Query Rents with keepPreviousData
  const rentsQuery = useQuery({
    queryKey: queryKeys.finance.rents(selectedHubId !== 'ALL' ? { hubId: selectedHubId } : undefined),
    queryFn: async () => {
      const params: any = {};
      if (selectedHubId !== 'ALL') params.hubId = selectedHubId;
      const res: any = await financeApi.getRents(params);
      return Array.isArray(res) ? res : res?.content || [];
    },
    staleTime: STALE_TIMES.DYNAMIC,
    placeholderData: keepPreviousData,
  });

  const revenueList: FinanceTotalRevenue[] = revenuesQuery.data || [];
  const rentList: FinanceRent[] = rentsQuery.data || [];
  const loading = activeTab === 'REVENUE' ? (revenuesQuery.isLoading && !revenuesQuery.data) : (rentsQuery.isLoading && !rentsQuery.data);

  // Tab 1: Total Revenue State
  const [isRevenueModalOpen, setIsRevenueModalOpen] = useState(false);
  const [editingRevenue, setEditingRevenue] = useState<FinanceTotalRevenue | null>(null);
  const [revenueForm, setRevenueForm] = useState({
    hubId: '',
    financialYear: '2025-2026',
    rent: '',
    setupCostPerMonth: '',
    electricity: '',
    wifi: '',
    manpower: '',
    housekeeping: '',
    wmRefreshmentPettyCash: '',
    others: '',
    totalRevenue: '',
  });

  // Tab 2: Rent State
  const [isRentModalOpen, setIsRentModalOpen] = useState(false);
  const [editingRent, setEditingRent] = useState<FinanceRent | null>(null);
  const [rentForm, setRentForm] = useState({
    hubId: '',
    period: new Date().toISOString().substring(0, 7), // YYYY-MM
    rent: '',
    applyTds: false,
    applyGst: false,
    electricityBill: '',
    wifiBill: '',
    sorterPayments: '',
    pettyCash: '',
    others: '',
    total: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [revenueToDelete, setRevenueToDelete] = useState<FinanceTotalRevenue | null>(null);
  const [rentToDelete, setRentToDelete] = useState<FinanceRent | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Total Revenue Live Auto Calculation
  const calcTotalRevenue = (form: typeof revenueForm): number => {
    const rent = parseFloat(form.rent) || 0;
    const setup = parseFloat(form.setupCostPerMonth) || 0;
    const elec = parseFloat(form.electricity) || 0;
    const wifi = parseFloat(form.wifi) || 0;
    const manpower = parseFloat(form.manpower) || 0;
    const house = parseFloat(form.housekeeping) || 0;
    const wm = parseFloat(form.wmRefreshmentPettyCash) || 0;
    const others = parseFloat(form.others) || 0;
    return Number((rent + setup + elec + wifi + manpower + house + wm + others).toFixed(2));
  };

  // Compute monthly amortized Setup Cost from Hub (totalSetupCost / leaseDurationMonths)
  const getHubTenureMonths = (hub?: Godown): number => {
    if (!hub) return 0;
    if (hub.leaseDurationMonths && hub.leaseDurationMonths > 0) return hub.leaseDurationMonths;
    if (hub.leaseStartDate && hub.leaseEndDate) {
      const start = new Date(hub.leaseStartDate);
      const end = new Date(hub.leaseEndDate);
      if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && end > start) {
        const months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
        return Math.max(0, months);
      }
    }
    return 0;
  };

  const calcHubMonthlySetupCost = (hub?: Godown): number => {
    if (!hub) return 0;
    const totalSetup = Number(hub.totalSetupCost || 0);
    const tenure = getHubTenureMonths(hub);
    if (totalSetup > 0 && tenure > 0) {
      return Number((totalSetup / tenure).toFixed(2));
    }
    return 0;
  };

  // Rent Live Auto Calculations with Gated TDS & GST:
  // TDS Amount = applyTds ? (Base Rent * 10%) : 0
  // Total Rent After TDS = Base Rent - TDS Amount (paid to landlord)
  // GST Amount = applyGst ? (Rent After TDS * 18%) : 0
  // Total Rent Including GST = Total Rent After TDS + GST Amount (submitted to Flipkart)
  // Total = Total Rent Including GST + Electricity Bill + WiFi Bill + Sorter Payments + Petty Cash + Others
  const calcRentMath = (form: typeof rentForm) => {
    const rent = parseFloat(form.rent) || 0;
    const tdsAmount = form.applyTds ? Number((rent * 0.10).toFixed(2)) : 0;
    const totalRentAfterTds = Number((rent - tdsAmount).toFixed(2));
    const gstAmount = form.applyGst ? Number((totalRentAfterTds * 0.18).toFixed(2)) : 0;
    const totalRentIncludingGst = Number((totalRentAfterTds + gstAmount).toFixed(2));
    const elec = parseFloat(form.electricityBill) || 0;
    const wifi = parseFloat(form.wifiBill) || 0;
    const sorter = parseFloat(form.sorterPayments) || 0;
    const petty = parseFloat(form.pettyCash) || 0;
    const others = parseFloat(form.others) || 0;
    const total = Number((totalRentIncludingGst + elec + wifi + sorter + petty + others).toFixed(2));

    return {
      rent,
      tdsAmount,
      totalRentAfterTds,
      gstAmount,
      totalRentIncludingGst,
      elec,
      wifi,
      sorter,
      petty,
      others,
      total,
    };
  };

  // Revenue Modal Open
  const openCreateRevenueModal = () => {
    setEditingRevenue(null);
    const defaultHubId = selectedHubId !== 'ALL' ? selectedHubId : (hubs[0]?.id ? String(hubs[0].id) : '');
    const selectedHub = hubs.find((h) => String(h.id) === defaultHubId);
    const autoSetup = calcHubMonthlySetupCost(selectedHub);
    const autoRent = selectedHub && Number(selectedHub.monthlyRent || 0) > 0 ? Number(selectedHub.monthlyRent) : 0;
    const initialForm = {
      hubId: defaultHubId,
      financialYear: '2025-2026',
      rent: autoRent > 0 ? String(autoRent) : '',
      setupCostPerMonth: autoSetup > 0 ? String(autoSetup) : '',
      electricity: '',
      wifi: '',
      manpower: '',
      housekeeping: '',
      wmRefreshmentPettyCash: '',
      others: '',
      totalRevenue: '',
    };
    const initialTotal = calcTotalRevenue(initialForm);
    initialForm.totalRevenue = initialTotal > 0 ? String(initialTotal) : '';
    setRevenueForm(initialForm);
    setIsRevenueModalOpen(true);
  };

  const handleRevenueHubChange = (newHubId: string) => {
    const selectedHub = hubs.find((h) => String(h.id) === newHubId);
    const autoSetup = calcHubMonthlySetupCost(selectedHub);
    const autoRent = selectedHub && Number(selectedHub.monthlyRent || 0) > 0 ? Number(selectedHub.monthlyRent) : 0;
    const updated = {
      ...revenueForm,
      hubId: newHubId,
      setupCostPerMonth: autoSetup > 0 ? String(autoSetup) : revenueForm.setupCostPerMonth,
      rent: !editingRevenue && autoRent > 0 ? String(autoRent) : revenueForm.rent,
    };
    const liveSum = calcTotalRevenue(updated);
    updated.totalRevenue = liveSum > 0 ? String(liveSum) : '';
    setRevenueForm(updated);
  };

  const openEditRevenueModal = (item: FinanceTotalRevenue) => {
    setEditingRevenue(item);
    setRevenueForm({
      hubId: String(item.hubId),
      financialYear: item.financialYear,
      rent: String(item.rent || ''),
      setupCostPerMonth: String(item.setupCostPerMonth || ''),
      electricity: String(item.electricity || ''),
      wifi: String(item.wifi || ''),
      manpower: String(item.manpower || ''),
      housekeeping: String(item.housekeeping || ''),
      wmRefreshmentPettyCash: String(item.wmRefreshmentPettyCash || ''),
      others: String(item.others || ''),
      totalRevenue: String(item.totalRevenue ?? ''),
    });
    setIsRevenueModalOpen(true);
  };

  const handleRevenueFieldChange = (field: string, val: string) => {
    const updated = { ...revenueForm, [field]: val };
    const liveSum = calcTotalRevenue(updated);
    updated.totalRevenue = liveSum > 0 ? String(liveSum) : '';
    setRevenueForm(updated);
  };

  const handleRevenueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revenueForm.hubId) {
      error('Please select a Hub.');
      return;
    }
    setSubmitting(true);
    try {
      const calculatedSum = calcTotalRevenue(revenueForm);
      const parsedUserTotal = parseFloat(revenueForm.totalRevenue);
      const finalTotal =
        !isNaN(parsedUserTotal) && revenueForm.totalRevenue.trim() !== ''
          ? Number(parsedUserTotal.toFixed(2))
          : calculatedSum;

      const payload = {
        hubId: Number(revenueForm.hubId),
        financialYear: revenueForm.financialYear,
        rent: Number(parseFloat(revenueForm.rent || '0').toFixed(2)),
        setupCostPerMonth: Number(parseFloat(revenueForm.setupCostPerMonth || '0').toFixed(2)),
        electricity: Number(parseFloat(revenueForm.electricity || '0').toFixed(2)),
        wifi: Number(parseFloat(revenueForm.wifi || '0').toFixed(2)),
        manpower: Number(parseFloat(revenueForm.manpower || '0').toFixed(2)),
        housekeeping: Number(parseFloat(revenueForm.housekeeping || '0').toFixed(2)),
        wmRefreshmentPettyCash: Number(parseFloat(revenueForm.wmRefreshmentPettyCash || '0').toFixed(2)),
        others: Number(parseFloat(revenueForm.others || '0').toFixed(2)),
        totalRevenue: finalTotal,
      };

      if (editingRevenue) {
        await financeApi.updateTotalRevenue(editingRevenue.id, payload);
        success('Total Revenue record updated successfully');
      } else {
        await financeApi.createTotalRevenue(payload);
        success('Total Revenue record saved successfully');
      }
      setIsRevenueModalOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.finance.revenues() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.stats() });
    } catch (err: any) {
      error('Failed to save record: ' + (err.message || 'Error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDeleteRevenue = async () => {
    if (!revenueToDelete) return;
    setIsDeleting(true);
    try {
      await financeApi.deleteTotalRevenue(revenueToDelete.id);
      success('Yearly revenue record deleted successfully');
      setRevenueToDelete(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.finance.revenues() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.stats() });
    } catch (err: any) {
      error('Failed to delete: ' + (err.message || 'Error'));
    } finally {
      setIsDeleting(false);
    }
  };

  // Rent Modal Open
  const openCreateRentModal = () => {
    setEditingRent(null);
    setRentForm({
      hubId: selectedHubId !== 'ALL' ? selectedHubId : (hubs[0]?.id ? String(hubs[0].id) : ''),
      period: new Date().toISOString().substring(0, 7),
      rent: '',
      applyTds: false,
      applyGst: false,
      electricityBill: '',
      wifiBill: '',
      sorterPayments: '',
      pettyCash: '',
      others: '',
      total: '',
    });
    setIsRentModalOpen(true);
  };

  const openEditRentModal = (item: FinanceRent) => {
    setEditingRent(item);
    const applyTds =
      item.tdsApplied !== undefined
        ? Boolean(item.tdsApplied)
        : Number(item.tdsAmount || 0) > 0;
    const applyGst =
      item.gstApplied !== undefined
        ? Boolean(item.gstApplied)
        : Number(item.gstAmount || 0) > 0;

    setRentForm({
      hubId: String(item.hubId),
      period: item.period,
      rent: String(item.rent || ''),
      applyTds,
      applyGst,
      electricityBill: String(item.electricityBill || ''),
      wifiBill: String(item.wifiBill || ''),
      sorterPayments: String(item.sorterPayments || ''),
      pettyCash: String(item.pettyCash || ''),
      others: String(item.others || ''),
      total: String(item.total ?? ''),
    });
    setIsRentModalOpen(true);
  };

  const handleRentFieldChange = (field: string, val: string) => {
    const updated = { ...rentForm, [field]: val };
    const math = calcRentMath(updated);
    updated.total = math.total > 0 ? String(math.total) : '';
    setRentForm(updated);
  };

  const handleToggleTds = (checked: boolean) => {
    const updated = { ...rentForm, applyTds: checked };
    const math = calcRentMath(updated);
    updated.total = math.total > 0 ? String(math.total) : '';
    setRentForm(updated);
  };

  const handleToggleGst = (checked: boolean) => {
    const updated = { ...rentForm, applyGst: checked };
    const math = calcRentMath(updated);
    updated.total = math.total > 0 ? String(math.total) : '';
    setRentForm(updated);
  };

  const handleRentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rentForm.hubId) {
      error('Please select a Hub.');
      return;
    }
    setSubmitting(true);
    try {
      const math = calcRentMath(rentForm);
      const parsedUserTotal = parseFloat(rentForm.total);
      const finalTotal =
        !isNaN(parsedUserTotal) && rentForm.total.trim() !== ''
          ? Number(parsedUserTotal.toFixed(2))
          : math.total;

      const payload = {
        hubId: Number(rentForm.hubId),
        period: rentForm.period,
        rent: math.rent,
        tdsApplied: rentForm.applyTds,
        tdsPercent: 10,
        tdsAmount: math.tdsAmount,
        totalRentAfterTds: math.totalRentAfterTds,
        gstApplied: rentForm.applyGst,
        gstPercent: 18,
        gstAmount: math.gstAmount,
        totalRentIncludingGst: math.totalRentIncludingGst,
        electricityBill: math.elec,
        wifiBill: math.wifi,
        sorterPayments: math.sorter,
        pettyCash: math.petty,
        others: math.others,
        total: finalTotal,
      };

      if (editingRent) {
        await financeApi.updateRent(editingRent.id, payload);
        success('Monthly Rent record updated successfully');
      } else {
        await financeApi.createRent(payload);
        success('Monthly Rent record saved successfully');
      }
      setIsRentModalOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.finance.rents() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.stats() });
    } catch (err: any) {
      error('Failed to save record: ' + (err.message || 'Error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDeleteRent = async () => {
    if (!rentToDelete) return;
    setIsDeleting(true);
    try {
      await financeApi.deleteRent(rentToDelete.id);
      success('Monthly rent record deleted successfully');
      setRentToDelete(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.finance.rents() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.stats() });
    } catch (err: any) {
      error('Failed to delete: ' + (err.message || 'Error'));
    } finally {
      setIsDeleting(false);
    }
  };

  const rentMathLive = calcRentMath(rentForm);
  const revenueTotalLive = calcTotalRevenue(revenueForm);

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Top Header & Hub Selector */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] leading-[38px] lg:text-[40px] lg:leading-[44px] font-light tracking-[-0.02em] text-text flex items-center gap-3">
            <Landmark className="w-7 h-7 text-accent shrink-0" aria-hidden="true" />
            <span>
              {activeTab === 'REVENUE' ? (
                <>
                  Total <span className="font-normal">Revenue</span>
                </>
              ) : (
                <>
                  Monthly <span className="font-normal">Rent</span>
                </>
              )}
            </span>
          </h1>
          <p className="text-[14px] leading-[22px] text-muted mt-1">
            {activeTab === 'REVENUE'
              ? 'Manage annual Total Revenue statements and financial projections by Hub'
              : 'Manage monthly Rent ledgers with auto-calculated TDS (10%) and GST (18%)'}
          </p>
        </div>

        {/* Hub Selector & Action */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Building className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <Select
              value={selectedHubId}
              onChange={(e) => setSelectedHubId(e.target.value)}
              className="pl-10 min-w-[240px]"
            >
              <option value="ALL">All Hubs / Portfolio</option>
              {hubs.map((h) => (
                <option key={h.id} value={h.id}>
                  [{h.code || `Hub #${h.id}`}] {h.erpName || h.name}{h.city ? ` - ${h.city}` : ''}
                </option>
              ))}
            </Select>
          </div>

          <Button
            onClick={activeTab === 'REVENUE' ? openCreateRevenueModal : openCreateRentModal}
            icon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            {activeTab === 'REVENUE' ? 'Add Total Revenue' : 'Add Rent'}
          </Button>
        </div>
      </div>

      {/* TAB 1: TOTAL REVENUE VIEW */}
      {activeTab === 'REVENUE' && (
        <div className="space-y-4 animate-fadeIn">
          {loading ? (
            <div className="py-20 text-center text-[13px] text-muted">
              <div className="w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              Loading revenue records...
            </div>
          ) : revenueList.length === 0 ? (
            <Card className="p-12 text-center text-[13px] text-muted">
              <TrendingUp className="w-10 h-10 mx-auto mb-3 text-muted" aria-hidden="true" />
              <p className="font-medium text-text text-[16px]">
                No Total Revenue records found
              </p>
              <p className="mt-1">
                Enter your first annual financial statement for the selected Hub.
              </p>
              <Button
                onClick={openCreateRevenueModal}
                icon={<Plus className="w-4 h-4" aria-hidden="true" />}
                size="sm"
                className="mt-4"
              >
                Add Total Revenue
              </Button>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px] leading-[18px]">
                  <thead>
                    <tr className="sticky top-0 z-10 bg-surface-sunken border-b border-border text-muted font-medium uppercase tracking-wider text-[11px]">
                      <th className="px-4 py-3.5">Hub Name</th>
                      <th className="px-4 py-3.5">Financial Year</th>
                      <th className="px-4 py-3.5 text-right">Rent</th>
                      <th className="px-4 py-3.5 text-right">Setup Cost / Mo</th>
                      <th className="px-4 py-3.5 text-right">Electricity</th>
                      <th className="px-4 py-3.5 text-right">WiFi</th>
                      <th className="px-4 py-3.5 text-right">Manpower</th>
                      <th className="px-4 py-3.5 text-right">Housekeeping</th>
                      <th className="px-4 py-3.5 text-right">WM &amp; Petty Cash</th>
                      <th className="px-4 py-3.5 text-right">Others</th>
                      <th className="px-4 py-3.5 text-right font-semibold text-text">Total Revenue</th>
                      <th className="px-4 py-3.5 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {revenueList.map((item) => (
                      <tr
                        key={item.id}
                        className="h-[52px] hover:bg-surface-raised transition-colors duration-150"
                      >
                        <td className="px-4 py-3 font-medium text-text">
                          [{item.hubCode || (hubs.find((h) => h.id === item.hubId)?.code) || `Hub #${item.hubId}`}] {item.hubName || (hubs.find((h) => h.id === item.hubId)?.erpName) || ''}
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2.5 py-0.5 rounded-pill bg-surface-raised border border-border/70 text-text font-medium text-[12px]">
                            {item.financialYear}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-medium">{formatCurrency(item.rent)}</td>
                        <td className="px-4 py-3 text-right font-medium">{formatCurrency(item.setupCostPerMonth)}</td>
                        <td className="px-4 py-3 text-right font-medium">{formatCurrency(item.electricity)}</td>
                        <td className="px-4 py-3 text-right font-medium">{formatCurrency(item.wifi)}</td>
                        <td className="px-4 py-3 text-right font-medium">{formatCurrency(item.manpower)}</td>
                        <td className="px-4 py-3 text-right font-medium">{formatCurrency(item.housekeeping)}</td>
                        <td className="px-4 py-3 text-right font-medium">{formatCurrency(item.wmRefreshmentPettyCash)}</td>
                        <td className="px-4 py-3 text-right font-medium">{formatCurrency(item.others || 0)}</td>
                        <td className="px-4 py-3 text-right font-semibold text-status-active">
                          {formatCurrency(item.totalRevenue)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditRevenueModal(item)}
                              className="w-8 h-8 rounded-pill inline-flex items-center justify-center text-muted hover:text-text hover:bg-surface-sunken transition-colors"
                              title="Edit"
                              aria-label="Edit revenue record"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRevenueToDelete(item)}
                              className="w-8 h-8 rounded-pill inline-flex items-center justify-center text-muted hover:text-status-danger hover:bg-status-danger-bg transition-colors"
                              title="Delete"
                              aria-label="Delete revenue record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* TAB 2: RENT VIEW */}
      {activeTab === 'RENT' && (
        <div className="space-y-4 animate-fadeIn">
          {loading ? (
            <div className="py-20 text-center text-[13px] text-muted">
              <div className="w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              Loading rent ledgers...
            </div>
          ) : rentList.length === 0 ? (
            <Card className="p-12 text-center text-[13px] text-muted">
              <Receipt className="w-10 h-10 mx-auto mb-3 text-muted" aria-hidden="true" />
              <p className="font-medium text-text text-[16px]">
                No monthly Rent records found
              </p>
              <p className="mt-1">
                Enter your monthly rent breakdown with live TDS and GST computations.
              </p>
              <Button
                onClick={openCreateRentModal}
                icon={<Plus className="w-4 h-4" aria-hidden="true" />}
                size="sm"
                className="mt-4"
              >
                Add Monthly Rent
              </Button>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px] leading-[18px]">
                  <thead>
                    <tr className="sticky top-0 z-10 bg-surface-sunken border-b border-border text-muted font-medium uppercase tracking-wider text-[11px]">
                      <th className="px-3.5 py-3.5">Hub</th>
                      <th className="px-3.5 py-3.5">Period</th>
                      <th className="px-3.5 py-3.5 text-right">Rent</th>
                      <th className="px-3.5 py-3.5 text-right">TDS (10%)</th>
                      <th className="px-3.5 py-3.5 text-right">After TDS</th>
                      <th className="px-3.5 py-3.5 text-right">GST (18%)</th>
                      <th className="px-3.5 py-3.5 text-right">Inc. GST</th>
                      <th className="px-3.5 py-3.5 text-right">Electricity</th>
                      <th className="px-3.5 py-3.5 text-right">WiFi</th>
                      <th className="px-3.5 py-3.5 text-right">Sorter</th>
                      <th className="px-3.5 py-3.5 text-right">Petty Cash</th>
                      <th className="px-3.5 py-3.5 text-right">Others</th>
                      <th className="px-3.5 py-3.5 text-right font-semibold text-text">Total</th>
                      <th className="px-3.5 py-3.5 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {rentList.map((item) => (
                      <tr
                        key={item.id}
                        className="h-[52px] hover:bg-surface-raised transition-colors duration-150"
                      >
                        <td className="px-3.5 py-3 font-medium text-text">
                          [{item.hubCode || (hubs.find((h) => h.id === item.hubId)?.code) || `Hub #${item.hubId}`}] {item.hubName || (hubs.find((h) => h.id === item.hubId)?.erpName) || ''}
                        </td>
                        <td className="px-3.5 py-3">
                          <span className="px-2.5 py-0.5 rounded-pill bg-surface-raised border border-border/70 text-text font-medium text-[12px]">
                            {item.period}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 text-right font-medium">{formatCurrency(item.rent)}</td>
                        <td className="px-3.5 py-3 text-right text-status-danger font-mono font-medium">
                          {Number(item.tdsAmount) > 0 ? (
                            `-${formatCurrency(item.tdsAmount)}`
                          ) : (
                            <span className="text-faint font-normal">₹0</span>
                          )}
                        </td>
                        <td className="px-3.5 py-3 text-right font-medium text-text">
                          {formatCurrency(item.totalRentAfterTds)}
                        </td>
                        <td className="px-3.5 py-3 text-right text-accent font-mono font-medium">
                          {Number(item.gstAmount) > 0 ? (
                            `+${formatCurrency(item.gstAmount)}`
                          ) : (
                            <span className="text-faint font-normal">₹0</span>
                          )}
                        </td>
                        <td className="px-3.5 py-3 text-right font-medium text-text">
                          {formatCurrency(item.totalRentIncludingGst)}
                        </td>
                        <td className="px-3.5 py-3 text-right font-medium">{formatCurrency(item.electricityBill)}</td>
                        <td className="px-3.5 py-3 text-right font-medium">{formatCurrency(item.wifiBill)}</td>
                        <td className="px-3.5 py-3 text-right font-medium">{formatCurrency(item.sorterPayments)}</td>
                        <td className="px-3.5 py-3 text-right font-medium">{formatCurrency(item.pettyCash)}</td>
                        <td className="px-3.5 py-3 text-right font-medium">{formatCurrency(item.others || 0)}</td>
                        <td className="px-3.5 py-3 text-right font-semibold text-status-active">
                          {formatCurrency(item.total)}
                        </td>
                        <td className="px-3.5 py-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditRentModal(item)}
                              className="w-8 h-8 rounded-pill inline-flex items-center justify-center text-muted hover:text-text hover:bg-surface-sunken transition-colors"
                              title="Edit"
                              aria-label="Edit rent record"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRentToDelete(item)}
                              className="w-8 h-8 rounded-pill inline-flex items-center justify-center text-muted hover:text-status-danger hover:bg-status-danger-bg transition-colors"
                              title="Delete"
                              aria-label="Delete rent record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* TOTAL REVENUE MODAL */}
      <Modal
        isOpen={isRevenueModalOpen}
        onClose={() => setIsRevenueModalOpen(false)}
        title={editingRevenue ? 'Edit Total Revenue' : 'Add Total Revenue (Yearly)'}
        description="Entered once per financial year per hub. Total Revenue is auto-calculated as the sum of all components."
        maxWidth="2xl"
      >
        <form onSubmit={handleRevenueSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Hub Facility" required>
              <Select
                value={revenueForm.hubId}
                onChange={(e) => handleRevenueHubChange(e.target.value)}
                required
              >
                <option value="">Select a Hub</option>
                {hubs.map((h) => (
                  <option key={h.id} value={h.id}>
                    [{h.code || `Hub #${h.id}`}] {h.erpName || h.name}{h.city ? ` - ${h.city}` : ''}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label="Financial Year" required>
              <Select
                value={revenueForm.financialYear}
                onChange={(e) => setRevenueForm({ ...revenueForm, financialYear: e.target.value })}
                required
              >
                {FINANCIAL_YEARS.map((fy) => (
                  <option key={fy} value={fy}>
                    {fy}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Rent (₹)">
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={revenueForm.rent}
                onChange={(e) => handleRevenueFieldChange('rent', e.target.value)}
              />
            </FormField>

            <FormField
              label="Setup Cost / Month (₹)"
              hint={(() => {
                const h = hubs.find((hub) => String(hub.id) === revenueForm.hubId);
                const totalSetup = Number(h?.totalSetupCost || 0);
                const tenure = getHubTenureMonths(h);
                if (totalSetup > 0 && tenure > 0) {
                  return `Hub Setup ${formatCurrency(totalSetup)} ÷ ${tenure} mo = ${formatCurrency(totalSetup / tenure)}/mo`;
                }
                return 'Auto-calculated when Hub setup cost & tenure exist';
              })()}
            >
              <div className="space-y-1.5">
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={revenueForm.setupCostPerMonth}
                  onChange={(e) => handleRevenueFieldChange('setupCostPerMonth', e.target.value)}
                />
                {(() => {
                  const h = hubs.find((hub) => String(hub.id) === revenueForm.hubId);
                  const autoVal = calcHubMonthlySetupCost(h);
                  if (autoVal > 0 && String(autoVal) !== revenueForm.setupCostPerMonth) {
                    return (
                      <button
                        type="button"
                        onClick={() => handleRevenueFieldChange('setupCostPerMonth', String(autoVal))}
                        className="text-[11px] font-medium text-accent hover:underline"
                      >
                        Apply Hub Setup Calculation ({formatCurrency(autoVal)}/mo)
                      </button>
                    );
                  }
                  return null;
                })()}
              </div>
            </FormField>

            <FormField label="Electricity (₹)">
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={revenueForm.electricity}
                onChange={(e) => handleRevenueFieldChange('electricity', e.target.value)}
              />
            </FormField>

            <FormField label="WiFi (₹)">
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={revenueForm.wifi}
                onChange={(e) => handleRevenueFieldChange('wifi', e.target.value)}
              />
            </FormField>

            <FormField label="Manpower (₹)">
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={revenueForm.manpower}
                onChange={(e) => handleRevenueFieldChange('manpower', e.target.value)}
              />
            </FormField>

            <FormField label="Housekeeping (₹)">
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={revenueForm.housekeeping}
                onChange={(e) => handleRevenueFieldChange('housekeeping', e.target.value)}
              />
            </FormField>

            <FormField label="WM Refreshment / Petty Cash (₹)">
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={revenueForm.wmRefreshmentPettyCash}
                onChange={(e) => handleRevenueFieldChange('wmRefreshmentPettyCash', e.target.value)}
              />
            </FormField>

            <FormField label="Others / Misc Inflow (₹)">
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={revenueForm.others}
                onChange={(e) => handleRevenueFieldChange('others', e.target.value)}
              />
            </FormField>
          </div>

          {/* Total Revenue Editable Field & Auto-Sum Banner */}
          <div className="p-4 rounded-lg bg-status-active-bg border border-status-active/25 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Calculator className="w-5 h-5 text-status-active shrink-0" aria-hidden="true" />
                <div>
                  <span className="text-[13px] font-medium text-text block">
                    Total Revenue (₹)
                  </span>
                  <span className="text-[12px] text-muted tabular-nums">
                    Auto-calculated sum: {formatCurrency(revenueTotalLive)}. You can edit or enter any custom total directly below.
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const liveSum = calcTotalRevenue(revenueForm);
                  setRevenueForm({ ...revenueForm, totalRevenue: String(liveSum) });
                }}
                className="text-[12px] font-medium text-status-active hover:underline px-3 py-1 rounded-pill bg-surface-raised border border-status-active/20 transition-colors shrink-0"
                title="Reset to calculated sum"
              >
                Reset to Sum
              </button>
            </div>

            <Input
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={revenueForm.totalRevenue}
              onChange={(e) => setRevenueForm({ ...revenueForm, totalRevenue: e.target.value })}
              className="font-semibold text-status-active text-lg tabular-nums border-status-active/35"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border/70">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsRevenueModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={submitting}
            >
              {editingRevenue ? 'Update Record' : 'Save Total Revenue'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* RENT MODAL */}
      <Modal
        isOpen={isRentModalOpen}
        onClose={() => setIsRentModalOpen(false)}
        title={editingRent ? 'Edit Monthly Rent' : 'Add Monthly Rent'}
        description="Enter monthly figures. TDS 10%, GST 18%, and Totals are computed live."
        maxWidth="2xl"
      >
        <form onSubmit={handleRentSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Hub Facility" required>
              <Select
                value={rentForm.hubId}
                onChange={(e) => setRentForm({ ...rentForm, hubId: e.target.value })}
                required
              >
                <option value="">Select a Hub</option>
                {hubs.map((h) => (
                  <option key={h.id} value={h.id}>
                    [{h.code || `Hub #${h.id}`}] {h.erpName || h.name}{h.city ? ` - ${h.city}` : ''}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label="Month / Period (YYYY-MM)" required>
              <Input
                type="month"
                value={rentForm.period}
                onChange={(e) => setRentForm({ ...rentForm, period: e.target.value })}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Base Rent (₹)">
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 75000"
                value={rentForm.rent}
                onChange={(e) => handleRentFieldChange('rent', e.target.value)}
              />
            </FormField>

            <FormField label="Electricity Bill (₹)">
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 12000"
                value={rentForm.electricityBill}
                onChange={(e) => handleRentFieldChange('electricityBill', e.target.value)}
              />
            </FormField>

            <FormField label="WiFi Bill (₹)">
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 1500"
                value={rentForm.wifiBill}
                onChange={(e) => handleRentFieldChange('wifiBill', e.target.value)}
              />
            </FormField>

            <FormField label="Sorter Payments (₹)">
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 5000"
                value={rentForm.sorterPayments}
                onChange={(e) => handleRentFieldChange('sorterPayments', e.target.value)}
              />
            </FormField>

            <FormField label="Petty Cash (₹)">
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 2500"
                value={rentForm.pettyCash}
                onChange={(e) => handleRentFieldChange('pettyCash', e.target.value)}
              />
            </FormField>

            <FormField label="Others / Misc Outflow (₹)">
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={rentForm.others}
                onChange={(e) => handleRentFieldChange('others', e.target.value)}
              />
            </FormField>
          </div>

          {/* Gated Tax Toggles: TDS & GST */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-lg bg-surface-sunken border border-border/70">
            <label className="flex items-center justify-between p-3.5 rounded-[14px] bg-surface-raised border border-border/70 cursor-pointer hover:border-border-strong transition-all select-none">
              <div className="space-y-0.5">
                <span className="text-[13px] font-medium text-text flex items-center gap-2">
                  <span>Apply TDS (10%)</span>
                  {rentForm.applyTds && (
                    <span className="text-[11px] font-medium text-status-active bg-status-active-bg px-2 py-0.5 rounded-pill">
                      Active
                    </span>
                  )}
                </span>
                <span className="text-[12px] text-muted block">Deduct 10% TDS from Base Rent (Paid to landlord)</span>
              </div>
              <input
                type="checkbox"
                checked={rentForm.applyTds}
                onChange={(e) => handleToggleTds(e.target.checked)}
                className="w-4 h-4 rounded text-brand focus:ring-ring border-border cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-[14px] bg-surface-raised border border-border/70 cursor-pointer hover:border-border-strong transition-all select-none">
              <div className="space-y-0.5">
                <span className="text-[13px] font-medium text-text flex items-center gap-2">
                  <span>Apply GST (18%)</span>
                  {rentForm.applyGst && (
                    <span className="text-[11px] font-medium text-accent bg-accent-soft px-2 py-0.5 rounded-pill">
                      Active
                    </span>
                  )}
                </span>
                <span className="text-[12px] text-muted block">Add 18% GST from Rent After TDS (Flipkart)</span>
              </div>
              <input
                type="checkbox"
                checked={rentForm.applyGst}
                onChange={(e) => handleToggleGst(e.target.checked)}
                className="w-4 h-4 rounded text-brand focus:ring-ring border-border cursor-pointer"
              />
            </label>
          </div>

          {/* Live Auto Calculations Breakdown & Editable Total */}
          <div className="p-4 rounded-lg bg-surface-sunken border border-border/70 space-y-3">
            <div className="text-[13px] font-medium text-text border-b border-border/70 pb-2 flex items-center justify-between">
              <span>Automatic Computations Breakdown</span>
              <span className="text-[11px] text-muted font-normal">Formula Engine</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[13px]">
              <div className="p-3 rounded-[14px] bg-surface-raised border border-border/60">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-muted block">TDS (10%)</span>
                  {!rentForm.applyTds && (
                    <span className="text-[10px] font-medium text-muted bg-surface-sunken px-1.5 py-0.5 rounded-pill">
                      Off
                    </span>
                  )}
                </div>
                <span className={`font-medium font-mono tabular-nums mt-1 block ${rentForm.applyTds ? 'text-status-danger' : 'text-faint'}`}>
                  {rentForm.applyTds ? formatCurrency(rentMathLive.tdsAmount) : '₹0'}
                </span>
              </div>

              <div className="p-3 rounded-[14px] bg-surface-raised border border-border/60">
                <span className="text-[11px] text-muted block">Rent After TDS (Landlord)</span>
                <span className="font-medium text-text tabular-nums mt-1 block">
                  {formatCurrency(rentMathLive.totalRentAfterTds)}
                </span>
              </div>

              <div className="p-3 rounded-[14px] bg-surface-raised border border-border/60">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-muted block">GST 18% (on After TDS)</span>
                  {!rentForm.applyGst && (
                    <span className="text-[10px] font-medium text-muted bg-surface-sunken px-1.5 py-0.5 rounded-pill">
                      Off
                    </span>
                  )}
                </div>
                <span className={`font-medium font-mono tabular-nums mt-1 block ${rentForm.applyGst ? 'text-accent' : 'text-faint'}`}>
                  {rentForm.applyGst ? formatCurrency(rentMathLive.gstAmount) : '₹0'}
                </span>
              </div>

              <div className="p-3 rounded-[14px] bg-surface-raised border border-border/60">
                <span className="text-[11px] text-muted block">After TDS + GST (Flipkart)</span>
                <span className="font-medium text-text tabular-nums mt-1 block">
                  {formatCurrency(rentMathLive.totalRentIncludingGst)}
                </span>
              </div>
            </div>

            {/* Editable Rent Total / Grand Total */}
            <div className="p-4 rounded-lg bg-status-active-bg border border-status-active/25 space-y-2.5 mt-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[13px] font-medium text-text block">
                    Rent Total / Grand Total Payable (₹)
                  </span>
                  <span className="text-[12px] text-muted tabular-nums">
                    Formula Total: {formatCurrency(rentMathLive.total)}. You can edit or enter any custom total directly below.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const math = calcRentMath(rentForm);
                    setRentForm({ ...rentForm, total: String(math.total) });
                  }}
                  className="text-[12px] font-medium text-status-active hover:underline px-3 py-1 rounded-pill bg-surface-raised border border-status-active/20 transition-colors shrink-0"
                  title="Reset to formula calculation"
                >
                  Reset to Formula
                </button>
              </div>

              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={rentForm.total}
                onChange={(e) => setRentForm({ ...rentForm, total: e.target.value })}
                className="font-semibold text-status-active text-lg tabular-nums border-status-active/35"
                required
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border/70">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsRentModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={submitting}
            >
              {editingRent ? 'Update Rent' : 'Save Monthly Rent'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Revenue Confirmation Modal */}
      <Modal
        isOpen={Boolean(revenueToDelete)}
        onClose={() => !isDeleting && setRevenueToDelete(null)}
        title="Delete Yearly Revenue Record"
        description="Confirm deletion of revenue entry"
        maxWidth="md"
      >
        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-status-danger-bg border border-status-danger/25 flex items-start gap-3">
            <div className="w-9 h-9 rounded-pill bg-surface-raised text-status-danger flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-[14px] font-medium text-text">
                Are you sure you want to delete this yearly revenue record?
              </p>
              <p className="text-[13px] text-muted leading-relaxed">
                You are about to remove the revenue record for <strong className="text-text font-medium">FY {revenueToDelete?.financialYear}</strong>
                {revenueToDelete?.hubName ? ` (${revenueToDelete.hubName})` : ''} amounting to {revenueToDelete?.totalRevenue ? formatCurrency(revenueToDelete.totalRevenue) : ''}. This cannot be undone.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-border/70">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setRevenueToDelete(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDeleteRevenue}
              loading={isDeleting}
              icon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
            >
              Delete Record
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Rent Confirmation Modal */}
      <Modal
        isOpen={Boolean(rentToDelete)}
        onClose={() => !isDeleting && setRentToDelete(null)}
        title="Delete Monthly Rent Record"
        description="Confirm deletion of monthly lease entry"
        maxWidth="md"
      >
        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-status-danger-bg border border-status-danger/25 flex items-start gap-3">
            <div className="w-9 h-9 rounded-pill bg-surface-raised text-status-danger flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-[14px] font-medium text-text">
                Are you sure you want to delete this monthly rent record?
              </p>
              <p className="text-[13px] text-muted leading-relaxed">
                You are about to remove the rent entry for period <strong className="text-text font-medium">{rentToDelete?.period}</strong>
                {rentToDelete?.hubName ? ` (${rentToDelete.hubName})` : ''} totaling {rentToDelete?.total ? formatCurrency(rentToDelete.total) : ''}. This cannot be undone.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-border/70">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setRentToDelete(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDeleteRent}
              loading={isDeleting}
              icon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
            >
              Delete Record
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
