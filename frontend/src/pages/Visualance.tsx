import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Video,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  Eye,
  EyeOff,
  Copy,
  Check,
  Search,
  RefreshCw,
  Edit,
  Warehouse,
  Lock,
  Globe,
  User,
  ArrowRight,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { FormField, Input } from '../components/ui/Input';
import { CardSkeleton } from '../components/ui/Skeleton';
import { AdminPasswordModal } from '../components/common/AdminPasswordModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { godownApi } from '../services/api';
import { Godown } from '../types';

export const Visualance: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { success, error } = useToast();
  const isAdmin = user?.role === 'ADMIN';

  const [godowns, setGodowns] = useState<Godown[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CONFIGURED' | 'PENDING'>('ALL');

  // Track visible passwords by hub ID
  const [visiblePasswords, setVisiblePasswords] = useState<Record<number, boolean>>({});
  // Track revealed decrypted passwords: { [hubId: number]: string }
  const [revealedPasswords, setRevealedPasswords] = useState<Record<number, string>>({});
  // Track copied states: { [key: string]: boolean } (e.g. 'pwd-12', 'url-12')
  const [copiedKeys, setCopiedKeys] = useState<Record<string, boolean>>({});

  // Admin Verification Modal State
  const [verifyingHub, setVerifyingHub] = useState<{ hub: Godown; action: 'view' | 'copy' } | null>(null);

  // Edit Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingHub, setEditingHub] = useState<Godown | null>(null);
  const [editForm, setEditForm] = useState({
    cctvAccessUrl: '',
    cctvUsername: '',
    cctvPassword: '',
  });
  const [saving, setSaving] = useState(false);
  const [showEditPassword, setShowEditPassword] = useState(false);

  const fetchGodowns = useCallback(async (skipCache = false) => {
    setLoading(true);
    try {
      const res: any = await godownApi.getAll(0, 100, skipCache);
      const data = Array.isArray(res) ? res : res?.content || [];
      setGodowns(data);
    } catch (err: any) {
      error('Failed to load CCTV hub records: ' + (err.message || 'Unknown error'));
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    void fetchGodowns();
  }, [fetchGodowns]);

  const handleCopy = (text: string, key: string, label: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKeys((prev) => ({ ...prev, [key]: true }));
    success(`${label} copied to clipboard`);
    setTimeout(() => {
      setCopiedKeys((prev) => ({ ...prev, [key]: false }));
    }, 2000);
  };

  const handlePasswordAction = (hub: Godown, action: 'view' | 'copy') => {
    if (!isAdmin) {
      error('Access restricted: Only Administrators can view or copy CCTV credentials.');
      return;
    }

    // If already verified and revealed in this session
    if (revealedPasswords[hub.id] !== undefined) {
      if (action === 'view') {
        setVisiblePasswords((prev) => ({ ...prev, [hub.id]: !prev[hub.id] }));
      } else {
        handleCopy(revealedPasswords[hub.id], `pwd-${hub.id}`, 'CCTV Password');
      }
      return;
    }

    // Require administrator password verification
    setVerifyingHub({ hub, action });
  };

  const handleAdminVerify = async (adminPassword: string): Promise<boolean> => {
    if (!verifyingHub) return false;
    try {
      const res: any = await godownApi.revealCctvPassword(verifyingHub.hub.id, adminPassword);
      const plainPassword = res?.cctvPassword || '';
      setRevealedPasswords((prev) => ({ ...prev, [verifyingHub.hub.id]: plainPassword }));

      if (verifyingHub.action === 'view') {
        setVisiblePasswords((prev) => ({ ...prev, [verifyingHub.hub.id]: true }));
      } else {
        handleCopy(plainPassword, `pwd-${verifyingHub.hub.id}`, 'CCTV Password');
      }
      return true;
    } catch (err: any) {
      throw new Error(err.message || 'Incorrect administrator password.');
    }
  };

  const openEditModal = (hub: Godown) => {
    setEditingHub(hub);
    setEditForm({
      cctvAccessUrl: hub.cctvAccessUrl || '',
      cctvUsername: hub.cctvUsername || '',
      cctvPassword: hub.cctvPassword || '',
    });
    setShowEditPassword(false);
    setIsEditModalOpen(true);
  };

  const handleSaveCctv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHub) return;

    setSaving(true);
    try {
      const trimmedPassword = editForm.cctvPassword.trim();
      await godownApi.patch(editingHub.id, {
        cctvAccessUrl: editForm.cctvAccessUrl.trim() || null,
        cctvUsername: editForm.cctvUsername.trim() || null,
        ...(trimmedPassword !== '••••••••••••' ? { cctvPassword: trimmedPassword || null } : {}),
      });

      success(`CCTV details updated for ${editingHub.erpName || editingHub.name}`);
      setIsEditModalOpen(false);
      // Refresh list
      fetchGodowns(true);
    } catch (err: any) {
      error('Failed to update CCTV details: ' + (err.message || 'Unknown error'));
    } finally {
      setSaving(false);
    }
  };

  // Filtered list
  const filteredHubs = useMemo(() => {
    return godowns.filter((g) => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        (g.name && g.name.toLowerCase().includes(q)) ||
        (g.erpName && g.erpName.toLowerCase().includes(q)) ||
        (g.code && g.code.toLowerCase().includes(q)) ||
        (g.city && g.city.toLowerCase().includes(q)) ||
        (g.location && g.location.toLowerCase().includes(q)) ||
        (g.cctvUsername && g.cctvUsername.toLowerCase().includes(q)) ||
        (g.cctvAccessUrl && g.cctvAccessUrl.toLowerCase().includes(q));

      const isConfigured = Boolean(g.cctvAccessUrl || g.cctvUsername || g.cctvPassword);

      if (statusFilter === 'CONFIGURED') {
        return matchSearch && isConfigured;
      }
      if (statusFilter === 'PENDING') {
        return matchSearch && !isConfigured;
      }
      return matchSearch;
    });
  }, [godowns, searchQuery, statusFilter]);

  // Summary Metrics
  const totalHubs = godowns.length;
  const configuredCount = godowns.filter((g) => g.cctvAccessUrl || g.cctvUsername || g.cctvPassword).length;
  const pendingCount = totalHubs - configuredCount;
  const liveUrlCount = godowns.filter((g) => Boolean(g.cctvAccessUrl)).length;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Header */}
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-pill bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <Video className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-[32px] leading-[38px] lg:text-[40px] lg:leading-[44px] font-light tracking-[-0.02em] text-text flex items-center gap-3 flex-wrap">
                <span>
                  CCTV <span className="font-normal">Visualance</span>
                </span>
                <Badge variant="dock" size="sm">
                  Surveillance
                </Badge>
              </h1>
              <p className="text-[14px] leading-[22px] text-muted mt-1">
                Centralized CCTV surveillance monitoring, live feed access, NVR credentials, and camera configuration across all hubs
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => fetchGodowns(true)}
            icon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />}
          >
            Refresh Feeds
          </Button>
        </div>
      </div>

      {/* KPI Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 lg:p-6 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <span className="text-[12px] leading-[16px] uppercase tracking-wider font-semibold text-muted">
              Total Facilities
            </span>
            <div className="w-8 h-8 rounded-md bg-brand-soft text-brand flex items-center justify-center">
              <Warehouse className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-4 flex-1 flex flex-col justify-between">
            <div className="font-display text-[22px] sm:text-[24px] leading-[28px] font-semibold tracking-[-0.015em] text-text tabular-nums">
              {totalHubs}
            </div>
            <div className="min-h-[20px] flex items-center gap-2 mt-2 text-[12px] leading-[16px] text-muted">
              Total managed warehouse hubs
            </div>
          </div>
        </Card>

        <Card className="p-5 lg:p-6 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <span className="text-[12px] leading-[16px] uppercase tracking-wider font-semibold text-muted">
              CCTV Configured
            </span>
            <div className="w-8 h-8 rounded-md bg-status-active-bg text-status-active flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-4 flex-1 flex flex-col justify-between">
            <div className="font-display text-[22px] sm:text-[24px] leading-[28px] font-semibold tracking-[-0.015em] text-status-active tabular-nums">
              {configuredCount}
            </div>
            <div className="min-h-[20px] flex items-center gap-2 mt-2 text-[12px] leading-[16px] text-muted tabular-nums">
              {totalHubs > 0 ? `${Math.round((configuredCount / totalHubs) * 100)}% coverage` : '0% coverage'}
            </div>
          </div>
        </Card>

        <Card className="p-5 lg:p-6 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <span className="text-[12px] leading-[16px] uppercase tracking-wider font-semibold text-muted">
              Live Feed Portals
            </span>
            <div className="w-8 h-8 rounded-md bg-brand-soft text-brand flex items-center justify-center">
              <Globe className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-4 flex-1 flex flex-col justify-between">
            <div className="font-display text-[22px] sm:text-[24px] leading-[28px] font-semibold tracking-[-0.015em] text-brand tabular-nums">
              {liveUrlCount}
            </div>
            <div className="min-h-[20px] flex items-center gap-2 mt-2 text-[12px] leading-[16px] text-muted">
              Direct web / IP surveillance links
            </div>
          </div>
        </Card>

        <Card className="p-5 lg:p-6 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <span className="text-[12px] leading-[16px] uppercase tracking-wider font-semibold text-muted">
              Pending Setup
            </span>
            <div className="w-8 h-8 rounded-md bg-accent-soft text-accent flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-4 flex-1 flex flex-col justify-between">
            <div className="font-display text-[22px] sm:text-[24px] leading-[28px] font-semibold tracking-[-0.015em] text-accent tabular-nums">
              {pendingCount}
            </div>
            <div className="min-h-[20px] flex items-center gap-2 mt-2 text-[12px] leading-[16px] text-muted">
              Awaiting camera credentials / IP
            </div>
          </div>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none" aria-hidden="true" />
          <Input
            type="search"
            pill
            placeholder="Search by hub name, code, location, username, or camera IP..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-11"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`h-10 px-4 rounded-pill text-[13px] font-medium transition-all duration-150 active:scale-[0.97] ${
              statusFilter === 'ALL'
                ? 'bg-brand text-brand-contrast shadow-sm'
                : 'bg-surface-raised text-muted hover:text-text border border-border/70'
            }`}
          >
            All Hubs ({totalHubs})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('CONFIGURED')}
            className={`h-10 px-4 rounded-pill text-[13px] font-medium transition-all duration-150 active:scale-[0.97] ${
              statusFilter === 'CONFIGURED'
                ? 'bg-brand text-brand-contrast shadow-sm'
                : 'bg-surface-raised text-muted hover:text-text border border-border/70'
            }`}
          >
            Configured ({configuredCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('PENDING')}
            className={`h-10 px-4 rounded-pill text-[13px] font-medium transition-all duration-150 active:scale-[0.97] ${
              statusFilter === 'PENDING'
                ? 'bg-brand text-brand-contrast shadow-sm'
                : 'bg-surface-raised text-muted hover:text-text border border-border/70'
            }`}
          >
            Pending ({pendingCount})
          </button>
        </div>
      </Card>

      {/* CCTV Hub Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : filteredHubs.length === 0 ? (
        <Card className="p-12 text-center">
          <div className="w-12 h-12 rounded-lg bg-surface-sunken flex items-center justify-center mx-auto mb-3 text-faint">
            <Video className="w-6 h-6" aria-hidden="true" />
          </div>
          <h3 className="font-display text-[16px] leading-[24px] font-bold text-text">No Hubs Found</h3>
          <p className="text-[13px] leading-[18px] text-muted mt-1 max-w-sm mx-auto">
            {searchQuery
              ? `No facility matches "${searchQuery}". Try a different keyword.`
              : 'No facilities match the selected filter.'}
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredHubs.map((hub) => {
            const hasCctv = Boolean(hub.cctvAccessUrl || hub.cctvUsername || hub.cctvPassword);
            const isPasswordVisible = !!visiblePasswords[hub.id];
            const pwdCopyKey = `pwd-${hub.id}`;
            const urlCopyKey = `url-${hub.id}`;
            const userCopyKey = `user-${hub.id}`;

            const formattedUrl = hub.cctvAccessUrl
              ? hub.cctvAccessUrl.startsWith('http://') || hub.cctvAccessUrl.startsWith('https://')
                ? hub.cctvAccessUrl
                : `http://${hub.cctvAccessUrl}`
              : '';

            return (
              <Card
                key={hub.id}
                hoverable
                className="p-5 lg:p-6 flex flex-col justify-between"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between pb-3.5 border-b border-border gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-display text-[18px] leading-[26px] font-bold text-text truncate">
                          {hub.erpName || hub.name}
                        </h2>
                        {hub.code && (
                          <span className="px-2 py-0.5 rounded-md font-mono text-[12px] font-semibold bg-brand-soft text-brand">
                            {hub.code}
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] leading-[18px] text-muted mt-1 flex items-center gap-1.5 truncate">
                        <span>{hub.location || hub.address || hub.city || 'Hub Facility'}</span>
                        {hub.city && <span className="text-faint">•</span>}
                        {hub.city && <span className="font-medium text-text">{hub.city}</span>}
                      </p>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      <Badge variant={hasCctv ? 'active' : 'maint'} size="sm">
                        {hasCctv ? 'CCTV Online' : 'Pending'}
                      </Badge>
                    </div>
                  </div>

                  {/* CCTV Stream / Access Portal URL */}
                  <div className="mt-4 p-4 rounded-lg bg-surface-raised border border-border/70 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] leading-[16px] font-medium uppercase tracking-wider text-muted flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                        <span>CCTV Access URL / IP</span>
                      </span>
                      {hub.cctvAccessUrl && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleCopy(hub.cctvAccessUrl || '', urlCopyKey, 'CCTV URL')}
                            className="w-8 h-8 rounded-pill inline-flex items-center justify-center text-muted hover:text-text hover:bg-surface-sunken transition-colors duration-150"
                            title="Copy CCTV Access URL"
                            aria-label="Copy CCTV Access URL"
                          >
                            {copiedKeys[urlCopyKey] ? (
                              <Check className="w-3.5 h-3.5 text-status-active" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    {hub.cctvAccessUrl ? (
                      <div className="flex items-center justify-between gap-3">
                        <code className="text-[13px] font-mono font-medium text-text truncate block">
                          {hub.cctvAccessUrl}
                        </code>
                        <a
                          href={formattedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-pill bg-brand hover:bg-brand-hover text-brand-contrast text-[12px] font-medium shrink-0 transition-all duration-150 active:scale-[0.97]"
                        >
                          <span>Open Feed</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between py-1 text-[13px] text-status-maint">
                        <span className="flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          No access URL or IP configured
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditModal(hub)}
                        >
                          + Configure URL
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Credentials Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                    <div className="p-3.5 rounded-lg bg-surface-raised border border-border/70">
                      <span className="text-[11px] leading-[16px] font-medium uppercase tracking-wider text-muted mb-1 flex items-center gap-1">
                        <User className="w-3 h-3" aria-hidden="true" />
                        <span>Username</span>
                      </span>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-mono font-medium text-text truncate">
                          {hub.cctvUsername || <span className="text-faint font-sans italic">Not set</span>}
                        </span>
                        {hub.cctvUsername && (
                          <button
                            type="button"
                            onClick={() => handleCopy(hub.cctvUsername || '', userCopyKey, 'Username')}
                            className="w-7 h-7 rounded-pill inline-flex items-center justify-center text-muted hover:text-text hover:bg-surface-sunken transition-colors duration-150 shrink-0"
                            title="Copy Username"
                            aria-label="Copy Username"
                          >
                            {copiedKeys[userCopyKey] ? (
                              <Check className="w-3.5 h-3.5 text-status-active" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-lg bg-surface-raised border border-border/70">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] leading-[16px] font-medium uppercase tracking-wider text-muted flex items-center gap-1">
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          <span>Password</span>
                        </span>
                        {!isAdmin && (
                          <Badge variant="maint" size="sm">Admin Only</Badge>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-mono font-medium text-text truncate">
                          {hub.cctvPassword || (hub as any).hasCctvPassword ? (
                            isPasswordVisible ? (
                              revealedPasswords[hub.id] || hub.cctvPassword || '••••••••••••'
                            ) : (
                              '••••••••••••'
                            )
                          ) : (
                            <span className="text-faint font-sans italic">Not set</span>
                          )}
                        </span>
                        {(hub.cctvPassword || (hub as any).hasCctvPassword) && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handlePasswordAction(hub, 'view')}
                              className="w-7 h-7 rounded-pill inline-flex items-center justify-center text-muted hover:text-text hover:bg-surface-sunken transition-colors duration-150"
                              title={
                                !isAdmin
                                  ? 'Protected: Only Administrators can view passwords'
                                  : isPasswordVisible
                                  ? 'Hide Password'
                                  : 'Verify Admin Password to View'
                              }
                            >
                              {!isAdmin ? (
                                <Lock className="w-3.5 h-3.5 text-faint" />
                              ) : isPasswordVisible ? (
                                <EyeOff className="w-3.5 h-3.5 text-brand" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePasswordAction(hub, 'copy')}
                              className="w-7 h-7 rounded-pill inline-flex items-center justify-center text-muted hover:text-text hover:bg-surface-sunken transition-colors duration-150"
                              title={
                                !isAdmin
                                  ? 'Protected: Only Administrators can copy passwords'
                                  : 'Verify Admin Password to Copy'
                              }
                            >
                              {copiedKeys[pwdCopyKey] ? (
                                <Check className="w-3.5 h-3.5 text-status-active" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="pt-4 mt-4 border-t border-border flex items-center justify-between gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openEditModal(hub)}
                    icon={<Edit className="w-3.5 h-3.5" aria-hidden="true" />}
                  >
                    Edit Credentials
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate(`/hubs/${hub.id}`)}
                    icon={<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
                  >
                    View Hub
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit CCTV Credentials Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={`Configure CCTV — ${editingHub?.erpName || editingHub?.name || 'Hub'}`}
        maxWidth="lg"
      >
        <form onSubmit={handleSaveCctv} className="space-y-4">
          <div className="p-3.5 rounded-md bg-brand-soft border border-brand/20 text-[13px] leading-[18px] text-text flex items-start gap-2.5">
            <Video className="w-4 h-4 text-brand shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              Update camera NVR web portal address, surveillance credentials, and streaming IP for{' '}
              <strong className="text-text">{editingHub?.erpName || editingHub?.name}</strong>.
            </p>
          </div>

          <FormField
            label="CCTV Access URL / IP"
            hint="Enter local/public IP or domain (e.g. 192.168.1.100:8000 or http://cctv.example.com)"
          >
            <Input
              placeholder="e.g. 192.168.1.100:8000 or http://myhub-cctv.ddns.net"
              value={editForm.cctvAccessUrl}
              onChange={(e) => setEditForm({ ...editForm, cctvAccessUrl: e.target.value })}
            />
          </FormField>

          <FormField label="CCTV Username">
            <Input
              placeholder="e.g. admin or security_ops"
              value={editForm.cctvUsername}
              onChange={(e) => setEditForm({ ...editForm, cctvUsername: e.target.value })}
            />
          </FormField>

          <FormField label="CCTV Password">
            <div className="relative">
              <Input
                type={showEditPassword ? 'text' : 'password'}
                placeholder="Enter CCTV access password"
                value={editForm.cctvPassword}
                onChange={(e) => setEditForm({ ...editForm, cctvPassword: e.target.value })}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowEditPassword(!showEditPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-text transition-colors duration-120"
                title={showEditPassword ? 'Hide password' : 'Show password'}
              >
                {showEditPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </FormField>

          <div className="flex justify-end gap-2 pt-4 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsEditModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={saving}
            >
              Save Credentials
            </Button>
          </div>
        </form>
      </Modal>

      {/* Admin Verification Modal for Viewing / Copying CCTV Passwords */}
      <AdminPasswordModal
        isOpen={Boolean(verifyingHub)}
        onClose={() => setVerifyingHub(null)}
        onConfirm={handleAdminVerify}
        title="Administrator Verification Required"
        description={`Enter your administrator account password to access protected CCTV credentials for ${verifyingHub?.hub.erpName || verifyingHub?.hub.name || 'this facility'}.`}
        actionLabel={verifyingHub?.action === 'copy' ? 'Verify & Copy' : 'Verify & Reveal'}
      />
    </div>
  );
};
