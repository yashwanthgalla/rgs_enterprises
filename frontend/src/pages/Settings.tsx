import React, { useState } from 'react';
import {
  Save,
  Key,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { FormField, Input } from '../components/ui/Input';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../services/api';

export const Settings: React.FC = () => {
  const { user, updateUser } = useAuth();
  const { success, error } = useToast();

  // Profile State
  const [profileData, setProfileData] = useState({
    username: user?.username || '',
    email: user?.email || '',
    fullName: user?.fullName || '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [profileLoading, setProfileLoading] = useState(false);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (profileData.newPassword) {
      if (!profileData.currentPassword) {
        error('Please enter your current password to set a new password');
        return;
      }
      if (profileData.newPassword !== profileData.confirmPassword) {
        error('New passwords do not match');
        return;
      }
      if (profileData.newPassword.length < 6) {
        error('New password must be at least 6 characters long');
        return;
      }
    }

    setProfileLoading(true);
    try {
      const payload: any = {
        username: profileData.username.trim() || undefined,
        newUsername: profileData.username.trim() || undefined,
        email: profileData.email.trim() || undefined,
        newEmail: profileData.email.trim() || undefined,
        fullName: profileData.fullName.trim() || undefined,
        newFullName: profileData.fullName.trim() || undefined,
      };

      if (profileData.newPassword) {
        payload.currentPassword = profileData.currentPassword;
        payload.newPassword = profileData.newPassword;
      }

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

      setProfileData((prev) => ({
        ...prev,
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      }));

      success('Profile and credentials updated successfully!');
    } catch (err: any) {
      error(err.response?.data?.message || err.message || 'Failed to update credentials');
    } finally {
      setProfileLoading(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn max-w-4xl">
      {/* Top Header */}
      <div>
        <h1 className="text-[32px] leading-[38px] lg:text-[40px] lg:leading-[44px] font-light tracking-[-0.02em] text-text">
          Settings &amp; <span className="font-normal">Security</span>
        </h1>
        <p className="text-[14px] leading-[22px] text-muted mt-1">
          Update your administrator credentials, email, and password security
        </p>
      </div>

      {/* Admin Profile & Password */}
      <Card variant="form" padded>
        <div className="flex items-center gap-3 pb-5 border-b border-border/70">
          <div className="w-11 h-11 rounded-pill bg-accent-soft text-accent flex items-center justify-center shrink-0">
            <Key className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-[20px] leading-[28px] font-medium text-text">
              Administrator Credentials &amp; Profile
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

          <FormField label="Admin Email" required hint="Password reset & system notices">
            <Input
              type="email"
              value={profileData.email}
              onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
              required
            />
          </FormField>

          <div className="pt-4 border-t border-border">
            <h3 className="text-[12px] leading-[16px] font-semibold uppercase tracking-wider text-muted mb-3">
              Change Password (Leave blank to keep current)
            </h3>

            <FormField label="Current Password" hint="Required if changing password">
              <Input
                type="password"
                placeholder="Enter current password"
                value={profileData.currentPassword}
                onChange={(e) => setProfileData({ ...profileData, currentPassword: e.target.value })}
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
              <FormField label="New Password">
                <Input
                  type="password"
                  placeholder="Min 6 characters"
                  value={profileData.newPassword}
                  onChange={(e) => setProfileData({ ...profileData, newPassword: e.target.value })}
                />
              </FormField>

              <FormField label="Confirm New Password">
                <Input
                  type="password"
                  placeholder="Confirm new password"
                  value={profileData.confirmPassword}
                  onChange={(e) => setProfileData({ ...profileData, confirmPassword: e.target.value })}
                />
              </FormField>
            </div>
          </div>

          <div className="flex justify-end pt-3">
            <Button
              type="submit"
              loading={profileLoading}
              icon={<Save className="w-4 h-4" />}
            >
              Update Credentials
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

