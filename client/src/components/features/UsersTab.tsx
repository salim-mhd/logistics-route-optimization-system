import React, { useCallback, useEffect, useState } from 'react';
import { Lock, Mail, Pencil, Shield, Trash2, User as UserIcon, UserPlus } from 'lucide-react';
import {
  CommonBadge,
  CommonButton,
  CommonCard,
  CommonDropdown,
  CommonModal,
  CommonTable,
  CommonTableColumn,
  CommonTextInput,
} from '../common';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { AuthUser, UserRole } from '../../types';

interface UsersTabProps {
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

const EMPTY_FORM = {
  name: '',
  email: '',
  password: '',
  role: 'VIEWER' as UserRole,
  isActive: 'true',
};

export const UsersTab: React.FC<UsersTabProps> = ({ onError, onSuccess }) => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AuthUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AuthUser | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<AuthUser[]>('/users?limit=100');
      setUsers(res.data);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const openCreateModal = () => {
    setEditingUser(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (u: AuthUser) => {
    setEditingUser(u);
    setForm({
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      isActive: String(u.isActive !== false),
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (form.name.trim().length < 2) {
      onError('Name must be at least 2 characters.');
      return;
    }
    if (!form.email.trim()) {
      onError('Email is required.');
      return;
    }
    if (!editingUser && form.password.length < 6) {
      onError('Password must be at least 6 characters.');
      return;
    }
    if (editingUser && form.password && form.password.length < 6) {
      onError('New password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingUser) {
        await apiRequest<AuthUser>(`/users/${editingUser.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: form.name.trim(),
            email: form.email.trim(),
            role: form.role,
            isActive: form.isActive === 'true',
            ...(form.password ? { password: form.password } : {}),
          }),
        });
        onSuccess(`User ${form.email.trim()} updated.`);
      } else {
        await apiRequest<AuthUser>('/users', {
          method: 'POST',
          body: JSON.stringify({
            name: form.name.trim(),
            email: form.email.trim(),
            password: form.password,
            role: form.role,
          }),
        });
        onSuccess(`User ${form.email.trim()} (${form.role}) created.`);
      }
      setModalOpen(false);
      setEditingUser(null);
      await loadUsers();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save user.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/users/${deleteTarget.id}`, { method: 'DELETE' });
      onSuccess(`User ${deleteTarget.email} deleted.`);
      setDeleteTarget(null);
      await loadUsers();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete user.');
    } finally {
      setDeleting(false);
    }
  };

  const columns: CommonTableColumn<AuthUser>[] = [
    {
      key: 'name',
      header: 'Name',
      render: (u) => (
        <span className="inline-flex items-center gap-2 font-medium text-text-primary">
          <UserIcon className="h-3.5 w-3.5 text-text-muted" />
          {u.name}
        </span>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      render: (u) => <span className="font-mono text-xs text-text-secondary">{u.email}</span>,
    },
    {
      key: 'role',
      header: 'Role',
      align: 'center',
      render: (u) => (
        <CommonBadge
          variant={u.role === 'ADMIN' ? 'primary' : u.role === 'DISPATCHER' ? 'info' : 'neutral'}
        >
          <Shield className="h-3 w-3" />
          {u.role}
        </CommonBadge>
      ),
    },
    {
      key: 'isActive',
      header: 'Status',
      align: 'center',
      render: (u) => (
        <CommonBadge variant={u.isActive !== false ? 'success' : 'neutral'}>
          {u.isActive !== false ? 'Active' : 'Inactive'}
        </CommonBadge>
      ),
    },
    {
      key: 'createdAt',
      header: 'Created',
      align: 'right',
      render: (u) => (
        <span className="text-xs text-text-muted tabular-nums">
          {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (u) => {
        const isSelf = currentUser?.id === u.id;
        return (
          <div className="flex items-center justify-end gap-1">
            <CommonButton
              size="sm"
              variant="ghost"
              onClick={() => openEditModal(u)}
              aria-label="Edit user"
              title="Edit user"
              className="px-2"
            >
              <Pencil className="h-3.5 w-3.5" />
            </CommonButton>
            <CommonButton
              size="sm"
              variant="danger-ghost"
              disabled={isSelf}
              onClick={() => setDeleteTarget(u)}
              aria-label="Delete user"
              title={isSelf ? 'Cannot delete your own account' : 'Delete user'}
              className="px-2"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </CommonButton>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <CommonCard
        title="User Management (Admin Only)"
        subtitle="View accounts and create, edit, or remove users with assigned access roles."
        actions={
          <CommonButton
            variant="primary"
            leftIcon={<UserPlus className="h-4 w-4" />}
            onClick={openCreateModal}
          >
            Create User
          </CommonButton>
        }
      >
        <CommonTable
          columns={columns}
          data={users}
          rowKey={(u) => u.id}
          loading={loading}
          enablePagination
          pageSize={8}
          enableFilter
          filterPlaceholder="Search name, email, or role..."
          emptyMessage="No users found."
        />
      </CommonCard>

      {/* Create / Edit User Modal */}
      <CommonModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? 'Edit User' : 'Create New User'}
        subtitle={
          editingUser
            ? `Update account details for ${editingUser.email}.`
            : 'Create a new user account and assign an access role.'
        }
        footer={
          <>
            <CommonButton variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </CommonButton>
            <CommonButton
              variant="primary"
              loading={submitting}
              onClick={handleSave}
              leftIcon={editingUser ? <Pencil className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            >
              {editingUser ? 'Save Changes' : 'Create User'}
            </CommonButton>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <CommonTextInput
            label="Full Name"
            required
            placeholder="e.g. Morgan Taylor"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            leftIcon={<UserIcon className="h-4 w-4" />}
          />
          <CommonTextInput
            label="Email Address"
            type="email"
            required
            placeholder="user@logistics.io"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            leftIcon={<Mail className="h-4 w-4" />}
          />
          <CommonTextInput
            label={editingUser ? 'New Password (optional)' : 'Initial Password'}
            type="password"
            required={!editingUser}
            placeholder={editingUser ? 'Leave blank to keep current password' : 'At least 6 characters'}
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            leftIcon={<Lock className="h-4 w-4" />}
          />
          <CommonDropdown
            label="Role"
            required
            value={form.role}
            onChange={(v) => setForm((f) => ({ ...f, role: v as UserRole }))}
            options={[
              { value: 'VIEWER', label: 'Viewer', subLabel: 'Read-only access to dashboard & optimizer' },
              { value: 'DISPATCHER', label: 'Dispatcher', subLabel: 'Create & update routes, hubs, traffic, deliveries' },
              { value: 'ADMIN', label: 'Admin', subLabel: 'Full access including delete & user creation' },
            ]}
          />
          {editingUser && (
            <CommonDropdown
              label="Account Status"
              disabled={currentUser?.id === editingUser.id}
              value={form.isActive}
              onChange={(v) => setForm((f) => ({ ...f, isActive: v }))}
              options={[
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Inactive' },
              ]}
            />
          )}
        </div>
      </CommonModal>

      {/* Delete Confirmation Modal */}
      <CommonModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete User"
        size="sm"
        footer={
          <>
            <CommonButton variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </CommonButton>
            <CommonButton variant="danger" loading={deleting} onClick={handleConfirmDelete}>
              Delete User
            </CommonButton>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          Are you sure you want to delete user{' '}
          <strong className="text-text-primary">{deleteTarget?.name}</strong> (
          <span className="font-mono">{deleteTarget?.email}</span>)? This action cannot be undone.
        </p>
      </CommonModal>
    </>
  );
};
