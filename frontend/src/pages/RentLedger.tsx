import React, { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { queryClient, STALE_TIMES } from '../api/queryClient';
import { queryKeys } from '../api/queryKeys';
import {
  ReceiptText,
  Search,
  Plus,
  CheckCircle2,
  AlertCircle,
  CreditCard,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { DatePickerField } from '../components/ui/DatePickerField';
import { DockBar } from '../components/ui/DockBar';
import { FormField, Input, Select, Textarea } from '../components/ui/Input';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { rentApi, godownApi } from '../services/api';
import { RentEntry, Godown } from '../types';

export const RentLedger: React.FC = () => {
  const { formatCurrency } = useSettings();
  const { success, error } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Hubs reference list
  const hubsQuery = useQuery({
    queryKey: queryKeys.hubs.compact(),
    queryFn: async () => {
      const gRes = await godownApi.getAllList().catch(() => godownApi.getAll(0, 100));
      return Array.isArray(gRes) ? gRes : (gRes as any)?.content || [];
    },
    staleTime: STALE_TIMES.LONG_LIVED,
  });
  const godowns: Godown[] = hubsQuery.data || [];

  // Rents list query with keepPreviousData
  const rentsQuery = useQuery({
    queryKey: queryKeys.finance.rentEntries(),
    queryFn: async () => {
      const rRes = await rentApi.getAll({ size: 100 });
      return Array.isArray(rRes) ? rRes : (rRes as any)?.content || [];
    },
    staleTime: STALE_TIMES.DYNAMIC,
    placeholderData: keepPreviousData,
  });
  const rents: RentEntry[] = rentsQuery.data || [];
  const loading = rentsQuery.isLoading && !rentsQuery.data;

  // Payment Recording Modal
  const [selectedRent, setSelectedRent] = useState<RentEntry | null>(null);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [paymentData, setPaymentData] = useState({
    amountPaid: '',
    paymentMethod: 'UPI',
    referenceNumber: '',
    notes: '',
  });

  // Create Rent Invoice Modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createData, setCreateData] = useState({
    godownId: '',
    tenantName: '',
    month: new Date().toISOString().slice(0, 7),
    dueDate: new Date().toISOString().slice(0, 10),
    amountDue: '',
  });

  const [submitting, setSubmitting] = useState(false);

  const openPayModal = (rent: RentEntry) => {
    setSelectedRent(rent);
    setPaymentData({
      amountPaid: String(rent.amountDue - (rent.amountPaid || 0)),
      paymentMethod: 'UPI',
      referenceNumber: '',
      notes: '',
    });
    setIsPayModalOpen(true);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRent) return;

    setSubmitting(true);
    try {
      await rentApi.recordPayment(selectedRent.id, {
        amountPaid: Number(paymentData.amountPaid),
        paymentMethod: paymentData.paymentMethod,
        referenceNumber: paymentData.referenceNumber || undefined,
        notes: paymentData.notes || undefined,
      });

      success('Payment recorded successfully!');
      setIsPayModalOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.finance.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.stats() });
    } catch (err: any) {
      error('Failed to record payment: ' + (err.message || 'Error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateRent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createData.godownId || !createData.amountDue) {
      error('Please specify hub and amount due');
      return;
    }

    setSubmitting(true);
    try {
      const selectedG = godowns.find((g) => g.id === Number(createData.godownId));
      const year = parseInt(createData.month.split('-')[0], 10);

      await rentApi.create({
        godownId: Number(createData.godownId),
        tenantName: createData.tenantName || selectedG?.currentTenant || 'Tenant',
        month: createData.month,
        year: year,
        amountDue: Number(createData.amountDue),
        dueDate: createData.dueDate,
        status: 'DUE',
      });

      success('Rent ledger entry added');
      setIsCreateModalOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.finance.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.stats() });
    } catch (err: any) {
      error('Failed to add entry: ' + (err.message || 'Error'));
    } finally {
      setSubmitting(false);
    }
  };

  // Calculations
  const totalDue = rents.reduce((acc, r) => acc + (r.amountDue || 0), 0);
  const totalCollected = rents.reduce((acc, r) => acc + (r.amountPaid || 0), 0);
  const totalPending = Math.max(0, totalDue - totalCollected);

  const filteredRents = rents.filter((r) => {
    const q = searchQuery.toLowerCase();
    const hub = godowns.find((g) => g.id === r.godownId);
    const matchesSearch =
      (r.tenantName && r.tenantName.toLowerCase().includes(q)) ||
      (r.godownName && r.godownName.toLowerCase().includes(q)) ||
      (r.godownCode && r.godownCode.toLowerCase().includes(q)) ||
      (hub?.code && hub.code.toLowerCase().includes(q)) ||
      r.month.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] leading-[38px] lg:text-[40px] lg:leading-[44px] font-light tracking-[-0.02em] text-text">
            Rent Ledger &amp; <span className="font-normal">Invoicing</span>
          </h1>
          <p className="text-[14px] leading-[22px] text-muted mt-1">
            Track monthly lease obligations, collect payments, and manage balances
          </p>
        </div>

        <Button
          onClick={() => {
            const first = godowns[0];
            setCreateData({
              godownId: first ? String(first.id) : '',
              tenantName: first?.currentTenant || '',
              month: new Date().toISOString().slice(0, 7),
              dueDate: new Date().toISOString().slice(0, 10),
              amountDue: first ? String(first.monthlyRent || '') : '',
            });
            setIsCreateModalOpen(true);
          }}
          icon={<Plus className="w-4 h-4" aria-hidden="true" />}
        >
          Add Rent Schedule
        </Button>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card padded className="flex items-center justify-between">
          <div>
            <span className="text-[12px] font-medium uppercase tracking-wider text-muted">Total Billed</span>
            <p className="text-[32px] leading-[38px] font-light text-text tabular-nums mt-1">{formatCurrency(totalDue)}</p>
          </div>
          <div className="w-11 h-11 rounded-pill bg-brand-soft text-text flex items-center justify-center shrink-0">
            <ReceiptText className="w-5 h-5" aria-hidden="true" />
          </div>
        </Card>

        <Card padded className="flex items-center justify-between">
          <div>
            <span className="text-[12px] font-medium uppercase tracking-wider text-muted">Total Collected</span>
            <p className="text-[32px] leading-[38px] font-light text-status-active tabular-nums mt-1">{formatCurrency(totalCollected)}</p>
          </div>
          <div className="w-11 h-11 rounded-pill bg-status-active-bg text-status-active flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          </div>
        </Card>

        <Card padded className="flex items-center justify-between">
          <div>
            <span className="text-[12px] font-medium uppercase tracking-wider text-muted">Pending Dues</span>
            <p className="text-[32px] leading-[38px] font-light text-accent tabular-nums mt-1">{formatCurrency(totalPending)}</p>
          </div>
          <div className="w-11 h-11 rounded-pill bg-accent-soft text-accent flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5" aria-hidden="true" />
          </div>
        </Card>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Input
            type="search"
            pill
            placeholder="Search by tenant name, month, or hub..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-11"
          />
          <Search className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
        </div>

        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full sm:w-48"
        >
          <option value="ALL">All Statuses</option>
          <option value="PAID">Paid</option>
          <option value="DUE">Due</option>
          <option value="OVERDUE">Overdue</option>
          <option value="PARTIAL">Partial</option>
        </Select>
      </div>

      {/* Rent Roll Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] leading-[18px] border-collapse">
            <thead>
              <tr className="sticky top-0 z-10 bg-surface-sunken border-b border-border text-muted uppercase tracking-wider font-medium text-[11px]">
                <th className="py-3.5 px-4">Hub / Tenant</th>
                <th className="py-3.5 px-4">Month</th>
                <th className="py-3.5 px-4">Due Date</th>
                <th className="py-3.5 px-4 text-right">Amount Due</th>
                <th className="py-3.5 px-4 text-right">Paid</th>
                <th className="py-3.5 px-4 text-right">Balance</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted">
                    Loading rent ledger...
                  </td>
                </tr>
              ) : filteredRents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted">
                    No rent records matching the filter.
                  </td>
                </tr>
              ) : (
                filteredRents.map((r) => {
                  const balance = (r.amountDue || 0) - (r.amountPaid || 0);
                  return (
                    <tr key={r.id} className="h-[52px] hover:bg-surface-raised transition-colors duration-150">
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-text">{r.tenantName}</p>
                        <p className="text-[12px] text-muted">
                          [{r.godownCode || (godowns.find((g) => g.id === r.godownId)?.code) || `Hub #${r.godownId}`}] {r.godownName || (godowns.find((g) => g.id === r.godownId)?.erpName) || ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-text">
                        {r.month}
                      </td>
                      <td className="py-3.5 px-4 text-muted">
                        {r.dueDate}
                      </td>
                      <td className="py-3.5 px-4 text-right font-medium text-text">
                        {formatCurrency(r.amountDue)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-medium text-status-active">
                        {formatCurrency(r.amountPaid)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-medium text-status-danger">
                        {formatCurrency(balance)}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge
                          dot
                          variant={r.status === 'PAID' ? 'active' : r.status === 'OVERDUE' ? 'danger' : 'maint'}
                          size="sm"
                        >
                          {r.status}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {r.status !== 'PAID' ? (
                          <Button
                            size="sm"
                            onClick={() => openPayModal(r)}
                            icon={<CreditCard className="w-3.5 h-3.5" aria-hidden="true" />}
                          >
                            Pay
                          </Button>
                        ) : (
                          <span className="text-[12px] text-status-active font-medium">Settled</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Docked Billing Summary Bar */}
      <DockBar
        label="Monthly Billing"
        summary={`${filteredRents.length} Schedules · Total Billed ${formatCurrency(totalDue)}`}
        secondaryLabel={`Pending ${formatCurrency(totalPending)}`}
        primaryAction={{
          label: 'Add Rent Schedule',
          onClick: () => {
            const first = godowns[0];
            setCreateData({
              godownId: first ? String(first.id) : '',
              tenantName: first?.currentTenant || '',
              month: new Date().toISOString().slice(0, 7),
              dueDate: new Date().toISOString().slice(0, 10),
              amountDue: first ? String(first.monthlyRent || '') : '',
            });
            setIsCreateModalOpen(true);
          },
          icon: <Plus className="w-4 h-4" aria-hidden="true" />,
        }}
      />

      {/* Record Payment Modal */}
      <Modal
        isOpen={isPayModalOpen}
        onClose={() => setIsPayModalOpen(false)}
        title="Record Rent Payment"
        description={`Logging payment for ${selectedRent?.tenantName} (${selectedRent?.month})`}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <FormField label="Amount Received (₹)" required>
            <Input
              type="number"
              value={paymentData.amountPaid}
              onChange={(e) => setPaymentData({ ...paymentData, amountPaid: e.target.value })}
              required
            />
          </FormField>

          <FormField label="Payment Method">
            <Select
              value={paymentData.paymentMethod}
              onChange={(e) => setPaymentData({ ...paymentData, paymentMethod: e.target.value })}
            >
              <option value="UPI">UPI (PhonePe, GPay, Paytm)</option>
              <option value="NEFT">Bank Transfer (NEFT / RTGS / IMPS)</option>
              <option value="CHEQUE">Cheque</option>
              <option value="CASH">Cash Deposit</option>
            </Select>
          </FormField>

          <FormField label="UTR / Transaction Ref">
            <Input
              placeholder="e.g. UTR49281948291"
              value={paymentData.referenceNumber}
              onChange={(e) => setPaymentData({ ...paymentData, referenceNumber: e.target.value })}
            />
          </FormField>

          <FormField label="Remarks">
            <Textarea
              placeholder="Optional notes or receipt acknowledgement"
              value={paymentData.notes}
              onChange={(e) => setPaymentData({ ...paymentData, notes: e.target.value })}
            />
          </FormField>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-border/70">
            <Button type="button" variant="secondary" onClick={() => setIsPayModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Confirm Payment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Rent Due Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Schedule Rent Due"
        description="Add a new rent invoice to the ledger."
      >
        <form onSubmit={handleCreateRent} className="space-y-4">
          <FormField label="Select Hub Facility" required>
            <Select
              value={createData.godownId}
              onChange={(e) => {
                const gId = e.target.value;
                const g = godowns.find((item) => item.id === Number(gId));
                setCreateData({
                  ...createData,
                  godownId: gId,
                  tenantName: g?.currentTenant || '',
                  amountDue: g ? String(g.monthlyRent || '') : createData.amountDue,
                });
              }}
              required
            >
              <option value="">-- Choose Hub --</option>
              {godowns.map((g) => (
                <option key={g.id} value={g.id}>
                  [{g.code || `Hub #${g.id}`}] {g.erpName || g.name}{g.city ? ` - ${g.city}` : ''} ({g.currentTenant || 'Vacant'})
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Tenant Name">
            <Input
              value={createData.tenantName}
              onChange={(e) => setCreateData({ ...createData, tenantName: e.target.value })}
              placeholder="Tenant legal name"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Billing Month" required>
              <Input
                type="month"
                value={createData.month}
                onChange={(e) => setCreateData({ ...createData, month: e.target.value })}
                required
              />
            </FormField>

            <FormField label="Due Date" required>
              <DatePickerField
                compact
                value={createData.dueDate}
                onChange={(val) => setCreateData({ ...createData, dueDate: val })}
                placeholder="Select due date"
              />
            </FormField>
          </div>

          <FormField label="Amount Due (₹)" required>
            <Input
              type="number"
              value={createData.amountDue}
              onChange={(e) => setCreateData({ ...createData, amountDue: e.target.value })}
              required
            />
          </FormField>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-border/70">
            <Button type="button" variant="secondary" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create Entry
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

