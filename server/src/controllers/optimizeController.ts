import { Request, Response } from 'express';
import { optimizationService } from '../services/optimizationService';
import { asyncHandler } from '../utils/asyncHandler';

export const optimizeRoute = asyncHandler(async (req: Request, res: Response) => {
  const { source, destination, stops, applyTraffic } = req.query as unknown as {
    source: string;
    destination: string;
    stops: string[];
    applyTraffic: boolean;
  };

  const result = await optimizationService.optimizeRoute({
    source,
    destination,
    stops,
    applyTraffic,
  });

  res.status(200).json({ success: true, data: result });
});
