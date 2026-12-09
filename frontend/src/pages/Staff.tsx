import React, { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { queryClient, STALE_TIMES } from '../api/queryClient';
import { queryKeys } from '../api/queryKeys';
import {
  Users,
  Search,
  Plus,
  Phone,
  Mail,
  DollarSign,
  CreditCard,
  Trash2,
  Building,
  Edit,
  AlertTriangle,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { DatePickerField } from '../components/ui/DatePickerField';
import { FormField, Input, Select } from '../components/ui/Input';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { employeeApi, godownApi, salaryApi } from '../services/api';
import { Staff, Godown } from '../types';

export const StaffDirectory: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const isViewer = user?.role === 'VIEWER';
  const { formatCurrency } = useSettings();
  const { success, error } = useToast();

  const [searchQuery, setSearchQuery] = useState('');

  // Long-lived Hub dropdown list
  const hubsQuery = useQuery({
    queryKey: queryKeys.hubs.compact(),
    queryFn: async () => {
      const gRes = await godownApi.getAllList().catch(() => godownApi.getAll(0, 100));
      return Array.isArray(gRes) ? gRes : (gRes as any)?.content || [];
    },
    staleTime: STALE_TIMES.LONG_LIVED,
  });
  const godowns: Godown[] = hubsQuery.data || [];

  // Staff list query with keepPreviousData
  const staffQuery = useQuery({
    queryKey: queryKeys.staff.list(),
    queryFn: async () => {
      const sRes = await employeeApi.getAll({ size: 100 });
      return Array.isArray(sRes) ? sRes : (sRes as any)?.content || [];
    },
    staleTime: STALE_TIMES.DYNAMIC,
    placeholderData: keepPreviousData,
  });
  const staffList: Staff[] = staffQuery.data || [];
  const loading = staffQuery.isLoading && !staffQuery.data;

  // Add / Edit Staff Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [formData, setFormData] = useState({
    fullName: '',
    role: '',
    phoneNumber: '',
    email: '',
    monthlySalary: '',
    godownId: '',
    joiningDate: new Date().toISOString().slice(0, 10),
    status: 'ACTIVE',
  });

  // Disburse Salary Modal
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);
  const [isSalaryModalOpen, setIsSalaryModalOpen] = useState(false);
  const [salaryData, setSalaryData] = useState({
    amount: '',
    paymentMonth: new Date().toISOString().slice(0, 7),
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentMethod: 'BANK_TRANSFER',
  });

  // Delete Staff Modal
  const [staffToDelete, setStaffToDelete] = useState<Staff | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  const openCreateModal = () => {
    setEditingStaff(null);
    setFormData({
      fullName: '',
      role: '',
      phoneNumber: '',
      email: '',
      monthlySalary: '',
      godownId: '',
      joiningDate: new Date().toISOString().slice(0, 10),
      status: 'ACTIVE',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (staff: Staff) => {
    setEditingStaff(staff);
    setFormData({
      fullName: staff.fullName || '',
      role: staff.role || '',
      phoneNumber: staff.phoneNumber || staff.phone || '',
      email: staff.email || '',
      monthlySalary: String(staff.monthlySalary ?? ''),
      godownId: staff.godownId ? String(staff.godownId) : '',
      joiningDate: staff.joiningDate || new Date().toISOString().slice(0, 10),
      status: staff.status || 'ACTIVE',
    });
    setIsModalOpen(true);
  };

  const handleSubmitStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fullName.trim() || !formData.role.trim() || !formData.phoneNumber.trim() || !formData.monthlySalary) {
      error('Please fill required fields (Full Name, Role / Designation, Phone, Salary)');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        fullName: formData.fullName.trim(),
        role: formData.role.trim(),
        phoneNumber: formData.phoneNumber.trim(),
        phone: formData.phoneNumber.trim(),
        email: formData.email.trim() || null,
        monthlySalary: Number(formData.monthlySalary),
        godownId: formData.godownId ? Number(formData.godownId) : null,
        joiningDate: formData.joiningDate,
        status: formData.status,
      };

      if (editingStaff) {
        await employeeApi.update(editingStaff.id, payload);
        success('Staff member updated successfully');
      } else {
        await employeeApi.create(payload);
        success('Staff member registered');
      }

      setIsModalOpen(false);
      setEditingStaff(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.staff.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.stats() });
    } catch (err: any) {
      error('Operation failed: ' + (err.message || 'Error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDisburseSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff) return;

    setSubmitting(true);
    try {
      await salaryApi.create({
        employeeId: selectedStaff.id,
        amount: Number(salaryData.amount),
        month: salaryData.paymentMonth,
        paymentDate: salaryData.paymentDate,
        paymentMethod: salaryData.paymentMethod,
        status: 'PAID',
      });

      success(`Salary disbursed for ${selectedStaff.fullName}`);
      setIsSalaryModalOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.staff.salaries() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.stats() });
    } catch (err: any) {
      error('Failed to record salary: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDeleteStaff = async () => {
    if (!staffToDelete) return;
    setIsDeleting(true);
    try {
      await employeeApi.delete(staffToDelete.id);
      success(`Staff member "${staffToDelete.fullName}" removed successfully`);
      setStaffToDelete(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.staff.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.stats() });
    } catch (err: any) {
      error('Failed to delete staff: ' + (err.message || 'Unknown error'));
    } finally {
      setIsDeleting(false);
    }
  };

  const totalPayroll = staffList.reduce((acc, s) => acc + (s.monthlySalary || 0), 0);

  const filteredStaff = staffList.filter((s) => {
    const q = searchQuery.toLowerCase();
    const hub = godowns.find((g) => g.id === s.godownId);
    return (
      s.fullName.toLowerCase().includes(q) ||
      s.role.toLowerCase().includes(q) ||
      s.phoneNumber.includes(q) ||
      (s.godownCode && s.godownCode.toLowerCase().includes(q)) ||
      (hub?.code && hub.code.toLowerCase().includes(q)) ||
      (s.godownName && s.godownName.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] leading-[38px] lg:text-[40px] lg:leading-[44px] font-light tracking-[-0.02em] text-text">
            Personnel &amp; <span className="font-normal">Directory</span>
          </h1>
          <p className="text-[14px] leading-[22px] text-muted mt-1">
            Supervisors, 24/7 security guards, maintenance crew, and payroll dispatches
          </p>
        </div>

          {!isViewer && (
            <Button
              onClick={openCreateModal}
              icon={<Plus className="w-4 h-4" aria-hidden="true" />}
            >
              Add Staff Member
            </Button>
          )}
      </div>

      {/* KPI Cards */}
      <div className={`grid grid-cols-1 ${isAdmin ? 'sm:grid-cols-2' : ''} gap-4`}>
        <Card className="p-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[12px] font-medium uppercase tracking-wider text-muted block">Total Active Staff</span>
            <p className="text-[22px] sm:text-[24px] leading-[28px] font-medium text-text tabular-nums mt-1">{staffList.length} Personnel</p>
          </div>
          <div className="w-10 h-10 rounded-pill bg-brand-soft text-text flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" aria-hidden="true" />
          </div>
        </Card>

        {isAdmin && (
          <Card className="p-5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[12px] font-medium uppercase tracking-wider text-muted block">Monthly Payroll Obligation</span>
              <p className="text-[22px] sm:text-[24px] leading-[28px] font-medium text-text tabular-nums mt-1 break-words">{formatCurrency(totalPayroll)}</p>
            </div>
            <div className="w-10 h-10 rounded-pill bg-status-active-bg text-status-active flex items-center justify-center shrink-0">
              <DollarSign className="w-4 h-4" aria-hidden="true" />
            </div>
          </Card>
        )}
      </div>

      {/* Search Bar */}
      <div className="relative w-full">
        <Input
          type="search"
          pill
          placeholder="Search by staff name, designation, or phone number..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-11"
        />
        <Search className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
      </div>

      {/* Staff Grid */}
      {loading ? (
        <div className="py-16 text-center text-[13px] text-muted">
          Loading staff directory...
        </div>
      ) : filteredStaff.length === 0 ? (
        <Card className="p-10 text-center text-[13px] text-muted">
          No personnel recorded. Add your security team and warehouse staff.
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStaff.map((staff) => (
            <Card key={staff.id} className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-[16px] leading-[24px] text-text">{staff.fullName}</h3>
                    <p className="text-[12px] text-brand font-semibold mt-0.5">{staff.role}</p>
                  </div>
                  <Badge variant={staff.status === 'ACTIVE' ? 'active' : 'closed'} size="sm">
                    {staff.status}
                  </Badge>
                </div>

                <div className="mt-4 space-y-2 text-[13px] leading-[18px] text-muted">
                  <p className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-faint" aria-hidden="true" />
                    <span className="tabular-nums">{staff.phoneNumber}</span>
                  </p>
                  {staff.email && (
                    <p className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-faint" aria-hidden="true" />
                      <span>{staff.email}</span>
                    </p>
                  )}
                  <p className="flex items-center gap-2">
                    <Building className="w-3.5 h-3.5 text-faint" aria-hidden="true" />
                    <span>
                      {staff.godownId
                        ? `[${staff.godownCode || (godowns.find((g) => g.id === staff.godownId)?.code) || `Hub #${staff.godownId}`}] ${staff.godownName || (godowns.find((g) => g.id === staff.godownId)?.erpName) || ''}`
                        : 'General (All Hubs)'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-border flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-muted uppercase tracking-wider block">Salary</span>
                  <span className="font-display text-[15px] font-bold text-text tabular-nums">
                    {!isViewer ? formatCurrency(staff.monthlySalary) : '••••••'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {isAdmin && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setSelectedStaff(staff);
                        setSalaryData({
                          amount: String(staff.monthlySalary || ''),
                          paymentMonth: new Date().toISOString().slice(0, 7),
                          paymentDate: new Date().toISOString().slice(0, 10),
                          paymentMethod: 'BANK_TRANSFER',
                        });
                        setIsSalaryModalOpen(true);
                      }}
                      icon={<CreditCard className="w-3.5 h-3.5" aria-hidden="true" />}
                    >
                      Pay
                    </Button>
                  )}
                  {!isViewer && (
                    <button
                      type="button"
                      onClick={() => openEditModal(staff)}
                      className="p-2 rounded-md text-muted hover:text-brand hover:bg-brand-soft transition-colors duration-120"
                      title="Edit Staff Member"
                      aria-label="Edit Staff Member"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                  )}
                  {!isViewer && (
                    <button
                      type="button"
                      onClick={() => setStaffToDelete(staff)}
                      className="p-2 rounded-md text-muted hover:text-status-danger hover:bg-status-danger-bg transition-colors duration-120"
                      title="Remove Staff"
                      aria-label="Remove Staff"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add / Edit Staff Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingStaff(null);
        }}
        title={editingStaff ? `Edit Personnel Member: ${editingStaff.fullName}` : 'Add Personnel Member'}
        description={
          editingStaff
            ? `Update role designation, monthly salary, and contact details for ${editingStaff.fullName}.`
            : 'Register a security guard, technician, or warehouse manager.'
        }
      >
        <form onSubmit={handleSubmitStaff} className="space-y-4">
          <FormField label="Full Name" required>
            <Input
              placeholder="e.g. Ramesh Kumar"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              required
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Role / Designation" required>
              <Input
                placeholder="e.g. Security Guard, Supervisor, Technician..."
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                required
              />
            </FormField>

            <FormField label="Monthly Salary (₹)" required>
              <Input
                type="number"
                placeholder="e.g. 18000"
                value={formData.monthlySalary}
                onChange={(e) => setFormData({ ...formData, monthlySalary: e.target.value })}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Phone Number" required>
              <Input
                placeholder="e.g. +91 98765 12345"
                value={formData.phoneNumber}
                onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                required
              />
            </FormField>

            <FormField label="Email">
              <Input
                type="email"
                placeholder="Optional email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </FormField>
          </div>

          <FormField label="Assigned Hub">
            <Select
              value={formData.godownId}
              onChange={(e) => setFormData({ ...formData, godownId: e.target.value })}
            >
              <option value="">General (All Hubs)</option>
              {godowns.map((g) => (
                <option key={g.id} value={g.id}>
                  [{g.code || `Hub #${g.id}`}] {g.erpName || g.name}{g.city ? ` - ${g.city}` : ''}
                </option>
              ))}
            </Select>
          </FormField>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-border/70">
            <Button type="button" variant="secondary" onClick={() => {
              setIsModalOpen(false);
              setEditingStaff(null);
            }}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {editingStaff ? 'Save Changes' : 'Add Personnel'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Disburse Salary Modal */}
      <Modal
        isOpen={isSalaryModalOpen}
        onClose={() => setIsSalaryModalOpen(false)}
        title="Disburse Monthly Salary"
        description={`Logging payout for ${selectedStaff?.fullName}`}
      >
        <form onSubmit={handleDisburseSalary} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Salary Month" required>
              <Input
                type="month"
                value={salaryData.paymentMonth}
                onChange={(e) => setSalaryData({ ...salaryData, paymentMonth: e.target.value })}
                required
              />
            </FormField>

            <FormField label="Disbursement Date" required>
              <DatePickerField
                compact
                value={salaryData.paymentDate}
                onChange={(val) => setSalaryData({ ...salaryData, paymentDate: val })}
                placeholder="Select date"
              />
            </FormField>
          </div>

          <FormField label="Amount (₹)" required>
            <Input
              type="number"
              value={salaryData.amount}
              onChange={(e) => setSalaryData({ ...salaryData, amount: e.target.value })}
              required
            />
          </FormField>

          <FormField label="Payment Method">
            <Select
              value={salaryData.paymentMethod}
              onChange={(e) => setSalaryData({ ...salaryData, paymentMethod: e.target.value })}
            >
              <option value="BANK_TRANSFER">Direct Bank Transfer</option>
              <option value="UPI">UPI</option>
              <option value="CASH">Cash</option>
            </Select>
          </FormField>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="secondary" onClick={() => setIsSalaryModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Confirm Disbursement
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Staff Confirmation Modal */}
      <Modal
        isOpen={Boolean(staffToDelete)}
        onClose={() => !isDeleting && setStaffToDelete(null)}
        title="Remove Staff Member"
        description="Confirm removal of personnel record from directory"
        maxWidth="md"
      >
        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-status-danger-bg border border-status-danger/25 flex items-start gap-3">
            <div className="p-2 rounded-md bg-surface text-status-danger shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-[14px] font-semibold text-text">
                Are you sure you want to remove this staff record?
              </p>
              <p className="text-[13px] text-muted leading-relaxed">
                You are about to remove <strong className="text-text">{staffToDelete?.fullName}</strong> ({staffToDelete?.role})
                {staffToDelete?.godownName ? ` from ${staffToDelete.godownName}` : ''}. This record will be permanently deleted from the directory.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setStaffToDelete(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDeleteStaff}
              loading={isDeleting}
              icon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
            >
              Delete Staff Record
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

