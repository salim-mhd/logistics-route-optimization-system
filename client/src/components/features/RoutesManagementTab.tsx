import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Lock, Pencil, Plus, Trash2, Unlock } from 'lucide-react';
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
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { Hub, RouteItem } from '../../types';

interface RoutesManagementTabProps {
  hubs: Hub[];
  routes: RouteItem[];
  initialStatusFilter?: string;
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

const EMPTY_FORM = {
  sourceHub: '',
  destinationHub: '',
  distance: '450',
  travelTime: '280',
  fuelCost: '85',
  trafficMultiplier: '1.0',
  reason: '',
};

export const RoutesManagementTab: React.FC<RoutesManagementTabProps> = ({
  hubs,
  routes,
  initialStatusFilter = 'all',
  onRefresh,
  onError,
  onSuccess,
}) => {
  const { canMutate, isAdmin } = useAuth();
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoute, setEditingRoute] = useState<RouteItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RouteItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  const hubOptions = useMemo(
    () => hubs.map((h) => ({ value: h.code, label: `${h.code} — ${h.city}`, subLabel: h.name })),
    [hubs]
  );

  const filteredRoutes = useMemo(() => {
    if (statusFilter === 'blocked') return routes.filter((r) => r.isBlocked);
    if (statusFilter === 'congested') return routes.filter((r) => !r.isBlocked && r.trafficMultiplier > 1.2);
    if (statusFilter === 'open') return routes.filter((r) => !r.isBlocked);
    return routes;
  }, [routes, statusFilter]);

  const openCreateModal = () => {
    setEditingRoute(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (route: RouteItem) => {
    setEditingRoute(route);
    setForm({
      sourceHub: route.sourceHub.code,
      destinationHub: route.destinationHub.code,
      distance: String(route.distance),
      travelTime: String(route.travelTime),
      fuelCost: String(route.fuelCost),
      trafficMultiplier: String(route.trafficMultiplier),
      reason: route.reason || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    setSubmitting(true);
    try {
      if (editingRoute) {
        await apiRequest(`/routes/${editingRoute.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            distance: Number(form.distance),
            travelTime: Number(form.travelTime),
            fuelCost: Number(form.fuelCost),
            trafficMultiplier: Number(form.trafficMultiplier),
            reason: form.reason.trim(),
          }),
        });
        onSuccess(
          `Route ${editingRoute.sourceHub.code} → ${editingRoute.destinationHub.code} updated.`
        );
      } else {
        await apiRequest('/routes', {
          method: 'POST',
          body: JSON.stringify({
            sourceHub: form.sourceHub,
            destinationHub: form.destinationHub,
            distance: Number(form.distance),
            travelTime: Number(form.travelTime),
            fuelCost: Number(form.fuelCost),
            trafficMultiplier: Number(form.trafficMultiplier),
            reason: form.reason.trim(),
          }),
        });
        onSuccess(`Route ${form.sourceHub} → ${form.destinationHub} created.`);
      }
      setModalOpen(false);
      setEditingRoute(null);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save route');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleBlock = async (route: RouteItem) => {
    try {
      await apiRequest('/traffic/update', {
        method: 'POST',
        body: JSON.stringify({
          routeId: route.id,
          isBlocked: !route.isBlocked,
          reason: route.isBlocked ? 'Corridor reopened' : 'Blocked by dispatcher',
        }),
      });
      onSuccess(
        `Route ${route.sourceHub.code} → ${route.destinationHub.code} ${
          route.isBlocked ? 'reopened' : 'blocked'
        }.`
      );
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update route status');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/routes/${deleteTarget.id}`, { method: 'DELETE' });
      onSuccess(
        `Route ${deleteTarget.sourceHub.code} → ${deleteTarget.destinationHub.code} deleted.`
      );
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete route');
    } finally {
      setDeleting(false);
    }
  };

  const columns: CommonTableColumn<RouteItem>[] = [
    {
      key: 'corridor',
      header: 'Corridor',
      filterValue: (r) =>
        `${r.sourceHub.code} ${r.sourceHub.city} ${r.destinationHub.code} ${r.destinationHub.city}`,
      sortValue: (r) => `${r.sourceHub.code}->${r.destinationHub.code}`,
      render: (r) => (
        <div className="flex flex-col">
          <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-text-primary">
            {r.sourceHub.code}
            <ArrowRight className="h-3.5 w-3.5 text-text-muted" />
            {r.destinationHub.code}
          </span>
          <span className="text-[11px] text-text-muted">
            {r.sourceHub.city} to {r.destinationHub.city}
          </span>
        </div>
      ),
    },
    {
      key: 'distance',
      header: 'Distance',
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.distance} km</span>,
    },
    {
      key: 'travelTime',
      header: 'Time (Base / Live)',
      align: 'right',
      render: (r) => (
        <span className="tabular-nums">
          {r.travelTime} / <strong>{r.effectiveTravelTime}</strong> min
        </span>
      ),
    },
    {
      key: 'fuelCost',
      header: 'Fuel',
      align: 'right',
      render: (r) => <span className="tabular-nums">${r.fuelCost}</span>,
    },
    {
      key: 'trafficMultiplier',
      header: 'Traffic',
      align: 'center',
      render: (r) => (
        <CommonBadge
          variant={
            r.trafficMultiplier > 1.3 ? 'danger' : r.trafficMultiplier > 1.1 ? 'warning' : 'neutral'
          }
          className="font-mono tabular-nums"
        >
          {r.trafficMultiplier.toFixed(1)}x
        </CommonBadge>
      ),
    },
    {
      key: 'effectiveCost',
      header: 'Effective Cost',
      align: 'right',
      render: (r) => (
        <span className="font-mono font-semibold text-primary tabular-nums">
          {r.effectiveCost.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      sortValue: (r) => (r.isBlocked ? 'Blocked' : 'Active'),
      render: (r) =>
        r.isBlocked ? (
          <CommonBadge variant="danger">Blocked</CommonBadge>
        ) : (
          <CommonBadge variant="success">Active</CommonBadge>
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <CommonButton
            size="sm"
            variant="outline"
            disabled={!canMutate}
            onClick={() => handleToggleBlock(r)}
            leftIcon={
              r.isBlocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />
            }
          >
            {r.isBlocked ? 'Unblock' : 'Block'}
          </CommonButton>
          {canMutate && (
            <CommonButton
              size="sm"
              variant="ghost"
              onClick={() => openEditModal(r)}
              aria-label="Edit route"
              title="Edit route"
              className="px-2"
            >
              <Pencil className="h-3.5 w-3.5" />
            </CommonButton>
          )}
          {isAdmin && (
            <CommonButton
              size="sm"
              variant="danger-ghost"
              onClick={() => setDeleteTarget(r)}
              aria-label="Delete route"
              title="Delete route"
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
        title="Delivery Routes Network"
        subtitle="Manage directed hub-to-hub corridors, fuel cost, traffic multipliers, and blockage states."
        actions={
          <CommonButton
            variant="primary"
            disabled={!canMutate}
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={openCreateModal}
          >
            Add Route
          </CommonButton>
        }
      >
        <CommonTable
          columns={columns}
          data={filteredRoutes}
          rowKey={(r) => r.id}
          enablePagination
          pageSize={8}
          enableFilter
          filterPlaceholder="Search hub code or city..."
          filterSlot={
            <CommonDropdown
              size="sm"
              value={statusFilter}
              onChange={setStatusFilter}
              containerClassName="w-full sm:w-40"
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'open', label: 'Active Only' },
                { value: 'congested', label: 'Congested (>1.2x)' },
                { value: 'blocked', label: 'Blocked Only' },
              ]}
            />
          }
        />
      </CommonCard>

      {/* Create / Edit Route Modal */}
      <CommonModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRoute ? 'Edit Delivery Route' : 'Create Delivery Route'}
        subtitle={
          editingRoute
            ? `Update corridor ${editingRoute.sourceHub.code} → ${editingRoute.destinationHub.code}.`
            : 'Add a direct delivery corridor between two hubs.'
        }
        footer={
          <>
            <CommonButton variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </CommonButton>
            <CommonButton variant="primary" loading={submitting} onClick={handleSave}>
              {editingRoute ? 'Save Changes' : 'Create Route'}
            </CommonButton>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <CommonDropdown
            label="Source Hub"
            required
            searchable
            disabled={Boolean(editingRoute)}
            options={hubOptions}
            value={form.sourceHub}
            onChange={(v) => setForm((f) => ({ ...f, sourceHub: v }))}
          />
          <CommonDropdown
            label="Destination Hub"
            required
            searchable
            disabled={Boolean(editingRoute)}
            options={hubOptions}
            value={form.destinationHub}
            onChange={(v) => setForm((f) => ({ ...f, destinationHub: v }))}
          />
          <CommonTextInput
            label="Distance (km)"
            type="number"
            required
            value={form.distance}
            onChange={(e) => setForm((f) => ({ ...f, distance: e.target.value }))}
          />
          <CommonTextInput
            label="Travel Time (min)"
            type="number"
            required
            value={form.travelTime}
            onChange={(e) => setForm((f) => ({ ...f, travelTime: e.target.value }))}
          />
          <CommonTextInput
            label="Fuel Cost ($)"
            type="number"
            required
            value={form.fuelCost}
            onChange={(e) => setForm((f) => ({ ...f, fuelCost: e.target.value }))}
          />
          <CommonTextInput
            label="Traffic Multiplier"
            type="number"
            step="0.1"
            min="0.5"
            max="10"
            value={form.trafficMultiplier}
            onChange={(e) => setForm((f) => ({ ...f, trafficMultiplier: e.target.value }))}
          />
          <CommonTextInput
            label="Reason / Note"
            placeholder="Optional corridor note..."
            value={form.reason}
            onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
            containerClassName="sm:col-span-2"
          />
        </div>
      </CommonModal>

      {/* Delete Confirmation Modal */}
      <CommonModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Route"
        size="sm"
        footer={
          <>
            <CommonButton variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </CommonButton>
            <CommonButton variant="danger" loading={deleting} onClick={handleConfirmDelete}>
              Delete Route
            </CommonButton>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          Are you sure you want to delete route{' '}
          <strong className="font-mono text-text-primary">
            {deleteTarget?.sourceHub.code} → {deleteTarget?.destinationHub.code}
          </strong>
          ? This action cannot be undone.
        </p>
      </CommonModal>
    </>
  );
};
