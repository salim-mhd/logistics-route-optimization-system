import { FilterQuery, Types } from 'mongoose';
import { IRoute, RouteModel } from '../models/Route';
import { PaginationParams } from '../utils/pagination';

export interface RouteListFilter {
  sourceHub?: string;
  destinationHub?: string;
  isBlocked?: boolean;
  isActive?: boolean;
  minTrafficMultiplier?: number;
  search?: string;
}

export class RouteRepository {
  async create(data: Partial<IRoute>): Promise<IRoute> {
    const created = await RouteModel.create(data);
    return created.populate([
      { path: 'sourceHub', select: 'code name city coordinates' },
      { path: 'destinationHub', select: 'code name city coordinates' },
    ]);
  }

  async findById(id: string): Promise<IRoute | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return RouteModel.findById(id)
      .populate('sourceHub', 'code name city coordinates')
      .populate('destinationHub', 'code name city coordinates')
      .exec();
  }

  async findByPair(sourceHubId: string, destinationHubId: string): Promise<IRoute | null> {
    if (!Types.ObjectId.isValid(sourceHubId) || !Types.ObjectId.isValid(destinationHubId)) {
      return null;
    }
    return RouteModel.findOne({
      sourceHub: new Types.ObjectId(sourceHubId),
      destinationHub: new Types.ObjectId(destinationHubId),
    }).exec();
  }

  async findAllForGraph(): Promise<IRoute[]> {
    return RouteModel.find({ isActive: true })
      .select('sourceHub destinationHub distance travelTime fuelCost trafficMultiplier isBlocked isActive')
      .lean<IRoute[]>()
      .exec();
  }

  async findAllActiveWithHubs(): Promise<IRoute[]> {
    return RouteModel.find({ isActive: true })
      .populate('sourceHub', 'code name city coordinates')
      .populate('destinationHub', 'code name city coordinates')
      .sort({ updatedAt: -1 })
      .exec();
  }

  async findPaginated(
    filter: RouteListFilter,
    pagination: PaginationParams
  ): Promise<{ items: IRoute[]; total: number }> {
    const query: FilterQuery<IRoute> = {};
    if (filter.sourceHub && Types.ObjectId.isValid(filter.sourceHub)) {
      query.sourceHub = new Types.ObjectId(filter.sourceHub);
    }
    if (filter.destinationHub && Types.ObjectId.isValid(filter.destinationHub)) {
      query.destinationHub = new Types.ObjectId(filter.destinationHub);
    }
    if (filter.isBlocked !== undefined) query.isBlocked = filter.isBlocked;
    if (filter.isActive !== undefined) query.isActive = filter.isActive;
    if (filter.minTrafficMultiplier !== undefined) {
      query.trafficMultiplier = { $gte: filter.minTrafficMultiplier };
    }

    const [items, total] = await Promise.all([
      RouteModel.find(query)
        .populate('sourceHub', 'code name city coordinates')
        .populate('destinationHub', 'code name city coordinates')
        .sort({ updatedAt: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .exec(),
      RouteModel.countDocuments(query).exec(),
    ]);

    return { items, total };
  }

  async updateById(id: string, data: Partial<IRoute>): Promise<IRoute | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return RouteModel.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true })
      .populate('sourceHub', 'code name city coordinates')
      .populate('destinationHub', 'code name city coordinates')
      .exec();
  }

  async deleteById(id: string): Promise<IRoute | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return RouteModel.findByIdAndDelete(id).exec();
  }

  async deleteByHubId(hubId: string): Promise<number> {
    if (!Types.ObjectId.isValid(hubId)) return 0;
    const objId = new Types.ObjectId(hubId);
    const result = await RouteModel.deleteMany({
      $or: [{ sourceHub: objId }, { destinationHub: objId }],
    }).exec();
    return result.deletedCount ?? 0;
  }

  async getNetworkStats(): Promise<{
    totalRoutes: number;
    blockedRoutes: number;
    avgTrafficMultiplier: number;
  }> {
    const [result] = await RouteModel.aggregate<{
      totalRoutes: number;
      blockedRoutes: number;
      avgTrafficMultiplier: number;
    }>([
      { $match: { isActive: true } },
      {
        $group: {
          _id: null,
          totalRoutes: { $sum: 1 },
          blockedRoutes: { $sum: { $cond: ['$isBlocked', 1, 0] } },
          avgTrafficMultiplier: { $avg: '$trafficMultiplier' },
        },
      },
    ]);

    return result
      ? {
          totalRoutes: result.totalRoutes,
          blockedRoutes: result.blockedRoutes,
          avgTrafficMultiplier: Math.round(result.avgTrafficMultiplier * 100) / 100,
        }
      : { totalRoutes: 0, blockedRoutes: 0, avgTrafficMultiplier: 1 };
  }
}

export const routeRepository = new RouteRepository();
