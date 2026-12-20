import { FilterQuery } from 'mongoose';
import { IUser, UserModel } from '../models/User';
import { PaginationParams } from '../utils/pagination';

export class UserRepository {
  async create(data: Partial<IUser>): Promise<IUser> {
    return UserModel.create(data);
  }

  async findByEmail(email: string, includePassword = false): Promise<IUser | null> {
    const query = UserModel.findOne({ email: email.toLowerCase().trim() });
    if (includePassword) {
      query.select('+passwordHash');
    }
    return query.exec();
  }

  async findById(id: string, includePassword = false): Promise<IUser | null> {
    const query = UserModel.findById(id);
    if (includePassword) {
      query.select('+passwordHash');
    }
    return query.exec();
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<IUser | null> {
    return UserModel.findByIdAndUpdate(
      id,
      { $set: { passwordHash } },
      { new: true }
    ).exec();
  }

  async updateById(id: string, data: Partial<IUser>): Promise<IUser | null> {
    return UserModel.findByIdAndUpdate(
      id,
      { $set: data },
      { new: true, runValidators: true }
    ).exec();
  }

  async deleteById(id: string): Promise<IUser | null> {
    return UserModel.findByIdAndDelete(id).exec();
  }

  async findPaginated(
    search: string | undefined,
    pagination: PaginationParams
  ): Promise<{ items: IUser[]; total: number }> {
    const query: FilterQuery<IUser> = {};
    if (search) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ name: regex }, { email: regex }, { role: regex }];
    }

    const [items, total] = await Promise.all([
      UserModel.find(query)
        .sort({ createdAt: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .exec(),
      UserModel.countDocuments(query).exec(),
    ]);

    return { items, total };
  }

  async count(): Promise<number> {
    return UserModel.countDocuments().exec();
  }
}

export const userRepository = new UserRepository();
