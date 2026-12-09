import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Save,
  Key,
  Mail,
  KeyRound,
  ShieldCheck,
  Eye,
  EyeOff,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { FormField, Input } from '../components/ui/Input';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../services/api';

export const Settings: React.FC = () => {
  const { user, updateUser, logout } = useAuth();
  const { success, error } = useToast();
  const navigate = useNavigate();

  // Profile State
  const [profileData, setProfileData] = useState({
    username: user?.username || '',
    email: user?.email || '',
    fullName: user?.fullName || '',
  });
  const [profileLoading, setProfileLoading] = useState(false);

  // Mail-based OTP Password Change State
  const [otpStep, setOtpStep] = useState<1 | 2>(1);
  const [otpEmail, setOtpEmail] = useState('');
  const [sessionToken, setSessionToken] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [passwordUpdating, setPasswordUpdating] = useState(false);
  const [otpError, setOtpError] = useState('');

  const accountIdentifier = (
    user?.email ||
    profileData.email ||
    user?.username ||
    ''
  )
    .trim()
    .toLowerCase();

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileLoading(true);
    try {
      const payload = {
        username: profileData.username.trim() || undefined,
        newUsername: profileData.username.trim() || undefined,
        email: profileData.email.trim() || undefined,
        newEmail: profileData.email.trim() || undefined,
        fullName: profileData.fullName.trim() || undefined,
        newFullName: profileData.fullName.trim() || undefined,
      };

      const res = await authApi.updateProfile(payload);
      if (res && (res as any).token) {
        localStorage.setItem('token', (res as any).token);
      }

      updateUser({
        username: profileData.username.trim(),
        email: profileData.email.trim(),
        fullName: profileData.fullName.trim(),
        mustChangePassword: false,
      });

      success('Profile details updated successfully!');
    } catch (err: any) {
      error(err.response?.data?.message || err.message || 'Failed to update profile');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleSendPasswordOtp = async () => {
    setOtpError('');
    if (!accountIdentifier) {
      const msg = 'No registered email found for your account. Please save your email first.';
      setOtpError(msg);
      error(msg);
      return;
    }

    setOtpSending(true);
    try {
      const res: any = await authApi.sendForgotPasswordOtp(accountIdentifier);
      const resolvedEmail = (res?.email || accountIdentifier).trim().toLowerCase();
      setSessionToken(res?.sessionToken || '');
      setOtpEmail(resolvedEmail);
      setOtp('');
      setOtpStep(2);
      success(`Verification OTP sent to ${resolvedEmail}. Please check your inbox.`);
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Failed to dispatch OTP email. Please try again.';
      setOtpError(msg);
      error(msg);
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtpAndChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError('');

    if (!otp.trim() || otp.trim().length !== 6) {
      setOtpError('Please enter the 6-digit OTP sent to your email.');
      return;
    }

    if (!newPassword || newPassword.length < 6) {
      setOtpError('New password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setOtpError('New password and confirm password do not match.');
      return;
    }

    setPasswordUpdating(true);
    try {
      await authApi.verifyOtpAndResetPassword({
        email: (otpEmail || accountIdentifier).trim().toLowerCase(),
        otp: otp.trim(),
        sessionToken,
        newPassword,
      });

      success('Password changed successfully! Please log in again with your new password.');
      logout();
      navigate('/login', { replace: true });
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Invalid or expired OTP. Please verify and try again.';
      setOtpError(msg);
      error(msg);
    } finally {
      setPasswordUpdating(false);
    }
  };

  const handleResetOtpFlow = () => {
    setOtpStep(1);
    setOtp('');
    setSessionToken('');
    setNewPassword('');
    setConfirmPassword('');
    setOtpError('');
  };

  return (
    <div className="space-y-8 animate-fadeIn max-w-4xl">
      {/* Top Header */}
      <div>
        <h1 className="text-[32px] leading-[38px] lg:text-[40px] lg:leading-[44px] font-light tracking-[-0.02em] text-text">
          Settings &amp; <span className="font-normal">Security</span>
        </h1>
      </div>

      {/* Admin Profile */}
      <Card variant="form" padded>
        <div className="flex items-center gap-3 pb-5 border-b border-border/70">
          <div className="w-11 h-11 rounded-pill bg-accent-soft text-accent flex items-center justify-center shrink-0">
            <Key className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-[20px] leading-[28px] font-medium text-text">
              Administrator Profile
            </h2>
            <p className="text-[12px] leading-[16px] text-muted">
              Signed in as {user?.role || 'ADMIN'}
            </p>
          </div>
        </div>

        <form onSubmit={handleProfileSubmit} className="space-y-4 mt-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Full Name" required>
              <Input
                value={profileData.fullName}
                onChange={(e) => setProfileData({ ...profileData, fullName: e.target.value })}
                required
              />
            </FormField>

            <FormField label="Username" required hint="Used to sign in">
              <Input
                value={profileData.username}
                onChange={(e) => setProfileData({ ...profileData, username: e.target.value })}
                required
              />
            </FormField>
          </div>

          <FormField label="Registered Email" required hint="OTP verification & system notices">
            <Input
              type="email"
              value={profileData.email}
              onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
              required
            />
          </FormField>

          <div className="flex justify-end pt-3">
            <Button
              type="submit"
              loading={profileLoading}
              icon={<Save className="w-4 h-4" />}
            >
              Save Profile
            </Button>
          </div>
        </form>
      </Card>

      {/* Mail-Based OTP Password Change */}
      <Card variant="form" padded>
        <div className="flex items-center gap-3 pb-5 border-b border-border/70">
          <div className="w-11 h-11 rounded-pill bg-status-pending-bg text-status-pending flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-[20px] leading-[28px] font-medium text-text">
              Change Password via Email OTP
            </h2>
            <p className="text-[12px] leading-[16px] text-muted">
              Verify your identity with a one-time code sent to your email. You will be asked to sign in again afterward.
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {otpError && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-[16px] bg-status-danger-bg border border-status-danger/30 text-status-danger text-[13px]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{otpError}</span>
            </div>
          )}

          {otpStep === 1 ? (
            <div className="space-y-4">
              <div className="p-4 rounded-[18px] bg-surface-sunken/70 border border-border-ink/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-pill bg-surface-raised border border-border-ink/40 flex items-center justify-center shrink-0 text-text">
                    <Mail className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-muted">Verification OTP Destination</p>
                    <p className="text-[14px] font-medium text-text truncate">
                      {user?.email || profileData.email || user?.username || 'No email configured'}
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  onClick={handleSendPasswordOtp}
                  loading={otpSending}
                  icon={<Mail className="w-4 h-4" />}
                  className="shrink-0"
                >
                  Send OTP to Email
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleVerifyOtpAndChangePassword} className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-[16px] bg-status-active-bg border border-status-active/30 text-status-active text-[13px]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    6-digit OTP dispatched to <strong>{otpEmail}</strong> (expires in 10 mins)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSendPasswordOtp}
                  disabled={otpSending}
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold underline hover:opacity-80 shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${otpSending ? 'animate-spin' : ''}`} />
                  Resend OTP
                </button>
              </div>

              <FormField label="6-Digit Email OTP" required>
                <div className="relative">
                  <KeyRound
                    className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <Input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="pl-11 tracking-[0.25em] font-mono"
                    required
                  />
                </div>
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="New Password" required hint="Minimum 6 characters">
                  <div className="relative">
                    <Input
                      type={showNewPassword ? 'text' : 'password'}
                      placeholder="Enter new password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="pr-11"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-text"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </FormField>

                <FormField label="Confirm New Password" required>
                  <div className="relative">
                    <Input
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder="Re-enter new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="pr-11"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-text"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </FormField>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <Button type="button" variant="secondary" onClick={handleResetOtpFlow}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  loading={passwordUpdating}
                  icon={<ShieldCheck className="w-4 h-4" />}
                >
                  Verify OTP &amp; Change Password
                </Button>
              </div>
            </form>
          )}
        </div>
      </Card>
    </div>
  );
};
