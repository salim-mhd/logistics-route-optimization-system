import React from 'react';
import { AlertTriangle, ArrowRight, GitBranch } from 'lucide-react';
import {
  CommonBadge,
  CommonButton,
  CommonCard,
  CommonTable,
  CommonTableColumn,
} from '../common';
import { GraphVisualizer } from '../GraphVisualizer';
import { CycleResult, Hub, RankedRoute, RouteItem, TopRoutesResult } from '../../types';

interface AnalyticsTabProps {
  hubs: Hub[];
  routes: RouteItem[];
  topRoutes: TopRoutesResult | null;
  cycles: CycleResult | null;
  onRefresh: () => Promise<void>;
}

export const AnalyticsTab: React.FC<AnalyticsTabProps> = ({
  hubs,
  routes,
  topRoutes,
  cycles,
  onRefresh,
}) => {
  const cycleRouteIds = cycles?.cycles.flatMap((c) => c.routeIds) ?? [];
  const cycleHubIds = cycles?.affectedHubIds ?? [];

  const topColumns: CommonTableColumn<RankedRoute>[] = [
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
      header: 'Live Travel Time',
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
      render: (r) => <span className="font-mono text-xs tabular-nums">{r.trafficMultiplier.toFixed(1)}x</span>,
    },
    {
      key: 'distance',
      header: 'Distance',
      align: 'right',
      render: (r) => <span className="tabular-nums">{r.distance} km</span>,
    },
    {
      key: 'effectiveCost',
      header: 'Effective Cost',
      align: 'right',
      render: (r) => <span className="font-mono tabular-nums">{r.effectiveCost.toFixed(2)}</span>,
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <CommonCard
        title="Top 5 Fastest Delivery Routes"
        subtitle={
          topRoutes
            ? `Ranked across ${topRoutes.evaluatedRoutes} active corridors (${topRoutes.skippedBlockedRoutes} blocked excluded)`
            : 'Fastest active delivery corridors'
        }
        actions={
          <CommonButton size="sm" variant="outline" onClick={onRefresh}>
            Refresh
          </CommonButton>
        }
      >
        <CommonTable
          columns={topColumns}
          data={topRoutes?.routes ?? []}
          rowKey={(r) => r.routeId}
        />
      </CommonCard>

      <CommonCard
        title="Circular Route Detection"
        subtitle="Identifies looping route connections (e.g. A → B → C → A) across active corridors."
        actions={
          cycles?.hasCycles ? (
            <CommonBadge variant="warning">
              <AlertTriangle className="h-3 w-3" />
              {cycles.totalCycles} Cycle(s) Detected
            </CommonBadge>
          ) : (
            <CommonBadge variant="success">Acyclic Network</CommonBadge>
          )
        }
      >
        <div className="flex flex-col gap-4">
          {cycles?.hasCycles ? (
            <>
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-warning-border bg-warning-soft px-4 py-3 text-xs text-text-primary">
                <GitBranch className="h-4 w-4 text-warning" />
                <span className="font-semibold">Affected Hubs:</span>
                {cycles.affectedHubCodes.map((code) => (
                  <CommonBadge key={code} variant="warning" className="font-mono">
                    {code}
                  </CommonBadge>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {cycles.cycles.map((cycle, idx) => (
                  <div
                    key={cycle.label}
                    className="flex items-center justify-between gap-2 rounded-md border border-border bg-canvas px-3.5 py-2.5"
                  >
                    <span className="font-mono text-xs font-semibold text-text-primary">
                      {cycle.label}
                    </span>
                    <CommonBadge variant="neutral">Cycle #{idx + 1} · {cycle.length} hops</CommonBadge>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm text-text-secondary">
              No cyclic dependencies detected among active unblocked routes.
            </p>
          )}

          <GraphVisualizer
            hubs={hubs}
            routes={routes}
            cycleRouteIds={cycleRouteIds}
            cycleHubIds={cycleHubIds}
            height={320}
          />
        </div>
      </CommonCard>
    </div>
  );
};
