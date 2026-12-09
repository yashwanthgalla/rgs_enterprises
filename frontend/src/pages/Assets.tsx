import React, { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { queryClient, STALE_TIMES } from '../api/queryClient';
import { queryKeys } from '../api/queryKeys';
import {
  Search,
  Plus,
  Calendar,
  Building,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { DatePickerField } from '../components/ui/DatePickerField';
import { FormField, Input, Select, Textarea } from '../components/ui/Input';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { assetApi, godownApi } from '../services/api';
import { Asset, Godown } from '../types';

export const Assets: React.FC = () => {
  const { formatCurrency } = useSettings();
  const { success, error } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Hub facilities reference list (30 min cache)
  const hubsQuery = useQuery({
    queryKey: queryKeys.hubs.compact(),
    queryFn: async () => {
      const gRes = await godownApi.getAllList().catch(() => godownApi.getAll(0, 100));
      return Array.isArray(gRes) ? gRes : (gRes as any)?.content || [];
    },
    staleTime: STALE_TIMES.LONG_LIVED,
  });
  const godowns: Godown[] = hubsQuery.data || [];

  // Assets list query with keepPreviousData
  const assetsQuery = useQuery({
    queryKey: queryKeys.assets.list(),
    queryFn: async () => {
      const aRes = await assetApi.getAll({ size: 100 });
      return Array.isArray(aRes) ? aRes : (aRes as any)?.content || [];
    },
    staleTime: STALE_TIMES.STANDARD,
    placeholderData: keepPreviousData,
  });
  const assets: Asset[] = assetsQuery.data || [];
  const loading = assetsQuery.isLoading && !assetsQuery.data;

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    godownId: '',
    category: 'CCTV',
    serialNumber: '',
    purchaseDate: new Date().toISOString().slice(0, 10),
    purchaseCost: '',
    warrantyExpiry: '',
    status: 'OPERATIONAL',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [assetToDelete, setAssetToDelete] = useState<Asset | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) {
      error('Please enter an equipment name');
      return;
    }

    const targetGodownId = formData.godownId ? Number(formData.godownId) : (godowns[0] ? godowns[0].id : null);
    if (!targetGodownId) {
      error('Please add at least one hub facility before registering equipment.');
      return;
    }

    setSubmitting(true);
    try {
      await assetApi.create({
        name: formData.name,
        godownId: targetGodownId,
        category: formData.category,
        serialNumber: formData.serialNumber || undefined,
        purchaseDate: formData.purchaseDate || undefined,
        purchaseCost: formData.purchaseCost ? Number(formData.purchaseCost) : 0,
        warrantyExpiry: formData.warrantyExpiry || undefined,
        status: formData.status,
        notes: formData.notes || undefined,
      });

      success('Equipment record registered');
      setIsModalOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.assets.all });
    } catch (err: any) {
      error('Failed to create asset: ' + (err.message || 'Error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDeleteAsset = async () => {
    if (!assetToDelete) return;
    setIsDeleting(true);
    try {
      await assetApi.delete(assetToDelete.id);
      success(`Asset "${assetToDelete.name}" deleted successfully`);
      setAssetToDelete(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.assets.all });
    } catch (err: any) {
      error('Failed to delete asset: ' + (err.message || 'Unknown error'));
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredAssets = assets.filter((a) => {
    const q = searchQuery.toLowerCase();
    const hub = godowns.find((g) => g.id === a.godownId);
    const matchesSearch =
      a.name.toLowerCase().includes(q) ||
      (a.serialNumber && a.serialNumber.toLowerCase().includes(q)) ||
      (a.godownCode && a.godownCode.toLowerCase().includes(q)) ||
      (hub?.code && hub.code.toLowerCase().includes(q)) ||
      (a.godownName && a.godownName.toLowerCase().includes(q));
    const matchesCategory =
      categoryFilter === 'ALL' ||
      a.category === categoryFilter ||
      (categoryFilter === 'ELECTRICAL' && a.category === 'LIGHTING');
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[32px] leading-[38px] lg:text-[40px] lg:leading-[44px] font-light tracking-[-0.02em] text-text">
            Assets &amp; <span className="font-normal">Infrastructure</span>
          </h1>
          <p className="text-[14px] leading-[22px] text-muted mt-1">
            CCTV cameras, fire extinguishers, electrical equipment, IT, generators, and warranties
          </p>
        </div>

        <Button
          onClick={() => {
            setFormData({
              name: '',
              godownId: godowns[0] ? String(godowns[0].id) : '',
              category: 'CCTV',
              serialNumber: '',
              purchaseDate: new Date().toISOString().slice(0, 10),
              purchaseCost: '',
              warrantyExpiry: '',
              status: 'OPERATIONAL',
              notes: '',
            });
            setIsModalOpen(true);
          }}
          icon={<Plus className="w-4 h-4" aria-hidden="true" />}
        >
          Add Equipment
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1 w-full">
          <Input
            type="search"
            pill
            placeholder="Search by equipment name, serial number, or warehouse..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-11"
          />
          <Search className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
        </div>

        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full sm:w-44"
        >
          <option value="ALL">All Categories</option>
          <option value="CCTV">CCTV Systems</option>
          <option value="FIRE_SAFETY">Fire Safety</option>
          <option value="GENERATOR">Generator / UPS</option>
          <option value="FORKLIFT">Forklifts / Ramps</option>
          <option value="ELECTRICAL">Electrical Equipment</option>
          <option value="IT_HARDWARE">IT (Computer, Printer, Scanner, CCM)</option>
          <option value="HVAC">Ventilation &amp; HVAC</option>
          <option value="OTHER">Other Equipment</option>
        </Select>
      </div>

      {/* Assets Grid */}
      {loading ? (
        <div className="py-16 text-center text-[13px] text-muted">
          Loading equipment assets...
        </div>
      ) : filteredAssets.length === 0 ? (
        <Card className="p-10 text-center text-[13px] text-muted">
          No equipment records found. Log your safety infrastructure.
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAssets.map((asset) => (
            <Card key={asset.id} className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-[16px] leading-[24px] text-text">{asset.name}</h3>
                    <p className="text-[12px] text-brand font-semibold mt-0.5">
                      {asset.category === 'ELECTRICAL' || asset.category === 'LIGHTING'
                        ? 'Electrical Equipment'
                        : asset.category === 'IT_HARDWARE'
                          ? 'IT (Computer, Printer, Scanner, CCM)'
                          : asset.category}
                    </p>
                  </div>
                  <Badge
                    variant={asset.status === 'OPERATIONAL' ? 'active' : asset.status === 'NEEDS_REPAIR' ? 'maint' : 'danger'}
                    size="sm"
                  >
                    {asset.status}
                  </Badge>
                </div>

                <div className="mt-4 space-y-1.5 text-[13px] leading-[18px] text-muted">
                  <p className="flex items-center gap-2">
                    <Building className="w-3.5 h-3.5 text-faint" aria-hidden="true" />
                    <span>
                      {asset.godownId
                        ? `[${asset.godownCode || (godowns.find((g) => g.id === asset.godownId)?.code) || `Hub #${asset.godownId}`}] ${asset.godownName || (godowns.find((g) => g.id === asset.godownId)?.erpName) || ''}`
                        : 'General'}
                    </span>
                  </p>
                  {asset.serialNumber && (
                    <p className="text-faint font-mono text-[12px]">
                      S/N: {asset.serialNumber}
                    </p>
                  )}
                  {asset.warrantyExpiry && (
                    <p className="flex items-center gap-1.5 text-muted">
                      <Calendar className="w-3.5 h-3.5 text-faint" aria-hidden="true" />
                      <span>Warranty Expiry: {asset.warrantyExpiry}</span>
                    </p>
                  )}
                  {asset.notes && (
                    <p className="mt-2 text-faint italic text-[12px]">
                      {asset.notes}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-border flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-muted uppercase tracking-wider block">Cost</span>
                  <span className="font-display text-[15px] font-bold text-text tabular-nums">
                    {asset.purchaseCost ? formatCurrency(asset.purchaseCost) : 'N/A'}
                  </span>
                </div>

                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setAssetToDelete(asset)}
                  icon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
                >
                  Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add Asset Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add Equipment / Asset"
        description="Register a safety device, machine, or warehouse fixture."
      >
        <form onSubmit={handleCreateAsset} className="space-y-4">
          <FormField label="Asset / Equipment Name" required>
            <Input
              placeholder="e.g. Hikvision 8CH 4K IP CCTV Kit"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Assigned Hub" required>
              <Select
                value={formData.godownId}
                onChange={(e) => setFormData({ ...formData, godownId: e.target.value })}
                required
              >
                <option value="">-- Choose Hub --</option>
                {godowns.map((g) => (
                  <option key={g.id} value={g.id}>
                    [{g.code || `Hub #${g.id}`}] {g.erpName || g.name}{g.city ? ` - ${g.city}` : ''}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField label="Category">
              <Select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value as any })}
              >
                <option value="CCTV">CCTV Systems</option>
                <option value="FIRE_SAFETY">Fire Safety</option>
                <option value="GENERATOR">Generator / UPS</option>
                <option value="FORKLIFT">Forklift / Ramp</option>
                <option value="ELECTRICAL">Electrical Equipment</option>
                <option value="IT_HARDWARE">IT (Computer, Printer, Scanner, CCM)</option>
                <option value="HVAC">HVAC / Ventilation</option>
                <option value="OTHER">Other</option>
              </Select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Serial Number">
              <Input
                placeholder="e.g. SN-89218491"
                value={formData.serialNumber}
                onChange={(e) => setFormData({ ...formData, serialNumber: e.target.value })}
              />
            </FormField>

            <FormField label="Cost (₹)">
              <Input
                type="number"
                placeholder="e.g. 45000"
                value={formData.purchaseCost}
                onChange={(e) => setFormData({ ...formData, purchaseCost: e.target.value })}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Purchase Date">
              <DatePickerField
                compact
                value={formData.purchaseDate}
                onChange={(val) => setFormData({ ...formData, purchaseDate: val })}
                placeholder="Select purchase date"
              />
            </FormField>

            <FormField label="Warranty Expiry">
              <DatePickerField
                compact
                value={formData.warrantyExpiry}
                onChange={(val) => setFormData({ ...formData, warrantyExpiry: val })}
                placeholder="Select warranty expiry"
              />
            </FormField>
          </div>

          <FormField label="Operational Status">
            <Select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
            >
              <option value="OPERATIONAL">OPERATIONAL</option>
              <option value="NEEDS_REPAIR">NEEDS REPAIR</option>
              <option value="DECOMMISSIONED">DECOMMISSIONED</option>
            </Select>
          </FormField>

          <FormField label="Maintenance Notes">
            <Textarea
              placeholder="AMC provider, servicing schedule, filter changes..."
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save Equipment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Asset Confirmation Modal */}
      <Modal
        isOpen={Boolean(assetToDelete)}
        onClose={() => !isDeleting && setAssetToDelete(null)}
        title="Delete Asset Entry"
        description="Confirm removal of equipment from registry"
        maxWidth="md"
      >
        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-status-danger-bg border border-status-danger/25 flex items-start gap-3">
            <div className="p-2 rounded-md bg-surface text-status-danger shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-[14px] font-semibold text-text">
                Are you sure you want to delete this asset?
              </p>
              <p className="text-[13px] text-muted leading-relaxed">
                You are about to delete <strong className="text-text">{assetToDelete?.name}</strong> ({assetToDelete?.category})
                {assetToDelete?.godownName ? ` assigned to ${assetToDelete.godownName}` : ''}. This record will be permanently removed.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAssetToDelete(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDeleteAsset}
              loading={isDeleting}
              icon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
            >
              Delete Asset
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

