import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { queryClient, STALE_TIMES } from '../api/queryClient';
import { queryKeys } from '../api/queryKeys';
import {
  Zap,
  Wifi,
  Save,
  ExternalLink,
  PlusCircle,
  Trash2,
  Plus,
  Radio,
  Info,
  Pencil,
  X,
  Search,
  Filter,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { FormField, Input, Select } from '../components/ui/Input';
import { ConfirmDialog } from '../components/ui/Dialog';
import { DatePickerField } from '../components/ui/DatePickerField';
import { useToast } from '../context/ToastContext';
import { godownApi } from '../services/api';
import { Godown, BroadbandConnection } from '../types';
import { clsx } from 'clsx';

export const NETWORK_PROVIDER_OPTIONS = [
  'Airtel Xstream Fiber',
  'JioFiber',
  'Jio AirFiber',
  'ACT Fibernet',
  'BSNL Bharat Fiber',
  'Hathway Broadband',
  'Tata Play Fiber',
  'YOU Broadband',
  'Excitel Broadband',
  'RailWire',
  'Tikona Infinet',
  'Sify Broadband',
  'Spectra',
  'MTNL',
] as const;

export const Expenses: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { success, error } = useToast();

  // Active Tab: 'electricity' | 'wifi'
  const activeTab: 'electricity' | 'wifi' = location.pathname.includes('/wifi')
    ? 'wifi'
    : 'electricity';

  const handleTabChange = (tab: 'electricity' | 'wifi') => {
    navigate(`/information/${tab}`);
  };

  // Search & Filter State for Electricity
  const [elecSearchQuery, setElecSearchQuery] = useState('');
  const [elecStatusFilter, setElecStatusFilter] = useState<'ALL' | 'CONFIGURED' | 'PENDING'>('ALL');

  // Electricity State
  const [isElectricityEditing, setIsElectricityEditing] = useState(false);
  const [electricityProvider, setElectricityProvider] = useState('');
  const [electricityServiceNumber, setElectricityServiceNumber] = useState('');
  const [savingElectricity, setSavingElectricity] = useState(false);

  // WiFi State
  const [isWifiEditing, setIsWifiEditing] = useState(false);
  const [broadbandList, setBroadbandList] = useState<BroadbandConnection[]>([]);
  const [savingWifi, setSavingWifi] = useState(false);
  const [confirmDeleteElectricity, setConfirmDeleteElectricity] = useState(false);
  const [deletingElectricity, setDeletingElectricity] = useState(false);
  const [wifiDeleteIndex, setWifiDeleteIndex] = useState<number | null>(null);
  const [deletingWifiLine, setDeletingWifiLine] = useState(false);

  // Selected Hub for editing / viewing active details
  const [selectedHubId, setSelectedHubId] = useState<string>('');

  // Hub facilities reference list (30 min cache)
  const hubsQuery = useQuery({
    queryKey: queryKeys.hubs.compact(),
    queryFn: async () => {
      const gRes = await godownApi.getAllList().catch(() => godownApi.getAll(0, 100));
      return Array.isArray(gRes) ? gRes : (gRes as any)?.content || [];
    },
    staleTime: STALE_TIMES.LONG_LIVED,
  });
  const godowns: Godown[] = useMemo(() => hubsQuery.data || [], [hubsQuery.data]);
  const loading = hubsQuery.isLoading && !hubsQuery.data;

  // Set default selected hub when loaded
  useEffect(() => {
    if (godowns.length > 0 && !selectedHubId) {
      setSelectedHubId(String(godowns[0].id));
    }
  }, [godowns, selectedHubId]);

  const selectedGodown = godowns.find((g) => String(g.id) === String(selectedHubId)) || godowns[0];

  useEffect(() => {
    if (selectedGodown) {
      const provider = selectedGodown.electricityProvider || '';
      const serviceNo = selectedGodown.electricityServiceNumber || '';
      setElectricityProvider(provider);
      setElectricityServiceNumber(serviceNo);

      if (provider || serviceNo) {
        setIsElectricityEditing(false);
      } else {
        setIsElectricityEditing(true);
      }

      // Setup WiFi
      const existingBbs = Array.isArray(selectedGodown.broadbandDetails)
        ? selectedGodown.broadbandDetails
        : [];
      if (existingBbs.length > 0) {
        setBroadbandList(
          existingBbs.map((bb) => ({
            networkProvider: bb.networkProvider || '',
            accountNumber: bb.accountNumber || '',
            registeredMobileNumber: bb.registeredMobileNumber || bb.registeredMobile || '',
            userId: bb.userId || '',
            currentPlanEndDate: bb.currentPlanEndDate || '',
            serviceContactNumber: bb.serviceContactNumber || '',
          }))
        );
        setIsWifiEditing(false);
      } else {
        setBroadbandList([]);
        setIsWifiEditing(true);
      }
    }
  }, [selectedGodown]);

  // Filtered Hubs for Electricity
  const filteredElecHubs = godowns.filter((g) => {
    const isConfigured = Boolean((g.electricityProvider || '').trim() || (g.electricityServiceNumber || '').trim());
    if (elecStatusFilter === 'CONFIGURED' && !isConfigured) return false;
    if (elecStatusFilter === 'PENDING' && isConfigured) return false;

    if (elecSearchQuery.trim()) {
      const q = elecSearchQuery.toLowerCase().trim();
      const matchName = (g.erpName || g.name || '').toLowerCase().includes(q);
      const matchCode = (g.code || '').toLowerCase().includes(q);
      const matchCity = (g.city || g.location || '').toLowerCase().includes(q);
      const matchProvider = (g.electricityProvider || '').toLowerCase().includes(q);
      const matchService = (g.electricityServiceNumber || '').toLowerCase().includes(q);
      return matchName || matchCode || matchCity || matchProvider || matchService;
    }
    return true;
  });

  const configuredElecCount = godowns.filter((g) =>
    Boolean((g.electricityProvider || '').trim() || (g.electricityServiceNumber || '').trim())
  ).length;
  const pendingElecCount = godowns.length - configuredElecCount;

  // Save Electricity Details
  const handleSaveElectricity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHubId) {
      error('Please select a hub');
      return;
    }
    setSavingElectricity(true);
    try {
      await godownApi.patch(selectedHubId, {
        electricityProvider: electricityProvider.trim(),
        electricityServiceNumber: electricityServiceNumber.trim(),
      });

      queryClient.invalidateQueries({ queryKey: queryKeys.hubs.all });
      success('Electricity details saved and updated to the Hub section!');
      setIsElectricityEditing(false);
    } catch (err: any) {
      error('Failed to update electricity details: ' + (err.message || 'Error'));
    } finally {
      setSavingElectricity(false);
    }
  };

  // Save WiFi Details
  const handleSaveWifi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHubId) {
      error('Please select a hub');
      return;
    }
    setSavingWifi(true);
    try {
      const cleanBbs = broadbandList
        .map((bb) => ({
          networkProvider: (bb.networkProvider || '').trim(),
          accountNumber: (bb.accountNumber || '').trim(),
          registeredMobileNumber: (bb.registeredMobileNumber || '').trim(),
          userId: (bb.userId || '').trim(),
          currentPlanEndDate: bb.currentPlanEndDate || null,
          serviceContactNumber: (bb.serviceContactNumber || '').trim(),
        }))
        .filter(
          (bb) =>
            bb.networkProvider ||
            bb.accountNumber ||
            bb.registeredMobileNumber ||
            bb.userId ||
            bb.serviceContactNumber
        );

      await godownApi.patch(selectedHubId, {
        broadbandDetails: cleanBbs,
      });

      queryClient.invalidateQueries({ queryKey: queryKeys.hubs.all });
      setBroadbandList(cleanBbs);
      success('WiFi & broadband connections saved and synced to the Hub profile!');
      setIsWifiEditing(false);
    } catch (err: any) {
      error('Failed to update WiFi details: ' + (err.message || 'Error'));
    } finally {
      setSavingWifi(false);
    }
  };

  const handleAddBroadbandLine = () => {
    setIsWifiEditing(true);
    setBroadbandList((prev) => [
      ...prev,
      {
        networkProvider: '',
        accountNumber: '',
        registeredMobileNumber: '',
        userId: '',
        currentPlanEndDate: '',
        serviceContactNumber: '',
      },
    ]);
  };

  const handleRemoveBroadbandLine = (index: number) => {
    setBroadbandList((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleDeleteElectricityCard = async () => {
    if (!selectedGodown) return;
    setDeletingElectricity(true);
    try {
      await godownApi.patch(selectedGodown.id, {
        electricityProvider: null,
        electricityServiceNumber: null,
      });
      setElectricityProvider('');
      setElectricityServiceNumber('');
      queryClient.invalidateQueries({ queryKey: queryKeys.hubs.all });
      success('Electricity details removed from this hub.');
      setConfirmDeleteElectricity(false);
      setIsElectricityEditing(true);
    } catch (err: any) {
      error('Failed to delete electricity details: ' + (err.message || 'Error'));
    } finally {
      setDeletingElectricity(false);
    }
  };

  const handleConfirmDeleteWifiCard = async () => {
    if (!selectedGodown || wifiDeleteIndex === null) return;
    setDeletingWifiLine(true);
    try {
      const updated = broadbandList.filter((_, idx) => idx !== wifiDeleteIndex);
      await godownApi.patch(selectedGodown.id, { broadbandDetails: updated });
      setBroadbandList(updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.hubs.all });
      success('Broadband connection removed.');
      setWifiDeleteIndex(null);
      if (updated.length === 0) setIsWifiEditing(true);
    } catch (err: any) {
      error('Failed to remove broadband connection: ' + (err.message || 'Error'));
    } finally {
      setDeletingWifiLine(false);
    }
  };

  const handleUpdateBroadbandLine = (
    index: number,
    field: keyof BroadbandConnection,
    value: string
  ) => {
    setBroadbandList((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  // Handle "Add New" button on top left
  const handleAddNew = () => {
    if (activeTab === 'electricity') {
      setIsElectricityEditing(true);
    } else {
      handleAddBroadbandLine();
    }
  };

  const hasSavedElectricity = Boolean(selectedGodown?.electricityProvider || selectedGodown?.electricityServiceNumber);

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] leading-[38px] lg:text-[40px] lg:leading-[44px] font-light tracking-[-0.02em] text-text flex items-center gap-3">
            <Info className="w-7 h-7 text-accent shrink-0" aria-hidden="true" />
            <span>
              Facility <span className="font-normal">Information</span>
            </span>
          </h1>
          <p className="text-[14px] leading-[22px] text-muted mt-1">
            Search, filter, and configure facility electricity connections and WiFi networks across all hubs
          </p>
        </div>

        <Button
          variant="primary"
          onClick={handleAddNew}
          icon={<Plus className="w-4 h-4" aria-hidden="true" />}
        >
          Add New
        </Button>
      </div>

      {/* Pill Sub-Tabs: Electricity Information / WiFi Information */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => handleTabChange('electricity')}
          className={clsx(
            'flex items-center gap-2 h-10 px-4 rounded-pill text-[13px] leading-[18px] font-medium transition-all duration-150 ease-out active:scale-[0.97]',
            activeTab === 'electricity'
              ? 'bg-brand text-brand-contrast border border-border-ink shadow-sm'
              : 'bg-surface-glass hover:bg-surface-raised text-text border border-border-ink/70'
          )}
        >
          <Zap className="w-4 h-4" aria-hidden="true" />
          <span>Electricity Information</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('wifi')}
          className={clsx(
            'flex items-center gap-2 h-10 px-4 rounded-pill text-[13px] leading-[18px] font-medium transition-all duration-150 ease-out active:scale-[0.97]',
            activeTab === 'wifi'
              ? 'bg-brand text-brand-contrast border border-border-ink shadow-sm'
              : 'bg-surface-glass hover:bg-surface-raised text-text border border-border-ink/70'
          )}
        >
          <Wifi className="w-4 h-4" aria-hidden="true" />
          <span>WiFi Information</span>
        </button>
      </div>

      {/* TAB 1: ELECTRICITY INFORMATION */}
      {activeTab === 'electricity' && (
        <div className="space-y-6">
          <Card padded>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-pill bg-status-maint-bg text-status-maint flex items-center justify-center shrink-0">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-[18px] leading-[26px] font-medium text-text">
                      Search &amp; Filter Electricity Hubs
                    </h3>
                    <Badge variant="neutral" size="sm">
                      {filteredElecHubs.length} of {godowns.length} Hubs
                    </Badge>
                  </div>
                  <p className="text-[12px] text-muted mt-0.5">
                    Search and filter facilities by name, code, power provider, or service / USC connection number.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6 relative">
                <Search className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  type="search"
                  pill
                  placeholder="Search by hub name, code, city, provider, service number..."
                  value={elecSearchQuery}
                  onChange={(e) => setElecSearchQuery(e.target.value)}
                  className="pl-11"
                />
              </div>

              <div className="sm:col-span-3 relative">
                <Filter className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Select
                  value={elecStatusFilter}
                  onChange={(e) => setElecStatusFilter(e.target.value as any)}
                  className="pl-10"
                >
                  <option value="ALL">All Statuses ({godowns.length})</option>
                  <option value="CONFIGURED">Configured ({configuredElecCount})</option>
                  <option value="PENDING">Pending ({pendingElecCount})</option>
                </Select>
              </div>

              <div className="sm:col-span-3">
                <Select
                  value={selectedHubId}
                  onChange={(e) => setSelectedHubId(e.target.value)}
                >
                  {filteredElecHubs.map((g) => (
                    <option key={g.id} value={g.id}>
                      [{g.code || `Hub #${g.id}`}] {g.erpName || g.name}{g.city ? ` - ${g.city}` : ''}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </Card>

          {selectedGodown ? (
            <div>
              {!isElectricityEditing && hasSavedElectricity ? (
                <Card padded className="overflow-hidden relative">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/70 pb-4 mb-5">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-pill bg-status-maint-bg text-status-maint flex items-center justify-center shrink-0">
                        <Zap className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-[17px] leading-[24px] font-medium text-text">
                            {selectedGodown.erpName || selectedGodown.name} — Electricity Connection
                          </h4>
                          {selectedGodown.code && (
                            <Badge variant="dock" size="sm">
                              {selectedGodown.code}
                            </Badge>
                          )}
                          <Badge dot variant="active" size="sm">
                            Configured
                          </Badge>
                        </div>
                        <p className="text-[12px] text-muted mt-1">
                          Facility Location: <span className="font-medium text-text">{selectedGodown.city || selectedGodown.location || 'N/A'}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate(`/hubs/${selectedGodown.id}`)}
                        icon={<ExternalLink className="w-3.5 h-3.5" />}
                      >
                        View Hub
                      </Button>

                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => setIsElectricityEditing(true)}
                        icon={<Pencil className="w-3.5 h-3.5" />}
                      >
                        Edit Details
                      </Button>

                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setConfirmDeleteElectricity(true)}
                        icon={<Trash2 className="w-3.5 h-3.5" />}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Card variant="nested" className="p-4">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-muted block mb-1">
                        Electricity Service Provider
                      </span>
                      <p className="text-[18px] leading-[24px] font-medium text-text">
                        {selectedGodown.electricityProvider || 'Not Configured'}
                      </p>
                      <span className="text-[12px] text-muted mt-1 block">
                        Active Utility DISCOM / Power Company
                      </span>
                    </Card>

                    <Card variant="nested" className="p-4">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-muted block mb-1">
                        Electricity Service / USC Number
                      </span>
                      <p className="text-[18px] leading-[24px] font-mono font-medium text-text">
                        {selectedGodown.electricityServiceNumber || 'Not Configured'}
                      </p>
                      <span className="text-[12px] text-muted mt-1 block">
                        Consumer ID / Meter / Service Connection Number
                      </span>
                    </Card>
                  </div>
                </Card>
              ) : (
                <Card variant="form" padded>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/70 pb-4 mb-5">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-pill bg-status-maint-bg text-status-maint flex items-center justify-center shrink-0">
                        <Zap className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-[17px] leading-[24px] font-medium text-text flex items-center gap-2 flex-wrap">
                          <span>{selectedGodown.erpName || selectedGodown.name} — Configure Electricity</span>
                          {selectedGodown.code && <Badge variant="dock" size="sm">{selectedGodown.code}</Badge>}
                        </h4>
                        <p className="text-[12px] text-muted mt-0.5">
                          Configure power provider and consumer identification for this hub facility.
                        </p>
                      </div>
                    </div>

                    {hasSavedElectricity && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setIsElectricityEditing(false)}
                        icon={<X className="w-3.5 h-3.5" />}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>

                  <form onSubmit={handleSaveElectricity} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        label="Electricity Service Provider"
                        hint="e.g. TSSPDCL, APCPDCL, APSPDCL, BESCOM, Tata Power"
                      >
                        <Input
                          placeholder="e.g. APSPDCL"
                          value={electricityProvider}
                          onChange={(e) => setElectricityProvider(e.target.value)}
                        />
                      </FormField>

                      <FormField
                        label="Electricity Service / USC Number"
                        hint="Account / Meter / Consumer ID"
                      >
                        <Input
                          placeholder="e.g. 2310252123522"
                          value={electricityServiceNumber}
                          onChange={(e) => setElectricityServiceNumber(e.target.value)}
                        />
                      </FormField>
                    </div>

                    <div className="pt-4 border-t border-border/70 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[12px] text-muted">
                        Saved electricity details automatically sync to the Hub profile and reports.
                      </span>
                      <div className="flex items-center gap-2.5">
                        {hasSavedElectricity && (
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setIsElectricityEditing(false)}
                          >
                            Cancel
                          </Button>
                        )}
                        <Button
                          type="submit"
                          loading={savingElectricity}
                          icon={<Save className="w-4 h-4" />}
                        >
                          Save Electricity Details
                        </Button>
                      </div>
                    </div>
                  </form>
                </Card>
              )}
            </div>
          ) : (
            <Card className="p-10 text-center text-[13px] text-muted">
              {loading ? 'Loading hub facilities...' : 'No hub facilities found.'}
            </Card>
          )}
        </div>
      )}

      {/* TAB 2: WIFI / BROADBAND INFORMATION */}
      {activeTab === 'wifi' && (
        <div className="space-y-6">
          {selectedGodown && (
            <Card padded>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-pill bg-status-pending-bg text-status-pending flex items-center justify-center shrink-0">
                    <Wifi className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-[18px] leading-[26px] font-medium text-text">
                      WiFi &amp; Broadband Information by Hub
                    </h3>
                    <p className="text-[12px] text-muted mt-0.5">
                      Configure network providers, accounts, and plan details. Saved connections automatically sync to the Hub section.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] text-muted font-medium shrink-0">Select Hub:</span>
                    <Select
                      value={selectedHubId}
                      onChange={(e) => setSelectedHubId(e.target.value)}
                      className="min-w-[230px]"
                    >
                      {godowns.map((g) => (
                        <option key={g.id} value={g.id}>
                          [{g.code || `Hub #${g.id}`}] {g.erpName || g.name}{g.city ? ` - ${g.city}` : ''}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate(`/hubs/${selectedGodown.id}`)}
                    icon={<ExternalLink className="w-3.5 h-3.5" />}
                  >
                    View Hub
                  </Button>
                </div>
              </div>
            </Card>
          )}

          {selectedGodown ? (
            <div>
              {!isWifiEditing && broadbandList.length > 0 ? (
                <Card padded>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/70 pb-4 mb-5">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-pill bg-status-pending-bg text-status-pending flex items-center justify-center shrink-0">
                        <Wifi className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-[17px] leading-[24px] font-medium text-text">
                            {selectedGodown.erpName || selectedGodown.name} — Broadband Connections
                          </h4>
                          {selectedGodown.code && (
                            <Badge variant="dock" size="sm">
                              {selectedGodown.code}
                            </Badge>
                          )}
                          <Badge variant="neutral" size="sm">
                            {broadbandList.length} {broadbandList.length === 1 ? 'Connection' : 'Connections'}
                          </Badge>
                        </div>
                        <p className="text-[12px] text-muted mt-1">
                          Facility Location: <span className="font-medium text-text">{selectedGodown.city || selectedGodown.location || 'N/A'}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate(`/hubs/${selectedGodown.id}`)}
                        icon={<ExternalLink className="w-3.5 h-3.5" />}
                      >
                        View Hub
                      </Button>

                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={handleAddBroadbandLine}
                        icon={<PlusCircle className="w-3.5 h-3.5" />}
                      >
                        Add Connection
                      </Button>

                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => setIsWifiEditing(true)}
                        icon={<Pencil className="w-3.5 h-3.5" />}
                      >
                        Edit Details
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {broadbandList.map((bb, idx) => (
                      <Card
                        key={idx}
                        variant="nested"
                        className="p-4 space-y-2.5 text-[13px]"
                      >
                        <div className="flex items-center justify-between border-b border-border/60 pb-2.5 gap-2">
                          <span className="font-medium text-text flex items-center gap-1.5 min-w-0 truncate">
                            <Radio className="w-3.5 h-3.5 text-status-pending shrink-0" />
                            <span className="truncate">{bb.networkProvider || `Connection #${idx + 1}`}</span>
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Badge variant="dock" size="sm">Line #{idx + 1}</Badge>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              onClick={() => setWifiDeleteIndex(idx)}
                              icon={<Trash2 className="w-3.5 h-3.5" />}
                            >
                              Delete
                            </Button>
                          </div>
                        </div>

                        <div className="space-y-1.5 pt-1 text-[12px]">
                          <div className="flex justify-between">
                            <span className="text-muted">Account No:</span>
                            <span className="font-mono font-medium text-text">{bb.accountNumber || 'N/A'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted">Registered Mobile:</span>
                            <span className="font-medium text-text tabular-nums">{bb.registeredMobileNumber || 'N/A'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted">User ID:</span>
                            <span className="font-mono text-text">{bb.userId || 'N/A'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted">Plan End Date:</span>
                            <span className="font-medium text-accent tabular-nums">{bb.currentPlanEndDate || 'N/A'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted">Service Contact:</span>
                            <span className="font-medium text-text tabular-nums">{bb.serviceContactNumber || 'N/A'}</span>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </Card>
              ) : (
                <form onSubmit={handleSaveWifi} className="space-y-6">
                  <Card variant="form" padded>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/70 pb-4 mb-6">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-pill bg-status-pending-bg text-status-pending flex items-center justify-center shrink-0">
                          <Wifi className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-[18px] leading-[26px] font-medium text-text">
                            Configure Broadband Connections ({broadbandList.length})
                          </h3>
                          <p className="text-[12px] text-muted mt-0.5">
                            Add and configure lines for {selectedGodown.erpName || selectedGodown.name}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={handleAddBroadbandLine}
                          icon={<PlusCircle className="w-3.5 h-3.5" />}
                        >
                          Add Connection
                        </Button>

                        {broadbandList.length > 0 && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setIsWifiEditing(false)}
                          >
                            Cancel
                          </Button>
                        )}

                        <Button
                          type="submit"
                          size="sm"
                          loading={savingWifi}
                          icon={<Save className="w-4 h-4" />}
                        >
                          Save WiFi Details
                        </Button>
                      </div>
                    </div>

                    {broadbandList.length === 0 ? (
                      <div className="py-12 text-center border-2 border-dashed border-border rounded-lg bg-surface-raised">
                        <Radio className="w-8 h-8 text-muted mx-auto mb-2" />
                        <p className="text-[14px] font-medium text-text">
                          No WiFi or broadband connections configured for this hub yet.
                        </p>
                        <p className="text-[12px] text-muted mt-1 mb-4">
                          Add network provider credentials, account numbers, and plan expiry dates.
                        </p>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={handleAddBroadbandLine}
                          icon={<Plus className="w-3.5 h-3.5" />}
                        >
                          Add First Broadband Connection
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-5">
                        {broadbandList.map((bb, idx) => (
                          <Card
                            key={idx}
                            variant="nested"
                            className="p-5 relative"
                          >
                            <div className="flex items-center justify-between mb-4 border-b border-border/60 pb-3">
                              <span className="font-medium text-[14px] text-text flex items-center gap-2">
                                <Radio className="w-4 h-4 text-status-pending" />
                                <span>Connection #{idx + 1}</span>
                              </span>

                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() => handleRemoveBroadbandLine(idx)}
                                icon={<Trash2 className="w-3.5 h-3.5" />}
                              >
                                Remove
                              </Button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                              <FormField label="Network Provider">
                                <div className="space-y-2">
                                  <Select
                                    value={
                                      NETWORK_PROVIDER_OPTIONS.includes(bb.networkProvider as any)
                                        ? bb.networkProvider
                                        : bb.networkProvider
                                          ? 'CUSTOM'
                                          : ''
                                    }
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      if (val === 'CUSTOM') {
                                        handleUpdateBroadbandLine(
                                          idx,
                                          'networkProvider',
                                          NETWORK_PROVIDER_OPTIONS.includes(bb.networkProvider as any)
                                            ? ''
                                            : bb.networkProvider || 'Custom ISP'
                                        );
                                      } else {
                                        handleUpdateBroadbandLine(idx, 'networkProvider', val);
                                      }
                                    }}
                                  >
                                    <option value="">-- Select Network Provider --</option>
                                    {NETWORK_PROVIDER_OPTIONS.map((provider) => (
                                      <option key={provider} value={provider}>
                                        {provider}
                                      </option>
                                    ))}
                                    <option value="CUSTOM">Other / Custom ISP</option>
                                  </Select>
                                  {bb.networkProvider !== '' &&
                                    !NETWORK_PROVIDER_OPTIONS.includes(bb.networkProvider as any) && (
                                      <Input
                                        placeholder="Enter custom network provider"
                                        value={bb.networkProvider}
                                        onChange={(e) =>
                                          handleUpdateBroadbandLine(idx, 'networkProvider', e.target.value)
                                        }
                                      />
                                    )}
                                </div>
                              </FormField>

                              <FormField label="Account Number / Consumer ID">
                                <Input
                                  placeholder="e.g. 104928374"
                                  value={bb.accountNumber}
                                  onChange={(e) => handleUpdateBroadbandLine(idx, 'accountNumber', e.target.value)}
                                />
                              </FormField>

                              <FormField label="Registered Mobile Number">
                                <Input
                                  placeholder="e.g. 9876543210"
                                  value={bb.registeredMobileNumber}
                                  onChange={(e) => handleUpdateBroadbandLine(idx, 'registeredMobileNumber', e.target.value)}
                                />
                              </FormField>

                              <FormField label="User ID / Login ID">
                                <Input
                                  placeholder="e.g. act_kondapalli_01"
                                  value={bb.userId}
                                  onChange={(e) => handleUpdateBroadbandLine(idx, 'userId', e.target.value)}
                                />
                              </FormField>

                              <FormField label="Current Plan End Date">
                                <DatePickerField
                                  compact
                                  value={bb.currentPlanEndDate || ''}
                                  onChange={(val) => handleUpdateBroadbandLine(idx, 'currentPlanEndDate', val)}
                                  placeholder="Select plan end date"
                                />
                              </FormField>

                              <FormField label="Service / Support Contact">
                                <Input
                                  placeholder="e.g. 1800-XXX-XXXX"
                                  value={bb.serviceContactNumber}
                                  onChange={(e) => handleUpdateBroadbandLine(idx, 'serviceContactNumber', e.target.value)}
                                />
                              </FormField>
                            </div>
                          </Card>
                        ))}

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={handleAddBroadbandLine}
                            icon={<PlusCircle className="w-3.5 h-3.5" />}
                          >
                            Add Another Connection
                          </Button>

                          <Button
                            type="submit"
                            loading={savingWifi}
                            icon={<Save className="w-4 h-4" />}
                          >
                            Save WiFi Details
                          </Button>
                        </div>
                      </div>
                    )}
                  </Card>
                </form>
              )}
            </div>
          ) : (
            <Card className="p-10 text-center text-[13px] text-muted">
              {loading ? 'Loading hub facilities...' : 'No hub facilities found.'}
            </Card>
          )}
        </div>
      )}
      {/* Delete Confirmations for Electricity & WiFi Cards */}
      <ConfirmDialog
        isOpen={confirmDeleteElectricity}
        onClose={() => !deletingElectricity && setConfirmDeleteElectricity(false)}
        title="Delete Electricity Connection?"
        description={`Clear saved electricity provider and USC number for ${selectedGodown?.erpName || selectedGodown?.name || 'this hub'}?`}
        variant="destructive"
        confirmLabel="Delete Connection"
        loading={deletingElectricity}
        onConfirm={handleDeleteElectricityCard}
      />

      <ConfirmDialog
        isOpen={wifiDeleteIndex !== null}
        onClose={() => !deletingWifiLine && setWifiDeleteIndex(null)}
        title="Delete Broadband Connection?"
        description={
          wifiDeleteIndex !== null && broadbandList[wifiDeleteIndex]
            ? `Remove ${broadbandList[wifiDeleteIndex].networkProvider || `Line #${wifiDeleteIndex + 1}`} from ${selectedGodown?.erpName || selectedGodown?.name || 'this hub'}?`
            : ''
        }
        variant="destructive"
        confirmLabel="Delete Connection"
        loading={deletingWifiLine}
        onConfirm={handleConfirmDeleteWifiCard}
      />
    </div>
  );
};
