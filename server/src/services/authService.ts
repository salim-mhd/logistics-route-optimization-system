import bcrypt from 'bcryptjs';
import { userRepository } from '../repositories/userRepository';
import { AppError } from '../utils/AppError';
import { signAccessToken, UserRole } from '../utils/jwt';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
}

export interface LoginInput {
  email: string;
  password: string;
}

export class AuthService {
  async register(input: RegisterInput) {
    const existing = await userRepository.findByEmail(input.email);
    if (existing) {
      throw AppError.conflict('An account with this email already exists', 'EMAIL_TAKEN');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    // Security default: self-registered accounts default to VIEWER unless explicitly provisioned
    const assignedRole: UserRole = input.role ?? 'VIEWER';

    const user = await userRepository.create({
      name: input.name,
      email: input.email.toLowerCase().trim(),
      passwordHash,
      role: assignedRole,
    });

    const token = signAccessToken({
      sub: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
    });

    return { token, user: user.toJSON() };
  }

  async login(input: LoginInput) {
    const user = await userRepository.findByEmail(input.email, true);
    if (!user || !user.isActive) {
      throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const token = signAccessToken({
      sub: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
    });

    return { token, user: user.toJSON() };
  }

  async getProfile(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw AppError.notFound('User not found');
    }
    return user.toJSON();
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await userRepository.findById(userId, true);
    if (!user || !user.isActive) {
      throw AppError.notFound('User not found');
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      throw AppError.badRequest('Current password is incorrect', undefined, 'INVALID_CURRENT_PASSWORD');
    }

    if (currentPassword === newPassword) {
      throw AppError.badRequest('New password must be different from the current password');
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    await userRepository.updatePasswordHash(userId, nextHash);
    return { updated: true };
  }
}

export const authService = new AuthService();
