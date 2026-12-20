import { ITrafficLog, TrafficLogModel } from '../models/TrafficLog';

export class TrafficLogRepository {
  async create(data: Partial<ITrafficLog>): Promise<ITrafficLog> {
    return TrafficLogModel.create(data);
  }

  async findRecent(limit = 20): Promise<ITrafficLog[]> {
    return TrafficLogModel.find()
      .populate({
        path: 'routeId',
        populate: [
          { path: 'sourceHub', select: 'code name city' },
          { path: 'destinationHub', select: 'code name city' },
        ],
      })
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();
  }
}

export const trafficLogRepository = new TrafficLogRepository();
