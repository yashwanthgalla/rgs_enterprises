import React from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { Modal, ModalProps } from './Modal';
import { Button } from './Button';

export type DialogProps = ModalProps;

export const Dialog: React.FC<DialogProps> = (props) => <Modal {...props} />;

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'destructive' | 'primary' | 'accent';
  loading?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'destructive',
  loading = false,
}) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="sm">
      <div className="space-y-6">
        <div className="flex items-start gap-3.5 p-4 rounded-lg bg-surface-raised border border-border/60">
          <div
            className={
              variant === 'destructive'
                ? 'w-10 h-10 rounded-pill bg-status-danger-bg text-status-danger flex items-center justify-center shrink-0'
                : 'w-10 h-10 rounded-pill bg-accent-soft text-accent flex items-center justify-center shrink-0'
            }
          >
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-[14px] leading-[22px] text-muted pt-0.5">{description}</p>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-border/70">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={variant}
            loading={loading}
            onClick={onConfirm}
            icon={variant === 'destructive' ? <Trash2 className="w-4 h-4" aria-hidden="true" /> : undefined}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
