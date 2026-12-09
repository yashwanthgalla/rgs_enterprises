import React, { useState } from 'react';
import { Lock, Eye, EyeOff, Copy, Check, AlertCircle, CheckCircle2 } from 'lucide-react';
import httpClient from '../../../api/httpClient';
import { ENDPOINTS } from '../../../api/endpoints';
import { Modal } from '../../../components/ui/Modal';
import { Input, FormField } from '../../../components/ui/Input';
import { Button } from '../../../components/ui/Button';

interface CCTVRevealModalProps {
  hubId: number | string;
  hubName: string;
  isOpen: boolean;
  onClose: () => void;
}

export const CCTVRevealModal: React.FC<CCTVRevealModalProps> = ({
  hubId,
  hubName,
  isOpen,
  onClose,
}) => {
  const [adminPassword, setAdminPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revealedData, setRevealedData] = useState<{
    username: string;
    password: string;
    access_url?: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPassword.trim()) {
      setError('Please enter your administrator password.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await httpClient.post(ENDPOINTS.HUBS.CCTV_REVEAL(hubId), {
        adminPassword: adminPassword.trim(),
      });
      setRevealedData(res.data);
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.errors?.detail ||
          'Password verification failed. Please check your credentials.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = () => {
    if (revealedData?.password) {
      navigator.clipboard.writeText(revealedData.password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleResetAndClose = () => {
    setAdminPassword('');
    setError(null);
    setRevealedData(null);
    setShowPassword(false);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleResetAndClose}
      title="Security Verification"
      description={`${hubName} CCTV Credentials`}
      maxWidth="md"
    >
      {!revealedData ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-start gap-3 p-4 rounded-lg bg-status-maint-bg text-status-maint border border-status-maint/20">
            <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-[13px] leading-[18px]">
              CCTV access credentials are encrypted at rest. Re-confirm your administrator password to reveal them.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 bg-status-danger-bg border border-status-danger/25 rounded-lg flex items-start gap-2.5 text-[13px] text-status-danger font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <FormField label="Administrator Password" required>
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Enter your login password"
                className="pr-11"
                autoFocus
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-pill inline-flex items-center justify-center text-muted hover:text-text hover:bg-surface-sunken transition-colors duration-150"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </FormField>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-border/70">
            <Button type="button" variant="secondary" onClick={handleResetAndClose}>
              Cancel
            </Button>
            <Button type="submit" loading={isLoading}>
              Reveal Credentials
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="p-3.5 bg-status-active-bg border border-status-active/20 rounded-lg text-[13px] text-status-active font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Identity verified. Credentials decrypted successfully.</span>
          </div>

          <div className="space-y-3.5 bg-surface-raised p-4 rounded-lg border border-border/70">
            <div>
              <span className="block text-[12px] font-medium text-muted">Username</span>
              <span className="text-[14px] font-mono font-medium text-text mt-0.5 block">
                {revealedData.username}
              </span>
            </div>

            <div>
              <span className="block text-[12px] font-medium text-muted">Password</span>
              <div className="flex items-center justify-between gap-2 mt-1">
                <span className="text-[14px] font-mono font-medium text-text break-all">
                  {revealedData.password}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={handleCopy}
                  icon={copied ? <Check className="w-3.5 h-3.5 text-status-active" /> : <Copy className="w-3.5 h-3.5" />}
                >
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </div>

            {revealedData.access_url && (
              <div>
                <span className="block text-[12px] font-medium text-muted">Access URL</span>
                <a
                  href={revealedData.access_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[13px] font-medium text-accent hover:underline break-all mt-0.5 block"
                >
                  {revealedData.access_url}
                </a>
              </div>
            )}
          </div>

          <div className="pt-2 flex justify-end">
            <Button type="button" variant="primary" onClick={handleResetAndClose} className="w-full">
              Close & Clear
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};
