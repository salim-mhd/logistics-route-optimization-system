import React, { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { THEME_COLORS } from '../theme/colors';
import { Hub, RouteItem } from '../types';

export interface GraphVisualizerProps {
  hubs: Hub[];
  routes: RouteItem[];
  highlightedRouteIds?: string[];
  highlightedHubIds?: string[];
  cycleRouteIds?: string[];
  cycleHubIds?: string[];
  sourceHubId?: string;
  destinationHubId?: string;
  height?: number;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildCurvedLatLngs(
  from: L.LatLngExpression,
  to: L.LatLngExpression,
  isBidirectional: boolean
): L.LatLngExpression[] {
  const [lat1, lng1] = from as [number, number];
  const [lat2, lng2] = to as [number, number];
  if (!isBidirectional) return [from, to];

  const midLat = (lat1 + lat2) / 2;
  const midLng = (lng1 + lng2) / 2;
  const dLat = lat2 - lat1;
  const dLng = lng2 - lng1;
  const len = Math.hypot(dLat, dLng) || 1;
  const offset = Math.min(2.2, len * 0.14);
  const ctrlLat = midLat + (-dLng / len) * offset;
  const ctrlLng = midLng + (dLat / len) * offset;

  const points: L.LatLngExpression[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    points.push([
      inv * inv * lat1 + 2 * inv * t * ctrlLat + t * t * lat2,
      inv * inv * lng1 + 2 * inv * t * ctrlLng + t * t * lng2,
    ]);
  }
  return points;
}

function mercatorY(lat: number): number {
  const rad = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
  return (Math.log(Math.tan(Math.PI / 4 + rad / 2)) * 180) / Math.PI;
}

function inverseMercatorY(y: number): number {
  const rad = 2 * Math.atan(Math.exp((y * Math.PI) / 180)) - Math.PI / 2;
  return (rad * 180) / Math.PI;
}

function segmentAngleDeg(
  from: [number, number],
  to: [number, number]
): number {
  const dx = to[1] - from[1];
  const dy = -(mercatorY(to[0]) - mercatorY(from[0]));
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

function createArrowIcon(color: string, angleDeg: number, size: number) {
  return L.divIcon({
    className: 'routeops-route-arrow',
    html: `<svg width="${size}" height="${size}" viewBox="0 0 14 14" style="
      display: block;
      transform: rotate(${angleDeg.toFixed(2)}deg);
      transform-origin: center center;
      filter: drop-shadow(0 1px 2px rgba(15, 23, 42, 0.35));
      pointer-events: none;
    ">
      <polygon points="2,2 12,7 2,12 5,7" fill="${color}" stroke="${THEME_COLORS.neutral.surface}" stroke-width="0.9" stroke-linejoin="round" />
    </svg>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function samplePolylinePoints(
  points: [number, number][],
  fractions: number[]
): Array<{ point: [number, number]; angle: number }> {
  if (points.length < 2) return [];

  // Convert vertices into Web Mercator (x = lng, y = mercatorY(lat)) so sampling
  // matches Leaflet's EPSG:3857 straight line rendering to the exact pixel.
  const merc = points.map(([lat, lng]) => ({ x: lng, y: mercatorY(lat) }));

  const cumLen: number[] = [0];
  for (let i = 1; i < merc.length; i++) {
    cumLen.push(cumLen[i - 1] + Math.hypot(merc[i].x - merc[i - 1].x, merc[i].y - merc[i - 1].y));
  }
  const totalLen = cumLen[cumLen.length - 1];
  if (totalLen === 0) return [];

  return fractions.map((frac) => {
    const target = totalLen * frac;
    let idx = 1;
    while (idx < cumLen.length - 1 && cumLen[idx] < target) idx++;
    const segStart = cumLen[idx - 1];
    const segLen = cumLen[idx] - segStart || 1;
    const t = Math.max(0, Math.min(1, (target - segStart) / segLen));

    const m1 = merc[idx - 1];
    const m2 = merc[idx];
    const mx = m1.x + (m2.x - m1.x) * t;
    const my = m1.y + (m2.y - m1.y) * t;

    return {
      point: [inverseMercatorY(my), mx] as [number, number],
      angle: segmentAngleDeg(points[idx - 1], points[idx]),
    };
  });
}

function createHubIcon(
  code: string,
  fill: string,
  stroke: string,
  textFill: string,
  isEmphasized: boolean
) {
  const borderWidth = isEmphasized ? 2.5 : 1.5;
  return L.divIcon({
    className: 'routeops-hub-marker',
    html: `<div style="
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 2px 8px;
      border-radius: 6px;
      background: ${fill};
      border: ${borderWidth}px solid ${stroke};
      color: ${textFill};
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 700;
      line-height: 1.3;
      white-space: nowrap;
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.22);
      transform: translate(-50%, -50%);
    ">${escapeHtml(code)}</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export const GraphVisualizer: React.FC<GraphVisualizerProps> = ({
  hubs,
  routes,
  highlightedRouteIds = [],
  highlightedHubIds = [],
  cycleRouteIds = [],
  cycleHubIds = [],
  sourceHubId,
  destinationHubId,
  height = 380,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const optimalRouteSet = useMemo(() => new Set(highlightedRouteIds), [highlightedRouteIds]);
  const optimalHubSet = useMemo(() => new Set(highlightedHubIds), [highlightedHubIds]);
  const cycleRouteSet = useMemo(() => new Set(cycleRouteIds), [cycleRouteIds]);
  const cycleHubSet = useMemo(() => new Set(cycleHubIds), [cycleHubIds]);

  const routePairs = useMemo(() => {
    const set = new Set<string>();
    routes.forEach((r) => set.add(`${r.sourceHub.id}->${r.destinationHub.id}`));
    return set;
  }, [routes]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [39.5, -96.0],
      zoom: 4,
      zoomControl: true,
      worldCopyJump: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const timer = window.setTimeout(() => map.invalidateSize(), 100);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Re-render routes, hubs, and bounds whenever data or highlights change
  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    const hubCoords = new Map<string, [number, number]>();
    hubs.forEach((hub) => {
      if (
        Number.isFinite(hub.coordinates?.lat) &&
        Number.isFinite(hub.coordinates?.lng)
      ) {
        hubCoords.set(hub.id, [hub.coordinates.lat, hub.coordinates.lng]);
      }
    });

    // Draw edges in priority order so optimal routes always appear cleanly on top
    const orderedRoutes = [...routes].sort((a, b) => {
      const score = (r: RouteItem) => {
        if (optimalRouteSet.has(r.id)) return 4;
        if (cycleRouteSet.has(r.id)) return 3;
        if (r.isBlocked) return 2;
        if (r.trafficMultiplier > 1.2) return 1;
        return 0;
      };
      return score(a) - score(b);
    });

    orderedRoutes.forEach((route) => {
      const from = hubCoords.get(route.sourceHub.id);
      const to = hubCoords.get(route.destinationHub.id);
      if (!from || !to) return;

      const isBidirectional = routePairs.has(
        `${route.destinationHub.id}->${route.sourceHub.id}`
      );
      const isOptimal = optimalRouteSet.has(route.id);
      const isCycle = cycleRouteSet.has(route.id);
      const isBlocked = route.isBlocked;
      const isCongested = !isBlocked && route.trafficMultiplier > 1.2;

      let color: string = THEME_COLORS.graph.edgeDefault;
      let weight = 2;
      let opacity = 0.65;
      let dashArray: string | undefined;

      if (isBlocked) {
        color = THEME_COLORS.graph.edgeBlocked;
        weight = 2.5;
        opacity = 0.9;
        dashArray = '7 6';
      } else if (isOptimal) {
        color = THEME_COLORS.graph.edgeOptimal;
        weight = 4.5;
        opacity = 0.95;
      } else if (isCycle) {
        color = THEME_COLORS.graph.edgeCycle;
        weight = 3;
        opacity = 0.9;
      } else if (isCongested) {
        color = THEME_COLORS.graph.edgeCongested;
        weight = 3;
        opacity = 0.85;
      }

      const latlngs = buildCurvedLatLngs(from, to, isBidirectional) as [number, number][];
      const line = L.polyline(latlngs, {
        color,
        weight,
        opacity,
        dashArray,
      });

      const statusLabel = isBlocked
        ? 'Blocked'
        : isOptimal
        ? 'Optimal Path'
        : isCongested
        ? 'Congested'
        : isCycle
        ? 'Cycle'
        : 'Active';

      line.bindTooltip(
        `<div style="font-size:12px;line-height:1.4;">
          <strong>${escapeHtml(route.sourceHub.code)} → ${escapeHtml(route.destinationHub.code)}</strong>
          <div>Status: ${statusLabel}</div>
          <div>${route.distance} km · ${route.effectiveTravelTime} min (${route.trafficMultiplier.toFixed(1)}x)</div>
        </div>`,
        { sticky: true }
      );

      line.addTo(layerGroup);

      // Directional navigation arrows pointing from source → destination
      const arrowFractions = isOptimal ? [0.28, 0.55, 0.8] : [0.52];
      const arrowSize = isOptimal ? 18 : isCycle ? 14 : 12;
      const arrowSamples = samplePolylinePoints(latlngs, arrowFractions);
      arrowSamples.forEach(({ point, angle }) => {
        L.marker(point, {
          icon: createArrowIcon(color, angle, arrowSize),
          interactive: false,
          zIndexOffset: isOptimal ? 750 : isCycle ? 300 : 50,
        }).addTo(layerGroup);
      });
    });

    // Draw hub markers above route lines
    hubs.forEach((hub) => {
      const coords = hubCoords.get(hub.id);
      if (!coords) return;

      const isSource = hub.id === sourceHubId;
      const isDest = hub.id === destinationHubId;
      const isOnOptimal = optimalHubSet.has(hub.id);
      const isOnCycle = cycleHubSet.has(hub.id);

      let fill: string = THEME_COLORS.graph.nodeFill;
      let stroke: string = THEME_COLORS.graph.nodeStroke;
      let textFill: string = THEME_COLORS.neutral.textPrimary;

      if (isSource) {
        fill = THEME_COLORS.graph.nodeSource;
        stroke = THEME_COLORS.graph.nodeSource;
        textFill = THEME_COLORS.graph.nodeTextInverse;
      } else if (isDest) {
        fill = THEME_COLORS.graph.nodeDestination;
        stroke = THEME_COLORS.graph.nodeDestination;
        textFill = THEME_COLORS.graph.nodeTextInverse;
      } else if (isOnOptimal) {
        fill = THEME_COLORS.status.successSoft;
        stroke = THEME_COLORS.graph.edgeOptimal;
      } else if (isOnCycle) {
        fill = THEME_COLORS.graph.nodeCycleFill;
        stroke = THEME_COLORS.graph.nodeCycle;
      }

      const marker = L.marker(coords, {
        icon: createHubIcon(
          hub.code,
          fill,
          stroke,
          textFill,
          isSource || isDest || isOnOptimal || isOnCycle
        ),
        zIndexOffset: isSource || isDest ? 1000 : isOnOptimal ? 500 : 100,
      });

      marker.bindTooltip(
        `<div style="font-size:12px;line-height:1.4;">
          <strong>${escapeHtml(hub.code)} — ${escapeHtml(hub.city)}</strong>
          <div>${escapeHtml(hub.name)}</div>
          <div style="opacity:0.75;">${coords[0].toFixed(4)}, ${coords[1].toFixed(4)}</div>
        </div>`,
        { direction: 'top', offset: [0, -14] }
      );

      marker.addTo(layerGroup);
    });

    // Smart fit bounds: focus on optimal path if present, otherwise fit all hubs
    const focusCoords: [number, number][] =
      highlightedHubIds.length > 0
        ? highlightedHubIds
            .map((id) => hubCoords.get(id))
            .filter((c): c is [number, number] => Boolean(c))
        : Array.from(hubCoords.values());

    if (focusCoords.length === 1) {
      map.setView(focusCoords[0], 7);
    } else if (focusCoords.length > 1) {
      const bounds = L.latLngBounds(focusCoords);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 10 });
    }
  }, [
    hubs,
    routes,
    routePairs,
    highlightedHubIds,
    optimalRouteSet,
    optimalHubSet,
    cycleRouteSet,
    cycleHubSet,
    sourceHubId,
    destinationHubId,
  ]);

  return (
    <div className="overflow-hidden rounded-md border border-border bg-canvas">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-border bg-surface px-3 py-2 text-[11px] text-text-secondary sm:gap-x-4 sm:px-4">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-0.5 w-4 rounded-md"
            style={{ backgroundColor: THEME_COLORS.graph.edgeOptimal }}
          />
          Optimal Path
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-0.5 w-4 rounded-md"
            style={{ backgroundColor: THEME_COLORS.graph.edgeCongested }}
          />
          Congested (&gt;1.2x)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-0.5 w-4 rounded-md border-t-2 border-dashed"
            style={{ borderColor: THEME_COLORS.graph.edgeBlocked }}
          />
          Blocked
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-0.5 w-4 rounded-md"
            style={{ backgroundColor: THEME_COLORS.graph.edgeCycle }}
          />
          Cycle Edge
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-0.5 w-4 rounded-md"
            style={{ backgroundColor: THEME_COLORS.graph.edgeDefault }}
          />
          Normal Corridor
        </span>
      </div>

      <div
        ref={containerRef}
        style={{ height: `${height}px`, width: '100%' }}
        className="relative z-0"
        role="region"
        aria-label="Interactive logistics routes map"
      />
    </div>
  );
};
