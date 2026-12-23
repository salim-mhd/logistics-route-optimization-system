import crypto from 'crypto';
import { Types } from 'mongoose';
import { findShortestPath } from '../algorithms/dijkstra';
import { SOCKET_EVENTS } from '../config/socket';
import { DeliveryPriority, DeliveryStatus } from '../models/Delivery';
import { deliveryRepository, DeliveryListFilter } from '../repositories/deliveryRepository';
import { hubRepository } from '../repositories/hubRepository';
import { AppError } from '../utils/AppError';
import { eventBus } from '../utils/eventBus';
import { buildPaginationMeta, chunkArray, parsePagination } from '../utils/pagination';
import { loadGraphSnapshot } from './graphDataLoader';

export interface CreateDeliveryInput {
  trackingCode?: string;
  sourceHub: string;
  destinationHub: string;
  priority?: DeliveryPriority;
  notes?: string;
}

export interface UpdateDeliveryInput {
  sourceHub?: string;
  destinationHub?: string;
  status?: DeliveryStatus;
  priority?: DeliveryPriority;
  notes?: string;
}

export class DeliveryService {
  private recalcChain: Promise<unknown> = Promise.resolve();
  async createDelivery(input: CreateDeliveryInput) {
    const [source, destination] = await Promise.all([
      hubRepository.findByIdOrCode(input.sourceHub),
      hubRepository.findByIdOrCode(input.destinationHub),
    ]);

    if (!source) {
      throw AppError.notFound(`Source hub '${input.sourceHub}' not found`, 'HUB_NOT_FOUND');
    }
    if (!destination) {
      throw AppError.notFound(`Destination hub '${input.destinationHub}' not found`, 'HUB_NOT_FOUND');
    }
    if (String(source._id) === String(destination._id)) {
      throw AppError.badRequest('Source and destination hubs must differ');
    }

    const { hubs, routes } = await loadGraphSnapshot();
    const optimized = findShortestPath(hubs, routes, String(source._id), String(destination._id), {
      applyTraffic: true,
    });

    const trackingCode =
      input.trackingCode?.toUpperCase().trim() ||
      `TRK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const delivery = await deliveryRepository.create({
      trackingCode,
      sourceHub: source._id as Types.ObjectId,
      destinationHub: destination._id as Types.ObjectId,
      status: 'PENDING',
      priority: input.priority ?? 'NORMAL',
      routePath: optimized.hubIds.map((id) => new Types.ObjectId(id)),
      routeIds: optimized.routeIds.map((id) => new Types.ObjectId(id)),
      totalCost: optimized.totalCost,
      totalDistance: optimized.totalDistance,
      totalTravelTime: optimized.totalTravelTime,
      totalFuelCost: optimized.totalFuelCost,
      unreachable: !optimized.found,
      notes: input.notes ?? '',
      lastRecalculatedAt: new Date(),
    });

    const json = delivery.toJSON();
    eventBus.publish(SOCKET_EVENTS.DELIVERY_CREATED, { delivery: json });
    return json;
  }

  async listDeliveries(filter: DeliveryListFilter, pageRaw?: unknown, limitRaw?: unknown) {
    const pagination = parsePagination(pageRaw, limitRaw, 15, 100);
    const { items, total } = await deliveryRepository.findPaginated(filter, pagination);
    return {
      items: items.map((d) => d.toJSON()),
      meta: buildPaginationMeta(total, pagination.page, pagination.limit),
    };
  }

  async getDeliveryById(id: string) {
    const delivery = await deliveryRepository.findById(id);
    if (!delivery) {
      throw AppError.notFound('Delivery not found', 'DELIVERY_NOT_FOUND');
    }
    return delivery.toJSON();
  }

  async updateStatus(id: string, status: DeliveryStatus) {
    const updated = await deliveryRepository.updateById(id, { status });
    if (!updated) {
      throw AppError.notFound('Delivery not found', 'DELIVERY_NOT_FOUND');
    }
    return updated.toJSON();
  }

  async updateDelivery(id: string, input: UpdateDeliveryInput) {
    const existing = await deliveryRepository.findById(id);
    if (!existing) {
      throw AppError.notFound('Delivery not found', 'DELIVERY_NOT_FOUND');
    }

    const patch: Record<string, unknown> = {};
    if (input.status !== undefined) patch.status = input.status;
    if (input.priority !== undefined) patch.priority = input.priority;
    if (input.notes !== undefined) patch.notes = input.notes;

    const changingEndpoints =
      input.sourceHub !== undefined || input.destinationHub !== undefined;

    if (changingEndpoints) {
      const currentSrcId = String(
        (existing.sourceHub as { _id?: Types.ObjectId })._id ?? existing.sourceHub
      );
      const currentDstId = String(
        (existing.destinationHub as { _id?: Types.ObjectId })._id ?? existing.destinationHub
      );

      const [source, destination] = await Promise.all([
        input.sourceHub ? hubRepository.findByIdOrCode(input.sourceHub) : hubRepository.findById(currentSrcId),
        input.destinationHub
          ? hubRepository.findByIdOrCode(input.destinationHub)
          : hubRepository.findById(currentDstId),
      ]);

      if (!source) {
        throw AppError.notFound(`Source hub '${input.sourceHub}' not found`, 'HUB_NOT_FOUND');
      }
      if (!destination) {
        throw AppError.notFound(`Destination hub '${input.destinationHub}' not found`, 'HUB_NOT_FOUND');
      }
      if (String(source._id) === String(destination._id)) {
        throw AppError.badRequest('Source and destination hubs must differ');
      }

      const { hubs, routes } = await loadGraphSnapshot();
      const optimized = findShortestPath(
        hubs,
        routes,
        String(source._id),
        String(destination._id),
        { applyTraffic: true }
      );

      patch.sourceHub = source._id;
      patch.destinationHub = destination._id;
      patch.routePath = optimized.hubIds.map((hid) => new Types.ObjectId(hid));
      patch.routeIds = optimized.routeIds.map((rid) => new Types.ObjectId(rid));
      patch.totalCost = optimized.totalCost;
      patch.totalDistance = optimized.totalDistance;
      patch.totalTravelTime = optimized.totalTravelTime;
      patch.totalFuelCost = optimized.totalFuelCost;
      patch.unreachable = !optimized.found;
      patch.lastRecalculatedAt = new Date();
    }

    const updated = await deliveryRepository.updateById(id, patch);
    if (!updated) {
      throw AppError.notFound('Delivery not found', 'DELIVERY_NOT_FOUND');
    }
    return updated.toJSON();
  }

  async deleteDelivery(id: string) {
    const deleted = await deliveryRepository.deleteById(id);
    if (!deleted) {
      throw AppError.notFound('Delivery not found', 'DELIVERY_NOT_FOUND');
    }
    return deleted.toJSON();
  }

  /**
   * Recomputes optimal paths for all PENDING / REROUTED deliveries using current graph snapshot.
   * Serialized via recalcChain so concurrent traffic updates never interleave stale snapshots,
   * and uses batched bulkWrite (chunks of 100) for high throughput at scale.
   */
  async recalculatePendingDeliveries(batchSize = 100): Promise<{
    totalEvaluated: number;
    updatedCount: number;
    reroutedCount: number;
    unreachableCount: number;
    updates: Array<{
      deliveryId: string;
      trackingCode: string;
      previousCost: number;
      newCost: number;
      rerouted: boolean;
      unreachable: boolean;
      pathCodes: string[];
    }>;
  }> {
    const run = this.recalcChain.then(() => this.executeRecalculation(batchSize));
    this.recalcChain = run.catch(() => undefined);
    return run;
  }

  private async executeRecalculation(batchSize = 100): Promise<{
    totalEvaluated: number;
    updatedCount: number;
    reroutedCount: number;
    unreachableCount: number;
    updates: Array<{
      deliveryId: string;
      trackingCode: string;
      previousCost: number;
      newCost: number;
      rerouted: boolean;
      unreachable: boolean;
      pathCodes: string[];
    }>;
  }> {
    const [{ hubs, routes }, pending] = await Promise.all([
      loadGraphSnapshot(),
      deliveryRepository.findPendingForRecalculation(),
    ]);

    if (pending.length === 0) {
      return {
        totalEvaluated: 0,
        updatedCount: 0,
        reroutedCount: 0,
        unreachableCount: 0,
        updates: [],
      };
    }

    const now = new Date();
    const batches = chunkArray(pending, batchSize);
    const updates: Array<{
      deliveryId: string;
      trackingCode: string;
      previousCost: number;
      newCost: number;
      rerouted: boolean;
      unreachable: boolean;
      pathCodes: string[];
    }> = [];

    let updatedCount = 0;
    let reroutedCount = 0;
    let unreachableCount = 0;

    for (const batch of batches) {
      const bulkOps = [];

      for (const delivery of batch) {
        const result = findShortestPath(
          hubs,
          routes,
          String(delivery.sourceHub),
          String(delivery.destinationHub),
          { applyTraffic: true }
        );

        const prevRouteSignature = delivery.routeIds.map(String).join(',');
        const newRouteSignature = result.routeIds.join(',');
        const pathChanged = prevRouteSignature !== newRouteSignature;
        const costChanged = Math.abs((delivery.totalCost ?? 0) - result.totalCost) > 0.01;
        const unreachableChanged = Boolean(delivery.unreachable) !== !result.found;

        if (!pathChanged && !costChanged && !unreachableChanged) continue;

        const nextStatus: DeliveryStatus = result.found
          ? pathChanged
            ? 'REROUTED'
            : delivery.status
          : 'PENDING';

        if (!result.found) unreachableCount++;
        if (pathChanged && result.found) reroutedCount++;
        updatedCount++;

        bulkOps.push({
          updateOne: {
            filter: { _id: delivery._id },
            update: {
              $set: {
                status: nextStatus,
                routePath: result.hubIds.map((id) => new Types.ObjectId(id)),
                routeIds: result.routeIds.map((id) => new Types.ObjectId(id)),
                totalCost: result.totalCost,
                totalDistance: result.totalDistance,
                totalTravelTime: result.totalTravelTime,
                totalFuelCost: result.totalFuelCost,
                unreachable: !result.found,
                lastRecalculatedAt: now,
              },
              $inc: { recalculationCount: 1 },
            },
          },
        });

        updates.push({
          deliveryId: String(delivery._id),
          trackingCode: delivery.trackingCode,
          previousCost: delivery.totalCost,
          newCost: result.totalCost,
          rerouted: pathChanged && result.found,
          unreachable: !result.found,
          pathCodes: result.path.map((p) => p.code),
        });
      }

      if (bulkOps.length > 0) {
        await deliveryRepository.bulkUpdateRoutes(bulkOps);
      }
    }

    if (updates.length > 0) {
      eventBus.publish(SOCKET_EVENTS.DELIVERY_RECALCULATED, {
        updatedCount,
        reroutedCount,
        unreachableCount,
        updates,
      });
    }

    if (unreachableCount > 0) {
      eventBus.publish(SOCKET_EVENTS.DELIVERY_UNREACHABLE, {
        unreachableCount,
        deliveries: updates.filter((u) => u.unreachable),
      });
    }

    return {
      totalEvaluated: pending.length,
      updatedCount,
      reroutedCount,
      unreachableCount,
      updates,
    };
  }
}

export const deliveryService = new DeliveryService();
