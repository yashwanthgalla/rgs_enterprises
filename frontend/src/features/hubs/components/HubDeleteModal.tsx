import React, { useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import httpClient from '../../../api/httpClient';
import { ENDPOINTS } from '../../../api/endpoints';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/Button';

interface HubDeleteModalProps {
  hubId: number | string;
  hubCode: string;
  hubName: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (releasedCode: string) => void;
}

export const HubDeleteModal: React.FC<HubDeleteModalProps> = ({
  hubId,
  hubCode,
  hubName,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const res = await httpClient.delete(ENDPOINTS.HUBS.DETAIL(hubId));
      const releasedCode = res.data?.releasedCode || hubCode;
      onSuccess(releasedCode);
      onClose();
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.errors?.detail ||
          'Failed to decommission hub. Ensure you have administrator rights.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Decommission Hub"
      description={`${hubCode} • ${hubName}`}
      maxWidth="md"
    >
      <div className="space-y-4">
        <div className="p-4 bg-status-danger-bg border border-status-danger/25 rounded-lg flex items-start gap-3 text-[13px] leading-[19px] text-status-danger font-medium">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <strong>Permanent Deletion Warning:</strong> Deleting this Hub facility will permanently remove all linked records across Finance (revenue & rent), Operations (expenses & rent ledger), Assets/Equipment, and Staff payroll.
          </div>
        </div>

        <p className="text-[14px] leading-[22px] text-muted">
          Are you sure you want to delete <strong className="text-text font-medium">{hubName} ({hubCode})</strong> and permanently purge all associated information?
        </p>

        {error && (
          <div role="alert" className="p-3 bg-status-danger-bg border border-status-danger/25 rounded-lg text-[13px] text-status-danger font-medium">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-border/70">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            loading={isLoading}
            icon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
          >
            Delete Hub & All Data
          </Button>
        </div>
      </div>
    </Modal>
  );
};
