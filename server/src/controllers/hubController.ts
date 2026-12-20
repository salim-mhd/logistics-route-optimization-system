import { Request, Response } from 'express';
import { hubService } from '../services/hubService';
import { asyncHandler } from '../utils/asyncHandler';

export const createHub = asyncHandler(async (req: Request, res: Response) => {
  const hub = await hubService.createHub(req.body);
  res.status(201).json({ success: true, data: hub });
});

export const listHubs = asyncHandler(async (req: Request, res: Response) => {
  const { search, city, isActive, page, limit } = req.query;
  const result = await hubService.listHubs(
    {
      search: typeof search === 'string' ? search : undefined,
      city: typeof city === 'string' ? city : undefined,
      isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined,
    },
    page,
    limit
  );
  res.status(200).json({ success: true, data: result.items, meta: result.meta });
});

export const getHub = asyncHandler(async (req: Request, res: Response) => {
  const hub = await hubService.getHubByIdOrCode(req.params.id);
  res.status(200).json({ success: true, data: hub });
});

export const updateHub = asyncHandler(async (req: Request, res: Response) => {
  const hub = await hubService.updateHub(req.params.id, req.body);
  res.status(200).json({ success: true, data: hub });
});

export const deleteHub = asyncHandler(async (req: Request, res: Response) => {
  const result = await hubService.deleteHub(req.params.id);
  res.status(200).json({ success: true, data: result });
});
