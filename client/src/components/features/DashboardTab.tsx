import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  GitBranch,
  Navigation,
  Package,
  Route,
} from 'lucide-react';
import {
  CommonBadge,
  CommonButton,
  CommonCard,
  CommonTable,
  CommonTableColumn,
} from '../common';
import { GraphVisualizer } from '../GraphVisualizer';
import { LiveEventsFeed } from './LiveEventsFeed';
import {
  CycleResult,
  Hub,
  LiveEventEntry,
  RankedRoute,
  RouteItem,
  SummaryData,
  TopRoutesResult,
  TrafficLogItem,
} from '../../types';

interface DashboardTabProps {
  hubs: Hub[];
  routes: RouteItem[];
  topRoutes: TopRoutesResult | null;
  cycles: CycleResult | null;
  summary: SummaryData | null;
  trafficLogs: TrafficLogItem[];
  socketConnected: boolean;
  liveEvents: LiveEventEntry[];
  onNavigate: (tabKey: string) => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  hubs,
  routes,
  topRoutes,
  cycles,
  summary,
  trafficLogs,
  socketConnected,
  liveEvents,
  onNavigate,
}) => {
  const cycleRouteIds = cycles?.cycles.flatMap((c) => c.routeIds) ?? [];
  const cycleHubIds = cycles?.affectedHubIds ?? [];

  const deliveryBreakdown = [
    { label: 'Pending', count: summary?.deliveries?.PENDING ?? 0, variant: 'info' as const },
    { label: 'Rerouted', count: summary?.deliveries?.REROUTED ?? 0, variant: 'warning' as const },
    { label: 'In Transit', count: summary?.deliveries?.IN_TRANSIT ?? 0, variant: 'primary' as const },
    { label: 'Delivered', count: summary?.deliveries?.DELIVERED ?? 0, variant: 'success' as const },
    { label: 'Cancelled', count: summary?.deliveries?.CANCELLED ?? 0, variant: 'neutral' as const },
  ];

  const topRouteColumns: CommonTableColumn<RankedRoute>[] = [
    {
      key: 'rank',
      header: 'Rank',
      align: 'center',
      render: (r) => (
        <CommonBadge variant={r.rank === 1 ? 'success' : 'primary'} className="font-mono">
          #{r.rank}
        </CommonBadge>
      ),
    },
    {
      key: 'corridor',
      header: 'Corridor',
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
      key: 'effectiveTravelTime',
      header: 'Live Time',
      align: 'right',
      render: (r) => (
        <span className="font-mono font-semibold text-success tabular-nums">
          {r.effectiveTravelTime} min
        </span>
      ),
    },
    {
      key: 'trafficMultiplier',
      header: 'Traffic',
      align: 'center',
      render: (r) => (
        <span className="font-mono text-xs tabular-nums">{r.trafficMultiplier.toFixed(1)}x</span>
      ),
    },
    {
      key: 'effectiveCost',
      header: 'Cost',
      align: 'right',
      render: (r) => (
        <span className="font-mono text-xs tabular-nums">{r.effectiveCost.toFixed(2)}</span>
      ),
    },
  ];

  const recentTrafficColumns: CommonTableColumn<TrafficLogItem>[] = [
    {
      key: 'corridor',
      header: 'Corridor',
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
          <span className="text-text-muted">Removed route</span>
        ),
    },
    {
      key: 'multiplier',
      header: 'Traffic',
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
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (log) =>
        log.newBlocked ? (
          <CommonBadge variant="danger">Blocked</CommonBadge>
        ) : (
          <CommonBadge variant="success">Open</CommonBadge>
        ),
    },
    {
      key: 'impact',
      header: 'Recalculated',
      align: 'right',
      render: (log) => (
        <span className="font-mono text-xs tabular-nums">{log.recalculatedDeliveries}</span>
      ),
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_340px]">
      {/* Left main column */}
      <div className="flex min-w-0 flex-col gap-5">
        {/* Live Network Map Overview */}
        <CommonCard
          title="Logistics Network Overview"
          subtitle="Real-time view of active corridors, congested routes, blocked segments, and detected loops."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <CommonButton
                size="sm"
                variant="primary"
                onClick={() => onNavigate('optimizer')}
                leftIcon={<Navigation className="h-3.5 w-3.5" />}
              >
                Optimize Route
              </CommonButton>
              <CommonButton
                size="sm"
                variant="outline"
                onClick={() => onNavigate('traffic')}
                leftIcon={<Activity className="h-3.5 w-3.5" />}
              >
                Traffic Control
              </CommonButton>
            </div>
          }
        >
          <GraphVisualizer
            hubs={hubs}
            routes={routes}
            cycleRouteIds={cycleRouteIds}
            cycleHubIds={cycleHubIds}
            height={320}
          />
        </CommonCard>

        {/* Top 5 Fastest Routes */}
        <CommonCard
          title="Top 5 Fastest Delivery Routes"
          subtitle="Fastest active unblocked corridors based on live travel time."
          actions={
            <CommonButton size="sm" variant="outline" onClick={() => onNavigate('routes')}>
              Manage Routes
            </CommonButton>
          }
          padding="sm"
        >
          <CommonTable
            columns={topRouteColumns}
            data={topRoutes?.routes ?? []}
            rowKey={(r) => r.routeId}
            emptyMessage="No active unblocked routes available."
          />
        </CommonCard>

        {/* Recent Traffic Updates */}
        <CommonCard
          title="Recent Traffic Updates"
          subtitle="Latest corridor condition changes and recalculation impacts."
          actions={
            <CommonButton size="sm" variant="outline" onClick={() => onNavigate('traffic')}>
              Open Traffic Control
            </CommonButton>
          }
          padding="sm"
        >
          <CommonTable
            columns={recentTrafficColumns}
            data={trafficLogs.slice(0, 5)}
            rowKey={(l) => l.id}
            emptyMessage="No traffic updates recorded yet."
          />
        </CommonCard>
      </div>

      {/* Right column: Real-Time Event Stream + summary cards underneath */}
      <aside className="flex min-w-0 flex-col gap-5">
        <LiveEventsFeed connected={socketConnected} events={liveEvents} />

        <CommonCard
          title="Delivery Status Breakdown"
          subtitle="Live distribution of shipments across routing states."
          actions={
            <CommonButton
              size="sm"
              variant="ghost"
              onClick={() => onNavigate('deliveries')}
              leftIcon={<Package className="h-3.5 w-3.5" />}
            >
              View All
            </CommonButton>
          }
          padding="sm"
        >
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-1">
            {deliveryBreakdown.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-2 rounded-md border border-border bg-canvas px-3 py-2"
              >
                <span className="text-xs font-medium text-text-secondary">{item.label}</span>
                <CommonBadge variant={item.variant} className="font-mono tabular-nums">
                  {item.count}
                </CommonBadge>
              </div>
            ))}
          </div>
        </CommonCard>

        <CommonCard
          title="Cycle Detection & Fastest Corridor"
          subtitle="Network health snapshot for route loops and fastest travel times."
          actions={
            <CommonButton
              size="sm"
              variant="ghost"
              onClick={() => onNavigate('analytics')}
              leftIcon={<BarChart3 className="h-3.5 w-3.5" />}
            >
              Analytics
            </CommonButton>
          }
          padding="sm"
        >
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-canvas px-3 py-2.5">
              <div className="flex items-center gap-2 text-xs text-text-secondary">
                <Route className="h-4 w-4 text-success" />
                <span>Fastest Active Route</span>
              </div>
              {summary?.fastestRoute ? (
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-text-primary">
                    {summary.fastestRoute.sourceHub.code} → {summary.fastestRoute.destinationHub.code}
                  </span>
                  <CommonBadge variant="success" className="font-mono tabular-nums">
                    {summary.fastestRoute.effectiveTravelTime} min
                  </CommonBadge>
                </div>
              ) : (
                <span className="text-xs text-text-muted">—</span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-canvas px-3 py-2.5">
              <div className="flex items-center gap-2 text-xs text-text-secondary">
                {cycles?.hasCycles ? (
                  <AlertTriangle className="h-4 w-4 text-warning" />
                ) : (
                  <GitBranch className="h-4 w-4 text-success" />
                )}
                <span>Cyclic Dependencies</span>
              </div>
              {cycles?.hasCycles ? (
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  <CommonBadge variant="warning" className="font-mono">
                    {cycles.totalCycles} cycle(s)
                  </CommonBadge>
                  <span className="font-mono text-[11px] text-text-muted">
                    {cycles.affectedHubCodes.join(', ')}
                  </span>
                </div>
              ) : (
                <CommonBadge variant="success">Acyclic</CommonBadge>
              )}
            </div>
          </div>
        </CommonCard>
      </aside>
    </div>
  );
};
