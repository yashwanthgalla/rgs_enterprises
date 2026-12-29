import React, { useState } from 'react';
import {
  UserPlus,
  Eye,
  EyeOff,
  Copy,
  Check,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { FormField, Input, Select } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { useToast } from '../context/ToastContext';
import { adminUsersApi } from '../services/api';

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
  const { success, error } = useToast();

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
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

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
      });
      setCopiedCreds(false);
      setUsername('');
      setPassword('');
      setFullName('');
      setEmail('');
      setRole('ADMIN');
      success(`Credentials created for ${trimmedUsername}`);
    } catch (err: any) {
      error(err.response?.data?.message || err.message || 'Failed to create user credentials');
    } finally {
      setCreating(false);
    }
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
                  Credentials Ready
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
    </div>
  );
};
