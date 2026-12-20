import { FilterQuery, Types } from 'mongoose';
import { HubModel, IHub } from '../models/Hub';
import { PaginationParams } from '../utils/pagination';

export interface HubListFilter {
  search?: string;
  city?: string;
  isActive?: boolean;
}

export class HubRepository {
  async create(data: Partial<IHub>): Promise<IHub> {
    const hub = await HubModel.create(data);
    return hub;
  }

  async findById(id: string): Promise<IHub | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return HubModel.findById(id).exec();
  }

  async findByCode(code: string): Promise<IHub | null> {
    return HubModel.findOne({ code: code.toUpperCase().trim() }).exec();
  }

  async findByIdOrCode(identifier: string): Promise<IHub | null> {
    const trimmed = identifier.trim();
    if (Types.ObjectId.isValid(trimmed)) {
      const byId = await HubModel.findById(trimmed).exec();
      if (byId) return byId;
    }
    return this.findByCode(trimmed);
  }

  async findAllActive(): Promise<IHub[]> {
    return HubModel.find({ isActive: true }).sort({ code: 1 }).lean<IHub[]>().exec();
  }

  async findPaginated(
    filter: HubListFilter,
    pagination: PaginationParams
  ): Promise<{ items: IHub[]; total: number }> {
    const query: FilterQuery<IHub> = {};
    if (filter.isActive !== undefined) query.isActive = filter.isActive;
    if (filter.city) query.city = new RegExp(filter.city.trim(), 'i');
    if (filter.search) {
      const regex = new RegExp(filter.search.trim(), 'i');
      query.$or = [{ code: regex }, { name: regex }, { city: regex }, { state: regex }];
    }

    const [items, total] = await Promise.all([
      HubModel.find(query)
        .sort({ code: 1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .exec(),
      HubModel.countDocuments(query).exec(),
    ]);

    return { items, total };
  }

  async updateById(id: string, data: Partial<IHub>): Promise<IHub | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return HubModel.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).exec();
  }

  async deleteById(id: string): Promise<IHub | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return HubModel.findByIdAndDelete(id).exec();
  }

  async countActive(): Promise<number> {
    return HubModel.countDocuments({ isActive: true }).exec();
  }
}

export const hubRepository = new HubRepository();
