import { Request, Response } from 'express';
import { SingleTrafficUpdate, trafficService } from '../services/trafficService';
import { asyncHandler } from '../utils/asyncHandler';

export const updateTraffic = asyncHandler(async (req: Request, res: Response) => {
  const actor = req.user?.name || req.user?.email || 'System';
  const body = req.body as SingleTrafficUpdate | { updates: SingleTrafficUpdate[] };
  const updates = 'updates' in body ? body.updates : [body];

  const result = await trafficService.updateTraffic(updates, actor);
  res.status(200).json({ success: true, data: result });
});

export const getTrafficLogs = asyncHandler(async (req: Request, res: Response) => {
  const limit = req.query.limit ? Number(req.query.limit) : 20;
  const logs = await trafficService.getRecentLogs(limit);
  res.status(200).json({ success: true, data: logs });
});
