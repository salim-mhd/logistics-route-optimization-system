import { buildAdjacencyList } from './graphBuilder';
import { GraphHub, GraphRoute } from './types';

export interface DetectedCycle {
  hubIds: string[];
  hubCodes: string[];
  routeIds: string[];
  length: number;
  label: string;
}

export interface CycleDetectionResult {
  hasCycles: boolean;
  algorithm: 'dfs-3-color';
  totalCycles: number;
  cycles: DetectedCycle[];
  affectedHubs: Array<{ id: string; code: string; name: string; city: string }>;
  affectedHubIds: string[];
  affectedHubCodes: string[];
}

const WHITE = 0; // Unvisited
const GRAY = 1;  // Currently on recursion stack
const BLACK = 2; // Completely explored

/**
 * Normalizes a cycle so that A->B->C->A and B->C->A->B produce the same canonical signature.
 */
function canonicalCycleKey(cycleIds: string[]): string {
  // cycleIds excludes the repeated closing node
  if (cycleIds.length === 0) return '';
  let minIdx = 0;
  for (let i = 1; i < cycleIds.length; i++) {
    if (cycleIds[i] < cycleIds[minIdx]) minIdx = i;
  }
  const rotated = [...cycleIds.slice(minIdx), ...cycleIds.slice(0, minIdx)];
  return rotated.join('->');
}

/**
 * Detects cyclic dependencies in the directed hub route graph using 3-color DFS.
 * Example: A -> B -> C -> A
 */
export function detectCycles(
  hubs: GraphHub[],
  routes: GraphRoute[],
  options: { includeBlocked?: boolean; maxCycles?: number } = {}
): CycleDetectionResult {
  const { includeBlocked = false, maxCycles = 50 } = options;

  const hubMap = new Map<string, GraphHub>();
  for (const h of hubs) {
    hubMap.set(h.id, h);
  }

  const adjacency = buildAdjacencyList(routes, {
    includeBlocked,
    includeInactive: false,
    applyTraffic: true,
  });

  const color = new Map<string, number>();
  const stackHubs: string[] = [];
  const stackRoutes: string[] = [];
  const stackIndex = new Map<string, number>();

  const seenSignatures = new Set<string>();
  const cycles: DetectedCycle[] = [];
  const affectedHubSet = new Set<string>();

  const nodes = Array.from(new Set([...hubs.map((h) => h.id), ...adjacency.keys()]));

  const dfs = (u: string): void => {
    if (cycles.length >= maxCycles) return;

    color.set(u, GRAY);
    stackIndex.set(u, stackHubs.length);
    stackHubs.push(u);

    const edges = adjacency.get(u) ?? [];
    for (const edge of edges) {
      if (cycles.length >= maxCycles) break;
      const v = edge.to;
      const vColor = color.get(v) ?? WHITE;

      if (vColor === WHITE) {
        stackRoutes.push(edge.routeId);
        dfs(v);
        stackRoutes.pop();
      } else if (vColor === GRAY) {
        // Back edge found -> cycle detected!
        const startIdx = stackIndex.get(v);
        if (startIdx !== undefined) {
          const coreHubIds = stackHubs.slice(startIdx);
          const signature = canonicalCycleKey(coreHubIds);

          if (!seenSignatures.has(signature)) {
            seenSignatures.add(signature);
            const cycleRouteIds = [...stackRoutes.slice(startIdx), edge.routeId];
            const closedHubIds = [...coreHubIds, v];
            const closedCodes = closedHubIds.map((id) => hubMap.get(id)?.code ?? id);

            coreHubIds.forEach((id) => affectedHubSet.add(id));

            cycles.push({
              hubIds: closedHubIds,
              hubCodes: closedCodes,
              routeIds: cycleRouteIds,
              length: coreHubIds.length,
              label: closedCodes.join(' → '),
            });
          }
        }
      }
    }

    stackHubs.pop();
    stackIndex.delete(u);
    color.set(u, BLACK);
  };

  for (const nodeId of nodes) {
    if ((color.get(nodeId) ?? WHITE) === WHITE) {
      dfs(nodeId);
    }
    if (cycles.length >= maxCycles) break;
  }

  const affectedHubIds = Array.from(affectedHubSet);
  const affectedHubs = affectedHubIds
    .map((id) => hubMap.get(id))
    .filter((h): h is GraphHub => Boolean(h));
  const affectedHubCodes = affectedHubs.map((h) => h.code);

  return {
    hasCycles: cycles.length > 0,
    algorithm: 'dfs-3-color',
    totalCycles: cycles.length,
    cycles,
    affectedHubs,
    affectedHubIds,
    affectedHubCodes,
  };
}
