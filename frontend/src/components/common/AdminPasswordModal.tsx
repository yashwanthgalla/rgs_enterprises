import React, { useState } from 'react';
import { Lock, Eye, EyeOff, ShieldAlert } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { FormField, Input } from '../ui/Input';

interface AdminPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (adminPassword: string) => Promise<boolean>;
  title?: string;
  description?: string;
  actionLabel?: string;
}

export const AdminPasswordModal: React.FC<AdminPasswordModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Administrator Verification Required',
  description = 'To view or copy protected system passwords, please enter your administrator account password.',
  actionLabel = 'Verify & Reveal',
}) => {
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleClose = () => {
    setAdminPassword('');
    setErrorMsg(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPassword.trim()) {
      setErrorMsg('Please enter your administrator account password.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const ok = await onConfirm(adminPassword);
      if (ok) {
        handleClose();
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Incorrect administrator password. Access denied.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={title} maxWidth="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-4 rounded-lg bg-status-maint-bg border border-status-maint/20 text-[13px] leading-[18px] text-text flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-status-maint shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-medium text-text">Protected Security Credential</p>
            <p className="text-muted mt-0.5 text-[12px] leading-[16px]">{description}</p>
          </div>
        </div>

        <FormField
          label="Administrator Account Password"
          required
          error={errorMsg || undefined}
        >
          <div className="relative">
            <Input
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your login password"
              value={adminPassword}
              onChange={(e) => {
                setAdminPassword(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              className="pr-11"
              autoFocus
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-pill inline-flex items-center justify-center text-muted hover:text-text hover:bg-surface-sunken transition-colors duration-150"
              title={showPassword ? 'Hide password' : 'Show password'}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </FormField>

        <div className="flex justify-end gap-2.5 pt-4 border-t border-border/70">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={submitting}
            icon={<Lock className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            {actionLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
