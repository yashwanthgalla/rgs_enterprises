import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../api/queryKeys';
import { STALE_TIMES } from '../api/queryClient';
import { PageSkeleton } from '../components/ui/Skeleton';
import {
  ArrowLeft,
  Warehouse,
  MapPin,
  IndianRupee,
  Users,
  Wrench,
  Phone,
  Calendar,
  Building,
  ExternalLink,
  Wifi,
  Video,
  FileCheck2,
  Zap,
  UserCheck,
  Eye,
  EyeOff,
  Copy,
  Check,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AdminPasswordModal } from '../components/common/AdminPasswordModal';
import {
  godownApi,
  assetApi,
  employeeApi,
} from '../services/api';

export const GodownDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { formatCurrency } = useSettings();
  const { success, error } = useToast();

  const [activeTab, setActiveTab] = useState<'overview' | 'assets' | 'staff'>('overview');

  // TanStack Query: Independent tab and detail fetching with 5m cache
  const { data: godown, isLoading: isGodownLoading } = useQuery({
    queryKey: queryKeys.hubs.detail(id || ''),
    queryFn: () => godownApi.getById(id!),
    enabled: Boolean(id),
    staleTime: STALE_TIMES.STANDARD,
  });

  const { data: assets = [] } = useQuery({
    queryKey: queryKeys.assets.byHub(id || ''),
    queryFn: async () => {
      const res: any = await assetApi.getByGodown(id!);
      return Array.isArray(res) ? res : res?.content || [];
    },
    enabled: Boolean(id),
    staleTime: STALE_TIMES.STANDARD,
  });

  const { data: staffList = [] } = useQuery({
    queryKey: queryKeys.staff.byHub(id || ''),
    queryFn: async () => {
      const res: any = await employeeApi.getByGodown(id!);
      return Array.isArray(res) ? res : res?.content || [];
    },
    enabled: Boolean(id),
    staleTime: STALE_TIMES.STANDARD,
  });

  const loading = isGodownLoading && !godown;

  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [showCctvPassword, setShowCctvPassword] = useState(false);
  const [revealedCctvPassword, setRevealedCctvPassword] = useState<string | null>(null);
  const [verifyingAction, setVerifyingAction] = useState<'view' | 'copy' | null>(null);
  const [copiedCctv, setCopiedCctv] = useState(false);

  const handleCopyPassword = (pwd: string) => {
    navigator.clipboard.writeText(pwd);
    setCopiedCctv(true);
    success('CCTV password copied to clipboard');
    setTimeout(() => setCopiedCctv(false), 2000);
  };

  const handlePasswordAction = (action: 'view' | 'copy') => {
    if (!isAdmin) {
      error('Access restricted: Only Administrators can view or copy CCTV credentials.');
      return;
    }

    if (revealedCctvPassword !== null) {
      if (action === 'view') {
        setShowCctvPassword((prev) => !prev);
      } else {
        handleCopyPassword(revealedCctvPassword);
      }
      return;
    }

    setVerifyingAction(action);
  };

  const handleAdminVerify = async (adminPassword: string): Promise<boolean> => {
    if (!id) return false;
    try {
      const res: any = await godownApi.revealCctvPassword(id, adminPassword);
      const plainPassword = res?.cctvPassword || '';
      setRevealedCctvPassword(plainPassword);

      if (verifyingAction === 'view') {
        setShowCctvPassword(true);
      } else {
        handleCopyPassword(plainPassword);
      }
      return true;
    } catch (err: any) {
      throw new Error(err.message || 'Incorrect administrator password.');
    }
  };

  if (loading || !godown) {
    return (
      <div className="space-y-6">
        <PageSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Bar with Back Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/hubs')}
            icon={<ArrowLeft className="w-4 h-4" />}
          >
            All Hubs
          </Button>
          <div className="h-5 w-px bg-border hidden sm:block" />
          <h1 className="text-[28px] leading-[34px] font-light tracking-[-0.015em] text-text">
            {godown.erpName || godown.name}
          </h1>
          {godown.code && (
            <Badge variant="dock" size="sm" className="font-mono tracking-wider">
              {godown.code}
            </Badge>
          )}
          {godown.hubModel && (
            <Badge variant="neutral" size="sm">
              Model: {godown.hubModel}
            </Badge>
          )}
          <Badge
            dot
            variant={
              godown.hubStatus === 'ACTIVE' || godown.status === 'ACTIVE'
                ? 'active'
                : godown.hubStatus === 'UNDER_MAINTENANCE' || godown.status === 'MAINTENANCE'
                ? 'maint'
                : 'neutral'
            }
            size="sm"
          >
            {godown.hubStatus || godown.status}
          </Badge>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/finance/rent')}
            icon={<IndianRupee className="w-3.5 h-3.5" />}
          >
            Finance Rent
          </Button>
        </div>
      </div>

      {/* Facility Header Cream Card */}
      <Card padded>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div>
            <span className="text-[12px] text-muted uppercase tracking-wider font-medium">Hub Facility</span>
            <p className="text-[16px] font-medium text-text mt-1.5 flex items-center gap-2">
              <Warehouse className="w-4 h-4 text-accent shrink-0" />
              <span className="truncate">{godown.erpName || godown.name}</span>
            </p>
            <p className="text-[12px] text-muted mt-1 truncate">
              {godown.locationAddress || godown.address || godown.location}
            </p>
          </div>

          <div>
            <span className="text-[12px] text-muted uppercase tracking-wider font-medium">Total Capacity</span>
            <p className="text-[22px] leading-[28px] font-light text-text tabular-nums mt-1">
              {(godown.totalCapacity || godown.capacitySqFt || 0).toLocaleString('en-IN')}
              <span className="text-[12px] font-normal text-muted ml-1">sq.ft</span>
            </p>
            {godown.hubModel && (
              <span className="inline-block mt-1.5 text-[11px] font-medium text-accent bg-accent-soft px-2.5 py-0.5 rounded-pill">
                Model: {godown.hubModel}
              </span>
            )}
          </div>

          <div>
            <span className="text-[12px] text-muted uppercase tracking-wider font-medium">Current Tenant</span>
            <p className="text-[16px] font-medium text-text mt-1.5">
              {godown.currentTenant || <span className="italic text-faint font-normal">Vacant</span>}
            </p>
            {godown.hubPocName && (
              <p className="text-[12px] text-muted mt-1 flex items-center gap-1 truncate">
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span>POC: {godown.hubPocName} {godown.hubPocContact ? `(${godown.hubPocContact})` : ''}</span>
              </p>
            )}
          </div>

          <div>
            <span className="text-[12px] text-muted uppercase tracking-wider font-medium">Monthly Rent</span>
            <p className="text-[24px] leading-[30px] font-light text-text tabular-nums mt-1">
              {formatCurrency(godown.monthlyRent || 0)}
              <span className="text-[12px] font-normal text-muted"> / mo</span>
            </p>
            {godown.googleLocation && (
              <a
                href={godown.googleLocation}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:underline mt-1.5"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Open Google Location</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      </Card>

      {/* Pill Tab Navigation */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'overview', label: 'Overview', icon: Warehouse },
          { key: 'assets', label: `Equipment (${assets.length})`, icon: Wrench },
          { key: 'staff', label: `Staff (${staffList.length})`, icon: Users },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key as any)}
              className={`h-10 px-4 rounded-pill inline-flex items-center gap-2 text-[13px] font-medium transition-all duration-150 ease-out active:scale-[0.97] whitespace-nowrap ${
                isActive
                  ? 'bg-brand text-brand-contrast shadow-sm'
                  : 'bg-surface-glass hover:bg-surface-raised text-text border border-border/60'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content Panes */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Row 1: Hub Info, Lease & Operations, Financial Information */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Section 1: Hub Information */}
            <Card padded>
              <h3 className="text-[18px] leading-[26px] font-medium mb-4 flex items-center gap-2 text-text">
                <Building className="w-4 h-4 text-accent" />
                <span>Hub Information</span>
              </h3>
              <div className="space-y-2.5 text-[13px]">
                <div className="flex justify-between py-1.5 border-b border-border/60">
                  <span className="text-muted">ERP Name:</span>
                  <span className="font-medium text-text">{godown.erpName || godown.name}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/60">
                  <span className="text-muted">Hub Model:</span>
                  <span className="font-medium text-text">{godown.hubModel || 'N/A'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/60">
                  <span className="text-muted">Hub Status:</span>
                  <Badge variant={godown.hubStatus === 'ACTIVE' || godown.status === 'ACTIVE' ? 'active' : 'neutral'} size="sm">
                    {godown.hubStatus || godown.status}
                  </Badge>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/60">
                  <span className="text-muted">Total Capacity:</span>
                  <span className="font-medium text-text tabular-nums">{(godown.totalCapacity || godown.capacitySqFt || 0).toLocaleString('en-IN')} sq.ft</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/60">
                  <span className="text-muted">Current Tenant:</span>
                  <span className="font-medium text-accent">{godown.currentTenant || 'N/A'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/60">
                  <span className="text-muted">Hub POC Name:</span>
                  <span className="font-medium text-text">{godown.hubPocName || 'N/A'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border/60">
                  <span className="text-muted">Hub POC Contact:</span>
                  <span className="font-medium text-text tabular-nums">{godown.hubPocContact || 'N/A'}</span>
                </div>
                {godown.googleLocation && (
                  <div className="flex justify-between py-1.5 border-b border-border/60">
                    <span className="text-muted">Google Location:</span>
                    <a
                      href={godown.googleLocation}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-accent hover:underline flex items-center gap-1 font-medium"
                    >
                      <span>View Map</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
                <div className="pt-2">
                  <span className="text-muted block mb-1.5">Location Address:</span>
                  <p className="text-text leading-relaxed bg-surface-raised border border-border/60 p-3 rounded-lg">
                    {godown.locationAddress || godown.address || 'N/A'}
                  </p>
                </div>
              </div>
            </Card>

            {/* Section 2 & 3: Lease & Operations Information */}
            <div className="space-y-6">
              {/* Lease Information */}
              <Card padded>
                <h3 className="text-[18px] leading-[26px] font-medium mb-4 flex items-center gap-2 text-text">
                  <Calendar className="w-4 h-4 text-accent" />
                  <span>Lease Information</span>
                </h3>
                <div className="space-y-2.5 text-[13px]">
                  <div className="flex justify-between py-1.5 border-b border-border/60">
                    <span className="text-muted">Lease Start Date:</span>
                    <span className="font-medium text-text tabular-nums">{godown.leaseStartDate || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-border/60">
                    <span className="text-muted">Lease End Date:</span>
                    <span className="font-medium text-text tabular-nums">{godown.leaseEndDate || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-border/60">
                    <span className="text-muted">Total Duration:</span>
                    <span className="font-medium text-accent tabular-nums">
                      {godown.leaseDurationMonths ? `${godown.leaseDurationMonths} Months` : 'N/A'}
                    </span>
                  </div>
                </div>
              </Card>

              {/* Operations Information */}
              <Card padded>
                <h3 className="text-[18px] leading-[26px] font-medium mb-4 flex items-center gap-2 text-text">
                  <UserCheck className="w-4 h-4 text-status-active" />
                  <span>Operations Information</span>
                </h3>
                <div className="space-y-2.5 text-[13px]">
                  <div className="flex justify-between py-1.5 border-b border-border/60">
                    <span className="text-muted">Operations POC:</span>
                    <span className="font-medium text-text">{godown.operationsPocName || godown.opsPocName || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-border/60">
                    <span className="text-muted">POC Mobile:</span>
                    <span className="font-medium text-text tabular-nums">{godown.operationsPocMobile || godown.opsPocMobile || 'N/A'}</span>
                  </div>
                </div>
              </Card>
            </div>

            {/* Section 8: Financial Information */}
            <Card padded>
              <h3 className="text-[18px] leading-[26px] font-medium mb-4 flex items-center gap-2 text-text">
                <IndianRupee className="w-4 h-4 text-accent" aria-hidden="true" />
                <span>Financial Information</span>
              </h3>
              <div className="space-y-3 text-[13px]">
                <Card variant="nested" className="p-3.5">
                  <span className="text-muted block text-[12px]">Monthly Rent</span>
                  <span className="text-[22px] leading-[28px] font-normal text-text tabular-nums mt-0.5 block">
                    {formatCurrency(godown.monthlyRent || 0)}
                  </span>
                </Card>
                <Card variant="nested" className="p-3.5">
                  <span className="text-muted block text-[12px]">Total Setup Cost</span>
                  <span className="text-[18px] leading-[24px] font-medium text-text tabular-nums mt-0.5 block">
                    {formatCurrency(godown.totalSetupCost || 0)}
                  </span>
                </Card>
                <Card variant="nested" className="p-3.5">
                  <span className="text-muted block text-[12px]">Refundable Advance (Deposit)</span>
                  <span className="text-[18px] leading-[24px] font-medium text-text tabular-nums mt-0.5 block">
                    {formatCurrency(godown.refundableAdvance || godown.securityAdvance || 0)}
                  </span>
                </Card>
              </div>
            </Card>
          </div>

          {/* Row 2: CCTV Credentials, Licences, Electricity & Lease Contact */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Section 5: CCTV Details */}
            <Card padded>
              <h3 className="text-[18px] leading-[26px] font-medium mb-4 flex items-center gap-2 text-text">
                <Video className="w-4 h-4 text-accent" aria-hidden="true" />
                <span>CCTV Access Details</span>
              </h3>
              <div className="space-y-3 text-[13px]">
                <div className="flex justify-between items-center py-1.5 border-b border-border/60">
                  <span className="text-muted">Username:</span>
                  <span className="font-mono font-medium text-text">{godown.cctvUsername || 'N/A'}</span>
                </div>
                <div className="py-1.5 border-b border-border/60 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-muted block">Password:</span>
                    {!isAdmin && (
                      <Badge variant="maint" size="sm">Admin Only</Badge>
                    )}
                  </div>
                  <div className="flex items-center justify-between bg-surface-raised border border-border/60 px-3 py-2 rounded-[14px] font-mono text-[13px]">
                    <span>
                      {showCctvPassword
                        ? revealedCctvPassword || godown.cctvPassword || 'None'
                        : godown.cctvPassword ? '••••••••••••' : 'None'}
                    </span>
                    {godown.cctvPassword && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handlePasswordAction('view')}
                          className="w-7 h-7 rounded-pill inline-flex items-center justify-center text-muted hover:text-text hover:bg-surface-sunken transition-colors"
                          title={
                            !isAdmin
                              ? 'Protected: Only Administrators can view passwords'
                              : showCctvPassword
                              ? 'Hide password'
                              : 'Verify Admin Password to View'
                          }
                        >
                          {!isAdmin ? (
                            <EyeOff className="w-3.5 h-3.5 opacity-50" />
                          ) : showCctvPassword ? (
                            <EyeOff className="w-3.5 h-3.5 text-brand" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePasswordAction('copy')}
                          className="w-7 h-7 rounded-pill inline-flex items-center justify-center text-muted hover:text-text hover:bg-surface-sunken transition-colors"
                          title={
                            !isAdmin
                              ? 'Protected: Only Administrators can copy passwords'
                              : 'Verify Admin Password to Copy'
                          }
                        >
                          {copiedCctv ? <Check className="w-3.5 h-3.5 text-status-active" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <div className="py-1">
                  <span className="text-muted block mb-1">Access URL / IP:</span>
                  {godown.cctvAccessUrl ? (
                    <a
                      href={godown.cctvAccessUrl.startsWith('http') ? godown.cctvAccessUrl : `http://${godown.cctvAccessUrl}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-accent hover:underline flex items-center gap-1 break-all font-mono text-[12px]"
                    >
                      <span className="truncate">{godown.cctvAccessUrl}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ) : (
                    <span className="text-faint italic">N/A</span>
                  )}
                </div>
              </div>
            </Card>

            {/* Section 6 & 7: Licences & Compliance */}
            <Card padded>
              <h3 className="text-[18px] leading-[26px] font-medium mb-4 flex items-center gap-2 text-text">
                <FileCheck2 className="w-4 h-4 text-accent" />
                <span>Licences & Compliance</span>
              </h3>
              <div className="space-y-3.5 text-[13px]">
                <Card variant="nested" className="p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-text">Labour Licence</span>
                    <Badge variant={godown.hasLabourLicence ? 'active' : 'neutral'} size="sm">
                      {godown.hasLabourLicence ? 'Available' : 'Not Available'}
                    </Badge>
                  </div>
                  {godown.hasLabourLicence && (
                    <div className="text-[12px] text-muted pt-1.5 flex justify-between border-t border-border/60 tabular-nums">
                      <span>Valid: {godown.labourLicenceStartDate || 'N/A'}</span>
                      <span className="font-medium text-accent">Exp: {godown.labourLicenceExpiryDate || 'N/A'}</span>
                    </div>
                  )}
                </Card>

                <Card variant="nested" className="p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-text">Trade Licence</span>
                    <Badge variant={godown.hasTradeLicence ? 'active' : 'neutral'} size="sm">
                      {godown.hasTradeLicence ? 'Available' : 'Not Available'}
                    </Badge>
                  </div>
                  {godown.hasTradeLicence && (
                    <div className="text-[12px] text-muted pt-1.5 flex justify-between border-t border-border/60 tabular-nums">
                      <span>Valid: {godown.tradeLicenceStartDate || 'N/A'}</span>
                      <span className="font-medium text-accent">Exp: {godown.tradeLicenceExpiryDate || 'N/A'}</span>
                    </div>
                  )}
                </Card>
              </div>
            </Card>

            {/* Section 9 & 10: Electricity & Lease Contact */}
            <div className="space-y-6">
              <Card padded>
                <h3 className="text-[18px] leading-[26px] font-medium mb-4 flex items-center gap-2 text-text">
                  <Zap className="w-4 h-4 text-status-maint" />
                  <span>Electricity Information</span>
                </h3>
                <div className="space-y-2.5 text-[13px]">
                  <div className="flex justify-between py-1.5 border-b border-border/60">
                    <span className="text-muted">Provider:</span>
                    <span className="font-medium text-text">{godown.electricityProvider || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-border/60">
                    <span className="text-muted">Service Number:</span>
                    <span className="font-mono font-medium text-text">{godown.electricityServiceNumber || 'N/A'}</span>
                  </div>
                </div>
              </Card>

              <Card padded>
                <h3 className="text-[18px] leading-[26px] font-medium mb-4 flex items-center gap-2 text-text">
                  <Phone className="w-4 h-4 text-accent" />
                  <span>Lease Contact & Owner</span>
                </h3>
                <div className="space-y-2.5 text-[13px]">
                  <div className="flex justify-between py-1.5 border-b border-border/60">
                    <span className="text-muted">Contact Person:</span>
                    <span className="font-medium text-text">{godown.leaseContactName || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-border/60">
                    <span className="text-muted">Contact Mobile:</span>
                    <span className="font-medium text-text tabular-nums">{godown.leaseContactMobile || 'N/A'}</span>
                  </div>
                  <div className="pt-2">
                    <span className="text-muted block mb-1.5">Owner Address:</span>
                    <p className="text-text bg-surface-raised border border-border/60 p-3 rounded-lg">
                      {godown.ownerAddress || 'N/A'}
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          </div>

          {/* Row 3: Broadband Details */}
          <Card padded>
            <h3 className="text-[18px] leading-[26px] font-medium mb-4 flex items-center gap-2 text-text">
              <Wifi className="w-4 h-4 text-status-pending" />
              <span>Broadband Connections ({Array.isArray(godown.broadbandDetails) ? godown.broadbandDetails.length : 0})</span>
            </h3>

            {!Array.isArray(godown.broadbandDetails) || godown.broadbandDetails.length === 0 ? (
              <div className="py-6 text-center text-[13px] text-muted">
                No broadband connections configured for this facility.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {godown.broadbandDetails.map((bb, idx) => (
                  <Card
                    key={idx}
                    variant="nested"
                    className="p-4 space-y-2.5 text-[13px]"
                  >
                    <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                      <span className="font-medium text-text flex items-center gap-1.5">
                        <Wifi className="w-3.5 h-3.5 text-status-pending" />
                        {bb.networkProvider || `Connection #${idx + 1}`}
                      </span>
                      <Badge variant="dock" size="sm">Line #{idx + 1}</Badge>
                    </div>

                    <div className="space-y-1.5 pt-1 text-[12px]">
                      <div className="flex justify-between">
                        <span className="text-muted">Account No:</span>
                        <span className="font-mono font-medium text-text">{bb.accountNumber || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted">Registered Mobile:</span>
                        <span className="font-medium text-text tabular-nums">{bb.registeredMobileNumber || bb.registeredMobile || 'N/A'}</span>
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
            )}
          </Card>
        </div>
      )}

      {activeTab === 'assets' && (
        <Card padded>
          <h3 className="text-[18px] leading-[26px] font-medium mb-4 text-text">Equipment & Assets Registered</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {assets.length === 0 ? (
              <div className="col-span-full py-8 text-center text-[13px] text-muted">
                No equipment registered for this godown.
              </div>
            ) : (
              assets.map((a) => (
                <Card key={a.id} variant="nested" className="p-4 text-[13px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[14px] text-text truncate">{a.name}</span>
                    <Badge dot variant={a.status === 'OPERATIONAL' ? 'active' : 'maint'} size="sm">
                      {a.status}
                    </Badge>
                  </div>
                  <p className="text-muted mt-1.5">
                    Category:{' '}
                    {a.category === 'ELECTRICAL' || a.category === 'LIGHTING'
                      ? 'Electrical Equipment'
                      : a.category === 'IT_HARDWARE'
                        ? 'IT (Computer, Printer, Scanner, CCM)'
                        : a.category}
                  </p>
                  {a.serialNumber && <p className="text-muted font-mono text-[12px] mt-0.5">S/N: {a.serialNumber}</p>}
                </Card>
              ))
            )}
          </div>
        </Card>
      )}

      {activeTab === 'staff' && (
        <Card padded>
          <h3 className="text-[18px] leading-[26px] font-medium mb-4 text-text">Assigned Personnel</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {staffList.length === 0 ? (
              <div className="col-span-full py-8 text-center text-[13px] text-muted">
                No staff members currently assigned to this godown.
              </div>
            ) : (
              staffList.map((s) => (
                <Card key={s.id} variant="nested" className="p-4 text-[13px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[14px] text-text truncate">{s.fullName}</span>
                    <Badge dot variant={s.status === 'ACTIVE' ? 'active' : 'neutral'} size="sm">
                      {s.status}
                    </Badge>
                  </div>
                  <p className="text-muted mt-1.5">Designation: {s.role}</p>
                  <p className="text-muted tabular-nums">Phone: {s.phoneNumber}</p>
                  <p className="font-medium text-text tabular-nums mt-1.5">Salary: {formatCurrency(s.monthlySalary)}</p>
                </Card>
              ))
            )}
          </div>
        </Card>
      )}

      {/* Admin Verification Modal for Viewing / Copying CCTV Password */}
      <AdminPasswordModal
        isOpen={Boolean(verifyingAction)}
        onClose={() => setVerifyingAction(null)}
        onConfirm={handleAdminVerify}
        title="Administrator Verification Required"
        description={`Enter your administrator account password to access protected CCTV credentials for ${godown?.erpName || godown?.name || 'this facility'}.`}
        actionLabel={verifyingAction === 'copy' ? 'Verify & Copy' : 'Verify & Reveal'}
      />
    </div>
  );
};
