import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { queryClient, STALE_TIMES } from '../api/queryClient';
import { queryKeys } from '../api/queryKeys';
import {
  Warehouse,
  Plus,
  Search,
  MapPin,
  Users,
  IndianRupee,
  ExternalLink,
  Edit,
  Trash2,
  Wifi,
  Video,
  FileCheck,
  ShieldCheck,
  Building,
  Clock,
  Eye,
  EyeOff,
  AlertCircle,
  CreditCard,
  FileText,
  Download,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { DatePickerField } from '../components/ui/DatePickerField';
import { DockBar } from '../components/ui/DockBar';
import { FormField, Input, Select, Textarea } from '../components/ui/Input';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { godownApi, financeApi } from '../services/api';
import { Godown } from '../types';

const HUB_STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'UNDER_MAINTENANCE', label: 'Under Maintenance' },
  { value: 'YET_TO_LIVE', label: 'Yet to Live' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'TERMINATED', label: 'Terminated' },
];

const HUB_MODEL_OPTIONS = [
  { value: 'LDP', label: 'LDP' },
  { value: 'OSH', label: 'OSH' },
  { value: 'ISH', label: 'ISH' },
];

const INDIAN_STATES = [
  'Telangana',
  'Andhra Pradesh',
  'Karnataka',
  'Tamil Nadu',
  'Maharashtra',
  'Kerala',
  'Gujarat',
  'Delhi',
  'Uttar Pradesh',
  'West Bengal',
  'Rajasthan',
  'Madhya Pradesh',
  'Bihar',
  'Punjab',
  'Haryana',
  'Odisha',
  'Assam',
  'Jharkhand',
  'Chhattisgarh',
  'Uttarakhand',
  'Himachal Pradesh',
  'Goa',
  'Tripura',
  'Meghalaya',
  'Manipur',
  'Nagaland',
  'Mizoram',
  'Sikkim',
  'Arunachal Pradesh',
  'Jammu and Kashmir',
  'Ladakh',
  'Puducherry',
  'Chandigarh',
] as const;

const STATE_CODE_PREFIXES: Record<string, string> = {
  telangana: 'TS',
  telengana: 'TS',
  'andhra pradesh': 'AP',
  karnataka: 'KA',
  'tamil nadu': 'TN',
  maharashtra: 'MH',
  kerala: 'KL',
  gujarat: 'GJ',
  delhi: 'DL',
  'uttar pradesh': 'UP',
  'west bengal': 'WB',
  rajasthan: 'RJ',
  'madhya pradesh': 'MP',
  bihar: 'BR',
  punjab: 'PB',
  haryana: 'HR',
  odisha: 'OD',
  orissa: 'OD',
  assam: 'AS',
  jharkhand: 'JH',
  chhattisgarh: 'CG',
  uttarakhand: 'UK',
  'himachal pradesh': 'HP',
  goa: 'GA',
  tripura: 'TR',
  meghalaya: 'ML',
  manipur: 'MN',
  nagaland: 'NL',
  mizoram: 'MZ',
  sikkim: 'SK',
  'arunachal pradesh': 'AR',
  'jammu and kashmir': 'JK',
  ladakh: 'LA',
  puducherry: 'PY',
  chandigarh: 'CH',
};

const getStatePrefix = (stateName: string): string => {
  if (!stateName) return 'TS';
  const clean = stateName.trim().toLowerCase();
  if (STATE_CODE_PREFIXES[clean]) return STATE_CODE_PREFIXES[clean];
  if (clean.includes('telen') || clean.includes('telan')) return 'TS';
  if (clean.includes('andhra')) return 'AP';
  const letters = stateName.replace(/[^a-zA-Z]/g, '').toUpperCase();
  return letters.slice(0, 2) || 'TS';
};

const computeNextHubCode = (
  stateName: string,
  existingGodowns: Array<{ id?: number | string; code?: string; state?: string }>,
  excludeId?: number | string
): string => {
  const prefix = getStatePrefix(stateName) + '#';
  const regex = new RegExp(`^${prefix}(\\d+)$`, 'i');
  const usedNumbers = new Set<number>();

  for (const g of existingGodowns) {
    if (excludeId && String(g.id) === String(excludeId)) continue;
    const code = (g.code || '').trim();
    if (!code) continue;
    const match = code.match(regex);
    if (match) {
      const n = parseInt(match[1], 10);
      if (!isNaN(n)) {
        usedNumbers.add(n);
      }
    } else if (g.state && g.state.trim().toLowerCase() === stateName.trim().toLowerCase()) {
      const m2 = code.match(/(\d+)$/);
      if (m2) {
        const n = parseInt(m2[1], 10);
        if (!isNaN(n)) {
          usedNumbers.add(n);
        }
      }
    }
  }

  let candidate = 1;
  while (usedNumbers.has(candidate)) {
    candidate++;
  }
  return `${prefix}${String(candidate).padStart(2, '0')}`;
};

const calculateMonths = (startDate: string, endDate: string): number => {
  if (!startDate || !endDate) return 0;
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) return 0;

  const years = end.getFullYear() - start.getFullYear();
  const months = end.getMonth() - start.getMonth();
  const days = end.getDate() - start.getDate();
  let total = years * 12 + months;
  if (days >= 15) {
    total += 1;
  }
  return Math.max(0, total);
};

const generateGoogleMapsUrl = (address: string): string => {
  const clean = address.trim();
  if (!clean) return '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clean)}`;
};

export const Godowns: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isViewer = user?.role === 'VIEWER';
  const { formatCurrency } = useSettings();
  const { success, error } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGodown, setEditingGodown] = useState<Godown | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isCustomGoogleLocation, setIsCustomGoogleLocation] = useState(false);

  // Add / Edit Form State matching all 10 sections
  const [formData, setFormData] = useState({
    // 1. Hub Information
    name: '', // ERP Name (required)
    code: '', // Sequential Hub Code e.g. TS#01
    state: 'Telangana', // Required Indian State
    city: 'Hyderabad', // Required accurate location city
    hubPocName: '', // Required
    hubPocContact: '', // Phone (10 digits, required)
    capacitySqFt: '', // Total Capacity (optional)
    currentTenant: '', // Mandatory
    status: 'ACTIVE', // Hub Status (required)
    hubModel: 'LDP', // Hub Model (required)
    googleLocation: '', // URL (required)
    location: '', // Location Address (required)

    // 2. Lease Information
    leaseStartDate: '',
    leaseEndDate: '',
    leaseDurationMonths: 0,

    // 3. Operations Information
    operationsPocName: '', // Required
    operationsPocMobile: '', // 10 digits

    // 4. CCTV Details
    cctvUsername: '',
    cctvPassword: '',
    cctvAccessUrl: '',

    // 5. Labour Licence
    hasLabourLicence: false,
    labourLicenceStartDate: '',
    labourLicenceExpiryDate: '',

    // 6. Trade Licence
    hasTradeLicence: false,
    tradeLicenceStartDate: '',
    tradeLicenceExpiryDate: '',

    // 7. Financial Information (non-negative, 2 decimals)
    totalSetupCost: '',
    securityAdvance: '', // Refundable Advance Amount
    monthlyRent: '',

    // 8. Lease Contact and Owner Information
    ownerName: '',
    leaseContactName: '',
    leaseContactMobile: '',
    ownerAddress: '',

    // Additional remarks
    notes: '',
  });

  const [showDeleted, setShowDeleted] = useState(false);

  const hubsQuery = useQuery({
    queryKey: queryKeys.hubs.list({ page: 0, size: 100, showDeleted }),
    queryFn: async () => {
      const res: any = await godownApi.getAll(0, 100, true, { show_deleted: showDeleted ? 'true' : 'false' });
      return Array.isArray(res) ? res : res?.content || [];
    },
    staleTime: STALE_TIMES.DYNAMIC,
    placeholderData: keepPreviousData,
  });

  const godowns: Godown[] = Array.isArray(hubsQuery.data)
    ? hubsQuery.data
    : (hubsQuery.data as any)?.content || [];
  const isHubsLoading = hubsQuery.isLoading;
  const refetchGodowns = hubsQuery.refetch;
  const loading = isHubsLoading && godowns.length === 0;

  const openCreateModal = () => {
    setEditingGodown(null);
    setShowPassword(false);
    setIsCustomGoogleLocation(false);
    const initialCode = computeNextHubCode('Telangana', godowns);
    setFormData({
      name: '',
      code: initialCode,
      state: 'Telangana',
      city: 'Hyderabad',
      hubPocName: '',
      hubPocContact: '',
      capacitySqFt: '',
      currentTenant: '',
      status: 'ACTIVE',
      hubModel: 'LDP',
      googleLocation: '',
      location: '',
      leaseStartDate: '',
      leaseEndDate: '',
      leaseDurationMonths: 0,
      operationsPocName: '',
      operationsPocMobile: '',
      cctvUsername: '',
      cctvPassword: '',
      cctvAccessUrl: '',
      hasLabourLicence: false,
      labourLicenceStartDate: '',
      labourLicenceExpiryDate: '',
      hasTradeLicence: false,
      tradeLicenceStartDate: '',
      tradeLicenceExpiryDate: '',
      totalSetupCost: '',
      securityAdvance: '',
      monthlyRent: '',
      ownerName: '',
      leaseContactName: '',
      leaseContactMobile: '',
      ownerAddress: '',
      notes: '',
    });
    setIsModalOpen(true);
  };

  const handleStateChange = (selectedState: string) => {
    const nextCode = computeNextHubCode(selectedState, godowns, editingGodown?.id);
    setFormData((prev) => ({
      ...prev,
      state: selectedState,
      code: nextCode,
    }));
  };

  const openEditModal = (g: Godown, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingGodown(g);
    setShowPassword(false);
    const existingLoc = g.address || g.locationAddress || g.location || '';
    const autoGen = generateGoogleMapsUrl(existingLoc);
    setIsCustomGoogleLocation(Boolean(g.googleLocation && g.googleLocation !== autoGen));
    const duration = g.leaseDurationMonths || calculateMonths(g.leaseStartDate || '', g.leaseEndDate || '');
    setFormData({
      name: g.erpName || g.name || '',
      code: g.code || computeNextHubCode(g.state || 'Telangana', godowns, g.id),
      state: g.state || 'Telangana',
      city: g.city || '',
      hubPocName: g.hubPocName || '',
      hubPocContact: g.hubPocContact || '',
      capacitySqFt: g.capacitySqFt ? String(g.capacitySqFt) : (g.totalCapacity ? String(g.totalCapacity) : ''),
      currentTenant: g.currentTenant || '',
      status: g.status || 'ACTIVE',
      hubModel: g.hubModel || 'LDP',
      googleLocation: g.googleLocation || '',
      location: g.address || g.locationAddress || g.location || '',
      leaseStartDate: g.leaseStartDate || '',
      leaseEndDate: g.leaseEndDate || '',
      leaseDurationMonths: duration,
      operationsPocName: g.operationsPocName || g.opsPocName || '',
      operationsPocMobile: g.operationsPocMobile || g.opsPocMobile || '',
      cctvUsername: g.cctvUsername || '',
      cctvPassword: g.cctvPassword || '',
      cctvAccessUrl: g.cctvAccessUrl || '',
      hasLabourLicence: Boolean(g.hasLabourLicence),
      labourLicenceStartDate: g.labourLicenceStartDate || '',
      labourLicenceExpiryDate: g.labourLicenceExpiryDate || '',
      hasTradeLicence: Boolean(g.hasTradeLicence),
      tradeLicenceStartDate: g.tradeLicenceStartDate || '',
      tradeLicenceExpiryDate: g.tradeLicenceExpiryDate || '',
      totalSetupCost: g.totalSetupCost ? String(g.totalSetupCost) : '',
      securityAdvance: g.securityAdvance ? String(g.securityAdvance) : (g.refundableAdvance ? String(g.refundableAdvance) : ''),
      monthlyRent: g.monthlyRent ? String(g.monthlyRent) : '',
      ownerName: g.ownerName || g.leaseContactName || '',
      leaseContactName: g.leaseContactName || '',
      leaseContactMobile: g.leaseContactMobile || '',
      ownerAddress: g.ownerAddress || '',
      notes: g.notes || '',
    });
    setIsModalOpen(true);
  };

  // Decommission Hub Safety Confirmation Modal States
  const [hubToDelete, setHubToDelete] = useState<{ id: number; code: string; name: string } | null>(null);
  const [checkingFinance, setCheckingFinance] = useState(false);
  const [financeStats, setFinanceStats] = useState<{ revenueCount: number; rentCount: number } | null>(null);
  const [confirmDeleteOverall, setConfirmDeleteOverall] = useState(false);
  const [deletingHub, setDeletingHub] = useState(false);

  const openDeleteModal = async (g: Godown, e: React.MouseEvent) => {
    e.stopPropagation();
    setHubToDelete({
      id: g.id,
      code: g.code || '',
      name: g.erpName || g.name,
    });
    setConfirmDeleteOverall(false);
    setCheckingFinance(true);
    setFinanceStats(null);
    try {
      const [revs, rents] = await Promise.all([
        financeApi.getTotalRevenues({ hubId: g.id }),
        financeApi.getRents({ hubId: g.id }),
      ]);
      const revList = Array.isArray(revs) ? revs : (revs as any)?.content || [];
      const rentList = Array.isArray(rents) ? rents : (rents as any)?.content || [];
      setFinanceStats({
        revenueCount: revList.length,
        rentCount: rentList.length,
      });
    } catch {
      setFinanceStats({ revenueCount: 0, rentCount: 0 });
    } finally {
      setCheckingFinance(false);
    }
  };

  const confirmDeleteHub = async () => {
    if (!hubToDelete) return;
    setDeletingHub(true);
    try {
      const res: any = await godownApi.delete(hubToDelete.id);
      const releasedCode = res?.releasedCode || hubToDelete.code;
      success(`Hub ${hubToDelete.name} and all related overall information (finance, rent, assets, staff, and operations) deleted successfully. Hub ID ${releasedCode} released.`);
      setHubToDelete(null);
      setConfirmDeleteOverall(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.hubs.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.staff.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.assets.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.finance.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.reports.all });
      refetchGodowns();
    } catch (err: any) {
      error(err.message || 'Failed to delete hub and related information');
    } finally {
      setDeletingHub(false);
    }
  };

  // Date Change Handlers that calculate duration automatically
  const handleStartDateChange = (val: string) => {
    const duration = calculateMonths(val, formData.leaseEndDate);
    setFormData((prev) => ({
      ...prev,
      leaseStartDate: val,
      leaseDurationMonths: duration,
    }));
  };

  const handleEndDateChange = (val: string) => {
    const duration = calculateMonths(formData.leaseStartDate, val);
    setFormData((prev) => ({
      ...prev,
      leaseEndDate: val,
      leaseDurationMonths: duration,
    }));
  };

  // Labour Licence Handler (hide and clear values when No is selected)
  const handleLabourLicenceToggle = (available: boolean) => {
    setFormData((prev) => ({
      ...prev,
      hasLabourLicence: available,
      labourLicenceStartDate: available ? prev.labourLicenceStartDate : '',
      labourLicenceExpiryDate: available ? prev.labourLicenceExpiryDate : '',
    }));
  };

  // Trade Licence Handler (hide and clear values when No is selected)
  const handleTradeLicenceToggle = (available: boolean) => {
    setFormData((prev) => ({
      ...prev,
      hasTradeLicence: available,
      tradeLicenceStartDate: available ? prev.tradeLicenceStartDate : '',
      tradeLicenceExpiryDate: available ? prev.tradeLicenceExpiryDate : '',
    }));
  };

  // Location Address & Google Location Autogeneration Handlers
  const handleLocationChange = (val: string) => {
    setFormData((prev) => ({
      ...prev,
      location: val,
      googleLocation: isCustomGoogleLocation
        ? prev.googleLocation
        : generateGoogleMapsUrl(val),
    }));
  };

  const handleGoogleLocationChange = (val: string) => {
    setIsCustomGoogleLocation(true);
    setFormData((prev) => ({ ...prev, googleLocation: val }));
  };

  const handleRegenerateGoogleLocation = () => {
    setIsCustomGoogleLocation(false);
    setFormData((prev) => ({
      ...prev,
      googleLocation: generateGoogleMapsUrl(prev.location),
    }));
  };

  const validatePhone = (phone: string): boolean => {
    if (!phone) return true; // optional unless required
    const cleaned = phone.replace(/[^0-9]/g, '');
    return cleaned.length === 10;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // 1. Mandatory Validations
    if (!formData.name.trim()) {
      error('ERP Name is required. Please enter Hub ERP Name.');
      return;
    }
    if (!formData.hubPocName.trim()) {
      error('Hub POC Name is required.');
      return;
    }
    if (!formData.hubPocContact.trim()) {
      error('Hub POC Contact number is required.');
      return;
    }
    if (!validatePhone(formData.hubPocContact)) {
      error('Hub POC Contact must be a valid 10-digit phone number.');
      return;
    }
    if (!formData.currentTenant.trim()) {
      error('Current Tenant is mandatory.');
      return;
    }
    if (!formData.location.trim()) {
      error('Location Address is required.');
      return;
    }
    const finalGoogleLocation =
      formData.googleLocation.trim() || generateGoogleMapsUrl(formData.location.trim());
    if (!finalGoogleLocation) {
      error('Google Location (Google Maps link) is required.');
      return;
    }
    if (formData.operationsPocMobile && !validatePhone(formData.operationsPocMobile)) {
      error('Operations POC Mobile must be a valid 10-digit phone number.');
      return;
    }
    if (formData.leaseContactMobile && !validatePhone(formData.leaseContactMobile)) {
      error('Lease Contact Mobile must be a valid 10-digit phone number.');
      return;
    }

    // 2. Date Validations
    if (formData.leaseStartDate && formData.leaseEndDate) {
      if (new Date(formData.leaseEndDate) <= new Date(formData.leaseStartDate)) {
        error('Lease End Date must be after Lease Start Date.');
        return;
      }
    }
    if (formData.hasLabourLicence && formData.labourLicenceStartDate && formData.labourLicenceExpiryDate) {
      if (new Date(formData.labourLicenceExpiryDate) <= new Date(formData.labourLicenceStartDate)) {
        error('Labour Licence Expiry Date must be after Start Date.');
        return;
      }
    }
    if (formData.hasTradeLicence && formData.tradeLicenceStartDate && formData.tradeLicenceExpiryDate) {
      if (new Date(formData.tradeLicenceExpiryDate) <= new Date(formData.tradeLicenceStartDate)) {
        error('Trade Licence Expiry Date must be after Start Date.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload: any = {
        name: formData.name.trim(),
        erpName: formData.name.trim(),
        code: formData.code.trim() || undefined,
        state: formData.state.trim() || 'Telangana',
        city: formData.city.trim(),
        location: formData.location.trim(),
        locationAddress: formData.location.trim(),
        address: formData.location.trim(),
        capacitySqFt: formData.capacitySqFt ? Number(parseFloat(formData.capacitySqFt).toFixed(2)) : null,
        totalCapacity: formData.capacitySqFt ? Number(parseFloat(formData.capacitySqFt).toFixed(2)) : null,
        currentTenant: formData.currentTenant.trim(),
        status: formData.status,
        hubStatus: formData.status,
        hubModel: formData.hubModel,
        hubPocName: formData.hubPocName.trim(),
        hubPocContact: formData.hubPocContact.trim(),
        googleLocation: finalGoogleLocation,

        // 2. Lease Information
        leaseStartDate: formData.leaseStartDate || null,
        leaseEndDate: formData.leaseEndDate || null,
        leaseDurationMonths: formData.leaseDurationMonths,

        // 3. Operations Information
        operationsPocName: formData.operationsPocName.trim() || null,
        operationsPocMobile: formData.operationsPocMobile.trim() || null,

        // 4. CCTV Details (preserve existing password when masked placeholder is unchanged)
        cctvUsername: formData.cctvUsername.trim() || null,
        ...(formData.cctvPassword.trim() !== '••••••••••••'
          ? { cctvPassword: formData.cctvPassword.trim() || null }
          : {}),
        cctvAccessUrl: formData.cctvAccessUrl.trim() || null,

        // 5. Labour Licence
        hasLabourLicence: formData.hasLabourLicence,
        labourLicenceStartDate: formData.hasLabourLicence ? (formData.labourLicenceStartDate || null) : null,
        labourLicenceExpiryDate: formData.hasLabourLicence ? (formData.labourLicenceExpiryDate || null) : null,

        // 6. Trade Licence
        hasTradeLicence: formData.hasTradeLicence,
        tradeLicenceStartDate: formData.hasTradeLicence ? (formData.tradeLicenceStartDate || null) : null,
        tradeLicenceExpiryDate: formData.hasTradeLicence ? (formData.tradeLicenceExpiryDate || null) : null,

        // 7. Financial Information (non-negative, 2 decimals)
        totalSetupCost: Number(parseFloat(formData.totalSetupCost || '0').toFixed(2)),
        securityAdvance: Number(parseFloat(formData.securityAdvance || '0').toFixed(2)),
        refundableAdvance: Number(parseFloat(formData.securityAdvance || '0').toFixed(2)),
        monthlyRent: Number(parseFloat(formData.monthlyRent || '0').toFixed(2)),

        // 8. Lease Contact & Owner Information
        ownerName: formData.ownerName.trim() || formData.leaseContactName.trim() || null,
        leaseContactName: formData.leaseContactName.trim() || formData.ownerName.trim() || null,
        leaseContactMobile: formData.leaseContactMobile.trim() || null,
        ownerAddress: formData.ownerAddress.trim() || null,

        // Initialize empty broadband/electricity only when creating a new hub so edits preserve configured details
        ...(!editingGodown
          ? {
              broadbandDetails: [],
              electricityProvider: null,
              electricityServiceNumber: null,
            }
          : {}),

        notes: formData.notes.trim() || null,
      };

      if (editingGodown) {
        await godownApi.update(editingGodown.id, payload);
        success('Hub updated successfully');
      } else {
        await godownApi.create(payload);
        success('Hub added successfully');
      }

      setIsModalOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.hubs.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      refetchGodowns();
    } catch (err: any) {
      error('Operation failed: ' + (err.message || 'Unknown error'));
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return <Badge variant="active">Active</Badge>;
      case 'UNDER_MAINTENANCE':
      case 'MAINTENANCE':
        return <Badge variant="maint">Under Maintenance</Badge>;
      case 'YET_TO_LIVE':
        return <Badge variant="pending">Yet to Live</Badge>;
      case 'CLOSED':
        return <Badge variant="closed">Closed</Badge>;
      case 'TERMINATED':
        return <Badge variant="danger">Terminated</Badge>;
      default:
        return <Badge variant="neutral">{status}</Badge>;
    }
  };

  const filteredGodowns = godowns.filter((g) => {
    const term = searchQuery.toLowerCase();
    const matchesSearch =
      (g.name && g.name.toLowerCase().includes(term)) ||
      (g.erpName && g.erpName.toLowerCase().includes(term)) ||
      (g.code && g.code.toLowerCase().includes(term)) ||
      (g.city && g.city.toLowerCase().includes(term)) ||
      (g.state && g.state.toLowerCase().includes(term)) ||
      (g.location && g.location.toLowerCase().includes(term)) ||
      (g.currentTenant && g.currentTenant.toLowerCase().includes(term)) ||
      (g.hubPocName && g.hubPocName.toLowerCase().includes(term));
    const matchesStatus = statusFilter === 'ALL' || g.status === statusFilter || g.hubStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleExportHubs = () => {
    if (godowns.length === 0) {
      error('No hubs available to export.');
      return;
    }

    const headers = [
      'Hub ID',
      'ERP Name',
      'Current Tenant',
      'Owner Name',
      'Owner Mobile',
      'Owner Address',
      'State',
      'City',
      'Location Address',
      'Google Maps Link',
      'Total Capacity (Sq Ft)',
      'Monthly Rent (INR)',
      'Refundable Advance (INR)',
      'Tenure (Months)',
      'Lease Start Date',
      'Lease End Date',
      'Hub Status',
      'Hub Model',
      'Hub POC Name',
      'Hub POC Contact',
      'Operations POC Name',
      'Operations POC Mobile',
      'Labour Licence Available',
      'Trade Licence Available',
    ];

    const escapeCsv = (val: any) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const rows = godowns.map((g) => [
      escapeCsv(g.code || `HUB#${g.id}`),
      escapeCsv(g.erpName || g.name),
      escapeCsv(g.currentTenant || 'Vacant'),
      escapeCsv(g.ownerName || g.leaseContactName || 'N/A'),
      escapeCsv(g.leaseContactMobile || 'N/A'),
      escapeCsv(g.ownerAddress || 'N/A'),
      escapeCsv(g.state || 'N/A'),
      escapeCsv(g.city || 'N/A'),
      escapeCsv(g.locationAddress || g.address || 'N/A'),
      escapeCsv(g.googleLocation || 'N/A'),
      escapeCsv(g.totalCapacity || g.sizeSqft || 0),
      escapeCsv(g.monthlyRent || 0),
      escapeCsv(g.securityAdvance || g.refundableAdvance || 0),
      escapeCsv(g.leaseDurationMonths || 'N/A'),
      escapeCsv(g.leaseStartDate || 'N/A'),
      escapeCsv(g.leaseEndDate || 'N/A'),
      escapeCsv(g.status || g.hubStatus || 'ACTIVE'),
      escapeCsv(g.hubModel || 'LDP'),
      escapeCsv(g.hubPocName || 'N/A'),
      escapeCsv(g.hubPocContact || 'N/A'),
      escapeCsv(g.operationsPocName || g.opsPocName || 'N/A'),
      escapeCsv(g.operationsPocMobile || g.opsPocMobile || 'N/A'),
      escapeCsv(g.hasLabourLicence ? 'Yes' : 'No'),
      escapeCsv(g.hasTradeLicence ? 'Yes' : 'No'),
    ]);

    const csvContent = '\ufeff' + [headers.map(escapeCsv).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `rgs_hubs_registry_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    success('Hubs registry exported to Excel CSV successfully');
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Top Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] leading-[38px] lg:text-[40px] lg:leading-[44px] font-light tracking-[-0.02em] text-text flex items-center gap-3 flex-wrap">
            <span>
              Hubs <span className="font-normal">Directory</span>
            </span>
            <Badge variant="dock" size="sm" className="tabular-nums">
              {godowns.length} Facilities
            </Badge>
          </h1>
          <p className="text-[14px] leading-[22px] text-muted mt-1">
            Manage physical hubs, tenancy contracts, infrastructure, licenses, and operations
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="secondary"
            onClick={handleExportHubs}
            icon={<Download className="w-4 h-4" aria-hidden="true" />}
          >
            Export Excel
          </Button>
          {!isViewer && (
            <Button
              onClick={openCreateModal}
              icon={<Plus className="w-4 h-4" aria-hidden="true" />}
            >
              Add Hub
            </Button>
          )}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Input
            type="search"
            pill
            placeholder="Search by ERP name, location, tenant, or POC..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-11"
          />
          <Search className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-48"
          >
            <option value="ALL">All Statuses</option>
            {HUB_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>

          {user?.role === 'ADMIN' && (
            <label className="flex items-center gap-2 h-12 text-[13px] font-medium text-text cursor-pointer select-none whitespace-nowrap bg-surface-raised px-4 rounded-[16px] border border-border-ink">
              <input
                type="checkbox"
                checked={showDeleted}
                onChange={(e) => setShowDeleted(e.target.checked)}
                className="rounded border-border text-brand focus:ring-ring"
              />
              Show Deleted
            </label>
          )}
        </div>
      </div>

      {/* Grid of Hub Cards */}
      {loading ? (
        <div className="py-20 text-center text-[13px] text-muted">
          <div className="w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          Loading hub facilities...
        </div>
      ) : filteredGodowns.length === 0 ? (
        <Card className="p-12 text-center text-[13px] text-muted">
          <Warehouse className="w-10 h-10 mx-auto mb-3 text-muted" aria-hidden="true" />
          <p className="font-medium text-text text-[16px]">
            No hubs found
          </p>
          <p className="mt-1">
            {searchQuery
              ? 'Try modifying your search filter.'
              : 'Add your first hub property to get started.'}
          </p>
          <Button
            onClick={openCreateModal}
            icon={<Plus className="w-4 h-4" aria-hidden="true" />}
            size="sm"
            className="mt-4"
          >
            Add Hub
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredGodowns.map((g) => {
            const hasBroadband = Array.isArray(g.broadbandDetails) && g.broadbandDetails.length > 0;
            return (
              <Card
                key={g.id}
                hoverable
                onClick={() => navigate(`/hubs/${g.id}`)}
                className="p-6 flex flex-col justify-between cursor-pointer group"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-medium text-[16px] leading-[22px] text-text group-hover:text-accent transition-colors truncate">
                        {g.erpName || g.name}
                      </h3>
                      <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                        {g.hubModel && (
                          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-pill bg-surface-raised border border-border-ink/70 text-text shrink-0">
                            {g.hubModel}
                          </span>
                        )}
                        {g.code && (
                          <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-pill bg-accent-soft text-accent font-medium tracking-wide shrink-0">
                            {g.code}
                          </span>
                        )}
                      </div>
                      <div className="text-[12px] text-muted flex items-center gap-1.5 mt-2 min-w-0 overflow-hidden">
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-accent" />
                        <span className="font-medium text-text shrink-0 whitespace-nowrap">
                          {g.city ? `${g.city}` : ''}{g.state ? `, ${g.state}` : ''}
                        </span>
                        {(g.address || g.locationAddress || g.location) && (
                          <>
                            <span className="text-border-strong shrink-0">•</span>
                            <span className="truncate text-muted">
                              {g.address || g.locationAddress || g.location}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      {getStatusBadge(g.status || g.hubStatus || 'ACTIVE')}
                      <button
                        onClick={(e) => openEditModal(g, e)}
                        className="w-8 h-8 rounded-pill inline-flex items-center justify-center text-muted hover:text-text hover:bg-surface-raised transition-colors"
                        title="Edit Hub"
                        aria-label="Edit Hub"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => openDeleteModal(g, e)}
                        className="w-8 h-8 rounded-pill inline-flex items-center justify-center text-muted hover:text-status-danger hover:bg-status-danger-bg transition-colors"
                        title="Decommission Hub"
                        aria-label="Decommission Hub"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Nested White Block inside Cream Card */}
                  <div className="grid grid-cols-2 gap-3 mt-4 p-3.5 rounded-lg bg-surface-raised border border-border-ink/80 text-[12px] leading-[16px]">
                    <div className="min-w-0">
                      <span className="text-[11px] text-muted block uppercase tracking-wider font-medium">Current Tenant</span>
                      <span className="font-medium text-text truncate block mt-0.5">
                        {g.currentTenant || <span className="italic text-faint">Not Assigned</span>}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted block uppercase tracking-wider font-medium">Total Capacity</span>
                      <span className="font-medium text-text tabular-nums block mt-0.5">
                        {g.capacitySqFt || g.totalCapacity ? `${(g.capacitySqFt || g.totalCapacity)!.toLocaleString('en-IN')} sq.ft` : 'Optional / N/A'}
                      </span>
                    </div>
                  </div>

                  {/* Highlights Bar */}
                  <div className="mt-3.5 flex items-center gap-2 flex-wrap text-[11px] font-medium">
                    {g.hubPocName && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-surface-raised border border-border/60 text-muted">
                        <Users className="w-3 h-3" />
                        <span>POC: {g.hubPocName}</span>
                      </span>
                    )}
                    {hasBroadband && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-status-active-bg text-status-active">
                        <Wifi className="w-3 h-3" />
                        <span>{g.broadbandDetails!.length} Broadband</span>
                      </span>
                    )}
                    {g.cctvAccessUrl && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-status-pending-bg text-status-pending">
                        <Video className="w-3 h-3" />
                        <span>CCTV Configured</span>
                      </span>
                    )}
                    {g.hasLabourLicence && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-brand-soft text-text">
                        <ShieldCheck className="w-3 h-3 text-accent" />
                        <span>Labour Lic.</span>
                      </span>
                    )}
                    {g.hasTradeLicence && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-status-maint-bg text-status-maint">
                        <FileCheck className="w-3 h-3" />
                        <span>Trade Lic.</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Footer Rent & Action */}
                <div className="mt-5 pt-3.5 border-t border-border/70 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-muted uppercase tracking-wider block font-medium">
                      Monthly Rent
                    </span>
                    <span className="text-[17px] leading-[24px] font-medium text-text tabular-nums">
                      {formatCurrency(g.monthlyRent)}
                    </span>
                  </div>

                  <span className="text-[13px] text-accent font-medium flex items-center gap-1 group-hover:translate-x-0.5 transition-transform duration-150">
                    <span>Manage Hub</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Comprehensive Add / Edit Hub Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingGodown ? `Edit Hub: ${editingGodown.erpName || editingGodown.name}` : 'Add New Hub'}
        description="Capture complete hub information, lease timeline, operations, connectivity, CCTV credentials, and licensing details."
        maxWidth="3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-6">

          {/* SECTION 1: HUB INFORMATION */}
          <div className="p-5 rounded-lg bg-surface border border-border space-y-3.5">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-border/70">
              <div className="w-7 h-7 rounded-pill bg-accent-soft text-accent flex items-center justify-center font-medium text-xs">
                1
              </div>
              <h4 className="text-[15px] font-medium text-text">
                1. Hub Information
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="ERP Name" required>
                <Input
                  placeholder="e.g. Hub-01 IDA Cherlapally"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </FormField>

              <FormField label="Current Tenant" required>
                <Input
                  placeholder="e.g. Reliance Retail Logistics"
                  value={formData.currentTenant}
                  onChange={(e) => setFormData({ ...formData, currentTenant: e.target.value })}
                  required
                />
              </FormField>
            </div>

            {/* State & Accurate City */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField
                label="State"
                required
              >
                <Select
                  value={formData.state}
                  onChange={(e) => handleStateChange(e.target.value)}
                  required
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st} ({getStatePrefix(st)})
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField
                label="City / District"
                required
              >
                <Input
                  placeholder="e.g. Hyderabad, Warangal, Bengaluru..."
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  required
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Hub POC Name" required>
                <Input
                  placeholder="e.g. Ramesh Sharma"
                  value={formData.hubPocName}
                  onChange={(e) => setFormData({ ...formData, hubPocName: e.target.value })}
                  required
                />
              </FormField>

              <FormField label="Hub POC Contact (10 Digits)" required>
                <Input
                  placeholder="e.g. 9876543210"
                  maxLength={10}
                  value={formData.hubPocContact}
                  onChange={(e) => setFormData({ ...formData, hubPocContact: e.target.value })}
                  required
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FormField label="Total Capacity">
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="e.g. 25000"
                  value={formData.capacitySqFt}
                  onChange={(e) => setFormData({ ...formData, capacitySqFt: e.target.value })}
                />
              </FormField>

              <FormField label="Hub Status" required>
                <Select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  required
                >
                  {HUB_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField label="Hub Model" required>
                <Select
                  value={formData.hubModel}
                  onChange={(e) => setFormData({ ...formData, hubModel: e.target.value })}
                  required
                >
                  {HUB_MODEL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>

            <FormField
              label="Location Address"
              required
              hint="Enter the facility address, area, or landmark (used to autogenerate Google Location)"
            >
              <Textarea
                placeholder="Complete address including Plot / Survey No, Landmark, City, State..."
                rows={2}
                value={formData.location}
                onChange={(e) => handleLocationChange(e.target.value)}
                required
              />
            </FormField>

            <FormField
              label="Google Location (Google Maps Link)"
              required
              hint={
                isCustomGoogleLocation
                  ? 'Custom Google Maps link. Click Auto-generate to re-link with the address above.'
                  : 'Automatically generated from Location Address.'
              }
            >
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Input
                    placeholder="https://www.google.com/maps/search/?api=1&query=..."
                    value={formData.googleLocation}
                    onChange={(e) => handleGoogleLocationChange(e.target.value)}
                    required
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleRegenerateGoogleLocation}
                  disabled={!formData.location.trim()}
                  title="Re-generate Google Maps link from Location Address"
                  className="shrink-0 h-12 px-4"
                >
                  Auto-generate
                </Button>
                {formData.googleLocation && (
                  <a
                    href={formData.googleLocation}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-12 w-12 rounded-pill border border-border bg-surface hover:bg-surface-sunken text-text shrink-0 flex items-center justify-center transition-colors duration-150"
                    title="Open Google Location preview in new tab"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>
            </FormField>
          </div>

          {/* SECTION 2: LEASE INFORMATION */}
          <div className="p-5 rounded-lg bg-surface border border-border space-y-3.5">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-border/70">
              <div className="w-7 h-7 rounded-pill bg-accent-soft text-accent flex items-center justify-center font-medium text-xs">
                2
              </div>
              <h4 className="text-[15px] font-medium text-text">
                2. Lease Information
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FormField label="Lease Start Date">
                <DatePickerField
                  compact
                  value={formData.leaseStartDate}
                  onChange={handleStartDateChange}
                  placeholder="Select start date"
                />
              </FormField>

              <FormField label="Lease End Date (Must be after Start Date)">
                <DatePickerField
                  compact
                  minDate={formData.leaseStartDate || undefined}
                  value={formData.leaseEndDate}
                  onChange={handleEndDateChange}
                  placeholder="Select end date"
                />
              </FormField>

              <FormField label="Tenure (Months)" hint="Auto-calculated or enter manually">
                <div className="relative">
                  <Input
                    type="number"
                    min="0"
                    placeholder="e.g. 12, 24, 36..."
                    value={formData.leaseDurationMonths || ''}
                    onChange={(e) => setFormData({ ...formData, leaseDurationMonths: parseInt(e.target.value) || 0 })}
                    className="pl-10 font-medium tabular-nums"
                  />
                  <Clock className="w-4 h-4 text-accent absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </FormField>
            </div>
          </div>

          {/* SECTION 3: OPERATIONS INFORMATION */}
          <div className="p-5 rounded-lg bg-surface border border-border space-y-3.5">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-border/70">
              <div className="w-7 h-7 rounded-pill bg-accent-soft text-accent flex items-center justify-center font-medium text-xs">
                3
              </div>
              <h4 className="text-[15px] font-medium text-text">
                3. Operations Information
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Operations POC Name" required>
                <Input
                  placeholder="e.g. Suresh Kumar"
                  value={formData.operationsPocName}
                  onChange={(e) => setFormData({ ...formData, operationsPocName: e.target.value })}
                  required
                />
              </FormField>

              <FormField label="Operations POC Mobile (10 Digits)">
                <Input
                  placeholder="e.g. 9988776655"
                  maxLength={10}
                  value={formData.operationsPocMobile}
                  onChange={(e) => setFormData({ ...formData, operationsPocMobile: e.target.value })}
                />
              </FormField>
            </div>
          </div>

          {/* SECTION 4: CCTV DETAILS */}
          <div className="p-5 rounded-lg bg-surface border border-border space-y-3.5">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-border/70">
              <div className="w-7 h-7 rounded-pill bg-accent-soft text-accent flex items-center justify-center font-medium text-xs">
                4
              </div>
              <h4 className="text-[15px] font-medium text-text flex items-center gap-1.5">
                <Video className="w-4 h-4 text-accent" />
                <span>4. CCTV Details</span>
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FormField label="CCTV Username">
                <Input
                  placeholder="e.g. admin"
                  value={formData.cctvUsername}
                  onChange={(e) => setFormData({ ...formData, cctvUsername: e.target.value })}
                />
              </FormField>

              <FormField label="CCTV Password (Encrypted)">
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={formData.cctvPassword}
                    onChange={(e) => setFormData({ ...formData, cctvPassword: e.target.value })}
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-pill inline-flex items-center justify-center text-muted hover:text-text hover:bg-surface-sunken transition-colors"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </FormField>

              <FormField label="CCTV Access URL / IP">
                <Input
                  placeholder="e.g. http://192.168.1.100:8000"
                  value={formData.cctvAccessUrl}
                  onChange={(e) => setFormData({ ...formData, cctvAccessUrl: e.target.value })}
                />
              </FormField>
            </div>
          </div>

          {/* SECTION 5: LABOUR LICENCE */}
          <div className="p-5 rounded-lg bg-surface border border-border space-y-3.5">
            <div className="flex items-center justify-between pb-2.5 border-b border-border/70">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-pill bg-accent-soft text-accent flex items-center justify-center font-medium text-xs">
                  5
                </div>
                <h4 className="text-[15px] font-medium text-text flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-accent" />
                  <span>5. Labour Licence</span>
                </h4>
              </div>

              <div className="flex items-center gap-1 bg-surface-sunken p-1 rounded-pill border border-border/60">
                <button
                  type="button"
                  onClick={() => handleLabourLicenceToggle(true)}
                  className={`h-8 px-4 rounded-pill text-xs font-medium transition-all duration-150 ${formData.hasLabourLicence
                      ? 'bg-brand text-brand-contrast shadow-sm'
                      : 'text-muted hover:text-text'
                    }`}
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => handleLabourLicenceToggle(false)}
                  className={`h-8 px-4 rounded-pill text-xs font-medium transition-all duration-150 ${!formData.hasLabourLicence
                      ? 'bg-brand text-brand-contrast shadow-sm'
                      : 'text-muted hover:text-text'
                    }`}
                >
                  No
                </button>
              </div>
            </div>

            {formData.hasLabourLicence ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 animate-fadeIn">
                <FormField label="Licence Start Date" required>
                  <DatePickerField
                    compact
                    value={formData.labourLicenceStartDate}
                    onChange={(val) => setFormData({ ...formData, labourLicenceStartDate: val })}
                    placeholder="Select start date"
                  />
                </FormField>

                <FormField label="Licence Expiry Date (Must be after Start Date)" required>
                  <DatePickerField
                    compact
                    minDate={formData.labourLicenceStartDate || undefined}
                    value={formData.labourLicenceExpiryDate}
                    onChange={(val) => setFormData({ ...formData, labourLicenceExpiryDate: val })}
                    placeholder="Select expiry date"
                  />
                </FormField>
              </div>
            ) : (
              <p className="text-[12px] text-muted italic">
                Labour Licence not available for this Hub.
              </p>
            )}
          </div>

          {/* SECTION 6: TRADE LICENCE */}
          <div className="p-5 rounded-lg bg-surface border border-border space-y-3.5">
            <div className="flex items-center justify-between pb-2.5 border-b border-border/70">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-pill bg-accent-soft text-accent flex items-center justify-center font-medium text-xs">
                  6
                </div>
                <h4 className="text-[15px] font-medium text-text flex items-center gap-1.5">
                  <FileCheck className="w-4 h-4 text-accent" />
                  <span>6. Trade Licence</span>
                </h4>
              </div>

              <div className="flex items-center gap-1 bg-surface-sunken p-1 rounded-pill border border-border/60">
                <button
                  type="button"
                  onClick={() => handleTradeLicenceToggle(true)}
                  className={`h-8 px-4 rounded-pill text-xs font-medium transition-all duration-150 ${formData.hasTradeLicence
                      ? 'bg-brand text-brand-contrast shadow-sm'
                      : 'text-muted hover:text-text'
                    }`}
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => handleTradeLicenceToggle(false)}
                  className={`h-8 px-4 rounded-pill text-xs font-medium transition-all duration-150 ${!formData.hasTradeLicence
                      ? 'bg-brand text-brand-contrast shadow-sm'
                      : 'text-muted hover:text-text'
                    }`}
                >
                  No
                </button>
              </div>
            </div>

            {formData.hasTradeLicence ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 animate-fadeIn">
                <FormField label="Licence Start Date" required>
                  <DatePickerField
                    compact
                    value={formData.tradeLicenceStartDate}
                    onChange={(val) => setFormData({ ...formData, tradeLicenceStartDate: val })}
                    placeholder="Select start date"
                  />
                </FormField>

                <FormField label="Licence Expiry Date (Must be after Start Date)" required>
                  <DatePickerField
                    compact
                    minDate={formData.tradeLicenceStartDate || undefined}
                    value={formData.tradeLicenceExpiryDate}
                    onChange={(val) => setFormData({ ...formData, tradeLicenceExpiryDate: val })}
                    placeholder="Select expiry date"
                  />
                </FormField>
              </div>
            ) : (
              <p className="text-[12px] text-muted italic">
                Trade Licence not available for this Hub.
              </p>
            )}
          </div>

          {/* SECTION 7: FINANCIAL INFORMATION */}
          <div className="p-5 rounded-lg bg-surface border border-border space-y-3.5">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-border/70">
              <div className="w-7 h-7 rounded-pill bg-accent-soft text-accent flex items-center justify-center font-medium text-xs">
                7
              </div>
              <h4 className="text-[15px] font-medium text-text flex items-center gap-1.5">
                <IndianRupee className="w-4 h-4 text-accent" />
                <span>7. Financial Information (Numeric, Non-negative, 2 Decimals)</span>
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FormField label="Total Setup Cost (₹)">
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={formData.totalSetupCost}
                  onChange={(e) => setFormData({ ...formData, totalSetupCost: e.target.value })}
                />
              </FormField>

              <FormField label="Refundable Advance Amount (₹)">
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={formData.securityAdvance}
                  onChange={(e) => setFormData({ ...formData, securityAdvance: e.target.value })}
                />
              </FormField>

              <FormField label="Monthly Rent (₹)">
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={formData.monthlyRent}
                  onChange={(e) => setFormData({ ...formData, monthlyRent: e.target.value })}
                />
              </FormField>
            </div>
          </div>

          {/* SECTION 8: LEASE CONTACT AND OWNER INFORMATION */}
          <div className="p-5 rounded-lg bg-surface border border-border space-y-3.5">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-border/70">
              <div className="w-7 h-7 rounded-pill bg-accent-soft text-accent flex items-center justify-center font-medium text-xs">
                8
              </div>
              <h4 className="text-[15px] font-medium text-text flex items-center gap-1.5">
                <Building className="w-4 h-4 text-accent" />
                <span>8. Lease Contact and Owner Information</span>
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Owner Name">
                <Input
                  placeholder="e.g. Rajesh Reddy (Property Owner)"
                  value={formData.ownerName}
                  onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
                />
              </FormField>

              <FormField label="Owner / Lease Contact Mobile (10 Digits)">
                <Input
                  placeholder="e.g. 9440011223"
                  maxLength={10}
                  value={formData.leaseContactMobile}
                  onChange={(e) => setFormData({ ...formData, leaseContactMobile: e.target.value })}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Lease Contact Person / Agent (Optional)">
                <Input
                  placeholder="e.g. Ramesh Sharma (Agent / Broker)"
                  value={formData.leaseContactName}
                  onChange={(e) => setFormData({ ...formData, leaseContactName: e.target.value })}
                />
              </FormField>

              <FormField label="Owner Address">
                <Input
                  placeholder="Permanent residential or business address of the owner..."
                  value={formData.ownerAddress}
                  onChange={(e) => setFormData({ ...formData, ownerAddress: e.target.value })}
                />
              </FormField>
            </div>
          </div>

          {/* Additional Notes */}
          <div className="p-5 rounded-lg bg-surface-raised border border-border/70">
            <FormField label="Internal Notes & Specifications">
              <Textarea
                placeholder="Any special remarks, dock specifications, maintenance terms..."
                rows={2}
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              />
            </FormField>
          </div>

          {/* Docked Cancel / Save Bar */}
          <DockBar
            sticky
            label={editingGodown ? 'Editing Hub' : 'New Hub'}
            summary={formData.name.trim() || 'Untitled Facility'}
            secondaryLabel={formData.monthlyRent ? `Rent ₹${formData.monthlyRent}/mo` : undefined}
            secondaryAction={{
              label: 'Cancel',
              onClick: () => setIsModalOpen(false),
            }}
            primaryAction={{
              label: editingGodown ? 'Update Hub' : 'Add Hub',
              type: 'submit',
              loading: submitting,
            }}
          />
        </form>
      </Modal>

      {/* Decommission Hub Safety Confirmation Modal */}
      <Modal
        isOpen={Boolean(hubToDelete)}
        onClose={() => {
          if (!deletingHub) setHubToDelete(null);
        }}
        title={`Delete Hub & Overall Related Information: ${hubToDelete?.name || ''} (${hubToDelete?.code || ''})`}
        description="All financial, operational, asset, and personnel data linked to this hub will be permanently removed."
        maxWidth="xl"
      >
        <div className="space-y-5">
          {/* Section 1: Associated Data Deletion Notice */}
          <div className="p-4 rounded-lg bg-status-danger-bg border border-status-danger/25 text-[13px] space-y-3">
            <div className="flex items-center gap-2 text-status-danger font-bold text-[14px]">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Overall Information Removal Warning</span>
            </div>
            <p className="text-text leading-relaxed font-medium">
              Deleting this Hub facility will permanently remove all overall information and linked records across the entire application:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px] text-muted">
              <div className="p-2.5 rounded-md bg-surface border border-status-danger/20 space-y-1">
                <span className="font-bold text-text flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-status-danger" aria-hidden="true" />
                  Financial Records
                </span>
                <p className="text-muted">
                  {checkingFinance
                    ? 'Checking finance records...'
                    : `${financeStats?.revenueCount || 0} Annual Revenue & ${financeStats?.rentCount || 0} Monthly Rent statements`}
                </p>
              </div>

              <div className="p-2.5 rounded-md bg-surface border border-status-danger/20 space-y-1">
                <span className="font-bold text-text flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-status-danger" aria-hidden="true" />
                  Personnel &amp; Payroll
                </span>
                <p className="text-muted">
                  Assigned staff profiles and all monthly salary payment histories
                </p>
              </div>

              <div className="p-2.5 rounded-md bg-surface border border-status-danger/20 space-y-1">
                <span className="font-bold text-text flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-status-danger" aria-hidden="true" />
                  Assets &amp; Infrastructure
                </span>
                <p className="text-muted">
                  CCTV configurations, hardware equipment, and broadband lines
                </p>
              </div>

              <div className="p-2.5 rounded-md bg-surface border border-status-danger/20 space-y-1">
                <span className="font-bold text-text flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-status-danger" aria-hidden="true" />
                  Operations &amp; Ledgers
                </span>
                <p className="text-muted">
                  Rent ledger invoices, utility bill records, and petty cash entries
                </p>
              </div>
            </div>
          </div>

          {/* Section 2: Confirmation Checkbox */}
          <div className="p-3.5 rounded-md bg-surface-sunken border border-border text-[13px]">
            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={confirmDeleteOverall}
                onChange={(e) => setConfirmDeleteOverall(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-border text-status-danger focus:ring-status-danger/20 cursor-pointer"
              />
              <span className="text-text leading-snug">
                I understand this action is irreversible. Please delete <strong>{hubToDelete?.name} ({hubToDelete?.code})</strong> and <strong>permanently purge all overall related information</strong> across Finance, Staff, Assets, and Operations.
              </span>
            </label>
          </div>

          {/* Modal Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              disabled={deletingHub}
              onClick={() => setHubToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingHub || !confirmDeleteOverall}
              loading={deletingHub}
              icon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
              onClick={confirmDeleteHub}
            >
              Permanently Delete Hub &amp; All Info
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
