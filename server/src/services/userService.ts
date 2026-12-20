import bcrypt from 'bcryptjs';
import { userRepository } from '../repositories/userRepository';
import { AppError } from '../utils/AppError';
import { UserRole } from '../utils/jwt';
import { buildPaginationMeta, parsePagination } from '../utils/pagination';

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface UpdateUserInput {
  name?: string;
  email?: string;
  password?: string;
  role?: UserRole;
  isActive?: boolean;
}

export class UserService {
  async listUsers(search?: string, pageRaw?: unknown, limitRaw?: unknown) {
    const pagination = parsePagination(pageRaw, limitRaw, 20, 100);
    const { items, total } = await userRepository.findPaginated(search, pagination);
    return {
      items: items.map((u) => u.toJSON()),
      meta: buildPaginationMeta(total, pagination.page, pagination.limit),
    };
  }

  async createUser(input: CreateUserInput) {
    const existing = await userRepository.findByEmail(input.email);
    if (existing) {
      throw AppError.conflict('A user with this email already exists', 'EMAIL_TAKEN');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await userRepository.create({
      name: input.name.trim(),
      email: input.email.toLowerCase().trim(),
      passwordHash,
      role: input.role,
    });

    return user.toJSON();
  }

  async updateUser(id: string, input: UpdateUserInput, actorId: string) {
    const existing = await userRepository.findById(id);
    if (!existing) {
      throw AppError.notFound('User not found', 'USER_NOT_FOUND');
    }

    if (input.email && input.email.toLowerCase().trim() !== existing.email) {
      const taken = await userRepository.findByEmail(input.email);
      if (taken && String(taken._id) !== id) {
        throw AppError.conflict('A user with this email already exists', 'EMAIL_TAKEN');
      }
    }

    if (id === actorId && input.isActive === false) {
      throw AppError.badRequest('You cannot deactivate your own account');
    }

    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) patch.name = input.name.trim();
    if (input.email !== undefined) patch.email = input.email.toLowerCase().trim();
    if (input.role !== undefined) patch.role = input.role;
    if (input.isActive !== undefined) patch.isActive = input.isActive;
    if (input.password) {
      patch.passwordHash = await bcrypt.hash(input.password, 10);
    }

    const updated = await userRepository.updateById(id, patch);
    if (!updated) {
      throw AppError.notFound('User not found', 'USER_NOT_FOUND');
    }
    return updated.toJSON();
  }

  async deleteUser(id: string, actorId: string) {
    if (id === actorId) {
      throw AppError.badRequest('You cannot delete your own account');
    }
    const deleted = await userRepository.deleteById(id);
    if (!deleted) {
      throw AppError.notFound('User not found', 'USER_NOT_FOUND');
    }
    return deleted.toJSON();
  }
}

export const userService = new UserService();
