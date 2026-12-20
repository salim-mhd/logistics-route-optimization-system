import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Navigation,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  CommonBadge,
  CommonButton,
  CommonCard,
  CommonDropdown,
  CommonTable,
  CommonTableColumn,
} from '../common';
import { GraphVisualizer } from '../GraphVisualizer';
import { apiRequest } from '../../lib/api';
import { Hub, OptimizeResult, OptimizeSegment, RouteItem } from '../../types';

interface RouteOptimizerTabProps {
  hubs: Hub[];
  routes: RouteItem[];
  onError: (msg: string) => void;
}

interface StopEntry {
  id: string;
  hubCode: string;
}

type IndexedSegment = OptimizeSegment & { rowKey: string };

const MAX_STOPS = 10;

export const RouteOptimizerTab: React.FC<RouteOptimizerTabProps> = ({ hubs, routes, onError }) => {
  const [source, setSource] = useState<string>('NYC');
  const [stops, setStops] = useState<StopEntry[]>([]);
  const [destination, setDestination] = useState<string>('LAX');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<OptimizeResult | null>(null);

  const hubOptions = useMemo(
    () =>
      hubs.map((h) => ({
        value: h.code,
        label: `${h.code} — ${h.city}`,
        subLabel: h.name,
      })),
    [hubs]
  );

  const handleInsertStopAt = (insertIndex: number) => {
    if (stops.length >= MAX_STOPS) {
      onError(`You can add up to ${MAX_STOPS} intermediate stops.`);
      return;
    }
    const used = new Set([source, destination, ...stops.map((s) => s.hubCode)]);
    const suggested = hubs.find((h) => !used.has(h.code))?.code ?? '';
    const newStop: StopEntry = {
      id: `stop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      hubCode: suggested,
    };
    setStops((prev) => {
      const next = [...prev];
      next.splice(insertIndex, 0, newStop);
      return next;
    });
  };

  const handleStopChange = (stopId: string, hubCode: string) => {
    setStops((prev) => prev.map((s) => (s.id === stopId ? { ...s, hubCode } : s)));
  };

  const handleRemoveStop = (stopId: string) => {
    setStops((prev) => prev.filter((s) => s.id !== stopId));
  };

  const handleRemoveEnd = () => {
    if (stops.length > 0) {
      // Promote the last intermediate stop to become the new End destination
      const lastStop = stops[stops.length - 1];
      setDestination(lastStop.hubCode);
      setStops((prev) => prev.slice(0, -1));
    } else {
      setDestination('');
    }
  };

  const handleMoveStop = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= stops.length) return;
    setStops((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleSwap = () => {
    setSource(destination);
    setDestination(source);
    setStops((prev) => [...prev].reverse());
  };

  const handleOptimize = async () => {
    if (!source || !destination) {
      onError('Please select both source and destination hubs.');
      return;
    }

    const activeStopCodes = stops.map((s) => s.hubCode.trim()).filter(Boolean);
    if (stops.some((s) => !s.hubCode.trim())) {
      onError('Please select a hub for every added stop or remove empty stops.');
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams({
        source,
        destination,
        applyTraffic: 'true',
      });
      if (activeStopCodes.length > 0) {
        params.set('stops', activeStopCodes.join(','));
      }

      const res = await apiRequest<OptimizeResult>(`/optimize?${params.toString()}`);
      setResult(res.data);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Optimization failed');
    } finally {
      setLoading(false);
    }
  };

  const sourceHubObj = hubs.find((h) => h.code === source);
  const destHubObj = hubs.find((h) => h.code === destination);

  const selectedStopCodeSet = useMemo(
    () => new Set((result?.stops ?? []).map((s) => s.code)),
    [result]
  );

  const indexedSegments: IndexedSegment[] = useMemo(
    () =>
      (result?.segments ?? []).map((seg, idx) => ({
        ...seg,
        rowKey: `${seg.routeId}-${idx}`,
      })),
    [result]
  );

  const segmentColumns: CommonTableColumn<IndexedSegment>[] = [
    {
      key: 'leg',
      header: 'Leg',
      render: (seg) => (
        <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-text-primary">
          {seg.sourceHubCode}
          <ArrowRight className="h-3.5 w-3.5 text-text-muted" />
          {seg.destinationHubCode}
        </span>
      ),
    },
    {
      key: 'distance',
      header: 'Distance',
      align: 'right',
      render: (seg) => <span className="tabular-nums">{seg.distance} km</span>,
    },
    {
      key: 'effectiveTravelTime',
      header: 'Travel Time (Live)',
      align: 'right',
      render: (seg) => (
        <span className="tabular-nums">
          {seg.effectiveTravelTime} min
          {seg.trafficMultiplier > 1 && (
            <span className="ml-1 text-xs text-warning">({seg.trafficMultiplier}x)</span>
          )}
        </span>
      ),
    },
    {
      key: 'fuelCost',
      header: 'Fuel Cost',
      align: 'right',
      render: (seg) => <span className="tabular-nums">${seg.fuelCost.toFixed(2)}</span>,
    },
    {
      key: 'segmentCost',
      header: 'Effective Cost',
      align: 'right',
      render: (seg) => (
        <CommonBadge variant="primary" className="font-mono tabular-nums">
          {seg.segmentCost.toFixed(2)}
        </CommonBadge>
      ),
    },
  ];

  const actionColClass =
    stops.length > 1
      ? 'grid-cols-1 sm:grid-cols-[76px_1fr_156px]'
      : 'grid-cols-1 sm:grid-cols-[76px_1fr_120px]';

  return (
    <div className="flex flex-col gap-5">
      <CommonCard
        title="Route Planner"
        subtitle="Select your start hub, click + Add Stop to insert stops in order, and choose your destination."
      >
        <div className="flex flex-col gap-3">
          {/* Ordered step-by-step route list */}
          <div className="flex flex-col gap-3 sm:gap-2.5">
            {/* Start */}
            <div className={`grid items-center gap-2 sm:gap-2.5 ${actionColClass}`}>
              <CommonBadge
                variant="primary"
                className="w-fit justify-center py-1 font-medium sm:w-full"
              >
                Start
              </CommonBadge>
              <CommonDropdown
                searchable
                searchPlaceholder="Search start hub..."
                options={hubOptions}
                value={source}
                onChange={setSource}
                placeholder="Select start hub"
              />
              <CommonButton
                size="sm"
                variant="outline"
                fullWidth
                disabled={stops.length >= MAX_STOPS}
                onClick={() => handleInsertStopAt(0)}
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                className="h-9"
              >
                Add Stop
              </CommonButton>
            </div>

            {/* Intermediate stops */}
            {stops.map((stop, idx) => (
              <div
                key={stop.id}
                className={`grid items-center gap-2 sm:gap-2.5 ${actionColClass}`}
              >
                <CommonBadge
                  variant="info"
                  className="w-fit justify-center py-1 font-medium sm:w-full"
                >
                  Stop {idx + 1}
                </CommonBadge>
                <CommonDropdown
                  searchable
                  searchPlaceholder="Search stop hub..."
                  options={hubOptions}
                  value={stop.hubCode}
                  onChange={(v) => handleStopChange(stop.id, v)}
                  placeholder={`Select stop ${idx + 1}`}
                />
                <div className="flex w-full items-center justify-end gap-1">
                  {stops.length > 1 && (
                    <>
                      <CommonButton
                        variant="unstyled"
                        disabled={idx === 0}
                        onClick={() => handleMoveStop(idx, -1)}
                        aria-label={`Move stop ${idx + 1} up`}
                        title="Move up"
                        className="flex h-9 flex-1 items-center justify-center rounded-md border border-border-strong bg-surface text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-40 sm:w-9 sm:flex-none sm:shrink-0"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </CommonButton>
                      <CommonButton
                        variant="unstyled"
                        disabled={idx === stops.length - 1}
                        onClick={() => handleMoveStop(idx, 1)}
                        aria-label={`Move stop ${idx + 1} down`}
                        title="Move down"
                        className="flex h-9 flex-1 items-center justify-center rounded-md border border-border-strong bg-surface text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-40 sm:w-9 sm:flex-none sm:shrink-0"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </CommonButton>
                    </>
                  )}
                  <CommonButton
                    variant="unstyled"
                    onClick={() => handleRemoveStop(stop.id)}
                    aria-label={`Remove stop ${idx + 1}`}
                    title="Remove stop"
                    className={[
                      'flex h-9 items-center justify-center rounded-md border border-border-strong bg-surface text-text-secondary transition-colors hover:border-danger-border hover:bg-danger-soft hover:text-danger focus-visible:ring-2 focus-visible:ring-danger/20',
                      stops.length > 1 ? 'flex-1 sm:w-9 sm:flex-none sm:shrink-0' : 'flex-1',
                    ].join(' ')}
                  >
                    <X className="h-4 w-4" />
                  </CommonButton>
                  <CommonButton
                    variant="unstyled"
                    disabled={stops.length >= MAX_STOPS}
                    onClick={() => handleInsertStopAt(idx + 1)}
                    aria-label={`Add stop below stop ${idx + 1}`}
                    title="Add stop below"
                    className={[
                      'flex h-9 items-center justify-center rounded-md border border-border-strong bg-surface text-text-secondary transition-colors hover:border-primary hover:bg-primary-soft hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-40',
                      stops.length > 1 ? 'flex-1 sm:w-9 sm:flex-none sm:shrink-0' : 'flex-1',
                    ].join(' ')}
                  >
                    <Plus className="h-4 w-4" />
                  </CommonButton>
                </div>
              </div>
            ))}

            {/* Destination */}
            <div className={`grid items-center gap-2 sm:gap-2.5 ${actionColClass}`}>
              <CommonBadge
                variant="success"
                className="w-fit justify-center py-1 font-medium sm:w-full"
              >
                End
              </CommonBadge>
              <CommonDropdown
                searchable
                searchPlaceholder="Search destination hub..."
                options={hubOptions}
                value={destination}
                onChange={setDestination}
                placeholder="Select destination hub"
              />
              <CommonButton
                variant="unstyled"
                fullWidth
                disabled={stops.length === 0 && !destination}
                onClick={handleRemoveEnd}
                leftIcon={<X className="h-3.5 w-3.5" />}
                className="flex h-9 items-center justify-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 text-xs font-medium text-text-secondary transition-colors hover:border-danger-border hover:bg-danger-soft hover:text-danger focus-visible:ring-2 focus-visible:ring-danger/20 disabled:opacity-45"
              >
                {stops.length > 0 ? 'Remove End' : 'Clear End'}
              </CommonButton>
            </div>
          </div>

          {/* Simple action bar */}
          <div className="flex flex-col-reverse gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
            <CommonButton
              size="sm"
              variant="outline"
              onClick={handleSwap}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              className="w-full sm:w-auto"
            >
              Reverse Route
            </CommonButton>

            <CommonButton
              variant="primary"
              loading={loading}
              onClick={handleOptimize}
              leftIcon={<Navigation className="h-4 w-4" />}
              className="w-full sm:w-auto"
            >
              Find Best Route
            </CommonButton>
          </div>
        </div>
      </CommonCard>

      {result && (
        <CommonCard
          title={result.found ? 'Optimized Route Result' : 'No Reachable Path Found'}
          subtitle={`Checked ${result.visitedNodes} hubs in ${result.executionTimeMs} ms${
            result.stops && result.stops.length > 0
              ? ` · ${result.stops.length} intermediate stop(s)`
              : ''
          }`}
          actions={
            <div className="flex items-center gap-2">
              <CommonBadge variant={result.found ? 'success' : 'danger'}>
                {result.found ? 'Optimal' : 'Unreachable'}
              </CommonBadge>
            </div>
          }
        >
          {result.found ? (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-success-border bg-success-soft px-4 py-3">
                {result.path.map((hub, idx) => {
                  const isEndpoint = idx === 0 || idx === result.path.length - 1;
                  const isStop = !isEndpoint && selectedStopCodeSet.has(hub.code);
                  return (
                    <React.Fragment key={`${hub.id}-${idx}`}>
                      <span
                        className={[
                          'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-semibold',
                          isStop
                            ? 'border-info-border bg-info-soft text-info'
                            : 'border-success-border bg-surface text-text-primary',
                        ].join(' ')}
                      >
                        {hub.code}
                        <span className="font-sans font-normal text-text-muted">{hub.city}</span>
                        {isStop && (
                          <span className="rounded-md bg-surface px-1 py-0.5 text-[10px] font-medium text-info">
                            Stop
                          </span>
                        )}
                      </span>
                      {idx < result.path.length - 1 && (
                        <ArrowRight className="h-4 w-4 text-success" />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-md border border-border bg-canvas p-3">
                  <div className="text-[11px] font-medium text-text-muted uppercase">Total Cost</div>
                  <div className="mt-1 font-mono text-lg font-bold text-primary tabular-nums">
                    {result.totalCost.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-md border border-border bg-canvas p-3">
                  <div className="text-[11px] font-medium text-text-muted uppercase">Distance</div>
                  <div className="mt-1 font-mono text-lg font-bold text-text-primary tabular-nums">
                    {result.totalDistance} km
                  </div>
                </div>
                <div className="rounded-md border border-border bg-canvas p-3">
                  <div className="text-[11px] font-medium text-text-muted uppercase">Travel Time</div>
                  <div className="mt-1 font-mono text-lg font-bold text-text-primary tabular-nums">
                    {result.totalTravelTime} min
                  </div>
                </div>
                <div className="rounded-md border border-border bg-canvas p-3">
                  <div className="text-[11px] font-medium text-text-muted uppercase">Fuel Cost</div>
                  <div className="mt-1 font-mono text-lg font-bold text-text-primary tabular-nums">
                    ${result.totalFuelCost.toFixed(2)}
                  </div>
                </div>
              </div>

              <CommonTable
                columns={segmentColumns}
                data={indexedSegments}
                rowKey={(s) => s.rowKey}
              />
            </div>
          ) : (
            <p className="text-sm text-danger">
              {result.failedLeg ? (
                <>
                  No open path found for segment{' '}
                  <strong>
                    {result.failedLeg.from} → {result.failedLeg.to}
                  </strong>
                  . Check blocked corridors in Traffic Control or adjust your stops.
                </>
              ) : (
                <>
                  All routes connecting <strong>{source}</strong> and <strong>{destination}</strong>{' '}
                  are currently blocked or disconnected. Unblock a corridor in Traffic Control to
                  restore connectivity.
                </>
              )}
            </p>
          )}
        </CommonCard>
      )}

      <GraphVisualizer
        hubs={hubs}
        routes={routes}
        sourceHubId={sourceHubObj?.id}
        destinationHubId={destHubObj?.id}
        highlightedRouteIds={result?.routeIds ?? []}
        highlightedHubIds={result?.hubIds ?? []}
      />
    </div>
  );
};
