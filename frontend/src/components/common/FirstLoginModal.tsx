import React, { useState, useEffect, useRef, useId, useMemo } from 'react';
import {
  User as UserIcon,
  Lock,
  Mail,
  Check,
  X,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authApi } from '../../services/api';

/**
 * FirstLoginModal
 * Mandatory first-time onboarding modal: sets custom username & password.
 * Follows the "Minimal Text Rule", Apple-inspired Inter design system,
 * 8px grid, WCAG AA accessibility, and responsive full-screen sheet on mobile.
 */
export const FirstLoginModal: React.FC = () => {
  const { user, mustChangePassword, setMustChangePassword, updateUser, logout } = useAuth();
  const { success } = useToast();

  // Accessibility IDs
  const usernameId = useId();
  const emailId = useId();
  const newPasswordId = useId();
  const confirmPasswordId = useId();

  // Input refs for programmatic focus on validation failure
  const usernameInputRef = useRef<HTMLInputElement>(null);
  const newPasswordInputRef = useRef<HTMLInputElement>(null);
  const confirmPasswordInputRef = useRef<HTMLInputElement>(null);

  // Form states
  const [username, setUsername] = useState(user?.username || '');
  const [email, setEmail] = useState(user?.email || '');
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Visibility toggles
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isCapsLockOn, setIsCapsLockOn] = useState(false);

  // Field focus & blur tracking
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [newPasswordFocused, setNewPasswordFocused] = useState(false);
  const [confirmPasswordTouched, setConfirmPasswordTouched] = useState(false);

  // Username validation & availability checking
  const [isCheckingUsername, setIsCheckingUsername] = useState(false);
  const [isUsernameAvailable, setIsUsernameAvailable] = useState<boolean | null>(null);
  const [usernameError, setUsernameError] = useState<string | null>(null);

  // Submission & network error states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccessState, setIsSuccessState] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);

  // Avatar initials & display name
  const displayName = user?.fullName || user?.username || 'User';
  const initials = useMemo(() => {
    if (!displayName) return 'U';
    const parts = displayName.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return displayName.slice(0, 2).toUpperCase();
  }, [displayName]);

  // Sync state once if user loads after mount
  const hasSyncedUserRef = useRef(false);
  useEffect(() => {
    if (hasSyncedUserRef.current || !user) return;
    hasSyncedUserRef.current = true;
    if (user.fullName || user.username) {
      setUsername((prev) => prev || user.fullName || user.username);
    }
    if (user.email) {
      setEmail((prev) => prev || user.email);
    }
  }, [user]);

  // Username syntax validation: 3-30 letters, numbers, spaces, underscores, dots, hyphens
  const isUsernameSyntaxValid = useMemo(() => {
    const trimmed = username.trim();
    return trimmed.length >= 3 && trimmed.length <= 30 && /^[a-zA-Z0-9_.\- ]+$/.test(trimmed);
  }, [username]);

  // Check if username matches current user's username or full name
  const isCurrentUsername = useMemo(() => {
    const trimmed = username.trim().toLowerCase();
    const currentUsername = (user?.username || '').trim().toLowerCase();
    const currentFullName = (user?.fullName || '').trim().toLowerCase();
    return (
      trimmed.length >= 3 &&
      (trimmed === currentUsername || trimmed === currentFullName)
    );
  }, [username, user?.username, user?.fullName]);

  const isUsernameValidAndAvailable = useMemo(() => {
    if (!username.trim() || !isUsernameSyntaxValid) return false;
    if (isCurrentUsername) return true;
    return isUsernameAvailable === true || isUsernameAvailable === null;
  }, [username, isUsernameSyntaxValid, isCurrentUsername, isUsernameAvailable]);

  // Debounced availability check
  useEffect(() => {
    const trimmed = username.trim();
    if (!trimmed || isCurrentUsername) {
      setIsCheckingUsername(false);
      setIsUsernameAvailable(true);
      setUsernameError(null);
      return;
    }

    if (!isUsernameSyntaxValid) {
      setIsCheckingUsername(false);
      setIsUsernameAvailable(false);
      if (usernameTouched) {
        setUsernameError('Use 3–30 letters, numbers, spaces or underscores.');
      }
      return;
    }

    setIsCheckingUsername(true);
    setUsernameError(null);

    const timer = setTimeout(async () => {
      try {
        const res = (await authApi.checkUsername(trimmed)) as any;
        if (res && res.available) {
          setIsUsernameAvailable(true);
          setUsernameError(null);
        } else {
          setIsUsernameAvailable(false);
          setUsernameError('Already taken');
        }
      } catch {
        // Fallback: If network check fails, allow user to proceed
        setIsUsernameAvailable(true);
      } finally {
        setIsCheckingUsername(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [username, isUsernameSyntaxValid, usernameTouched, isCurrentUsername]);

  // Password rules checklist
  const passwordRules = useMemo(() => {
    return [
      { id: 'length', label: '8+ characters', met: newPassword.length >= 8 },
      { id: 'uppercase', label: 'Uppercase letter', met: /[A-Z]/.test(newPassword) },
      { id: 'number', label: 'Number', met: /[0-9]/.test(newPassword) },
      { id: 'symbol', label: 'Symbol', met: /[^A-Za-z0-9]/.test(newPassword) },
    ];
  }, [newPassword]);

  const unmetPasswordRules = useMemo(() => {
    return passwordRules.filter((r) => !r.met);
  }, [passwordRules]);

  const isPasswordValid = unmetPasswordRules.length === 0;

  // Password strength score (0 to 4)
  const strengthScore = useMemo(() => {
    return passwordRules.filter((r) => r.met).length;
  }, [passwordRules]);

  // Confirm password validation
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const showConfirmMismatch =
    confirmPasswordTouched && confirmPassword.length > 0 && newPassword !== confirmPassword;

  // Overall form validity
  const isFormValid =
    isUsernameSyntaxValid &&
    isUsernameValidAndAvailable &&
    isPasswordValid &&
    passwordsMatch &&
    !isSubmitting;

  // Track Caps Lock state
  const handlePasswordKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    setIsCapsLockOn(e.getModifierState && e.getModifierState('CapsLock'));
  };

  const handleBlurUsername = () => {
    setUsernameTouched(true);
    if (!isUsernameSyntaxValid && username.trim()) {
      setUsernameError('Use 3–30 letters, numbers, spaces or underscores.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNetworkError(null);

    // Validation guard: move focus to first invalid field
    if (!isUsernameSyntaxValid || isUsernameAvailable === false) {
      setUsernameTouched(true);
      usernameInputRef.current?.focus();
      return;
    }
    if (!isPasswordValid) {
      newPasswordInputRef.current?.focus();
      return;
    }
    if (!passwordsMatch) {
      setConfirmPasswordTouched(true);
      confirmPasswordInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authApi.updateProfile({
        username: username.trim(),
        newUsername: username.trim(),
        email: email.trim() || undefined,
        newEmail: email.trim() || undefined,
        newPassword,
      });

      if (res && (res as any).token) {
        localStorage.setItem('token', (res as any).token);
      }

      updateUser({
        username: username.trim(),
        email: email.trim(),
        mustChangePassword: false,
      });

      setIsSuccessState(true);

      // Brief success animation before dismissing modal
      setTimeout(() => {
        setMustChangePassword(false);
        success('Account set up successfully! Welcome to your dashboard.');
      }, 750);
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Unable to save your account details. Please check your network connection and try again.';
      setNetworkError(msg);
      setIsSubmitting(false);
    }
  };

  if (!mustChangePassword) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-modal-title"
      aria-describedby="setup-modal-desc"
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm animate-fadeIn duration-220"
    >
      {/* Modal Container: 100% solid opaque */}
      <div className="w-full h-full sm:h-auto sm:max-w-[480px] bg-surface-raised opacity-100 sm:rounded-modal shadow-pop border border-border flex flex-col justify-between overflow-y-auto max-sm:p-6 p-8 transition-all duration-220 motion-reduce:transition-none">
        <div>
          {/* 1. Header */}
          <div className="mb-5">
            <h1
              id="setup-modal-title"
              className="text-[28px] leading-[36px] font-light tracking-[-0.015em] text-text"
            >
              Set up your <span className="font-normal">account</span>
            </h1>
            <p
              id="setup-modal-desc"
              className="text-[13px] leading-[18px] text-muted mt-1"
            >
              Choose a username and password.
            </p>
          </div>

          {/* 2. Welcome Row */}
          <div className="flex items-center gap-3 py-3 px-4 mb-5 rounded-lg bg-surface-raised border border-border/70">
            <div
              className="w-9 h-9 rounded-pill bg-brand text-brand-contrast font-medium text-xs flex items-center justify-center shrink-0 select-none"
              aria-hidden="true"
            >
              {initials}
            </div>
            <p className="text-[13px] font-normal text-muted truncate">
              Welcome, <span className="font-medium text-text">{displayName}</span>
            </p>
          </div>

          {/* Network Failure Banner with Retry */}
          {networkError && (
            <div
              role="alert"
              aria-live="polite"
              className="mb-4 p-3.5 rounded-lg bg-status-danger-bg border border-status-danger/25 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-status-danger shrink-0 mt-0.5" />
              <div className="flex-1 text-xs text-status-danger">
                <p>{networkError}</p>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="mt-1.5 font-medium text-text hover:underline"
                >
                  Try again
                </button>
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* 3. Username */}
            <div>
              <label
                htmlFor={usernameId}
                className="block text-[13px] font-medium text-text mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none">
                  <UserIcon className="w-4 h-4" />
                </span>
                <input
                  id={usernameId}
                  ref={usernameInputRef}
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (usernameError) setUsernameError(null);
                  }}
                  onBlur={handleBlurUsername}
                  placeholder="e.g. Sai Babu P"
                  autoComplete="username"
                  required
                  aria-invalid={Boolean(usernameError)}
                  aria-describedby={usernameError ? `${usernameId}-error` : undefined}
                  className={`w-full h-12 pl-10 pr-10 text-sm font-normal rounded-[16px] bg-surface-raised text-text border transition-all duration-150 outline-none ${
                    usernameError
                      ? 'border-status-danger focus:ring-2 focus:ring-status-danger/20'
                      : isUsernameValidAndAvailable && !isCheckingUsername
                      ? 'border-status-active focus:ring-2 focus:ring-status-active/20'
                      : 'border-border focus:border-brand focus:ring-2 focus:ring-ring/20'
                  }`}
                />
                {/* Status indicator inside field */}
                <div className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center">
                  {isCheckingUsername && (
                    <Loader2 className="w-4 h-4 text-muted animate-spin" />
                  )}
                  {!isCheckingUsername && isUsernameValidAndAvailable && (
                    <Check className="w-4 h-4 text-status-active" />
                  )}
                  {!isCheckingUsername && usernameError && (
                    <X className="w-4 h-4 text-status-danger" />
                  )}
                </div>
              </div>
              {/* Minimal Text Rule: Appears ONLY on error */}
              {usernameError && (
                <p
                  id={`${usernameId}-error`}
                  aria-live="polite"
                  className="text-[12px] text-status-danger mt-1 pl-1"
                >
                  {usernameError}
                </p>
              )}
            </div>

            {/* 4. Email */}
            <div>
              <label
                htmlFor={emailId}
                className="block text-[13px] font-medium text-text mb-1.5"
              >
                Email address
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none">
                  {isEditingEmail ? <Mail className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                </span>
                <input
                  id={emailId}
                  type="email"
                  value={email}
                  readOnly={!isEditingEmail}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  autoComplete="email"
                  className={`w-full h-12 pl-10 pr-20 text-sm rounded-[16px] border text-text transition-all duration-150 outline-none ${
                    isEditingEmail
                      ? 'bg-surface-raised border-brand focus:ring-2 focus:ring-ring/20'
                      : 'bg-surface-sunken border-border text-muted cursor-default'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setIsEditingEmail(!isEditingEmail)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-accent hover:underline px-1.5 py-0.5"
                >
                  {isEditingEmail ? 'Done' : 'Change'}
                </button>
              </div>
            </div>

            {/* 5. New Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor={newPasswordId}
                  className="text-[13px] font-medium text-text"
                >
                  New password
                </label>
                {isCapsLockOn && (
                  <span
                    aria-live="assertive"
                    className="text-[11px] font-medium text-status-maint animate-pulse"
                  >
                    Caps Lock is on
                  </span>
                )}
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  id={newPasswordId}
                  ref={newPasswordInputRef}
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  onFocus={() => setNewPasswordFocused(true)}
                  onKeyDown={handlePasswordKey}
                  onKeyUp={handlePasswordKey}
                  placeholder="Set your password"
                  autoComplete="new-password"
                  required
                  aria-invalid={newPassword.length > 0 && !isPasswordValid}
                  className="w-full h-12 pl-10 pr-10 text-sm font-normal rounded-[16px] bg-surface-raised text-text border border-border focus:border-brand focus:ring-2 focus:ring-ring/20 transition-all duration-150 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-text transition-colors"
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {(newPasswordFocused || newPassword.length > 0) && (
                <div className="mt-2 space-y-2">
                  <div className="w-full h-1.5 bg-surface-sunken rounded-pill overflow-hidden flex gap-1">
                    {[1, 2, 3, 4].map((step) => {
                      const isActive = strengthScore >= step;
                      let barColor = 'bg-border';
                      if (isActive) {
                        if (strengthScore <= 1) barColor = 'bg-status-danger';
                        else if (strengthScore === 2) barColor = 'bg-status-maint';
                        else if (strengthScore === 3) barColor = 'bg-accent';
                        else barColor = 'bg-status-active';
                      }
                      return (
                        <div
                          key={step}
                          className={`flex-1 h-full rounded-pill transition-all duration-220 ${barColor}`}
                        />
                      );
                    })}
                  </div>

                  {unmetPasswordRules.length > 0 && (
                    <div
                      aria-live="polite"
                      className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5 text-[11px] text-muted"
                    >
                      {unmetPasswordRules.map((rule) => (
                        <span key={rule.id} className="inline-flex items-center gap-1">
                          <span className="w-1 h-1 rounded-full bg-muted" />
                          {rule.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 6. Confirm Password */}
            <div>
              <label
                htmlFor={confirmPasswordId}
                className="block text-[13px] font-medium text-text mb-1.5"
              >
                Confirm password
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  id={confirmPasswordId}
                  ref={confirmPasswordInputRef}
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onBlur={() => setConfirmPasswordTouched(true)}
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  required
                  aria-invalid={Boolean(showConfirmMismatch)}
                  className={`w-full h-12 pl-10 pr-10 text-sm font-normal rounded-[16px] bg-surface-raised text-text border transition-all duration-150 outline-none ${
                    showConfirmMismatch
                      ? 'border-status-danger focus:ring-2 focus:ring-status-danger/20'
                      : passwordsMatch
                      ? 'border-status-active focus:ring-2 focus:ring-status-active/20'
                      : 'border-border focus:border-brand focus:ring-2 focus:ring-ring/20'
                  }`}
                />
                <div className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                  {passwordsMatch && (
                    <Check className="w-4 h-4 text-status-active" />
                  )}
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="text-muted hover:text-text transition-colors"
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              {showConfirmMismatch && (
                <p
                  aria-live="polite"
                  className="text-[12px] text-status-danger mt-1 pl-1"
                >
                  Passwords don't match
                </p>
              )}
            </div>

            {/* 7. Primary Action Pill "Save & Continue" */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={!isFormValid}
                className={`w-full h-[52px] rounded-pill font-medium text-[15px] flex items-center justify-center gap-2 transition-all duration-150 active:scale-[0.97] ${
                  isSuccessState
                    ? 'bg-status-active text-brand-contrast'
                    : isFormValid
                    ? 'bg-brand hover:bg-brand-hover active:bg-brand-pressed text-brand-contrast'
                    : 'bg-surface-sunken text-text-disabled cursor-not-allowed border border-border'
                }`}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving…</span>
                  </>
                ) : isSuccessState ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Saved! Entering dashboard…</span>
                  </>
                ) : (
                  <>
                    <span>Save & Continue</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Sign out link */}
        <div className="mt-6 pt-3 text-center border-t border-border/70">
          <button
            type="button"
            onClick={logout}
            className="text-xs font-medium text-muted hover:text-text transition-colors"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
};
