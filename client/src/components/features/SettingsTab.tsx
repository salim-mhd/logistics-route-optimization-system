import React, { useState } from 'react';
import { KeyRound, Lock, Mail, Shield, User as UserIcon } from 'lucide-react';
import { CommonBadge, CommonButton, CommonCard, CommonTextInput } from '../common';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';

interface SettingsTabProps {
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({ onError, onSuccess }) => {
  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentPassword || !newPassword || !confirmPassword) {
      onError('Please fill in all password fields.');
      return;
    }
    if (newPassword.length < 6) {
      onError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      onError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest<{ updated: boolean }>('/auth/password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onSuccess('Password updated successfully.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) return null;

  const roleBadgeVariant =
    user.role === 'ADMIN' ? 'primary' : user.role === 'DISPATCHER' ? 'info' : 'neutral';

  return (
    <div className="flex flex-col gap-5">
      <CommonCard
        title="Account Details"
        subtitle="Your signed-in user profile and assigned access role."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-border bg-canvas px-4 py-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-text-muted uppercase">
              <UserIcon className="h-3.5 w-3.5" />
              Name
            </div>
            <div className="mt-1 text-sm font-semibold text-text-primary">{user.name}</div>
          </div>

          <div className="rounded-md border border-border bg-canvas px-4 py-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-text-muted uppercase">
              <Mail className="h-3.5 w-3.5" />
              Email
            </div>
            <div className="mt-1 truncate font-mono text-sm text-text-primary">{user.email}</div>
          </div>

          <div className="rounded-md border border-border bg-canvas px-4 py-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-text-muted uppercase">
              <Shield className="h-3.5 w-3.5" />
              Role
            </div>
            <div className="mt-1">
              <CommonBadge variant={roleBadgeVariant}>{user.role}</CommonBadge>
            </div>
          </div>
        </div>
      </CommonCard>

      <CommonCard
        title="Change Password"
        subtitle="Update your account password. Your current password is required to confirm."
      >
        <form onSubmit={handleChangePassword} className="grid max-w-xl grid-cols-1 gap-4">
          <CommonTextInput
            label="Current Password"
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Enter current password"
            leftIcon={<Lock className="h-4 w-4" />}
            autoComplete="current-password"
          />

          <CommonTextInput
            label="New Password"
            type="password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="At least 6 characters"
            leftIcon={<KeyRound className="h-4 w-4" />}
            autoComplete="new-password"
          />

          <CommonTextInput
            label="Confirm New Password"
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter new password"
            leftIcon={<KeyRound className="h-4 w-4" />}
            autoComplete="new-password"
          />

          <div className="pt-1">
            <CommonButton
              type="submit"
              variant="primary"
              loading={submitting}
              leftIcon={<KeyRound className="h-4 w-4" />}
            >
              Update Password
            </CommonButton>
          </div>
        </form>
      </CommonCard>
    </div>
  );
};
