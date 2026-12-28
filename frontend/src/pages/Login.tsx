import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Lock, Mail, ArrowRight, ShieldCheck, Eye, EyeOff, KeyRound, CheckCircle2, ArrowLeft, RefreshCw, Copy, Clipboard } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input, FormField } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSettings } from '../context/SettingsContext';
import { authApi, WorkspaceUpgradeRequired } from '../services/api';

const currentYear = new Date().getFullYear();

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const { login, isAuthenticated, isLoading } = useAuth();
  const { error: toastError, success: toastSuccess } = useToast();
  const { settings } = useSettings();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Forgot Password Modal State
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<1 | 2>(1);
  const [forgotEmail, setForgotEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [sessionToken, setSessionToken] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!username.trim() || !password) {
      setErrorMessage('Please enter both username/email and password.');
      return;
    }

    setLoading(true);
    try {
      const loggedUser = await login({
        username: username.trim(),
        password,
      });

      const displayName = loggedUser.fullName || loggedUser.username || 'Administrator';
      toastSuccess(`Welcome back, ${displayName}!`);
      navigate('/', { replace: true });
    } catch (err: any) {
      let msg = 'Authentication failed. Please verify your credentials.';
      if (err instanceof WorkspaceUpgradeRequired) {
        msg = err.message;
      } else if (err.response?.data?.message) {
        msg = err.response.data.message;
      } else if (err.message && err.message.includes('Network Error')) {
        msg = 'Unable to connect to the backend server. Please verify your internet connection.';
      }
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenForgotModal = () => {
    setForgotStep(1);
    setForgotEmail(username.includes('@') ? username.trim() : '');
    setOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setSessionToken('');
    setForgotError('');
    setIsForgotModalOpen(true);
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');

    if (!forgotEmail.trim() || !forgotEmail.includes('@')) {
      setForgotError('Please enter a valid registered administrator email address.');
      return;
    }

    setForgotLoading(true);
    try {
      const res: any = await authApi.sendForgotPasswordOtp(forgotEmail.trim().toLowerCase());
      setSessionToken(res.sessionToken || '');
      setForgotStep(2);
      toastSuccess('If the email is registered, a code will arrive shortly.');
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to send OTP. Please try again.';
      setForgotError(msg);
      toastError(msg);
    } finally {
      setForgotLoading(false);
    }
  };

  const handleVerifyAndResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');

    if (!otp.trim() || otp.trim().length !== 6) {
      setForgotError('Please enter the 6-digit OTP received in your email.');
      return;
    }

    if (!newPassword || newPassword.length < 8) {
      setForgotError('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setForgotError('New password and confirm password do not match.');
      return;
    }

    setForgotLoading(true);
    try {
      await authApi.verifyOtpAndResetPassword({
        email: forgotEmail.trim().toLowerCase(),
        otp: otp.trim(),
        sessionToken,
        newPassword,
      });

      toastSuccess('Password reset successfully! Please log in with your new password.');
      setUsername(forgotEmail.trim());
      setPassword('');
      setIsForgotModalOpen(false);
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'OTP verification failed or expired.';
      setForgotError(msg);
      toastError(msg);
    } finally {
      setForgotLoading(false);
    }
  };

  if (isLoading) return null;
  if (isAuthenticated) return <Navigate to="/" replace />;

  return (
    <div className="sign-in min-h-svh w-full flex flex-col justify-center items-center p-4 sm:p-6 bg-bg text-text selection:bg-brand selection:text-brand-contrast relative overflow-hidden">
      <div className="relative w-full max-w-[420px]">
        <div className="sign-in-panel rounded-[30px] p-6 sm:p-9 animate-scaleUp">
          <div className="text-center mb-7">
            <img src="/2.jpeg" alt="" className="mx-auto mb-4 w-[68px] h-[68px] rounded-[18px] shadow-card" />
            <h1 className="text-[29px] leading-tight tracking-[-.04em] font-semibold">{settings.companyName}</h1>
            <p className="text-[14px] text-muted mt-1.5">Sign in to your workspace</p>
          </div>

          {errorMessage && (
            <div className="mb-5 p-3.5 rounded-lg bg-status-danger-bg border border-status-danger/25 text-[13px] font-medium text-status-danger flex items-start gap-2">
              <span className="font-bold">•</span>
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <FormField label="Username or email" htmlFor="username">
              <div className="relative">
                <Input
                  type="text"
                  id="username" autoComplete="username"
                  placeholder="Enter username or email"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="pl-10"
                  required
                />
                <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              </div>
            </FormField>

            <FormField label="Password" htmlFor="password">
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  id="password" autoComplete="current-password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 pr-10"
                  required
                />
                <Lock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-text transition-colors duration-150"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </FormField>

            <div className="flex items-center justify-end -mt-1">
              <button
                type="button"
                onClick={handleOpenForgotModal}
                className="text-[13px] font-medium text-accent hover:underline transition-colors focus:outline-none"
              >
                Forgot password?
              </button>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                size="lg"
                loading={loading}
                className="w-full"
                icon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
              >
                Sign in
              </Button>
            </div>
          </form>

          <div className="mt-6 pt-5 border-t border-border flex items-center justify-center gap-2 text-[12px] text-muted">
            <ShieldCheck className="w-3.5 h-3.5 text-status-active" aria-hidden="true" />
            <span>Your workspace is private to your account</span>
          </div>
        </div>

        {/* Footer info */}
        <p className="text-center text-[12px] text-muted mt-6">
          © {currentYear} RGS Enterprises. All rights reserved.
        </p>
      </div>

      {/* ========================================================================= */}
      {/* FORGOT PASSWORD MODAL (Email verification)                */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isForgotModalOpen}
        onClose={() => setIsForgotModalOpen(false)}
        title={forgotStep === 1 ? 'Reset Password' : 'Enter Verification Code'}
        description={
          forgotStep === 1
            ? 'Enter your registered email to receive a six-digit code.'
            : `Enter the 6-digit OTP dispatched to ${forgotEmail} and set your new password.`
        }
      >
        <div className="space-y-4">
          {forgotError && (
            <div className="p-3.5 rounded-lg bg-status-danger-bg border border-status-danger/25 text-[13px] font-medium text-status-danger flex items-start gap-2">
              <span className="font-bold">•</span>
              <span>{forgotError}</span>
            </div>
          )}

          {forgotStep === 1 ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <FormField label="Registered Email Address" required>
                <div className="relative">
                  <Input
                    type="email"
                    placeholder="e.g. name@rgsenterprises.com"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    className="pl-10"
                    autoFocus
                    required
                  />
                  <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </FormField>

              <p className="text-[12px] text-muted leading-relaxed">
                The code expires in 10 minutes. Requesting a new one replaces the old code.
              </p>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-border/70">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setIsForgotModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={forgotLoading}
                  icon={<KeyRound className="w-4 h-4" />}
                >
                  Send OTP Code
                </Button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerifyAndResetPassword} className="space-y-4">
              <FormField label="6-Digit Verification Code (OTP)" required>
                <div className="relative flex items-center">
                  <Input
                    type="text"
                    maxLength={6}
                    placeholder="123456"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    className="text-center font-mono tracking-widest text-lg font-medium pr-20 tabular-nums"
                    autoFocus
                    required
                  />
                  <div className="absolute right-2 flex items-center gap-1">
                    {otp ? (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(otp);
                          toastSuccess('OTP copied to clipboard!');
                        }}
                        className="w-8 h-8 rounded-pill inline-flex items-center justify-center text-muted hover:text-accent hover:bg-surface-sunken transition-colors"
                        title="Copy OTP"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const text = await navigator.clipboard.readText();
                            const clean = text.replace(/\D/g, '').slice(0, 6);
                            if (clean) {
                              setOtp(clean);
                              toastSuccess('Pasted OTP from clipboard!');
                            }
                          } catch {
                            // clipboard read permission or empty
                          }
                        }}
                        className="px-2.5 py-1 rounded-pill text-[11px] font-medium text-accent hover:bg-accent-soft transition-colors flex items-center gap-1"
                        title="Paste OTP from clipboard"
                      >
                        <Clipboard className="w-3.5 h-3.5" />
                        <span>Paste</span>
                      </button>
                    )}
                  </div>
                </div>
              </FormField>

              <FormField label="New Password (min 8 characters)" required>
                <div className="relative">
                  <Input
                    type={showNewPassword ? 'text' : 'password'}
                    placeholder="Enter strong new password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-text"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </FormField>

              <FormField label="Confirm New Password" required>
                <div className="relative">
                  <Input
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Repeat new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-text"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </FormField>

              <div className="flex items-center justify-between text-[12px] text-muted pt-1">
                <button
                  type="button"
                  onClick={() => setForgotStep(1)}
                  className="inline-flex items-center gap-1 text-accent hover:underline font-medium"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Change Email
                </button>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={forgotLoading}
                  className="inline-flex items-center gap-1 text-muted hover:text-accent hover:underline font-medium"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Resend OTP
                </button>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-border/70">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setIsForgotModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={forgotLoading}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  Verify & Reset Password
                </Button>
              </div>
            </form>
          )}
        </div>
      </Modal>
    </div>
  );
};

