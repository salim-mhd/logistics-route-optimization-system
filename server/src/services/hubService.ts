import { cacheService } from '../config/cache';
import { hubRepository, HubListFilter } from '../repositories/hubRepository';
import { routeRepository } from '../repositories/routeRepository';
import { AppError } from '../utils/AppError';
import { buildPaginationMeta, parsePagination } from '../utils/pagination';

export interface CreateHubInput {
  code: string;
  name: string;
  city: string;
  state?: string;
  country?: string;
  coordinates: { lat: number; lng: number };
  capacity?: number;
}

export interface UpdateHubInput extends Partial<CreateHubInput> {
  isActive?: boolean;
}

export class HubService {
  async createHub(input: CreateHubInput) {
    const code = input.code.toUpperCase().trim();
    const existing = await hubRepository.findByCode(code);
    if (existing) {
      throw AppError.conflict(`Hub with code '${code}' already exists`, 'HUB_CODE_EXISTS');
    }

    const hub = await hubRepository.create({
      ...input,
      code,
    });
    await cacheService.invalidateAllRoutingCaches();
    return hub.toJSON();
  }

  async listHubs(filter: HubListFilter, pageRaw?: unknown, limitRaw?: unknown) {
    const pagination = parsePagination(pageRaw, limitRaw, 20, 100);
    const { items, total } = await hubRepository.findPaginated(filter, pagination);
    return {
      items: items.map((h) => h.toJSON()),
      meta: buildPaginationMeta(total, pagination.page, pagination.limit),
    };
  }

  async getHubByIdOrCode(identifier: string) {
    const hub = await hubRepository.findByIdOrCode(identifier);
    if (!hub) {
      throw AppError.notFound(`Hub '${identifier}' not found`, 'HUB_NOT_FOUND');
    }
    return hub.toJSON();
  }

  async updateHub(id: string, input: UpdateHubInput) {
    if (input.code) {
      input.code = input.code.toUpperCase().trim();
    }
    const updated = await hubRepository.updateById(id, input);
    if (!updated) {
      throw AppError.notFound('Hub not found', 'HUB_NOT_FOUND');
    }
    await cacheService.invalidateAllRoutingCaches();
    return updated.toJSON();
  }

  async deleteHub(id: string) {
    const deleted = await hubRepository.deleteById(id);
    if (!deleted) {
      throw AppError.notFound('Hub not found', 'HUB_NOT_FOUND');
    }
    const removedRoutes = await routeRepository.deleteByHubId(id);
    await cacheService.invalidateAllRoutingCaches();
    return { deletedHub: deleted.toJSON(), removedRoutes };
  }
}

export const hubService = new HubService();
