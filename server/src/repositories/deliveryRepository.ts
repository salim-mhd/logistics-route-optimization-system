import { AnyBulkWriteOperation, FilterQuery, Types } from 'mongoose';
import { DeliveryModel, DeliveryPriority, DeliveryStatus, IDelivery } from '../models/Delivery';
import { PaginationParams } from '../utils/pagination';

export interface DeliveryListFilter {
  status?: DeliveryStatus;
  priority?: DeliveryPriority;
  search?: string;
}

export class DeliveryRepository {
  async create(data: Partial<IDelivery>): Promise<IDelivery> {
    const created = await DeliveryModel.create(data);
    return created.populate([
      { path: 'sourceHub', select: 'code name city' },
      { path: 'destinationHub', select: 'code name city' },
      { path: 'routePath', select: 'code name city' },
    ]);
  }

  async findById(id: string): Promise<IDelivery | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return DeliveryModel.findById(id)
      .populate('sourceHub', 'code name city')
      .populate('destinationHub', 'code name city')
      .populate('routePath', 'code name city')
      .exec();
  }

  async findPendingForRecalculation(): Promise<IDelivery[]> {
    return DeliveryModel.find({
      status: { $in: ['PENDING', 'REROUTED'] },
    })
      .select('trackingCode sourceHub destinationHub status routePath routeIds totalCost unreachable recalculationCount')
      .exec();
  }

  async findPaginated(
    filter: DeliveryListFilter,
    pagination: PaginationParams
  ): Promise<{ items: IDelivery[]; total: number }> {
    const query: FilterQuery<IDelivery> = {};
    if (filter.status) query.status = filter.status;
    if (filter.priority) query.priority = filter.priority;
    if (filter.search) {
      query.trackingCode = new RegExp(filter.search.trim(), 'i');
    }

    const [items, total] = await Promise.all([
      DeliveryModel.find(query)
        .populate('sourceHub', 'code name city')
        .populate('destinationHub', 'code name city')
        .populate('routePath', 'code name city')
        .sort({ createdAt: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .exec(),
      DeliveryModel.countDocuments(query).exec(),
    ]);

    return { items, total };
  }

  async updateById(id: string, data: Partial<IDelivery>): Promise<IDelivery | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return DeliveryModel.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true })
      .populate('sourceHub', 'code name city')
      .populate('destinationHub', 'code name city')
      .populate('routePath', 'code name city')
      .exec();
  }

  async deleteById(id: string): Promise<IDelivery | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return DeliveryModel.findByIdAndDelete(id).exec();
  }

  async bulkUpdateRoutes(operations: AnyBulkWriteOperation<IDelivery>[]): Promise<void> {
    if (operations.length === 0) return;
    await DeliveryModel.bulkWrite(operations, { ordered: false });
  }

  async countByStatus(): Promise<Record<string, number>> {
    const rows = await DeliveryModel.aggregate<{ _id: string; count: number }>([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    const counts: Record<string, number> = {
      PENDING: 0,
      IN_TRANSIT: 0,
      REROUTED: 0,
      DELIVERED: 0,
      CANCELLED: 0,
    };
    for (const row of rows) {
      counts[row._id] = row.count;
    }
    return counts;
  }
}

export const deliveryRepository = new DeliveryRepository();
