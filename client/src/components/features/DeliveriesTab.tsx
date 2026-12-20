import React, { useMemo, useState } from 'react';
import { ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  CommonBadge,
  CommonBadgeVariant,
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
import { DeliveryItem, Hub } from '../../types';

interface DeliveriesTabProps {
  hubs: Hub[];
  deliveries: DeliveryItem[];
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

const STATUS_BADGE: Record<DeliveryItem['status'], CommonBadgeVariant> = {
  PENDING: 'info',
  IN_TRANSIT: 'primary',
  REROUTED: 'warning',
  DELIVERED: 'success',
  CANCELLED: 'neutral',
};

const PRIORITY_BADGE: Record<DeliveryItem['priority'], CommonBadgeVariant> = {
  LOW: 'neutral',
  NORMAL: 'info',
  HIGH: 'warning',
  URGENT: 'danger',
};

const EMPTY_FORM = {
  sourceHub: 'NYC',
  destinationHub: 'LAX',
  priority: 'HIGH',
  status: 'PENDING' as DeliveryItem['status'],
  notes: '',
};

export const DeliveriesTab: React.FC<DeliveriesTabProps> = ({
  hubs,
  deliveries,
  onRefresh,
  onError,
  onSuccess,
}) => {
  const { canMutate, isAdmin } = useAuth();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDelivery, setEditingDelivery] = useState<DeliveryItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeliveryItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const hubOptions = useMemo(
    () => hubs.map((h) => ({ value: h.code, label: `${h.code} — ${h.city}`, subLabel: h.name })),
    [hubs]
  );

  const filtered = useMemo(() => {
    if (statusFilter === 'ALL') return deliveries;
    return deliveries.filter((d) => d.status === statusFilter);
  }, [deliveries, statusFilter]);

  const openCreateModal = () => {
    setEditingDelivery(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (delivery: DeliveryItem) => {
    setEditingDelivery(delivery);
    setForm({
      sourceHub: delivery.sourceHub?.code || '',
      destinationHub: delivery.destinationHub?.code || '',
      priority: delivery.priority,
      status: delivery.status,
      notes: delivery.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    setSubmitting(true);
    try {
      if (editingDelivery) {
        await apiRequest(`/deliveries/${editingDelivery.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            sourceHub: form.sourceHub,
            destinationHub: form.destinationHub,
            priority: form.priority,
            status: form.status,
            notes: form.notes,
          }),
        });
        onSuccess(`Delivery ${editingDelivery.trackingCode} updated.`);
      } else {
        await apiRequest('/deliveries', {
          method: 'POST',
          body: JSON.stringify({
            sourceHub: form.sourceHub,
            destinationHub: form.destinationHub,
            priority: form.priority,
            notes: form.notes,
          }),
        });
        onSuccess(
          `Delivery created with optimal route (${form.sourceHub} → ${form.destinationHub}).`
        );
      }
      setModalOpen(false);
      setEditingDelivery(null);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save delivery');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/deliveries/${deleteTarget.id}`, { method: 'DELETE' });
      onSuccess(`Delivery ${deleteTarget.trackingCode} deleted.`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete delivery');
    } finally {
      setDeleting(false);
    }
  };

  const columns: CommonTableColumn<DeliveryItem>[] = [
    {
      key: 'trackingCode',
      header: 'Tracking',
      render: (d) => <span className="font-mono font-semibold text-text-primary">{d.trackingCode}</span>,
    },
    {
      key: 'endpoints',
      header: 'Route',
      filterValue: (d) =>
        `${d.sourceHub?.code ?? ''} ${d.sourceHub?.city ?? ''} ${d.destinationHub?.code ?? ''} ${d.destinationHub?.city ?? ''}`,
      sortValue: (d) =>
        `${d.sourceHub?.city ?? d.sourceHub?.code ?? ''}->${
          d.destinationHub?.city ?? d.destinationHub?.code ?? ''
        }`,
      render: (d) => (
        <div className="flex flex-col">
          <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-text-primary">
            {d.sourceHub?.code ?? '—'}
            <ArrowRight className="h-3.5 w-3.5 text-text-muted" />
            {d.destinationHub?.code ?? '—'}
          </span>
          <span className="text-[11px] text-text-muted">
            {d.sourceHub?.city ?? '—'} to {d.destinationHub?.city ?? '—'}
          </span>
        </div>
      ),
    },
    {
      key: 'route',
      header: 'Assigned Optimal Path',
      filterValue: (d) =>
        `${d.sourceHub?.code} ${d.destinationHub?.code} ${(d.routePath || []).map((h) => h.code).join(' ')}`,
      sortValue: (d) => (d.routePath || []).map((h) => h.code).join('->'),
      render: (d) =>
        d.unreachable ? (
          <CommonBadge variant="danger">Unreachable (Blocked)</CommonBadge>
        ) : (
          <div className="flex flex-wrap items-center gap-1 font-mono text-xs">
            {(d.routePath || []).map((h, i) => (
              <React.Fragment key={`${d.id}-${h.id}-${i}`}>
                <span className="rounded-md bg-surface-muted px-1.5 py-0.5">{h.code}</span>
                {i < d.routePath.length - 1 && <ArrowRight className="h-3 w-3 text-text-muted" />}
              </React.Fragment>
            ))}
          </div>
        ),
    },
    {
      key: 'priority',
      header: 'Priority',
      align: 'center',
      sortValue: (d) => ({ LOW: 1, NORMAL: 2, HIGH: 3, URGENT: 4 }[d.priority] ?? 0),
      render: (d) => <CommonBadge variant={PRIORITY_BADGE[d.priority]}>{d.priority}</CommonBadge>,
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (d) => <CommonBadge variant={STATUS_BADGE[d.status]}>{d.status}</CommonBadge>,
    },
    {
      key: 'totalCost',
      header: 'Total Cost',
      align: 'right',
      render: (d) => (
        <span className="font-mono font-semibold text-primary tabular-nums">
          {d.totalCost.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'recalculationCount',
      header: 'Recalcs',
      align: 'center',
      render: (d) => <span className="font-mono text-xs tabular-nums">{d.recalculationCount}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (d) => (
        <div className="flex items-center justify-end gap-1">
          {canMutate && (
            <CommonButton
              size="sm"
              variant="ghost"
              onClick={() => openEditModal(d)}
              aria-label="Edit delivery"
              title="Edit delivery"
              className="px-2"
            >
              <Pencil className="h-3.5 w-3.5" />
            </CommonButton>
          )}
          {isAdmin && (
            <CommonButton
              size="sm"
              variant="danger-ghost"
              onClick={() => setDeleteTarget(d)}
              aria-label="Delete delivery"
              title="Delete delivery"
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
        title="Active Deliveries & Live Rerouting"
        subtitle="Pending and rerouted shipments automatically recompute their optimal path whenever traffic conditions change."
        actions={
          <CommonButton
            variant="primary"
            disabled={!canMutate}
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={openCreateModal}
          >
            New Delivery
          </CommonButton>
        }
      >
        <CommonTable
          columns={columns}
          data={filtered}
          rowKey={(d) => d.id}
          enablePagination
          pageSize={8}
          enableFilter
          filterPlaceholder="Search tracking code or hub..."
          filterSlot={
            <CommonDropdown
              size="sm"
              value={statusFilter}
              onChange={setStatusFilter}
              containerClassName="w-full sm:w-36"
              options={[
                { value: 'ALL', label: 'All Statuses' },
                { value: 'PENDING', label: 'Pending' },
                { value: 'REROUTED', label: 'Rerouted' },
                { value: 'IN_TRANSIT', label: 'In Transit' },
                { value: 'DELIVERED', label: 'Delivered' },
                { value: 'CANCELLED', label: 'Cancelled' },
              ]}
            />
          }
        />
      </CommonCard>

      {/* Create / Edit Delivery Modal */}
      <CommonModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingDelivery ? `Edit Delivery ${editingDelivery.trackingCode}` : 'Create Delivery Shipment'}
        subtitle="Automatically assigns the best available route using live traffic."
        footer={
          <>
            <CommonButton variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </CommonButton>
            <CommonButton variant="primary" loading={submitting} onClick={handleSave}>
              {editingDelivery ? 'Save Changes' : 'Create Delivery'}
            </CommonButton>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <CommonDropdown
            label="Source Hub"
            required
            searchable
            options={hubOptions}
            value={form.sourceHub}
            onChange={(v) => setForm((f) => ({ ...f, sourceHub: v }))}
          />
          <CommonDropdown
            label="Destination Hub"
            required
            searchable
            options={hubOptions}
            value={form.destinationHub}
            onChange={(v) => setForm((f) => ({ ...f, destinationHub: v }))}
          />
          <CommonDropdown
            label="Priority"
            value={form.priority}
            onChange={(v) => setForm((f) => ({ ...f, priority: v }))}
            options={[
              { value: 'LOW', label: 'Low' },
              { value: 'NORMAL', label: 'Normal' },
              { value: 'HIGH', label: 'High' },
              { value: 'URGENT', label: 'Urgent' },
            ]}
          />
          {editingDelivery && (
            <CommonDropdown
              label="Status"
              value={form.status}
              onChange={(v) => setForm((f) => ({ ...f, status: v as DeliveryItem['status'] }))}
              options={[
                { value: 'PENDING', label: 'Pending' },
                { value: 'IN_TRANSIT', label: 'In Transit' },
                { value: 'REROUTED', label: 'Rerouted' },
                { value: 'DELIVERED', label: 'Delivered' },
                { value: 'CANCELLED', label: 'Cancelled' },
              ]}
            />
          )}
          <CommonTextInput
            label="Notes"
            placeholder="Shipment notes..."
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            containerClassName={editingDelivery ? 'sm:col-span-2' : ''}
          />
        </div>
      </CommonModal>

      {/* Delete Confirmation Modal */}
      <CommonModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Delivery"
        size="sm"
        footer={
          <>
            <CommonButton variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </CommonButton>
            <CommonButton variant="danger" loading={deleting} onClick={handleConfirmDelete}>
              Delete Delivery
            </CommonButton>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          Are you sure you want to delete delivery{' '}
          <strong className="font-mono text-text-primary">{deleteTarget?.trackingCode}</strong>?
          This action cannot be undone.
        </p>
      </CommonModal>
    </>
  );
};
