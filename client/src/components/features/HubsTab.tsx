import React, { useState } from 'react';
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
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
import { LocationMapPicker, PickedLocation } from '../LocationMapPicker';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { Hub } from '../../types';

interface HubsTabProps {
  hubs: Hub[];
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

const EMPTY_FORM = {
  code: '',
  name: '',
  city: '',
  state: '',
  country: 'USA',
  lat: '47.6062',
  lng: '-122.3321',
  capacity: '850',
  isActive: 'true',
};

export const HubsTab: React.FC<HubsTabProps> = ({ hubs, onRefresh, onError, onSuccess }) => {
  const { canMutate, isAdmin } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHub, setEditingHub] = useState<Hub | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Hub | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const openCreateModal = () => {
    setEditingHub(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (hub: Hub) => {
    setEditingHub(hub);
    setForm({
      code: hub.code,
      name: hub.name,
      city: hub.city,
      state: hub.state || '',
      country: hub.country || 'USA',
      lat: String(hub.coordinates.lat),
      lng: String(hub.coordinates.lng),
      capacity: String(hub.capacity),
      isActive: String(hub.isActive),
    });
    setModalOpen(true);
  };

  const handleMapPick = (loc: PickedLocation) => {
    setForm((f) => ({
      ...f,
      lat: String(loc.lat),
      lng: String(loc.lng),
      ...(loc.city ? { city: loc.city } : {}),
      ...(loc.state ? { state: loc.state } : {}),
      ...(loc.country ? { country: loc.country } : {}),
    }));
  };

  const handleSave = async () => {
    setSubmitting(true);
    try {
      const payload = {
        code: form.code.toUpperCase().trim(),
        name: form.name.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        country: form.country.trim() || 'USA',
        coordinates: { lat: Number(form.lat), lng: Number(form.lng) },
        capacity: Number(form.capacity),
        ...(editingHub ? { isActive: form.isActive === 'true' } : {}),
      };

      if (editingHub) {
        await apiRequest(`/hubs/${editingHub.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        onSuccess(`Hub ${payload.code} updated.`);
      } else {
        await apiRequest('/hubs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onSuccess(`Hub ${payload.code} created.`);
      }
      setModalOpen(false);
      setEditingHub(null);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save hub');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiRequest<{ removedRoutes?: number }>(`/hubs/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const removed = res.data.removedRoutes ?? 0;
      onSuccess(
        `Hub ${deleteTarget.code} deleted${removed > 0 ? ` (${removed} connected route(s) removed)` : ''}.`
      );
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete hub');
    } finally {
      setDeleting(false);
    }
  };

  const columns: CommonTableColumn<Hub>[] = [
    {
      key: 'code',
      header: 'Hub Code',
      render: (h) => (
        <span className="inline-flex items-center gap-1.5 font-mono font-bold text-primary">
          <MapPin className="h-3.5 w-3.5" />
          {h.code}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Facility Name',
      render: (h) => <span className="font-medium text-text-primary">{h.name}</span>,
    },
    {
      key: 'city',
      header: 'City / State',
      filterValue: (h) => `${h.city} ${h.state ?? ''}`,
      render: (h) => (
        <span>
          {h.city}
          {h.state ? `, ${h.state}` : ''}
        </span>
      ),
    },
    {
      key: 'coordinates',
      header: 'Coordinates',
      align: 'right',
      sortValue: (h) => h.coordinates.lat,
      render: (h) => (
        <span className="font-mono text-xs text-text-secondary tabular-nums">
          {h.coordinates.lat.toFixed(4)}, {h.coordinates.lng.toFixed(4)}
        </span>
      ),
    },
    {
      key: 'capacity',
      header: 'Capacity',
      align: 'right',
      render: (h) => <span className="tabular-nums">{h.capacity} shipments</span>,
    },
    {
      key: 'isActive',
      header: 'Status',
      align: 'center',
      render: (h) => (
        <CommonBadge variant={h.isActive ? 'success' : 'neutral'}>
          {h.isActive ? 'Operational' : 'Inactive'}
        </CommonBadge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (h) => (
        <div className="flex items-center justify-end gap-1">
          {canMutate && (
            <CommonButton
              size="sm"
              variant="ghost"
              onClick={() => openEditModal(h)}
              aria-label="Edit hub"
              title="Edit hub"
              className="px-2"
            >
              <Pencil className="h-3.5 w-3.5" />
            </CommonButton>
          )}
          {isAdmin && (
            <CommonButton
              size="sm"
              variant="danger-ghost"
              onClick={() => setDeleteTarget(h)}
              aria-label="Delete hub"
              title="Delete hub"
              className="px-2"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </CommonButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <CommonCard
        title="Logistics Hubs"
        subtitle="Regional fulfillment centers across the delivery network."
        actions={
          <CommonButton
            variant="primary"
            disabled={!canMutate}
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={openCreateModal}
          >
            Add Hub
          </CommonButton>
        }
      >
        <CommonTable
          columns={columns}
          data={hubs}
          rowKey={(h) => h.id}
          enablePagination
          pageSize={8}
          enableFilter
          filterPlaceholder="Search hubs by code, name, city..."
        />
      </CommonCard>

      {/* Create / Edit Hub Modal */}
      <CommonModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingHub ? 'Edit Logistics Hub' : 'Create Logistics Hub'}
        subtitle="Select the hub location on the map to auto-fill city, state, and coordinates."
        size="lg"
        footer={
          <>
            <CommonButton variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </CommonButton>
            <CommonButton variant="primary" loading={submitting} onClick={handleSave}>
              {editingHub ? 'Save Changes' : 'Create Hub'}
            </CommonButton>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <CommonTextInput
              label="Hub Code"
              required
              placeholder="e.g. SEA"
              value={form.code}
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
            />
            <CommonTextInput
              label="Facility Name"
              required
              placeholder="Seattle Port Hub"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              containerClassName="sm:col-span-2"
            />
          </div>

          <LocationMapPicker
            key={editingHub?.id ?? 'new-hub'}
            lat={Number(form.lat)}
            lng={Number(form.lng)}
            onChange={handleMapPick}
            height={240}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <CommonTextInput
              label="City"
              required
              placeholder="Picked from map"
              value={form.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
            />
            <CommonTextInput
              label="State"
              placeholder="Picked from map"
              value={form.state}
              onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
            />
            <CommonTextInput
              label="Latitude"
              type="number"
              step="0.0001"
              value={form.lat}
              onChange={(e) => setForm((f) => ({ ...f, lat: e.target.value }))}
            />
            <CommonTextInput
              label="Longitude"
              type="number"
              step="0.0001"
              value={form.lng}
              onChange={(e) => setForm((f) => ({ ...f, lng: e.target.value }))}
            />
            <CommonTextInput
              label="Capacity"
              type="number"
              value={form.capacity}
              onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))}
            />
            <CommonTextInput
              label="Country"
              placeholder="USA"
              value={form.country}
              onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
            />
            {editingHub && (
              <CommonDropdown
                label="Status"
                value={form.isActive}
                onChange={(v) => setForm((f) => ({ ...f, isActive: v }))}
                options={[
                  { value: 'true', label: 'Operational' },
                  { value: 'false', label: 'Inactive' },
                ]}
              />
            )}
          </div>
        </div>
      </CommonModal>

      {/* Delete Confirmation Modal */}
      <CommonModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Hub"
        size="sm"
        footer={
          <>
            <CommonButton variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </CommonButton>
            <CommonButton variant="danger" loading={deleting} onClick={handleConfirmDelete}>
              Delete Hub
            </CommonButton>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          Are you sure you want to delete hub{' '}
          <strong className="font-mono text-text-primary">
            {deleteTarget?.code} — {deleteTarget?.city}
          </strong>
          ? All routes connected to this hub will also be removed.
        </p>
      </CommonModal>
    </>
  );
};
