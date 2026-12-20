import React, { useMemo, useState } from 'react';
import { Activity, AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  CommonBadge,
  CommonButton,
  CommonCard,
  CommonDropdown,
  CommonTable,
  CommonTableColumn,
  CommonTextInput,
} from '../common';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { RouteItem, TrafficLogItem } from '../../types';

interface TrafficControlTabProps {
  routes: RouteItem[];
  trafficLogs: TrafficLogItem[];
  onUpdated: () => Promise<void>;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

export const TrafficControlTab: React.FC<TrafficControlTabProps> = ({
  routes,
  trafficLogs,
  onUpdated,
  onError,
  onSuccess,
}) => {
  const { canMutate } = useAuth();
  const [selectedRouteId, setSelectedRouteId] = useState<string>('');
  const [multiplier, setMultiplier] = useState<string>('1.8');
  const [blockedState, setBlockedState] = useState<string>('false');
  const [reason, setReason] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const routeOptions = useMemo(
    () =>
      routes.map((r) => ({
        value: r.id,
        label: `${r.sourceHub.code} → ${r.destinationHub.code}`,
        subLabel: `${r.sourceHub.city} → ${r.destinationHub.city} · ${r.trafficMultiplier}x · ${
          r.isBlocked ? 'BLOCKED' : 'Active'
        } · ${r.travelTime} min base`,
      })),
    [routes]
  );

  const handleRouteSelect = (routeId: string) => {
    setSelectedRouteId(routeId);
    const found = routes.find((r) => r.id === routeId);
    if (found) {
      setMultiplier(String(found.trafficMultiplier));
      setBlockedState(String(found.isBlocked));
      setReason(found.reason || '');
    }
  };

  const handleApplyTraffic = async () => {
    if (!selectedRouteId) {
      onError('Select a route corridor to update.');
      return;
    }
    const mult = Number(multiplier);
    if (!Number.isFinite(mult) || mult < 0.5 || mult > 10) {
      onError('Traffic multiplier must be between 0.5 and 10.0.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{
        recalculation: {
          updatedCount: number;
          reroutedCount: number;
          unreachableCount: number;
        };
        queue: { backend: string };
      }>('/traffic/update', {
        method: 'POST',
        body: JSON.stringify({
          routeId: selectedRouteId,
          trafficMultiplier: mult,
          isBlocked: blockedState === 'true',
          reason: reason.trim(),
        }),
      });

      const { updatedCount, reroutedCount, unreachableCount } = res.data.recalculation;
      onSuccess(
        `Traffic updated. ${updatedCount} deliveries recalculated, ${reroutedCount} rerouted, ${unreachableCount} unreachable.`
      );
      await onUpdated();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update traffic');
    } finally {
      setSubmitting(false);
    }
  };

  const logColumns: CommonTableColumn<TrafficLogItem>[] = [
    {
      key: 'corridor',
      header: 'Corridor',
      sortValue: (log) =>
        log.routeId ? `${log.routeId.sourceHub?.code}->${log.routeId.destinationHub?.code}` : '',
      render: (log) =>
        log.routeId ? (
          <div className="flex flex-col">
            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-text-primary">
              {log.routeId.sourceHub?.code}
              <ArrowRight className="h-3.5 w-3.5 text-text-muted" />
              {log.routeId.destinationHub?.code}
            </span>
            <span className="text-[11px] text-text-muted">
              {log.routeId.sourceHub?.city ?? '—'} to {log.routeId.destinationHub?.city ?? '—'}
            </span>
          </div>
        ) : (
          <span className="text-text-muted">Deleted route</span>
        ),
    },
    {
      key: 'multiplier',
      header: 'Traffic Change',
      sortValue: (log) => log.newMultiplier,
      render: (log) => (
        <span className="font-mono text-xs tabular-nums">
          {log.previousMultiplier.toFixed(1)}x →{' '}
          <strong className={log.newMultiplier > 1.2 ? 'text-warning' : 'text-success'}>
            {log.newMultiplier.toFixed(1)}x
          </strong>
        </span>
      ),
    },
    {
      key: 'blocked',
      header: 'Status',
      sortValue: (log) => (log.newBlocked ? 'Blocked' : 'Open'),
      render: (log) =>
        log.newBlocked ? (
          <CommonBadge variant="danger">Blocked</CommonBadge>
        ) : (
          <CommonBadge variant="success">Open</CommonBadge>
        ),
    },
    {
      key: 'impact',
      header: 'Impact',
      sortValue: (log) => log.recalculatedDeliveries,
      render: (log) => (
        <span className="text-xs text-text-secondary tabular-nums">
          {log.recalculatedDeliveries} recalculated
          {log.unreachableDeliveries > 0 && (
            <span className="ml-1 text-danger">({log.unreachableDeliveries} unreachable)</span>
          )}
        </span>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (log) => <span className="text-xs text-text-secondary">{log.reason || '—'}</span>,
    },
    {
      key: 'updatedBy',
      header: 'Actor',
      render: (log) => <span className="text-xs text-text-muted">{log.updatedBy}</span>,
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <CommonCard
        title="Dynamic Traffic & Blockage Control"
        subtitle="Changes automatically recalculate affected pending deliveries and notify connected teams in real time."
        actions={
          canMutate ? (
            <CommonBadge variant="success">
              <CheckCircle2 className="h-3 w-3" />
              Authorized to Dispatch
            </CommonBadge>
          ) : (
            <CommonBadge variant="warning">
              <AlertTriangle className="h-3 w-3" />
              Sign in as Admin / Dispatcher to update
            </CommonBadge>
          )
        }
      >
        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-2 xl:grid-cols-[1.4fr_0.7fr_0.7fr_1.2fr_auto]">
          <CommonDropdown
            label="Select Corridor"
            searchable
            searchPlaceholder="Search e.g. NYC or CHI..."
            options={routeOptions}
            value={selectedRouteId}
            onChange={handleRouteSelect}
            placeholder="Choose a route"
          />

          <CommonTextInput
            label="Traffic Multiplier"
            type="number"
            min="0.5"
            max="10"
            step="0.1"
            value={multiplier}
            onChange={(e) => setMultiplier(e.target.value)}
            placeholder="1.0 - 10.0"
          />

          <CommonDropdown
            label="Route Status"
            value={blockedState}
            onChange={setBlockedState}
            options={[
              { value: 'false', label: 'Open / Active' },
              { value: 'true', label: 'Blocked' },
            ]}
          />

          <CommonTextInput
            label="Reason / Incident Note"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Highway accident, heavy rain"
          />

          <CommonButton
            variant="primary"
            loading={submitting}
            disabled={!canMutate}
            onClick={handleApplyTraffic}
            leftIcon={<Activity className="h-4 w-4" />}
          >
            Update & Recalculate
          </CommonButton>
        </div>
      </CommonCard>

      <CommonCard
        title="Traffic Update Audit Log"
        subtitle="Recent condition updates and recalculation impact."
        padding="sm"
      >
        <CommonTable
          columns={logColumns}
          data={trafficLogs}
          rowKey={(l) => l.id}
          enablePagination
          pageSize={6}
          emptyMessage="No traffic updates recorded yet. Apply an update above to test real-time recalculation."
        />
      </CommonCard>
    </div>
  );
};
