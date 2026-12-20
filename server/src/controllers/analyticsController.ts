import { Request, Response } from 'express';
import { analyticsService } from '../services/analyticsService';
import { asyncHandler } from '../utils/asyncHandler';

export const getTopRoutes = asyncHandler(async (req: Request, res: Response) => {
  const limit = req.query.limit ? Number(req.query.limit) : 5;
  const result = await analyticsService.getTopFastestRoutes(limit);
  res.status(200).json({ success: true, data: result });
});

export const getCycles = asyncHandler(async (req: Request, res: Response) => {
  const includeBlocked = req.query.includeBlocked === 'true';
  const result = await analyticsService.detectRouteCycles(includeBlocked);
  res.status(200).json({ success: true, data: result });
});

export const getSummary = asyncHandler(async (_req: Request, res: Response) => {
  const summary = await analyticsService.getSummary();
  res.status(200).json({ success: true, data: summary });
});
