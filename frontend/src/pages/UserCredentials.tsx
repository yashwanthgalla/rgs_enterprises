import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  UserPlus,
  KeyRound,
  Eye,
  EyeOff,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  ShieldCheck,
  Search,
  Users,
  Sparkles,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { FormField, Input, Select } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/Dialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { adminUsersApi } from '../services/api';
import type { User } from '../types';

const USERS_QUERY_KEY = ['admin', 'users'] as const;

function generateTemporaryPassword(length = 10): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const array = new Uint32Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(array);
  } else {
    for (let i = 0; i < length; i += 1) {
      array[i] = Math.floor(Math.random() * chars.length);
    }
  }
  return Array.from(array, (n) => chars[n % chars.length]).join('');
}

export const UserCredentials: React.FC = () => {
  const { user: currentUser } = useAuth();
  const { success, error } = useToast();
  const queryClient = useQueryClient();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'ADMIN' | 'MANAGER' | 'VIEWER'>('ADMIN');
  const [creating, setCreating] = useState(false);

  const [issuedCreds, setIssuedCreds] = useState<{
    username: string;
    password: string;
    action: 'created' | 'reset';
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');

  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);

  const usersQuery = useQuery({
    queryKey: USERS_QUERY_KEY,
    queryFn: () => adminUsersApi.getAll(),
  });

  const users = useMemo(() => usersQuery.data ?? [], [usersQuery.data]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => {
      return (
        (u.username || '').toLowerCase().includes(q) ||
        (u.fullName || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.role || '').toLowerCase().includes(q)
      );
    });
  }, [users, searchTerm]);

  const copyIssuedCredentials = async (creds: { username: string; password: string }) => {
    const text = `Username: ${creds.username}\nTemporary Password: ${creds.password}\nNote: Sign in and set your own password immediately.`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      success('Credentials copied to clipboard');
      window.setTimeout(() => setCopiedCreds(false), 2000);
    } catch {
      error('Could not copy automatically. Please select and copy manually.');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUsername = username.trim();
    if (trimmedUsername.length < 2) {
      error('Username must be at least 2 characters');
      return;
    }
    if (password.length < 6) {
      error('Temporary password must be at least 6 characters');
      return;
    }

    setCreating(true);
    try {
      await adminUsersApi.create({
        username: trimmedUsername,
        password,
        fullName: fullName.trim() || undefined,
        email: email.trim() || undefined,
        role,
      });

      setIssuedCreds({
        username: trimmedUsername,
        password,
        action: 'created',
      });
      setCopiedCreds(false);
      setUsername('');
      setPassword('');
      setFullName('');
      setEmail('');
      setRole('ADMIN');
      await queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
      success(`Credentials created for ${trimmedUsername}`);
    } catch (err: any) {
      error(err.response?.data?.message || err.message || 'Failed to create user credentials');
    } finally {
      setCreating(false);
    }
  };

  const openResetModal = (target: User) => {
    setResetTarget(target);
    setResetPassword('');
    setShowResetPassword(false);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (resetPassword.length < 6) {
      error('Temporary password must be at least 6 characters');
      return;
    }

    setResetting(true);
    try {
      await adminUsersApi.resetPassword(resetTarget.id, resetPassword);
      setIssuedCreds({
        username: resetTarget.username || resetTarget.fullName,
        password: resetPassword,
        action: 'reset',
      });
      setCopiedCreds(false);
      setResetTarget(null);
      setResetPassword('');
      await queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
      success(`Temporary password updated for ${resetTarget.username || resetTarget.fullName}`);
    } catch (err: any) {
      error(err.response?.data?.message || err.message || 'Failed to reset password');
    } finally {
      setResetting(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminUsersApi.delete(deleteTarget.id);
      setDeleteTarget(null);
      await queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
      success('User account removed');
    } catch (err: any) {
      error(err.response?.data?.message || err.message || 'Failed to delete user');
    } finally {
      setDeleting(false);
    }
  };

  const roleBadgeVariant = (userRole: string) => {
    const normalized = userRole.toUpperCase();
    if (normalized === 'ADMIN') return 'brand' as const;
    if (normalized === 'MANAGER') return 'accent' as const;
    return 'neutral' as const;
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-[36px] sm:text-[32px] sm:leading-[40px] font-light tracking-[-0.02em] text-text">
            User Credentials
          </h1>
          <p className="text-[14px] leading-[22px] text-muted mt-1">
            Create username and temporary password credentials for new users. They will be prompted to set their own password when they sign in.
          </p>
        </div>
        <Badge variant="brand" icon={<ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}>
          Restricted to Sai Babu P
        </Badge>
      </div>

      <Card className="p-6 lg:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-border/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-pill bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-[18px] leading-[26px] font-medium text-text">
                Create New Credentials
              </h2>
              <p className="text-[13px] leading-[18px] text-muted">
                Enter only a username and initial password—or optionally specify role, display name, and email.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setPassword(generateTemporaryPassword());
              setShowPassword(true);
            }}
            icon={<Sparkles className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Generate Password
          </Button>
        </div>

        <form onSubmit={handleCreateUser} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              label="Username"
              htmlFor="new-cred-username"
              required
              hint="Used by the team member to sign in."
            >
              <Input
                id="new-cred-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. hub_manager_hyd"
                autoComplete="off"
                required
              />
            </FormField>

            <FormField
              label="Initial Password"
              htmlFor="new-cred-password"
              required
              hint="Minimum 6 characters. User will replace this after first login."
            >
              <div className="relative">
                <Input
                  id="new-cred-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter temporary password"
                  autoComplete="new-password"
                  className="pr-11"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-pill inline-flex items-center justify-center text-muted hover:text-text hover:bg-surface-sunken transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </FormField>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            <FormField label="Role (Optional)" htmlFor="new-cred-role">
              <Select
                id="new-cred-role"
                value={role}
                onChange={(e) => setRole(e.target.value as 'ADMIN' | 'MANAGER' | 'VIEWER')}
              >
                <option value="ADMIN">Admin (Full Workspace Access)</option>
                <option value="MANAGER">Manager (Operations & Entries)</option>
                <option value="VIEWER">Viewer (Read-Only Access)</option>
              </Select>
            </FormField>

            <FormField label="Full Name (Optional)" htmlFor="new-cred-fullname">
              <Input
                id="new-cred-fullname"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Defaults to username"
                autoComplete="off"
              />
            </FormField>

            <FormField label="Email (Optional)" htmlFor="new-cred-email">
              <Input
                id="new-cred-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Optional recovery email"
                autoComplete="off"
              />
            </FormField>
          </div>

          <div className="flex items-center justify-end pt-2">
            <Button
              type="submit"
              variant="primary"
              loading={creating}
              icon={<UserPlus className="w-4 h-4" aria-hidden="true" />}
            >
              Create User Credentials
            </Button>
          </div>
        </form>

        {issuedCreds && (
          <div className="mt-6 rounded-lg border border-border-ink bg-surface-raised p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Badge variant="active" dot>
                  {issuedCreds.action === 'created' ? 'Credentials Ready' : 'Password Reset'}
                </Badge>
                <span className="text-[13px] font-medium text-text">
                  Share these sign-in details securely with the user
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[13px] text-muted pt-1">
                <span>
                  Username:{' '}
                  <code className="px-2 py-0.5 rounded bg-surface-sunken text-text font-medium">
                    {issuedCreds.username}
                  </code>
                </span>
                <span>
                  Temporary Password:{' '}
                  <code className="px-2 py-0.5 rounded bg-surface-sunken text-text font-medium">
                    {issuedCreds.password}
                  </code>
                </span>
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => copyIssuedCredentials(issuedCreds)}
              icon={
                copiedCreds ? (
                  <Check className="w-4 h-4 text-status-active" aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" aria-hidden="true" />
                )
              }
            >
              {copiedCreds ? 'Copied' : 'Copy Credentials'}
            </Button>
          </div>
        )}
      </Card>

      <Card className="p-6 lg:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-border/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-pill bg-surface-sunken text-text flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-[18px] leading-[26px] font-medium text-text">
                Existing Accounts ({users.length})
              </h2>
              <p className="text-[13px] leading-[18px] text-muted">
                Issue a fresh temporary password if a user forgets theirs, or remove unused accounts.
              </p>
            </div>
          </div>
          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search accounts..."
              className="pl-10"
            />
          </div>
        </div>

        <div className="mt-4 divide-y divide-border/70">
          {usersQuery.isLoading ? (
            <div className="py-10 text-center text-[14px] text-muted">Loading accounts...</div>
          ) : usersQuery.isError ? (
            <div className="py-10 text-center text-[14px] text-status-danger">
              Could not load accounts. Please refresh and try again.
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-10 text-center text-[14px] text-muted">
              No accounts match your search.
            </div>
          ) : (
            filteredUsers.map((account) => {
              const isSelf = account.id === currentUser?.id;
              return (
                <div
                  key={account.id}
                  className="py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-pill bg-surface-sunken border border-border-ink/60 text-text font-medium text-[14px] flex items-center justify-center shrink-0">
                      {(account.fullName || account.username || '?').slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-medium text-text truncate">
                          {account.fullName || account.username}
                        </span>
                        <Badge variant={roleBadgeVariant(account.role)} size="sm">
                          {account.role}
                        </Badge>
                        {account.mustChangePassword ? (
                          <Badge variant="pending" size="sm">
                            Password Change Pending
                          </Badge>
                        ) : (
                          <Badge variant="active" size="sm">
                            Active Password Set
                          </Badge>
                        )}
                        {isSelf && (
                          <Badge variant="neutral" size="sm">
                            You
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[13px] text-muted">
                        <span>Username: {account.username || '—'}</span>
                        <span>Email: {account.email || 'Not set'}</span>
                      </div>
                    </div>
                  </div>

                  {!isSelf && (
                    <div className="flex items-center gap-2 shrink-0 pl-13 md:pl-0">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => openResetModal(account)}
                        icon={<KeyRound className="w-3.5 h-3.5" aria-hidden="true" />}
                      >
                        Reset Password
                      </Button>
                      {!account.canManageUsers && (
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => setDeleteTarget(account)}
                          icon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </Card>

      <Modal
        isOpen={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset Password — ${resetTarget?.username || resetTarget?.fullName || ''}`}
        description="Set a temporary password. The user will be asked to choose their own password on next login."
        maxWidth="sm"
      >
        <form onSubmit={handleResetPassword} className="space-y-5">
          <FormField
            label="New Temporary Password"
            htmlFor="reset-temp-password"
            required
            hint="Minimum 6 characters."
          >
            <div className="relative">
              <Input
                id="reset-temp-password"
                type={showResetPassword ? 'text' : 'password'}
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
                placeholder="Enter temporary password"
                autoComplete="new-password"
                className="pr-11"
                required
              />
              <button
                type="button"
                onClick={() => setShowResetPassword((prev) => !prev)}
                aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-pill inline-flex items-center justify-center text-muted hover:text-text hover:bg-surface-sunken transition-colors"
              >
                {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </FormField>

          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setResetPassword(generateTemporaryPassword());
                setShowResetPassword(true);
              }}
              icon={<RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Generate
            </Button>
            <div className="flex items-center gap-2">
              <Button type="button" variant="secondary" onClick={() => setResetTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={resetting}>
                Save Temporary Password
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteUser}
        loading={deleting}
        title="Delete User Account"
        description={`Remove "${deleteTarget?.username || deleteTarget?.fullName || ''}"? Unused accounts with no workspace hubs, staff, assets, or invoices will be permanently removed.`}
        confirmLabel="Delete Account"
        variant="destructive"
      />
    </div>
  );
};
